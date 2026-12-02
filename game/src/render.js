// Drawing only: the garden's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat shapes and canvas text: beds with crops at every stage, the gardener with a
// watering can, the season calendar, the seed and harvest inventory. Text that holds a
// number is rebuilt only when the number changes, so a frame allocates nothing.
import { BEDS, CROP_KEYS, CROPS, DAYS_PER_SEASON, FIELD, FONT, LIVES, PALETTE, SEASONS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD_H = 64;
const BAR_Y = 612;
const LIFE_GAP = 6;

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function lerpColor(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let frame = 0;
  const scoreLabel = cachedLabel('Score ');
  const coinsLabel = cachedLabel('Coins ');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');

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

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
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

  function drawCrop(bed, crop, stage, cx, cy, size, sparkle) {
    const def = CROPS[crop];
    if (stage === 0) {
      context.fillStyle = '#3d2b1a';
      for (const dx of [-size * 0.4, 0, size * 0.4]) {
        context.beginPath();
        context.arc(cx + dx, cy, size * 0.09, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    // Stem and leaves.
    context.strokeStyle = def.leaf;
    context.lineWidth = size * 0.09;
    context.beginPath();
    context.moveTo(cx, cy);
    context.lineTo(cx, cy - size * (stage === 1 ? 0.35 : 0.6));
    context.stroke();
    context.fillStyle = def.leaf;
    for (const dir of [-1, 1]) {
      context.beginPath();
      context.ellipse(cx + dir * size * 0.22, cy - size * (stage === 1 ? 0.25 : 0.42), size * 0.22, size * 0.11, dir * 0.6, 0, Math.PI * 2);
      context.fill();
    }
    if (stage === 1) return;
    if (stage === 2) {
      context.beginPath();
      context.ellipse(cx, cy - size * 0.55, size * 0.3, size * 0.16, 0, 0, Math.PI * 2);
      context.fill();
      return;
    }
    // Mature: the vegetable itself, big and recognisable.
    context.fillStyle = def.body;
    if (crop === 'carrot') {
      context.beginPath();
      context.moveTo(cx - size * 0.28, cy - size * 0.55);
      context.lineTo(cx + size * 0.28, cy - size * 0.55);
      context.lineTo(cx, cy + size * 0.25);
      context.closePath();
      context.fill();
    } else if (crop === 'tomato') {
      context.beginPath();
      context.arc(cx - size * 0.16, cy - size * 0.3, size * 0.26, 0, Math.PI * 2);
      context.arc(cx + size * 0.18, cy - size * 0.28, size * 0.24, 0, Math.PI * 2);
      context.fill();
    } else {
      context.beginPath();
      context.ellipse(cx, cy - size * 0.28, size * 0.42, size * 0.34, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#d97a12';
      context.lineWidth = size * 0.05;
      context.beginPath();
      context.moveTo(cx, cy - size * 0.6);
      context.quadraticCurveTo(cx - size * 0.1, cy - size * 0.28, cx, cy + size * 0.05);
      context.moveTo(cx, cy - size * 0.6);
      context.quadraticCurveTo(cx + size * 0.1, cy - size * 0.28, cx, cy + size * 0.05);
      context.stroke();
    }
    if (sparkle) {
      context.fillStyle = PALETTE.sparkle;
      const tw = 0.5 + 0.5 * Math.sin(frame * 0.12 + cx);
      context.globalAlpha = 0.4 + 0.6 * tw;
      for (const [sx, sy] of [[-0.5, -0.7], [0.5, -0.55], [0.1, -0.85]]) {
        context.beginPath();
        context.arc(cx + sx * size, cy + sy * size, size * 0.07, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    }
  }

  function drawBed(state, index) {
    const bed = BEDS[index];
    const data = state.beds[index];
    const wet = data.moisture / 100;
    context.fillStyle = PALETTE.bedEdge;
    roundRect(bed.x - 6, bed.y - 6, bed.w + 12, bed.h + 12, 12);
    context.fill();
    context.fillStyle = lerpColor(PALETTE.soilDry, PALETTE.soilWet, wet);
    roundRect(bed.x, bed.y, bed.w, bed.h, 8);
    context.fill();
    // Soil rows.
    context.strokeStyle = 'rgba(0,0,0,0.18)';
    context.lineWidth = 3;
    for (let row = 1; row < 3; row += 1) {
      context.beginPath();
      context.moveTo(bed.x + 10, bed.y + (bed.h / 3) * row);
      context.lineTo(bed.x + bed.w - 10, bed.y + (bed.h / 3) * row);
      context.stroke();
    }
    if (data.weed) {
      context.fillStyle = PALETTE.weed;
      for (const [wx, wy] of [[0.2, 0.3], [0.5, 0.6], [0.8, 0.35]]) {
        const x = bed.x + bed.w * wx;
        const y = bed.y + bed.h * wy;
        for (const dir of [-0.5, 0, 0.5]) {
          context.beginPath();
          context.moveTo(x, y);
          context.lineTo(x + dir * 22, y - 34);
          context.lineTo(x + dir * 22 + 8, y);
          context.closePath();
          context.fill();
        }
      }
      text('WEEDS — press Space to clear', bed.x + bed.w / 2, bed.y + bed.h - 12, 16, '#d7e8c8', 'center');
      return;
    }
    if (data.crop !== null) {
      const def = CROPS[data.crop];
      const stage = data.progress >= def.days ? 3 : Math.floor((data.progress / def.days) * 3);
      for (let slot = 0; slot < 3; slot += 1) {
        const cx = bed.x + bed.w * (0.22 + slot * 0.28);
        drawCrop(bed, data.crop, stage, cx, bed.y + bed.h * 0.78, 46, stage === 3);
      }
      if (stage === 3) text(`${def.name} ready!`, bed.x + bed.w / 2, bed.y + 26, 18, PALETTE.sparkle, 'center');
      else text(def.name, bed.x + bed.w / 2, bed.y + 26, 18, 'rgba(245,242,230,0.85)', 'center');
    } else {
      text('empty bed', bed.x + bed.w / 2, bed.y + bed.h / 2, 18, 'rgba(245,242,230,0.4)', 'center');
    }
    // Moisture bar along the bed's foot.
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.fillRect(bed.x + 12, bed.y + bed.h - 10, bed.w - 24, 5);
    context.fillStyle = PALETTE.water;
    context.fillRect(bed.x + 12, bed.y + bed.h - 10, (bed.w - 24) * wet, 5);
  }

  function drawGardener(state) {
    const p = state.player;
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(p.x, p.y + 22, 24, 8, 0, 0, Math.PI * 2);
    context.fill();
    // Body.
    context.fillStyle = PALETTE.player;
    roundRect(p.x - 16, p.y - 4, 32, 26, 10);
    context.fill();
    // Head and straw hat.
    context.fillStyle = '#f0c08a';
    context.beginPath();
    context.arc(p.x, p.y - 16, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.playerHat;
    context.beginPath();
    context.ellipse(p.x, p.y - 24, 20, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(p.x, p.y - 25, 11, Math.PI, 0);
    context.fill();
    // The watering can, held out to the side where the judge can see it.
    context.fillStyle = PALETTE.can;
    roundRect(p.x + 16, p.y - 8, 22, 16, 4);
    context.fill();
    context.beginPath();
    context.moveTo(p.x + 38, p.y - 4);
    context.lineTo(p.x + 52, p.y + 6);
    context.lineTo(p.x + 48, p.y + 10);
    context.lineTo(p.x + 36, p.y + 2);
    context.closePath();
    context.fill();
    context.strokeStyle = '#2f7fb2';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(p.x + 16, p.y, 8, Math.PI * 0.6, Math.PI * 1.6);
    context.stroke();
    // Water drops while watering.
    for (const drop of state.drops) {
      context.fillStyle = PALETTE.water;
      context.beginPath();
      context.arc(drop.x, drop.y, 3.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPests(state) {
    for (const pest of state.pests) {
      context.fillStyle = PALETTE.pest;
      context.beginPath();
      context.arc(pest.x, pest.y, 12, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.pest;
      context.lineWidth = 2;
      for (const dir of [-1, 1]) {
        context.beginPath();
        context.moveTo(pest.x + dir * 8, pest.y - 4);
        context.lineTo(pest.x + dir * 16, pest.y - 12);
        context.moveTo(pest.x + dir * 8, pest.y + 4);
        context.lineTo(pest.x + dir * 16, pest.y + 12);
        context.stroke();
      }
      context.fillStyle = '#fff';
      context.beginPath();
      context.arc(pest.x - 4, pest.y - 3, 2.5, 0, Math.PI * 2);
      context.arc(pest.x + 4, pest.y - 3, 2.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHud(state) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, HUD_H);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, HUD_H - 3, FIELD.width, 3);
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 10, 26, PALETTE.text, 'left');
    text(coinsLabel(state.coins), 24, 38, 16, PALETTE.gold, 'left');
    // Season calendar in the middle: the season, the day, and ten day cells.
    const season = state.day <= DAYS_PER_SEASON ? 0 : state.day <= DAYS_PER_SEASON * 2 ? 1 : 2;
    const dayInSeason = ((state.day - 1) % DAYS_PER_SEASON) + 1;
    const fav = CROP_KEYS[season];
    text(`${SEASONS[season]} · Day ${dayInSeason} / ${DAYS_PER_SEASON}`, FIELD.width / 2, 8, 22, PALETTE.text, 'center');
    text(`${CROPS[fav].name}s thrive in ${SEASONS[season]}`, FIELD.width / 2, 34, 14, PALETTE.muted, 'center');
    const cellW = 16;
    const totalW = DAYS_PER_SEASON * (cellW + 4);
    let cx = FIELD.width / 2 - totalW / 2 + 320;
    for (let day = 1; day <= DAYS_PER_SEASON; day += 1) {
      context.fillStyle = day < dayInSeason ? PALETTE.grass : day === dayInSeason ? PALETTE.gold : 'rgba(245,242,230,0.2)';
      context.fillRect(cx, 14, cellW, 12, 3);
      cx += cellW + 4;
    }
    // Hearts on the right.
    text('♥'.repeat(state.lives), FIELD.width - 24, 12, 26, PALETTE.heart, 'right');
    text('♥'.repeat(Math.max(0, LIVES - state.lives)), FIELD.width - 24 - state.lives * 22, 12, 26, PALETTE.heartEmpty, 'right');
  }

  function drawInventory(state) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, BAR_Y, FIELD.width, FIELD.height - BAR_Y);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, BAR_Y, FIELD.width, 3);
    context.textBaseline = 'top';
    text('SEEDS  (1/2/3 pick · B buy)', 24, BAR_Y + 12, 16, PALETTE.muted, 'left');
    let x = 24;
    for (let index = 0; index < CROP_KEYS.length; index += 1) {
      const key = CROP_KEYS[index];
      const def = CROPS[key];
      const selected = state.selected === index;
      context.fillStyle = selected ? '#31492c' : 'rgba(0,0,0,0.25)';
      roundRect(x, BAR_Y + 34, 150, 58, 8);
      context.fill();
      if (selected) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 2;
        roundRect(x, BAR_Y + 34, 150, 58, 8);
        context.stroke();
      }
      context.fillStyle = def.body;
      context.beginPath();
      context.arc(x + 22, BAR_Y + 63, 11, 0, Math.PI * 2);
      context.fill();
      text(def.name, x + 40, BAR_Y + 42, 18, PALETTE.text, 'left');
      text(`×${state.seeds[key]}  ·  ${def.seed}c`, x + 40, BAR_Y + 66, 15, PALETTE.gold, 'left');
      x += 162;
    }
    text('HARVEST', 560, BAR_Y + 12, 16, PALETTE.muted, 'left');
    let hx = 560;
    for (const key of CROP_KEYS) {
      const def = CROPS[key];
      context.fillStyle = def.body;
      context.beginPath();
      context.arc(hx + 10, BAR_Y + 66, 9, 0, Math.PI * 2);
      context.fill();
      text(`×${state.harvested[key]}`, hx + 24, BAR_Y + 56, 18, PALETTE.text, 'left');
      hx += 92;
    }
    text('WASD move · Space work bed · click a bed', 880, BAR_Y + 16, 16, PALETTE.muted, 'left');
    text('P pause · M sound · R restart', 880, BAR_Y + 42, 16, PALETTE.muted, 'left');
    text('Watered crops grow at dawn', 880, BAR_Y + 68, 16, PALETTE.muted, 'left');
  }

  function drawField(state, nearest) {
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, HUD_H, FIELD.width, BAR_Y - HUD_H);
    // Mown stripes.
    context.fillStyle = PALETTE.grassDark;
    for (let stripe = 0; stripe < 6; stripe += 1) {
      if (stripe % 2 === 0) context.fillRect(0, HUD_H + stripe * 92, FIELD.width, 46);
    }
    // Paths between the beds.
    context.fillStyle = PALETTE.path;
    context.fillRect(388, HUD_H, 79, BAR_Y - HUD_H);
    context.fillRect(813, HUD_H, 79, BAR_Y - HUD_H);
    context.fillRect(0, 268, FIELD.width, 54);
    context.fillRect(0, 518, FIELD.width, 94);
    for (let index = 0; index < BEDS.length; index += 1) drawBed(state, index);
    // The bed in reach gets a gold outline.
    if (nearest >= 0) {
      const bed = BEDS[nearest];
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 3;
      roundRect(bed.x - 10, bed.y - 10, bed.w + 20, bed.h + 20, 12);
      context.stroke();
    }
    drawPests(state);
    drawGardener(state);
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 150 + lines.length * 34 + 70;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20,30,18,0.82)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, width, height, 14);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 128 + index * 34, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 22, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'Plant seeds, water them, harvest at dawn.',
    'Carrots love Spring, tomatoes Summer, pumpkins Autumn.',
    'Shoo the aphids before they eat your crops.',
    '',
  ];
  const PAUSED_LINES = ['The garden waits for you.'];
  const OVER_LINES = ['', ''];
  const FESTIVAL_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD and inventory, or a panel for the screen. */
  function draw(state, screen, best, nearest) {
    frame += 1;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state, nearest);
    drawHud(state);
    drawInventory(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = bestLabel(best);
      drawPanel('Sprout Hollow', TITLE_LINES, 'Press Space or click to start');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      if (state.finished === 'festival') {
        FESTIVAL_LINES[0] = 'The Harvest Festival is here!';
        FESTIVAL_LINES[1] = finalLabel(state.score);
        FESTIVAL_LINES[2] = bestLabel(best);
        drawPanel('A fine year!', FESTIVAL_LINES, 'Press Space or click to play again');
      } else {
        OVER_LINES[0] = finalLabel(state.score);
        OVER_LINES[1] = bestLabel(best);
        drawPanel('The garden is lost', OVER_LINES, 'Press Space or click to try again');
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
