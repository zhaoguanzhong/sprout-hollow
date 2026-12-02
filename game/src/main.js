// Boot and the one loop: input is read every frame, the garden advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is there.
// The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the garden's random pattern. ?shot=start|play|action|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, FIELD, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_BUY, EVENT_CLEAR, EVENT_DAY, EVENT_HARVEST, EVENT_HIT, EVENT_OVER, EVENT_PEST,
  EVENT_PLANT, EVENT_WATER, createGarden,
} from './garden.js';
import { ACTION_BUY, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const garden = createGarden(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

/** Convert a click in canvas CSS pixels to logical playfield coordinates. */
function toLogical(point) {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  const ox = (window.innerWidth - FIELD.width * scale) / 2;
  const oy = (window.innerHeight - FIELD.height * scale) / 2;
  return { x: (point.x - ox) / scale, y: (point.y - oy) / scale };
}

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
  const scene = stageShot(name, garden);
  let painted = 0;
  function paint() {
    renderer.draw(garden.state, scene.screen, scene.best, garden.nearestBed());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // The title screen shows a lively garden behind its panel.
  stageShot('start', garden);

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    garden.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. ${LIVES} lives. Plant, water, harvest.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (garden.state.score > best) {
      best = garden.state.score;
      saveBest(best);
    }
    audio.over();
    announce(garden.state.finished === 'festival'
      ? `Harvest festival! Final score ${garden.state.score}. Best ${best}.`
      : `Game over. Score ${garden.state.score}. Best ${best}.`);
  }

  function playSound(events) {
    if (events & EVENT_PLANT) audio.plant();
    if (events & EVENT_WATER) audio.water();
    if (events & EVENT_HARVEST) {
      audio.harvest();
      audio.coin();
    }
    if (events & EVENT_PEST) audio.pest();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_DAY) audio.day();
    if (events & EVENT_CLEAR) audio.plant();
    if (events & EVENT_BUY) audio.coin();
  }

  function handleActions() {
    const actions = input.takeActions();
    const picked = input.takeSeedPick();
    if (picked >= 0) garden.state.selected = picked;
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_OVER || screen === SCREEN_TITLE)) startGame();
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        return;
      }
      if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
        return;
      }
      const click = input.takeClick();
      let events = 0;
      if (click !== null) {
        const point = toLogical(click);
        events = garden.workAt(point.x, point.y);
      } else {
        events = garden.workNearest();
      }
      playSound(events);
      if (events & EVENT_OVER) endGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_BUY && screen === SCREEN_PLAY) {
      const events = garden.buySeed();
      playSound(events);
      if (events === 0) announce('Not enough coins for that seed.');
    }
  }

  function step() {
    const move = input.move();
    const events = garden.step(STEP, move);
    playSound(events);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) announce(garden.state.lives === 1 ? 'An aphid ate a ripe crop. 1 life left.' : `An aphid ate a ripe crop. ${garden.state.lives} lives left.`);
    else if (events & EVENT_DAY) announce(`Day ${garden.state.day}. ${garden.state.finished === null ? 'A new dawn.' : ''}`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(garden.state, screen, best, screen === SCREEN_PLAY ? garden.nearestBed() : -1);
  }

  // Leaving the tab pauses a running game rather than letting aphids eat unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sprout Hollow. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
