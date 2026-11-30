// The game's rules and state, with no drawing and no browser in it: a tile
// world with trees, rocks and berry bushes to gather, campfires and shelters
// to build, a day/night cycle, hunger and health, and wolves that hunt at
// night. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react (and play sounds) without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.
import {
  BUILD, COLS, DAY_END, DAY_LENGTH, DUSK_END, EAT, FIELD, HUD_HEIGHT, NODE,
  PLAYER, ROWS, SCORE, TILE, WOLF, WORLD_TOP,
} from './config.js';
import { randomInt } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_CAMPFIRE = 'campfire';
export const KIND_SHELTER = 'shelter';

export const EVENT_GATHER = 1;
export const EVENT_BUILD = 2;
export const EVENT_HIT = 4;
export const EVENT_WOLF_DOWN = 8;
export const EVENT_OVER = 16;
export const EVENT_DAY = 32;
export const EVENT_EAT = 64;
export const EVENT_DENIED = 128;

/** 0 in full daylight, 1 in the depth of night. */
export function darknessAt(clock) {
  if (clock < DAY_END) return 0;
  if (clock < DUSK_END) return (clock - DAY_END) / (DUSK_END - DAY_END);
  return 1;
}

export function isNight(clock) {
  return clock >= DUSK_END;
}

function tileCenterX(tx) {
  return tx * TILE + TILE / 2;
}

