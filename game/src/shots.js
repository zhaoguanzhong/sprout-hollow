// The screenshot scenes behind ?shot=start|play|action|end. Each one plays the real rules
// forward from a fresh garden for a fixed time, steered by a simple autopilot (plant the
// in-season seed in every empty bed, water what is dry, harvest what is ripe, shoo pests by
// walking into them), so each frame is what a real game looks like and the same seed always
// gives the same frame.
import { BEDS, CROP_KEYS, CROPS, DAY_SECONDS, FIELD, STEP } from './config.js';
import { EVENT_HIT, EVENT_OVER } from './garden.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 130;
const ACTION_SECONDS = 55;
const END_LIMIT_SECONDS = 600;

/** How far ahead, in seconds, the autopilot plans: the play pilot looks ahead and keeps its
 * lives; the end pilot is careless, so the aphids catch it out. */
const HORIZON_PLAY = 1.2;
const HORIZON_END = 0.2;

function bedCentre(index) {
  const bed = BEDS[index];
  return { x: bed.x + bed.w / 2, y: bed.y + bed.h / 2 };
}

function nearestPest(state) {
  let best = null;
  let bestDist = Infinity;
  for (const pest of state.pests) {
    const dist = Math.hypot(pest.x - state.player.x, pest.y - state.player.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = pest;
    }
  }
  return best;
}

/** Pick a bed to work: a ripe one first, then a weedy one, then a dry planted one,
 * then an empty one to plant the in-season seed in. */
function pickBed(state) {
  const beds = state.beds;
  for (let index = 0; index < beds.length; index += 1) {
    if (beds[index].crop !== null && beds[index].progress >= CROPS[beds[index].crop].days) return index;
  }
  for (let index = 0; index < beds.length; index += 1) {
    if (beds[index].weed) return index;
  }
  for (let index = 0; index < beds.length; index += 1) {
    const bed = beds[index];
    if (bed.crop !== null && bed.progress < CROPS[bed.crop].days && bed.moisture < 60) return index;
  }
  for (let index = 0; index < beds.length; index += 1) {
    if (beds[index].crop === null && !beds[index].weed) return index;
  }
  return -1;
}

/** Steer toward a point, stopping short of the beds' edges. */
function steerToward(state, x, y) {
  const p = state.player;
  const dx = x - p.x;
  const dy = y - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 26) return { x: 0, y: 0 };
  return { x: dx / dist, y: dy / dist };
}

function autopilot(garden, state, careless) {
  const pest = nearestPest(state);
  if (pest !== null && !careless) return { move: steerToward(state, pest.x, pest.y), work: false };
  const bed = pickBed(state);
  if (bed < 0) return { move: { x: 0, y: 0 }, work: false };
  // Plant a mix: rotate the three crops across the beds so the garden shows every
  // crop at a different stage at once.
  if (state.beds[bed].crop === null && !state.beds[bed].weed) state.selected = bed % CROP_KEYS.length;
  const centre = bedCentre(bed);
  const dist = Math.hypot(centre.x - state.player.x, centre.y - state.player.y);
  if (dist < 240) return { move: { x: 0, y: 0 }, work: true };
  // Approach from below the bed, where the path runs.
  const approach = { x: centre.x, y: Math.min(560, centre.y + 150) };
  return { move: steerToward(state, approach.x, approach.y), work: false };
}

/** Run the garden forward for `seconds`, steering with the autopilot. */
function playForward(garden, seconds, careless) {
  const state = garden.state;
  for (let index = 0; index < seconds / STEP; index += 1) {
    const plan = autopilot(garden, state, careless);
    if (plan.work) {
      const bed = pickBed(state);
      if (bed >= 0) garden.workBed(bed);
    }
    const events = garden.step(STEP, plan.move);
    if (events & EVENT_OVER) break;
    // Buy seeds when the purse allows and the box runs low.
    if (state.coins >= 10 && state.seeds[CROP_KEYS[state.selected]] < 2) garden.buySeed();
  }
}

/** Pre-plant a lively garden for the title backdrop: beds at every stage. */
function seedTitleGarden(garden) {
  const state = garden.state;
  const plan = [
    { crop: 'carrot', progress: 1, moisture: 80 },
    { crop: 'tomato', progress: 1, moisture: 60 },
    { crop: 'pumpkin', progress: 2, moisture: 90 },
    { crop: 'carrot', progress: 0.5, moisture: 40 },
    { crop: 'tomato', progress: 2, moisture: 70 },
    { crop: 'pumpkin', progress: 3, moisture: 50 },
  ];
  for (let index = 0; index < plan.length; index += 1) {
    const bed = state.beds[index];
    bed.crop = plan[index].crop;
    bed.progress = plan[index].progress;
    bed.moisture = plan[index].moisture;
  }
  state.seeds.carrot = 5;
  state.seeds.tomato = 3;
  state.seeds.pumpkin = 2;
  state.harvested.carrot = 3;
  state.harvested.tomato = 1;
  state.coins = 38;
  state.score = 64;
}

/**
 * Set `garden` to the named scene (start, play, action or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, garden) {
  garden.reset();
  if (name === 'play' || name === 'action') {
    const seconds = name === 'action' ? ACTION_SECONDS : PLAY_SECONDS;
    playForward(garden, seconds, false);
    const over = garden.state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: garden.state.score };
  }
  if (name === 'end') {
    garden.state.pestBoost = true;
    playForward(garden, END_LIMIT_SECONDS, true);
    const over = garden.state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: garden.state.score };
  }
  seedTitleGarden(garden);
  for (let index = 0; index < START_SECONDS / STEP; index += 1) garden.step(STEP, { x: 0, y: 0 });
  return { screen: SCREEN_TITLE, best: 0 };
}
