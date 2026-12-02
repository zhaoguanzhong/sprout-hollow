// Sprout Hollow: every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds of play in one garden day. */
export const DAY_SECONDS = 24;

/** Days in a season; three seasons make a year (Spring, Summer, Autumn). */
export const DAYS_PER_SEASON = 10;
export const SEASONS = ['Spring', 'Summer', 'Autumn'];

export const LIVES = 3;

/** The six beds: three columns, two rows. */
export const BEDS = [
  { x: 50, y: 80, w: 330, h: 180 },
  { x: 475, y: 80, w: 330, h: 180 },
  { x: 900, y: 80, w: 330, h: 180 },
  { x: 50, y: 330, w: 330, h: 180 },
  { x: 475, y: 330, w: 330, h: 180 },
  { x: 900, y: 330, w: 330, h: 180 },
];

/** Crops: how many watered days to mature, seed price, sale price, favourite season. */
export const CROPS = {
  carrot: { name: 'Carrot', days: 1, seed: 2, sell: 10, season: 0, body: '#e8712a', leaf: '#3f9e4d' },
  tomato: { name: 'Tomato', days: 2, seed: 5, sell: 25, season: 1, body: '#e23b3b', leaf: '#2f7d3a' },
  pumpkin: { name: 'Pumpkin', days: 3, seed: 10, sell: 50, season: 2, body: '#f08c1e', leaf: '#4c8a3f' },
};
export const CROP_KEYS = ['carrot', 'tomato', 'pumpkin'];

/** Moisture: watering adds this much; a day drinks this much; crops grow while it is above 0. */
export const MOISTURE = { water: 70, dailyUse: 35, max: 100 };

/** Pests: aphids that wander to a bed and eat what grows there. */
export const PEST = {
  speed: 55,
  spawnInterval: 9,
  spawnIntervalJitter: 5,
  firstSpawn: 14,
};

/** Weeds: sprout on empty beds; clear them before planting. */
export const WEED = { interval: 16, intervalJitter: 8, first: 20 };

export const PLAYER = { radius: 20, speed: 300 };

export const PALETTE = {
  backdrop: '#1d2b1a',
  grass: '#5d9b4a',
  grassDark: '#4c8340',
  path: '#c9a86a',
  soilDry: '#8a5a33',
  soilWet: '#5f3d20',
  bedEdge: '#6e4525',
  weed: '#2e7d32',
  pest: '#3b2f2f',
  player: '#f2c94c',
  playerHat: '#2f6fb2',
  can: '#4fc3f7',
  panel: '#24361f',
  panelEdge: '#3a5a34',
  text: '#f5f2e6',
  muted: '#b9c4a8',
  gold: '#f2c94c',
  heart: '#e5534b',
  heartEmpty: '#5a3a34',
  water: '#5db9e8',
  sparkle: '#fff3a0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sprout-hollow.best';