function tileCenterY(ty) {
  return WORLD_TOP + ty * TILE + TILE / 2;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: WORLD_TOP + (ROWS * TILE) / 2,
    hp: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
    face: -Math.PI / 2, swing: 0, swingX: 0, swingY: 0,
    invulnerable: 0, moving: false,
  };
  const inv = { wood: 0, stone: 0, berry: 0, meat: 0 };
  const nodes = [];
  const buildings = [];
  const wolves = [];
  const pickups = [];
  const particles = [];
  const messages = [];
  const clouds = [];
  const ground = new Uint8Array(COLS * ROWS);
  const flowers = new Uint8Array(COLS * ROWS);
  const state = {
    player, inv, nodes, buildings, wolves, pickups, particles, messages, clouds,
    ground, flowers, day: 1, clock: 0.08, elapsed: 0, score: 0,
    kills: 0, gathered: 0, raining: false, spawnedTonight: false,
    over: false, nightAnnounced: false,
  };

  function groundAt(tx, ty) {
    return ground[ty * COLS + tx];
  }

  function flowerAt(tx, ty) {
    return flowers[ty * COLS + tx] === 1;
  }

  function nodeAt(tx, ty) {
    for (let i = 0; i < nodes.length; i += 1) {
      if (nodes[i].tx === tx && nodes[i].ty === ty) return nodes[i];
    }
    return null;
  }

  function buildingAt(tx, ty) {
    for (let i = 0; i < buildings.length; i += 1) {
      if (buildings[i].tx === tx && buildings[i].ty === ty) return buildings[i];
    }
    return null;
  }

  function tileBlocked(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return true;
    return nodeAt(tx, ty) !== null || buildingAt(tx, ty) !== null;
  }

  function freeTileNearPlayer(maxTries) {
    for (let tries = 0; tries < maxTries; tries += 1) {
      const tx = randomInt(random, 0, COLS - 1);
      const ty = randomInt(random, 0, ROWS - 1);
      if (tileBlocked(tx, ty)) continue;
      if (dist(tileCenterX(tx), tileCenterY(ty), player.x, player.y) < TILE * 3) continue;
      return { tx, ty };
    }
    return null;
  }

  function scatterNodes() {
    nodes.length = 0;
    const kinds = [KIND_TREE, KIND_ROCK, KIND_BUSH];
    for (const kind of kinds) {
      const count = NODE.counts[kind];
      const hits = kind === KIND_TREE ? NODE.treeHits : kind === KIND_ROCK ? NODE.rockHits : NODE.bushHits;
      for (let i = 0; i < count; i += 1) {
        const spot = freeTileNearPlayer(40);
        if (spot === null) break;
        nodes.push({
          kind, tx: spot.tx, ty: spot.ty,
          x: tileCenterX(spot.tx), y: tileCenterY(spot.ty),
          hits, maxHits: hits, wobble: 0,
        });
      }
    }
  }

  function regrow() {
    const kinds = [KIND_TREE, KIND_ROCK, KIND_BUSH];
    for (const kind of kinds) {
      let have = 0;
      for (const node of nodes) if (node.kind === kind) have += 1;
      const want = Math.min(NODE.counts[kind], have + 3);
      const hits = kind === KIND_TREE ? NODE.treeHits : kind === KIND_ROCK ? NODE.rockHits : NODE.bushHits;
      for (let i = have; i < want; i += 1) {
        const spot = freeTileNearPlayer(40);
        if (spot === null) break;
        nodes.push({
          kind, tx: spot.tx, ty: spot.ty,
          x: tileCenterX(spot.tx), y: tileCenterY(spot.ty),
          hits, maxHits: hits, wobble: 0,
        });
      }
    }
  }

  function reset() {
    for (let ty = 0; ty < ROWS; ty += 1) {
      for (let tx = 0; tx < COLS; tx += 1) {
        ground[ty * COLS + tx] = randomInt(random, 0, 2);
        flowers[ty * COLS + tx] = random() < 0.06 ? 1 : 0;
      }
    }
    clouds.length = 0;
    for (let i = 0; i < 5; i += 1) {
      clouds.push({
        x: random() * FIELD.width, y: HUD_HEIGHT + random() * 220,
        speed: 6 + random() * 10, scale: 0.7 + random() * 0.9,
      });
    }
    player.x = FIELD.width / 2;
    player.y = WORLD_TOP + (ROWS * TILE) / 2;
    player.hp = PLAYER.maxHealth;
    player.hunger = PLAYER.maxHunger;
    player.face = -Math.PI / 2;
    player.swing = 0;
    player.invulnerable = 0;
    player.moving = false;
    inv.wood = 0;
    inv.stone = 0;
    inv.berry = 0;
    inv.meat = 0;
    buildings.length = 0;
    wolves.length = 0;
    pickups.length = 0;
    particles.length = 0;
    messages.length = 0;
    state.day = 1;
    state.clock = 0.08;
    state.elapsed = 0;
    state.score = 0;
    state.kills = 0;
    state.gathered = 0;
    state.raining = random() < 0.3;
    state.spawnedTonight = false;
    state.over = false;
    state.nightAnnounced = false;
    scatterNodes();
  }

  function addMessage(text, x, y) {
    if (messages.length > 12) messages.shift();
    messages.push({ text, x, y, ttl: 1.4 });
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      if (particles.length > 120) return;
      const angle = random() * Math.PI * 2;
      const speed = 40 + random() * 90;
      particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40,
        ttl: 0.5 + random() * 0.4, color, size: 2 + random() * 3,
      });
    }
  }

  function nearestNode() {
    let best = null;
    let bestDist = Infinity;
    for (const node of nodes) {
      const d = dist(player.x, player.y, node.x, node.y);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return { node: best, distance: bestDist };
  }

  function nearestWolf() {
    let best = null;
    let bestDist = Infinity;
    for (const wolf of wolves) {
      if (wolf.state === 'gone') continue;
      const d = dist(player.x, player.y, wolf.x, wolf.y);
      if (d < bestDist) {
        bestDist = d;
        best = wolf;
      }
    }
    return { wolf: best, distance: bestDist };
  }

  function nearestCampfire() {
    let best = Infinity;
    for (const b of buildings) {
      if (b.kind !== KIND_CAMPFIRE) continue;
      best = Math.min(best, dist(player.x, player.y, b.x, b.y));
    }
    return best;
  }

  function nearestShelter() {
    let best = Infinity;
    for (const b of buildings) {
      if (b.kind !== KIND_SHELTER) continue;
      best = Math.min(best, dist(player.x, player.y, b.x, b.y));
    }
    return best;
  }

  /** Swing at whatever is nearest within reach: a node to gather, else a wolf. */
  function interact() {
    if (state.over || player.swing > 0) return 0;
    const { wolf, distance: wolfDist } = nearestWolf();
    const { node, distance: nodeDist } = nearestNode();
    let targetX = player.x + Math.cos(player.face) * 40;
    let targetY = player.y + Math.sin(player.face) * 40;
    let events = 0;
    if (wolf !== null && wolfDist <= PLAYER.reach + WOLF.radius) {
      targetX = wolf.x;
      targetY = wolf.y;
      player.swing = PLAYER.swingSeconds;
      player.swingX = targetX;
      player.swingY = targetY;
      wolf.hp -= 1;
      wolf.flash = 0.25;
      const away = Math.atan2(wolf.y - player.y, wolf.x - player.x);
      wolf.x += Math.cos(away) * 26;
      wolf.y += Math.sin(away) * 26;
      burst(wolf.x, wolf.y, '#cfc4ae', 5);
      if (wolf.hp <= 0) {
        wolf.state = 'gone';
        state.kills += 1;
        state.score += SCORE.wolf;
        events |= EVENT_WOLF_DOWN;
        addMessage('+2 Meat', wolf.x, wolf.y - 20);
        pickups.push({ kind: 'meat', x: wolf.x, y: wolf.y, amount: WOLF.meatDrop });
      }
      return events;
    }
    if (node !== null && nodeDist <= PLAYER.reach + TILE / 2) {
      targetX = node.x;
      targetY = node.y;
      player.swing = PLAYER.swingSeconds;
      player.swingX = targetX;
      player.swingY = targetY;
      player.face = Math.atan2(node.y - player.y, node.x - player.x);
      node.hits -= 1;
      node.wobble = 0.3;
      state.gathered += 1;
      state.score += SCORE.gather;
      if (node.kind === KIND_TREE) {
        inv.wood += NODE.woodPerHit;
        burst(node.x, node.y, '#3f8a3a', 6);
        addMessage('+1 Wood', node.x, node.y - 30);
      } else if (node.kind === KIND_ROCK) {
        inv.stone += NODE.stonePerHit;
        burst(node.x, node.y, '#b9b9c0', 6);
        addMessage('+1 Stone', node.x, node.y - 30);
      } else {
        inv.berry += NODE.berryPerHit;
        burst(node.x, node.y, '#d93a4e', 6);
        addMessage('+1 Berry', node.x, node.y - 30);
      }
      events |= EVENT_GATHER;
      if (node.hits <= 0) {
        const index = nodes.indexOf(node);
        if (index !== -1) nodes.splice(index, 1);
        ground[node.ty * COLS + node.tx] = 3;
      }
      return events;
    }
    // A swing at empty air, so the player still sees the action.
    player.swing = PLAYER.swingSeconds;
    player.swingX = targetX;
    player.swingY = targetY;
    return events;
  }

  /** Place a building on a free tile beside the player, facing first, then any other side. */
  function build(kind) {
    if (state.over) return EVENT_DENIED;
    const cost = BUILD[kind];
    if (!cost) return EVENT_DENIED;
    if (inv.wood < cost.wood || inv.stone < cost.stone) return EVENT_DENIED;
    const px = Math.floor(player.x / TILE);
    const py = Math.floor((player.y - WORLD_TOP) / TILE);
    const facing = Math.round(player.face / (Math.PI / 2));
    const around = [facing, facing + 1, facing - 1, facing + 2];
    for (const turn of around) {
      const step = ((turn % 4) + 4) % 4;
      const dx = step === 0 ? 1 : step === 2 ? -1 : 0;
      const dy = step === 1 ? 1 : step === 3 ? -1 : 0;
      const tx = px + dx;
      const ty = py + dy;
      if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) continue;
      if (tileBlocked(tx, ty)) continue;
      // Skip a tile the player is standing on, so the building never traps them.
      const rx0 = tx * TILE;
      const ry0 = WORLD_TOP + ty * TILE;
      if (player.x + PLAYER.radius > rx0 && player.x - PLAYER.radius < rx0 + TILE
        && player.y + PLAYER.radius > ry0 && player.y - PLAYER.radius < ry0 + TILE) continue;
      inv.wood -= cost.wood;
      inv.stone -= cost.stone;
      buildings.push({ kind, tx, ty, x: tileCenterX(tx), y: tileCenterY(ty), flame: random() * 10 });
      state.score += SCORE.build;
      addMessage(kind === KIND_CAMPFIRE ? 'Campfire built!' : 'Shelter built!', tileCenterX(tx), tileCenterY(ty) - 34);
      return EVENT_BUILD;
    }
    return EVENT_DENIED;
  }

  function eat(kind) {
    if (state.over) return EVENT_DENIED;
    if (kind === 'berry' && inv.berry > 0 && player.hunger < PLAYER.maxHunger) {
      inv.berry -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + EAT.berry);
      addMessage('+Berry', player.x, player.y - 30);
      return EVENT_EAT;
    }
    if (kind === 'meat' && inv.meat > 0 && player.hunger < PLAYER.maxHunger) {
      inv.meat -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + EAT.meat);
      addMessage('+Meat', player.x, player.y - 30);
      return EVENT_EAT;
    }
    return EVENT_DENIED;
  }

  function spawnWolves() {
    const count = Math.min(WOLF.maxPack, 1 + (state.day - 1) * WOLF.perDay);
    for (let i = 0; i < count; i += 1) {
      const edge = randomInt(random, 0, 3);
      let x = 0;
      let y = 0;
      if (edge === 0) { x = random() * FIELD.width; y = WORLD_TOP + 20; }
      else if (edge === 1) { x = random() * FIELD.width; y = WORLD_TOP + ROWS * TILE - 20; }
      else if (edge === 2) { x = 20; y = WORLD_TOP + random() * ROWS * TILE; }
      else { x = FIELD.width - 20; y = WORLD_TOP + random() * ROWS * TILE; }
      wolves.push({ x, y, hp: WOLF.hp, biteTimer: 0, state: 'hunt', flash: 0, angle: 0, wander: random() * Math.PI * 2, wanderTimer: 0 });
    }
    state.spawnedTonight = true;
  }

  function movePlayer(dx, dy, dt) {
    if (dx === 0 && dy === 0) {
      player.moving = false;
      return;
    }
    const len = Math.hypot(dx, dy);
    const nx = dx / len;
    const ny = dy / len;
    player.face = Math.atan2(ny, nx);
    player.moving = true;
    const stepX = nx * PLAYER.speed * dt;
    const stepY = ny * PLAYER.speed * dt;
    const tryX = player.x + stepX;
    const tryY = player.y + stepY;
    const r = PLAYER.radius;
    const minX = r;
    const maxX = FIELD.width - r;
    const minY = WORLD_TOP + r;
    const maxY = WORLD_TOP + ROWS * TILE - r;
    const blockedAt = (x, y) => {
      const tx0 = Math.floor((x - r) / TILE);
      const tx1 = Math.floor((x + r) / TILE);
      const ty0 = Math.floor((y - r - WORLD_TOP) / TILE);
      const ty1 = Math.floor((y + r - WORLD_TOP) / TILE);
      for (let ty = ty0; ty <= ty1; ty += 1) {
        for (let tx = tx0; tx <= tx1; tx += 1) {
          if (!tileBlocked(tx, ty)) continue;
          const rx0 = tx * TILE;
          const ry0 = WORLD_TOP + ty * TILE;
          if (x + r > rx0 + 3 && x - r < rx0 + TILE - 3 && y + r > ry0 + 3 && y - r < ry0 + TILE - 3) return true;
        }
      }
      return false;
    };
    if (!blockedAt(Math.min(maxX, Math.max(minX, tryX)), player.y)) {
      player.x = Math.min(maxX, Math.max(minX, tryX));
    }
    if (!blockedAt(player.x, Math.min(maxY, Math.max(minY, tryY)))) {
      player.y = Math.min(maxY, Math.max(minY, tryY));
    }
  }

  /**
   * One fixed step. `move` is {x, y} in [-1, 1]. With `harmless` set (the
   * title screen's backdrop) the world idles: no hunger, no wolves, no harm.
   */
  function step(dt, move, harmless) {
    let events = 0;
    state.elapsed += dt;
    const wasNight = isNight(state.clock);
    state.clock += dt / DAY_LENGTH;
    if (state.clock >= 1) {
      state.clock -= 1;
      state.day += 1;
      state.score += SCORE.day;
      state.raining = random() < 0.3;
      state.spawnedTonight = false;
      state.nightAnnounced = false;
      regrow();
      for (const wolf of wolves) wolf.state = 'flee';
      events |= EVENT_DAY;
    }
    const night = isNight(state.clock);
    if (night && !state.spawnedTonight && !harmless) spawnWolves();
    if (night && !state.nightAnnounced && !harmless) {
      state.nightAnnounced = true;
      addMessage('Night falls — wolves are coming!', FIELD.width / 2, WORLD_TOP + 60);
    }
    if (wasNight && !night) {
      for (const wolf of wolves) wolf.state = 'flee';
    }

    if (!harmless && !state.over) {
      movePlayer(move.x, move.y, dt);
      player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt);
      if (player.hunger <= 0) {
        player.hp -= PLAYER.starveDrain * dt;
      } else {
        const nearFire = nearestCampfire() < BUILD.campfire.lightRadius;
        const nearShelter = nearestShelter() < BUILD.shelter.healRadius;
        if (nearFire) player.hp = Math.min(PLAYER.maxHealth, player.hp + PLAYER.fireHeal * dt);
        else if (nearShelter) player.hp = Math.min(PLAYER.maxHealth, player.hp + PLAYER.shelterHeal * dt);
      }
      if (player.hp <= 0) {
        player.hp = 0;
        state.over = true;
        events |= EVENT_OVER;
      }
    } else if (harmless) {
      movePlayer(0, 0, dt);
    }

    if (player.swing > 0) player.swing = Math.max(0, player.swing - dt);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    for (const node of nodes) if (node.wobble > 0) node.wobble = Math.max(0, node.wobble - dt);

    // Wolves: hunt the player, keep out of campfire light, bite up close.
    for (let i = wolves.length - 1; i >= 0; i -= 1) {
      const wolf = wolves[i];
      if (wolf.state === 'gone') {
        wolves.splice(i, 1);
        continue;
      }
      if (wolf.flash > 0) wolf.flash = Math.max(0, wolf.flash - dt);
      if (wolf.biteTimer > 0) wolf.biteTimer -= dt;
      if (harmless) continue;
      if (state.over) {
        // The hunt is over: the pack drifts away from the fallen survivor, so
        // the game-over frame still shows them.
        wolf.wanderTimer -= dt;
        if (wolf.wanderTimer <= 0) {
          wolf.wanderTimer = 1 + random() * 1.5;
          const away = Math.atan2(wolf.y - player.y, wolf.x - player.x);
          wolf.wander = away + (random() - 0.5) * 0.9;
          wolf.angle = wolf.wander;
        }
        wolf.x += Math.cos(wolf.wander) * 90 * dt;
        wolf.y += Math.sin(wolf.wander) * 90 * dt;
        wolf.x = Math.min(FIELD.width - 10, Math.max(10, wolf.x));
        wolf.y = Math.min(WORLD_TOP + ROWS * TILE - 10, Math.max(WORLD_TOP + 10, wolf.y));
        continue;
      }
      if (wolf.state === 'flee') {
        const cx = FIELD.width / 2;
        const cy = WORLD_TOP + (ROWS * TILE) / 2;
        const away = Math.atan2(wolf.y - cy, wolf.x - cx);
        wolf.x += Math.cos(away) * WOLF.speed * dt;
        wolf.y += Math.sin(away) * WOLF.speed * dt;
        if (wolf.x < -40 || wolf.x > FIELD.width + 40 || wolf.y < WORLD_TOP - 40 || wolf.y > WORLD_TOP + ROWS * TILE + 40) {
          wolves.splice(i, 1);
        }
        continue;
      }
      const d = dist(wolf.x, wolf.y, player.x, player.y);
      wolf.angle = Math.atan2(player.y - wolf.y, player.x - wolf.x);
      let mx = Math.cos(wolf.angle);
      let my = Math.sin(wolf.angle);
      // Campfire light holds them back: they circle at its edge instead.
      for (const b of buildings) {
        if (b.kind !== KIND_CAMPFIRE) continue;
        const bd = dist(wolf.x, wolf.y, b.x, b.y);
        if (bd < BUILD.campfire.wolfKeepOut && d > 90) {
          const push = Math.atan2(wolf.y - b.y, wolf.x - b.x);
          mx = Math.cos(push) * 0.7 + mx * 0.3;
          my = Math.sin(push) * 0.7 + my * 0.3;
        }
      }
      const mlen = Math.hypot(mx, my) || 1;
      wolf.x += (mx / mlen) * WOLF.speed * dt;
      wolf.y += (my / mlen) * WOLF.speed * dt;
      wolf.x = Math.min(FIELD.width - 10, Math.max(10, wolf.x));
      wolf.y = Math.min(WORLD_TOP + ROWS * TILE - 10, Math.max(WORLD_TOP + 10, wolf.y));
      if (d < WOLF.attackRange + PLAYER.radius && wolf.biteTimer <= 0 && player.invulnerable <= 0) {
        player.hp -= WOLF.bite;
        player.invulnerable = PLAYER.invulnerable;
        wolf.biteTimer = WOLF.biteCooldown;
        burst(player.x, player.y, '#e5534b', 7);
        addMessage(`-${WOLF.bite} HP`, player.x, player.y - 30);
        events |= EVENT_HIT;
        if (player.hp <= 0) {
          player.hp = 0;
          state.over = true;
          events |= EVENT_OVER;
        }
      }
    }

    // Pickups: walk over meat to collect it.
    for (let i = pickups.length - 1; i >= 0; i -= 1) {
      const pickup = pickups[i];
      if (!harmless && dist(player.x, player.y, pickup.x, pickup.y) < 34) {
        inv.meat += pickup.amount;
        addMessage(`+${pickup.amount} Meat`, pickup.x, pickup.y - 20);
        pickups.splice(i, 1);
        events |= EVENT_GATHER;
      }
    }

    // Clouds drift; rain falls when the day is a rainy one.
    for (const cloud of clouds) {
      cloud.x += cloud.speed * dt;
      if (cloud.x > FIELD.width + 120) cloud.x = -120;
    }
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.ttl -= dt;
      if (p.ttl <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
    }
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const m = messages[i];
      m.ttl -= dt;
      m.y -= 18 * dt;
      if (m.ttl <= 0) messages.splice(i, 1);
    }
    for (const b of buildings) {
      if (b.kind === KIND_CAMPFIRE) b.flame += dt * 7;
    }
    return events;
  }

  reset();
  return {
    state, reset, step, interact, build, eat,
    groundAt, flowerAt, nearestNode, nearestWolf, darknessAt: () => darknessAt(state.clock),
  };
}
