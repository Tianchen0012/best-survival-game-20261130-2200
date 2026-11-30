// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot, so the frame is what a short game really looks like and
// the same seed always gives the same frame.
import { BUILD, STEP } from './config.js';
import {
  EVENT_BUILD, EVENT_OVER, isNight, KIND_CAMPFIRE,
} from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_LIMIT_SECONDS = 300;
const END_LIMIT_SECONDS = 600;

/** Steer toward a point: a movement vector in [-1, 1]. */
function steerToward(state, x, y) {
  const dx = x - state.player.x;
  const dy = y - state.player.y;
  const len = Math.hypot(dx, dy);
  if (len < 6) return { x: 0, y: 0 };
  return { x: dx / len, y: dy / len };
}

/**
 * The play scene's pilot: gather the nearest node, build a campfire as soon
 * as it can afford one, eat when hungry, and fight any wolf that comes close.
 * Once the fire is lit it camps beside it instead of stripping the hollow
 * bare, so the frame keeps its trees.
 */
function playPilot(world) {
  const state = world.state;
  const player = state.player;
  if (player.hunger < 45 && state.inv.berry > 0) world.eat('berry');
  if (player.hunger < 30 && state.inv.meat > 0) world.eat('meat');
  const fire = state.buildings.find((b) => b.kind === KIND_CAMPFIRE);
  if (fire) {
    const { wolf, distance: wolfDist } = world.nearestWolf();
    if (wolf !== null && wolfDist < 150) {
      if (wolfDist < 100) world.interact();
      return steerToward(state, wolf.x, wolf.y);
    }
    const fireDist = Math.hypot(fire.x - player.x, fire.y - player.y);
    if (fireDist > 70) return steerToward(state, fire.x, fire.y);
    return { x: 0, y: 0 };
  }
  if (state.inv.wood >= BUILD.campfire.wood && state.inv.stone >= BUILD.campfire.stone) {
    const built = world.build(KIND_CAMPFIRE);
    if (built & EVENT_BUILD) return { x: 0, y: 0 };
  }
  const { wolf, distance: wolfDist } = world.nearestWolf();
  if (wolf !== null && wolfDist < 150) {
    if (wolfDist < 100) world.interact();
    return steerToward(state, wolf.x, wolf.y);
  }
  const { node, distance: nodeDist } = world.nearestNode();
  if (node !== null) {
    if (nodeDist < 90) world.interact();
    return steerToward(state, node.x, node.y);
  }
  return { x: 0, y: 0 };
}

/** The end scene's pilot: a careless survivor who stands still, never eats and never fights. */
function endPilot() {
  return { x: 0, y: 0 };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { x: 0, y: 0 }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    let dead = false;
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, endPilot(), false) & EVENT_OVER) {
        dead = true;
        break;
      }
    }
    if (dead) {
      // Let the pack drift away from the fallen survivor, so the frame shows them.
      for (let index = 0; index < 8 / STEP; index += 1) world.step(STEP, endPilot(), false);
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // Play: stop at the first night that shows a campfire and a wolf, or late
  // in the night if the wolf was already driven off.
  for (let index = 0; index < PLAY_LIMIT_SECONDS / STEP; index += 1) {
    const events = world.step(STEP, playPilot(world), false);
    if (events & EVENT_OVER) break;
    const state = world.state;
    const hasFire = state.buildings.some((b) => b.kind === KIND_CAMPFIRE);
    if (state.elapsed > 56.5 && hasFire && isNight(state.clock) && state.wolves.length > 0) break;
    if (state.elapsed > 85 && hasFire && isNight(state.clock)) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
