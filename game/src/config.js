// Every tuning number and colour for Ember Hollow, in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// fit the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The top HUD bar's height; the tile world starts below it. */
export const HUD_HEIGHT = 76;

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Tile size in pixels; the world is COLS x ROWS tiles under the HUD. */
export const TILE = 32;
export const COLS = 40;
export const ROWS = 20;
export const WORLD_TOP = HUD_HEIGHT + 4;
export const WORLD_LEFT = 0;

/** One full day (day + dusk + night) lasts this many seconds of play. */
export const DAY_LENGTH = 90;
/** Fractions of a day: daylight ends, dusk ends (night runs to the end). */
export const DAY_END = 0.6;
export const DUSK_END = 0.7;

export const PLAYER = {
  radius: 14,
  speed: 215,
  reach: 116,
  swingSeconds: 0.45,
  invulnerable: 1.2,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger points lost per second. */
  hungerDrain: 0.42,
  /** Health lost per second while starving. */
  starveDrain: 3,
  /** Health regained per second beside a campfire (while fed). */
  fireHeal: 3,
  /** Health regained per second beside a shelter (while fed). */
  shelterHeal: 2,
};

export const NODE = {
  treeHits: 4,
  rockHits: 4,
  bushHits: 3,
  woodPerHit: 1,
  stonePerHit: 1,
  berryPerHit: 1,
  counts: { tree: 26, rock: 15, bush: 13 },
};

export const BUILD = {
  campfire: { wood: 5, stone: 3, lightRadius: 170, wolfKeepOut: 150 },
  shelter: { wood: 8, stone: 4, healRadius: 110 },
};

export const WOLF = {
  radius: 15,
  speed: 152,
  hp: 3,
  bite: 14,
  biteCooldown: 1.2,
  attackRange: 30,
  meatDrop: 2,
  /** Extra wolves per day survived, capped. */
  perDay: 1,
  maxPack: 4,
};

export const EAT = { berry: 22, meat: 42 };

export const SCORE = { gather: 10, build: 40, wolf: 30, day: 100 };

/** A day has this chance of rain (visual only, plus a soft patter). */
export const RAIN_CHANCE = 0.3;

export const PALETTE = {
  backdrop: '#0d1410',
  hudWood: '#4a3421',
  hudWoodDark: '#332412',
  hudEdge: '#241608',
  text: '#f3e9d2',
  muted: '#c9b98a',
  grassA: '#4d7a3a',
  grassB: '#557f3e',
  grassC: '#477036',
  dirt: '#7a5a38',
  flower: '#e8a2c0',
  treeTrunk: '#5d3f24',
  treeLeaf: '#2e6b2f',
  treeLeafLight: '#3f8a3a',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  berryBush: '#2c5d2a',
  berry: '#d93a4e',
  playerCloak: '#c96a2e',
  playerHood: '#8a4a1e',
  playerSkin: '#f2c89b',
  wolf: '#7d7468',
  wolfDark: '#57503f',
  wolfEye: '#ffd34d',
  fireCore: '#ffd34d',
  fireMid: '#ff8c2e',
  fireOuter: '#e5532e',
  shelterWood: '#6b4a2a',
  shelterRoof: '#3f6b34',
  heart: '#e5534b',
  hunger: '#f2a93b',
  night: '#0a1230',
  moon: '#f4ead0',
  star: '#ffffff',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'ember-hollow.best';
