// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over. Clicks on the HUD's build and eat buttons act
// there; clicks on the world gather or fight.
//
// ?seed=N fixes the world. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  createWorld, EVENT_BUILD, EVENT_DAY, EVENT_DENIED, EVENT_EAT, EVENT_GATHER,
  EVENT_HIT, EVENT_OVER, EVENT_WOLF_DOWN,
} from './world.js';
import {
  ACTION_BUILD_FIRE, ACTION_BUILD_SHELTER, ACTION_CONFIRM, ACTION_EAT_BERRY,
  ACTION_EAT_MEAT, ACTION_PAUSE, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

// Any script error is surfaced in the title, so a headless check can see it.
window.addEventListener('error', (event) => {
  document.title = `ERROR: ${event.message}`;
});
window.addEventListener('unhandledrejection', (event) => {
  document.title = `ERROR: ${event.reason}`;
});

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather by day, survive the night.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Survived ${world.state.day} days. Score ${world.state.score}. Best ${best}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GATHER) audio.pickup();
    else if (events & EVENT_BUILD) audio.build();
    if (events & EVENT_HIT) {
      audio.hurt();
      announce(`A wolf bit you. Health ${Math.ceil(world.state.player.hp)}.`);
    }
    if (events & EVENT_WOLF_DOWN) {
      audio.wolfDown();
      announce('Wolf driven off.');
    }
    if (events & EVENT_DAY) {
      audio.dawn();
      announce(`Day ${world.state.day}.`);
    }
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_DENIED) audio.denied();
  }

  function handleClick(point) {
    if (screen !== SCREEN_PLAY) return;
    audio.unlock();
    const buttons = renderer.hudButtons();
    const inside = (rect) => rect !== null && point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
    if (inside(buttons.fire)) {
      handleEvents(world.build('campfire'));
      return;
    }
    if (inside(buttons.shelter)) {
      handleEvents(world.build('shelter'));
      return;
    }
    if (inside(buttons.berry)) {
      handleEvents(world.eat('berry'));
      return;
    }
    if (inside(buttons.meat)) {
      handleEvents(world.eat('meat'));
      return;
    }
    // A world click: face the click, then swing at what is near.
    world.state.player.face = Math.atan2(point.y - world.state.player.y, point.x - world.state.player.x);
    handleEvents(world.interact());
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_BUILD_FIRE) handleEvents(world.build('campfire'));
    if (actions & ACTION_BUILD_SHELTER) handleEvents(world.build('shelter'));
    if (actions & ACTION_EAT_BERRY) handleEvents(world.eat('berry'));
    if (actions & ACTION_EAT_MEAT) handleEvents(world.eat('meat'));
    for (const click of input.takeClicks()) handleClick(click);
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0 }, true);
      return;
    }
    const events = world.step(STEP, input.move(), false);
    handleEvents(events);
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Hollow. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
