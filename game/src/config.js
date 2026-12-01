// WILDLIGHT — every tuning number and colour in one place.
// Top-down survival on a fixed 1280x720 vale. One in-game day is DAY_SECONDS
// of daylight plus NIGHT_SECONDS of darkness; wolves come out at night and
// grow more numerous each night. Survive to the dawn of day 6 to win.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const DAY_SECONDS = 75;
export const NIGHT_SECONDS = 45;
export const DAY_LENGTH = DAY_SECONDS + NIGHT_SECONDS;
export const WIN_DAY = 6; // dawn of this day = victory

export const PLAYER = {
  radius: 16,
  speed: 210,
  maxHp: 100,
  maxHunger: 100,
  hungerDrainDay: 0.55, // hunger per second
  hungerDrainNight: 0.85,
  starveDps: 3,
  regenPerSec: 2.5, // near a lit campfire while fed
  attackRange: 62,
  attackArc: 1.1, // radians, half-angle
  attackCooldown: 0.5,
  baseDamage: 12,
  spearDamage: 26,
};

export const RESOURCES = {
  trees: 11,
  rocks: 7,
  bushes: 9,
  treeWood: 2, // wood per chop
  treeChops: 5, // chops before a tree falls
  rockStone: 1,
  rockChops: 4,
  bushBerries: 2,
  bushRegrowDay: 1, // days until a picked bush fruits again
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, label: 'Campfire' },
  wall: { wood: 4, stone: 0, label: 'Palisade' },
  spear: { wood: 3, stone: 2, label: 'Stone Spear' },
};
export const WALL_HP = 45;
export const CAMPFIRE_LIGHT = 190; // light radius at night
export const CAMPFIRE_SCARE = 150; // wolves keep this far from a lit fire

export const FOOD = {
  berryHunger: 14,
  rawHunger: 8,
  rawHp: -4,
  cookedHunger: 38,
  cookedHp: 6,
};

export const WOLF = {
  radius: 15,
  hp: 30,
  hpPerNight: 8,
  speed: 118,
  speedPerNight: 9,
  damage: 9,
  damagePerNight: 1,
  attackRange: 34,
  attackCooldown: 0.9,
  meatDrop: 2,
  spawnPerNight: 1, // wolves on night N = 1 + N (capped)
  maxWolves: 9,
};

export const SCORE = { perDay: 100, perKill: 15, perGather: 2, perBuild: 25 };

export const PALETTE = {
  backdrop: '#0b0f14',
  grassA: '#3f6b34',
  grassB: '#375e2d',
  dirt: '#6b5136',
  tree: '#2c5a26',
  treeTrunk: '#5a3d24',
  rock: '#8d9299',
  rockDark: '#6e737a',
  bush: '#2f7a33',
  berry: '#d94f6b',
  player: '#f2b544',
  playerDark: '#b97f22',
  wolf: '#5d6673',
  wolfEye: '#ff5d47',
  fire: '#ff9a2e',
  fireCore: '#ffd23e',
  wall: '#7a5a34',
  text: '#f2ede0',
  muted: '#b9b2a0',
  panel: 'rgba(12, 16, 20, 0.88)',
  barBg: 'rgba(0,0,0,0.55)',
  hp: '#e5534b',
  hunger: '#f2a541',
  night: 'rgba(6, 10, 26, 0.62)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'wildlight.best';
export const BEST_DAYS_KEY = 'wildlight.bestDays';
