// The garden's rules and state, with no drawing and no browser in it: beds, crops, moisture,
// weeds, pests, days and seasons, seeds, coins, score and lives. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react without the garden
// knowing about screens or sound. Nothing here allocates after createGarden returns.
import { BEDS, CROP_KEYS, CROPS, DAY_SECONDS, DAYS_PER_SEASON, FIELD, LIVES, MOISTURE, PEST, PLAYER, SEASONS, WEED } from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_PEST = 8;
export const EVENT_HIT = 16;
export const EVENT_DAY = 32;
export const EVENT_OVER = 64;
export const EVENT_CLEAR = 128;
export const EVENT_BUY = 256;
export const EVENT_NOSEED = 512;
export const EVENT_NOMONEY = 1024;

/** How far, in pixels, the gardener can reach to work a bed. */
const REACH = 280;

function bedCentre(bed) {
  return { x: bed.x + bed.w / 2, y: bed.y + bed.h / 2 };
}

function bedAt(x, y) {
  for (let index = 0; index < BEDS.length; index += 1) {
    const bed = BEDS[index];
    if (x >= bed.x && x < bed.x + bed.w && y >= bed.y && y < bed.y + bed.h) return index;
  }
  return -1;
}

export function createGarden(random) {
  const player = { x: FIELD.width / 2, y: 560 };
  const beds = BEDS.map(() => ({ crop: null, progress: 0, moisture: 0, weed: false }));
  const seeds = { carrot: 4, tomato: 2, pumpkin: 1 };
  const harvested = { carrot: 0, tomato: 0, pumpkin: 0 };
  const pests = [];
  const drops = [];
  const state = {
    player, beds, seeds, harvested, pests, drops,
    coins: 0, score: 0, lives: LIVES, day: 1,
    dayTimer: 0, selected: 0, finished: null, pestTimer: PEST.firstSpawn, weedTimer: WEED.first,
    pestBoost: false,
  };

  function season() {
    return Math.min(SEASONS.length - 1, Math.floor((state.day - 1) / DAYS_PER_SEASON));
  }
  function dayInSeason() {
    return ((state.day - 1) % DAYS_PER_SEASON) + 1;
  }
  function cropDef(key) {
    return CROPS[key];
  }
  function isMature(bed) {
    return bed.crop !== null && bed.progress >= cropDef(bed.crop).days;
  }
  function nearestBed() {
    let best = -1;
    let bestDist = REACH;
    for (let index = 0; index < BEDS.length; index += 1) {
      const centre = bedCentre(BEDS[index]);
      const dist = Math.hypot(centre.x - player.x, centre.y - player.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = index;
      }
    }
    return best;
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = 560;
    for (const bed of beds) {
      bed.crop = null;
      bed.progress = 0;
      bed.moisture = 0;
      bed.weed = false;
    }
    seeds.carrot = 4;
    seeds.tomato = 2;
    seeds.pumpkin = 1;
    harvested.carrot = 0;
    harvested.tomato = 0;
    harvested.pumpkin = 0;
    pests.length = 0;
    drops.length = 0;
    state.coins = 0;
    state.score = 0;
    state.lives = LIVES;
    state.day = 1;
    state.dayTimer = 0;
    state.selected = 0;
    state.finished = null;
    state.pestTimer = PEST.firstSpawn;
    state.weedTimer = WEED.first;
    state.pestBoost = false;
  }

  /** The context action on one bed: clear a weed, plant, water or harvest. */
  function workBed(index) {
    if (index < 0) return 0;
    const bed = beds[index];
    if (bed.weed) {
      bed.weed = false;
      return EVENT_CLEAR;
    }
    if (bed.crop === null) {
      const key = CROP_KEYS[state.selected];
      if (seeds[key] <= 0) return EVENT_NOSEED;
      seeds[key] -= 1;
      bed.crop = key;
      bed.progress = 0;
      bed.moisture = 0;
      return EVENT_PLANT;
    }
    if (isMature(bed)) {
      const value = cropDef(bed.crop).sell;
      harvested[bed.crop] += 1;
      state.coins += value;
      state.score += value;
      bed.crop = null;
      bed.progress = 0;
      return EVENT_HARVEST;
    }
    if (bed.moisture >= MOISTURE.max) return 0;
    bed.moisture = Math.min(MOISTURE.max, bed.moisture + MOISTURE.water);
    const centre = bedCentre(BEDS[index]);
    for (let drop = 0; drop < 10; drop += 1) {
      drops.push({
        x: centre.x + (random() - 0.5) * BEDS[index].w * 0.7,
        y: centre.y - 60 - random() * 30,
        vy: 260 + random() * 120,
        life: 0.5 + random() * 0.3,
      });
    }
    return EVENT_WATER;
  }

  function workNearest() {
    return workBed(nearestBed());
  }

  /** Work the bed (or pest) under a clicked point in logical coordinates. */
  function workAt(x, y) {
    for (let index = 0; index < pests.length; index += 1) {
      const pest = pests[index];
      if (Math.hypot(pest.x - x, pest.y - y) < 34) {
        pests.splice(index, 1);
        return EVENT_PEST;
      }
    }
    return workBed(bedAt(x, y));
  }

  function buySeed() {
    const key = CROP_KEYS[state.selected];
    const price = cropDef(key).seed;
    if (state.coins < price) return EVENT_NOMONEY;
    state.coins -= price;
    seeds[key] += 1;
    return EVENT_BUY;
  }

  function spawnPest() {
    if (pests.length >= 3) return;
    // Aphids hunt ripe crops first: a bed with a mature crop is the tastiest target.
    let target = -1;
    for (let index = 0; index < BEDS.length; index += 1) {
      if (isMature(beds[index])) {
        target = index;
        break;
      }
    }
    if (target < 0) {
      for (let tries = 0; tries < 6; tries += 1) {
        const index = Math.floor(random() * BEDS.length);
        if (beds[index].crop !== null) {
          target = index;
          break;
        }
      }
    }
    if (target < 0) return;
    const edge = Math.floor(random() * 4);
    const x = edge === 0 ? 20 : edge === 1 ? FIELD.width - 20 : random() * FIELD.width;
    const y = edge === 2 ? 70 : edge === 3 ? 600 : random() * 530 + 70;
    pests.push({ x, y, target, eat: 0 });
  }

  function spawnWeed() {
    const empty = [];
    for (let index = 0; index < BEDS.length; index += 1) {
      if (beds[index].crop === null && !beds[index].weed) empty.push(index);
    }
    if (empty.length === 0) return;
    beds[empty[Math.floor(random() * empty.length)]].weed = true;
  }

  function endDay() {
    let events = EVENT_DAY;
    state.day += 1;
    state.dayTimer = 0;
    for (const bed of beds) {
      if (bed.crop === null) continue;
      if (bed.moisture > 0) {
        const def = cropDef(bed.crop);
        bed.progress = Math.min(def.days, bed.progress + (def.season === season() ? 1 : 0.5));
      }
      bed.moisture = Math.max(0, bed.moisture - MOISTURE.dailyUse);
    }
    // The seed box gifts one seed every morning.
    const gift = CROP_KEYS[Math.floor(random() * CROP_KEYS.length)];
    seeds[gift] += 1;
    if (state.day > DAYS_PER_SEASON * SEASONS.length) {
      state.finished = 'festival';
      events |= EVENT_OVER;
    }
    return events;
  }

  function movePlayer(dt, mx, my) {
    if (mx === 0 && my === 0) return;
    const length = Math.hypot(mx, my);
    const nx = mx / length;
    const ny = my / length;
    const r = PLAYER.radius;
    // Move one axis at a time so a bed blocks only the axis it stands in.
    const nextX = Math.min(FIELD.width - r, Math.max(r, player.x + nx * PLAYER.speed * dt));
    let blocked = false;
    for (const bed of BEDS) {
      if (nextX + r > bed.x + 16 && nextX - r < bed.x + bed.w - 16 && player.y + r > bed.y + 16 && player.y - r < bed.y + bed.h - 16) {
        blocked = true;
        break;
      }
    }
    if (!blocked) player.x = nextX;
    const nextY = Math.min(600 - r, Math.max(64 + r, player.y + ny * PLAYER.speed * dt));
    blocked = false;
    for (const bed of BEDS) {
      if (player.x + r > bed.x + 16 && player.x - r < bed.x + bed.w - 16 && nextY + r > bed.y + 16 && nextY - r < bed.y + bed.h - 16) {
        blocked = true;
        break;
      }
    }
    if (!blocked) player.y = nextY;
  }

  /**
   * One fixed step. `move` is {x, y} steering (-1, 0 or 1 each way). Returns event flags.
   */
  function step(dt, move) {
    let events = 0;
    movePlayer(dt, move.x, move.y);

    state.dayTimer += dt;
    if (state.dayTimer >= DAY_SECONDS) events |= endDay();

    state.pestTimer -= dt;
    if (state.pestTimer <= 0) {
      spawnPest();
      state.pestTimer = state.pestBoost
        ? 12 + random() * 6
        : PEST.spawnInterval + random() * PEST.spawnIntervalJitter;
    }
    state.weedTimer -= dt;
    if (state.weedTimer <= 0) {
      spawnWeed();
      state.weedTimer = WEED.interval + random() * WEED.intervalJitter;
    }

    for (let index = pests.length - 1; index >= 0; index -= 1) {
      const pest = pests[index];
      const centre = bedCentre(BEDS[pest.target]);
      const dx = centre.x - pest.x;
      const dy = centre.y - pest.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 30) {
        pest.eat += dt;
        if (pest.eat > 0.8) {
          const bed = beds[pest.target];
          const wasMature = isMature(bed);
          bed.crop = null;
          bed.progress = 0;
          bed.moisture = 0;
          pests.splice(index, 1);
          if (wasMature) {
            state.lives -= 1;
            events |= EVENT_HIT;
            if (state.lives <= 0) {
              state.finished = 'over';
              events |= EVENT_OVER;
            }
          }
        }
        continue;
      }
      pest.x += (dx / dist) * PEST.speed * dt;
      pest.y += (dy / dist) * PEST.speed * dt;
      // The gardener shooes a pest by walking into it.
      if (Math.hypot(pest.x - player.x, pest.y - player.y) < PLAYER.radius + 16) {
        pests.splice(index, 1);
        events |= EVENT_PEST;
      }
    }

    for (let index = drops.length - 1; index >= 0; index -= 1) {
      const drop = drops[index];
      drop.y += drop.vy * dt;
      drop.life -= dt;
      if (drop.life <= 0) drops.splice(index, 1);
    }
    return events;
  }

  reset();
  return { state, reset, step, workBed, workNearest, workAt, buySeed, nearestBed, isMature, season, dayInSeason };
}
