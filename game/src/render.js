// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. One flat, hand-drawn look throughout:
// grass tiles, chunky trees, a hooded survivor, grey wolves, and a wooden HUD
// bar in the same art as the world.
import {
  BUILD, COLS, FIELD, FONT, HUD_HEIGHT, PALETTE, PLAYER, ROWS, TILE, WORLD_TOP,
} from './config.js';
import { darknessAt, isNight } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const STARS = [];
for (let i = 0; i < 70; i += 1) {
  const s = Math.sin(i * 127.1) * 43758.5453;
  const t = Math.sin(i * 311.7) * 12543.1234;
  STARS.push({ x: (s - Math.floor(s)) * FIELD.width, y: HUD_HEIGHT + (t - Math.floor(t)) * 560, r: 0.6 + (s - Math.floor(s)) * 1.4 });
}

function grassColor(variant) {
  if (variant === 1) return PALETTE.grassB;
  if (variant === 2) return PALETTE.grassC;
  if (variant === 3) return PALETTE.dirt;
  return PALETTE.grassA;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();
  const buttons = { fire: null, shelter: null, berry: null, meat: null };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline = 'alphabetic') {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function bar(x, y, w, h, fraction, fill, label, valueText) {
    context.fillStyle = '#1d1408';
    roundRect(x, y, w, h, 5);
    context.fill();
    context.fillStyle = fill;
    if (fraction > 0) {
      roundRect(x + 2, y + 2, Math.max(4, (w - 4) * fraction), h - 4, 4);
      context.fill();
    }
    text(label, x + 8, y + h / 2 + 1, 13, '#fff', 'left', 'middle');
    text(valueText, x + w - 8, y + h / 2 + 1, 13, '#fff', 'right', 'middle');
  }

  function drawGround(state) {
    for (let ty = 0; ty < ROWS; ty += 1) {
      for (let tx = 0; tx < COLS; tx += 1) {
        const variant = state.ground[ty * COLS + tx];
        context.fillStyle = grassColor(variant);
        context.fillRect(tx * TILE, WORLD_TOP + ty * TILE, TILE, TILE);
        if (state.flowers[ty * COLS + tx] === 1) {
          context.fillStyle = PALETTE.flower;
          context.beginPath();
          context.arc(tx * TILE + 9, WORLD_TOP + ty * TILE + 10, 2.5, 0, Math.PI * 2);
          context.arc(tx * TILE + 22, WORLD_TOP + ty * TILE + 21, 2.5, 0, Math.PI * 2);
          context.fill();
        }
      }
    }
  }

  function drawTree(node) {
    const wob = node.wobble > 0 ? Math.sin(node.wobble * 30) * 2 : 0;
    const x = node.x + wob;
    const y = node.y;
    context.fillStyle = PALETTE.treeTrunk;
    context.fillRect(x - 4, y + 2, 8, 12);
    context.fillStyle = PALETTE.treeLeaf;
    context.beginPath();
    context.arc(x, y - 6, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.treeLeafLight;
    context.beginPath();
    context.arc(x - 5, y - 11, 9, 0, Math.PI * 2);
    context.arc(x + 6, y - 12, 8, 0, Math.PI * 2);
    context.fill();
    // Fewer leaves as it is chopped down.
    if (node.hits < node.maxHits) {
      context.fillStyle = '#2a2f22';
      context.font = `bold 13px ${FONT}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('×'.repeat(node.maxHits - node.hits), x, y - 6);
    }
  }

  function drawRock(node) {
    context.fillStyle = PALETTE.rockDark;
    context.beginPath();
    context.ellipse(node.x, node.y + 6, 15, 10, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.rock;
    context.beginPath();
    context.ellipse(node.x - 2, node.y + 1, 12, 10, -0.2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#a9a9b2';
    context.beginPath();
    context.arc(node.x - 6, node.y - 3, 3, 0, Math.PI * 2);
    context.fill();
  }

  function drawBush(node) {
    context.fillStyle = PALETTE.berryBush;
    context.beginPath();
    context.arc(node.x - 7, node.y + 4, 9, 0, Math.PI * 2);
    context.arc(node.x + 7, node.y + 4, 9, 0, Math.PI * 2);
    context.arc(node.x, node.y - 4, 10, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.berry;
    const berries = node.hits;
    for (let i = 0; i < berries; i += 1) {
      const bx = node.x - 8 + i * 8;
      const by = node.y - 4 + (i % 2) * 7;
      context.beginPath();
      context.arc(bx, by, 3, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawCampfire(building) {
    const x = building.x;
    const y = building.y;
    const flick = Math.sin(building.flame) * 2 + Math.sin(building.flame * 2.3) * 1.2;
    context.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      context.beginPath();
      context.arc(x + Math.cos(a) * 13, y + Math.sin(a) * 9, 3.5, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = '#4a2f16';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(x - 10, y + 6);
    context.lineTo(x + 10, y - 4);
    context.moveTo(x + 10, y + 6);
    context.lineTo(x - 10, y - 4);
    context.stroke();
    context.fillStyle = PALETTE.fireOuter;
    context.beginPath();
    context.moveTo(x - 8, y + 4);
    context.quadraticCurveTo(x - 5, y - 14 - flick, x, y - 18 - flick);
    context.quadraticCurveTo(x + 5, y - 14 - flick, x + 8, y + 4);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireMid;
    context.beginPath();
    context.moveTo(x - 5, y + 4);
    context.quadraticCurveTo(x - 3, y - 9 - flick, x, y - 12 - flick);
    context.quadraticCurveTo(x + 3, y - 9 - flick, x + 5, y + 4);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireCore;
    context.beginPath();
    context.arc(x, y + 1, 3.5, 0, Math.PI * 2);
    context.fill();
  }

  function drawShelter(building) {
    const x = building.x;
    const y = building.y;
    context.fillStyle = PALETTE.shelterWood;
    context.fillRect(x - 14, y - 2, 28, 12);
    context.fillStyle = PALETTE.shelterRoof;
    context.beginPath();
    context.moveTo(x - 17, y + 2);
    context.lineTo(x, y - 22);
    context.lineTo(x + 17, y + 2);
    context.closePath();
    context.fill();
    context.fillStyle = '#2c4a26';
    context.beginPath();
    context.moveTo(x - 6, y + 10);
    context.lineTo(x, y - 8);
    context.lineTo(x + 6, y + 10);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.shelterWood;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x - 17, y + 2);
    context.lineTo(x, y - 22);
    context.lineTo(x + 17, y + 2);
    context.stroke();
  }

  function drawWolf(wolf, elapsed) {
    const bob = Math.sin(elapsed * 10 + wolf.x) * 1.5;
    const x = wolf.x;
    const y = wolf.y + bob;
    const dir = Math.cos(wolf.angle) >= 0 ? 1 : -1;
    context.fillStyle = wolf.flash > 0 ? '#ffffff' : PALETTE.wolfDark;
    // Tail.
    context.beginPath();
    context.moveTo(x - dir * 14, y - 2);
    context.lineTo(x - dir * 24, y - 10);
    context.lineTo(x - dir * 22, y + 2);
    context.closePath();
    context.fill();
    // Body.
    context.fillStyle = wolf.flash > 0 ? '#ffffff' : PALETTE.wolf;
    context.beginPath();
    context.ellipse(x, y, 16, 9, 0, 0, Math.PI * 2);
    context.fill();
    // Legs.
    context.fillRect(x - 10, y + 6, 4, 7);
    context.fillRect(x + 6, y + 6, 4, 7);
    // Head with ears.
    const hx = x + dir * 15;
    context.beginPath();
    context.moveTo(hx - 4, y - 8);
    context.lineTo(hx - 8, y - 16);
    context.lineTo(hx - 1, y - 11);
    context.moveTo(hx + 4, y - 8);
    context.lineTo(hx + 8, y - 16);
    context.lineTo(hx + 1, y - 11);
    context.fill();
    context.beginPath();
    context.arc(hx, y - 4, 8, 0, Math.PI * 2);
    context.fill();
    // Snout and eye.
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.ellipse(hx + dir * 7, y - 2, 4, 3, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.wolfEye;
    context.beginPath();
    context.arc(hx + dir * 2, y - 7, 2, 0, Math.PI * 2);
    context.fill();
    // Health pips above a hurt wolf.
    if (wolf.hp < 3) {
      context.fillStyle = '#e5534b';
      for (let i = 0; i < wolf.hp; i += 1) context.fillRect(x - 9 + i * 7, y - 26, 5, 4);
    }
  }

  function drawPlayer(state, elapsed) {
    const player = state.player;
    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0 && !state.over) return;
    const bob = player.moving ? Math.sin(elapsed * 14) * 1.6 : 0;
    const x = player.x;
    const y = player.y + bob;
    // Cloak.
    context.fillStyle = PALETTE.playerCloak;
    context.beginPath();
    context.moveTo(x, y - 16);
    context.quadraticCurveTo(x + 13, y - 4, x + 11, y + 12);
    context.lineTo(x - 11, y + 12);
    context.quadraticCurveTo(x - 13, y - 4, x, y - 16);
    context.fill();
    // Belt.
    context.fillStyle = '#5d3f24';
    context.fillRect(x - 10, y + 2, 20, 3);
    // Hood and face.
    context.fillStyle = PALETTE.playerHood;
    context.beginPath();
    context.arc(x, y - 12, 9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.playerSkin;
    context.beginPath();
    context.arc(x + Math.cos(player.face) * 3, y - 11, 5.5, 0, Math.PI * 2);
    context.fill();
    // Swinging axe arc.
    if (player.swing > 0) {
      const t = 1 - player.swing / PLAYER.swingSeconds;
      const angle = Math.atan2(player.swingY - player.y, player.swingX - player.x) + (t - 0.5) * 1.6;
      const ax = x + Math.cos(angle) * 24;
      const ay = y + Math.sin(angle) * 24;
      context.strokeStyle = '#8a6a3a';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(ax, ay);
      context.stroke();
      context.fillStyle = '#cfd3da';
      context.beginPath();
      context.arc(ax, ay, 5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawMeat(pickup) {
    context.fillStyle = '#a83a2e';
    context.beginPath();
    context.arc(pickup.x, pickup.y, 7, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#f3e9d2';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(pickup.x + 5, pickup.y + 5);
    context.lineTo(pickup.x + 11, pickup.y + 11);
    context.stroke();
  }

  function drawClouds(state) {
    const night = isNight(state.clock);
    context.fillStyle = night ? 'rgba(200, 205, 230, 0.16)' : 'rgba(255, 255, 255, 0.35)';
    for (const cloud of state.clouds) {
      context.beginPath();
      context.ellipse(cloud.x, cloud.y, 52 * cloud.scale, 15 * cloud.scale, 0, 0, Math.PI * 2);
      context.ellipse(cloud.x + 30 * cloud.scale, cloud.y + 4, 34 * cloud.scale, 12 * cloud.scale, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawRain(state) {
    if (!state.raining) return;
    context.strokeStyle = 'rgba(180, 200, 230, 0.45)';
    context.lineWidth = 1.5;
    context.beginPath();
    for (let i = 0; i < 90; i += 1) {
      const seed = i * 97.13;
      const speed = 420 + (seed % 120);
      const x = (seed * 53 + state.elapsed * 40) % (FIELD.width + 40) - 20;
      const y = WORLD_TOP + ((seed * 29 + state.elapsed * speed) % (ROWS * TILE));
      context.moveTo(x, y);
      context.lineTo(x - 3, y + 12);
    }
    context.stroke();
  }

  function drawNight(state) {
    const dark = darknessAt(state.clock);
    if (dark <= 0) return;
    context.fillStyle = `rgba(8, 14, 42, ${0.55 * dark})`;
    context.fillRect(0, WORLD_TOP, FIELD.width, ROWS * TILE);
    // Stars and moon.
    if (dark > 0.4) {
      context.fillStyle = `rgba(255, 255, 255, ${0.8 * dark})`;
      for (const star of STARS) {
        context.beginPath();
        context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = PALETTE.moon;
      context.beginPath();
      context.arc(FIELD.width - 90, WORLD_TOP + 52, 22, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(200, 190, 160, 0.5)';
      context.beginPath();
      context.arc(FIELD.width - 98, WORLD_TOP + 46, 5, 0, Math.PI * 2);
      context.arc(FIELD.width - 82, WORLD_TOP + 58, 4, 0, Math.PI * 2);
      context.fill();
    }
    // Warm light around each campfire and a small ring around the player.
    context.save();
    context.globalCompositeOperation = 'lighter';
    for (const b of state.buildings) {
      if (b.kind !== 'campfire') continue;
      const radius = BUILD.campfire.lightRadius;
      const glow = context.createRadialGradient(b.x, b.y, 8, b.x, b.y, radius);
      glow.addColorStop(0, `rgba(255, 170, 60, ${0.5 * dark})`);
      glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
      context.fillStyle = glow;
      context.beginPath();
      context.arc(b.x, b.y, radius, 0, Math.PI * 2);
      context.fill();
    }
    const player = state.player;
    const halo = context.createRadialGradient(player.x, player.y, 6, player.x, player.y, 70);
    halo.addColorStop(0, `rgba(255, 220, 150, ${0.28 * dark})`);
    halo.addColorStop(1, 'rgba(255, 220, 150, 0)');
    context.fillStyle = halo;
    context.beginPath();
    context.arc(player.x, player.y, 70, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      context.globalAlpha = Math.max(0, Math.min(1, p.ttl * 2));
      context.fillStyle = p.color;
      context.fillRect(p.x, p.y, p.size, p.size);
    }
    context.globalAlpha = 1;
  }

  function drawMessages(state) {
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (const m of state.messages) {
      context.globalAlpha = Math.max(0, Math.min(1, m.ttl));
      context.font = `bold 15px ${FONT}`;
      context.fillStyle = '#1d1408';
      context.fillText(m.text, m.x + 1, m.y + 1);
      context.fillStyle = '#ffe9a8';
      context.fillText(m.text, m.x, m.y);
    }
    context.globalAlpha = 1;
  }

  function drawHud(state, best) {
    context.fillStyle = PALETTE.hudWood;
    context.fillRect(0, 0, FIELD.width, HUD_HEIGHT);
    context.fillStyle = PALETTE.hudWoodDark;
    context.fillRect(0, HUD_HEIGHT - 6, FIELD.width, 6);
    context.fillStyle = PALETTE.hudEdge;
    context.fillRect(0, HUD_HEIGHT - 2, FIELD.width, 2);

    // Health and hunger bars.
    bar(16, 10, 220, 22, state.player.hp / 100, PALETTE.heart, 'HP', `${Math.ceil(state.player.hp)}`);
    bar(16, 40, 220, 22, state.player.hunger / 100, PALETTE.hunger, 'Food', `${Math.ceil(state.player.hunger)}`);

    // Day and time dial.
    const dialX = 330;
    const dialY = 38;
    const dialR = 26;
    context.fillStyle = '#1d1408';
    context.beginPath();
    context.arc(dialX, dialY, dialR, 0, Math.PI * 2);
    context.fill();
    const night = isNight(state.clock);
    const angle = -Math.PI / 2 + state.clock * Math.PI * 2;
    const ox = dialX + Math.cos(angle) * 17;
    const oy = dialY + Math.sin(angle) * 17;
    context.fillStyle = night ? PALETTE.moon : '#ffd34d';
    context.beginPath();
    context.arc(ox, oy, 8, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#8a6a3a';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(dialX, dialY, dialR, 0, Math.PI * 2);
    context.stroke();
    text(`Day ${state.day}`, 370, 30, 22, PALETTE.text, 'left');
    text(night ? 'Night — wolves hunt' : state.clock >= 0.6 ? 'Dusk — get home' : 'Daylight', 370, 56, 15, PALETTE.muted, 'left');

    // Score.
    text(`Score ${state.score}`, 560, 30, 22, PALETTE.text, 'left');
    text(`Best ${best}`, 560, 56, 15, PALETTE.muted, 'left');

    // Inventory chips.
    const chips = [
      { key: 'wood', label: 'Wood', value: state.inv.wood, color: '#8a6a3a' },
      { key: 'stone', label: 'Stone', value: state.inv.stone, color: '#9a9aa2' },
      { key: 'berry', label: 'Berry', value: state.inv.berry, color: '#d93a4e' },
      { key: 'meat', label: 'Meat', value: state.inv.meat, color: '#a83a2e' },
    ];
    let chipX = 700;
    for (const chip of chips) {
      context.fillStyle = '#2e2010';
      roundRect(chipX, 12, 62, 52, 7);
      context.fill();
      context.fillStyle = chip.color;
      if (chip.key === 'wood') context.fillRect(chipX + 24, 22, 14, 8);
      else if (chip.key === 'stone') {
        context.beginPath();
        context.arc(chipX + 31, 26, 7, 0, Math.PI * 2);
        context.fill();
      } else if (chip.key === 'berry') {
        context.beginPath();
        context.arc(chipX + 26, 26, 4, 0, Math.PI * 2);
        context.arc(chipX + 36, 26, 4, 0, Math.PI * 2);
        context.fill();
      } else {
        context.beginPath();
        context.arc(chipX + 29, 26, 5, 0, Math.PI * 2);
        context.fill();
      }
      text(String(chip.value), chipX + 31, 52, 16, PALETTE.text, 'center');
      if (chip.key === 'berry') buttons.berry = { x: chipX, y: 12, w: 62, h: 52 };
      if (chip.key === 'meat') buttons.meat = { x: chipX, y: 12, w: 62, h: 52 };
      chipX += 70;
    }

    // Build buttons (clickable; keys 1 and 2 do the same).
    const fireAfford = state.inv.wood >= BUILD.campfire.wood && state.inv.stone >= BUILD.campfire.stone;
    const shelterAfford = state.inv.wood >= BUILD.shelter.wood && state.inv.stone >= BUILD.shelter.stone;
    drawBuildButton(980, 10, 190, 26, 'Campfire [1]', `5 wood · 3 stone`, fireAfford, 'fire');
    drawBuildButton(980, 40, 190, 26, 'Shelter [2]', `8 wood · 4 stone`, shelterAfford, 'shelter');
  }

  function drawBuildButton(x, y, w, h, title, cost, afford, key) {
    context.fillStyle = afford ? '#6b4a2a' : '#3a2c1c';
    roundRect(x, y, w, h, 6);
    context.fill();
    context.strokeStyle = afford ? '#c9a86a' : '#5a4a30';
    context.lineWidth = 1.5;
    roundRect(x, y, w, h, 6);
    context.stroke();
    text(title, x + 8, y + 11, 13, afford ? PALETTE.text : '#9a8a6a', 'left');
    text(cost, x + w - 8, y + 11, 11, afford ? PALETTE.muted : '#7a6a4a', 'right');
    buttons[key] = { x, y, w, h };
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20, 14, 6, 0.88)';
    roundRect(x, y, PANEL.width, height, 14);
    context.fill();
    context.strokeStyle = '#c9a86a';
    context.lineWidth = 2;
    roundRect(x, y, PANEL.width, height, 14);
    context.stroke();
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 22, '#ffd34d', 'center');
  }

  const TITLE_LINES = [
    'Gather wood, stone and berries by day.',
    'Build a campfire and a shelter before dark.',
    'Wolves hunt at night — fight them or hide by the fire.',
    'Move with WASD or arrows · Click to gather and fight',
    '1 campfire · 2 shelter · Q eat berry · E eat meat · P pause',
    '',
  ];

  /** Paint one frame: the world, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      // The title screen has no HUD bar: ground the strip above the world in dark grass.
      context.fillStyle = '#33502a';
      context.fillRect(0, 0, FIELD.width, WORLD_TOP);
    }
    drawGround(state);
    for (const node of state.nodes) {
      if (node.kind === 'tree') drawTree(node);
      else if (node.kind === 'rock') drawRock(node);
      else drawBush(node);
    }
    for (const building of state.buildings) {
      if (building.kind === 'campfire') drawCampfire(building);
      else drawShelter(building);
    }
    for (const pickup of state.pickups) drawMeat(pickup);
    for (const wolf of state.wolves) drawWolf(wolf, state.elapsed);
    drawPlayer(state, state.elapsed);
    drawParticles(state);
    drawMessages(state);
    drawClouds(state);
    drawRain(state);
    drawNight(state);
    if (screen === SCREEN_TITLE) {
      context.fillStyle = 'rgba(10, 12, 8, 0.45)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      TITLE_LINES[5] = `Best score ${best}`;
      drawPanel('Ember Hollow', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The hollow waits for you.'], 'Press P to keep surviving');
    } else if (screen === SCREEN_OVER) {
      drawPanel('The hollow claims you', [
        `You survived ${state.day} ${state.day === 1 ? 'day' : 'days'} · Score ${state.score}`,
        `Gathered ${state.gathered} things · Drove off ${state.kills} ${state.kills === 1 ? 'wolf' : 'wolves'}`,
        `Best score ${best}`,
      ], 'Press Space or click to try again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** The clickable HUD buttons' rectangles, in logical field coordinates. */
    hudButtons() {
      return buttons;
    },
    /** Convert a pointer position to the game's 1280x720 logical coordinates. */
    toLogical(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - view.x) / view.scale,
        y: (clientY - rect.top - view.y) / view.scale,
      };
    },
  };
}
