// render.js — every pixel of the game is drawn here, in code: the cottage at
// dusk, the sea and the lighthouse through the window, Mira herself, the
// inventory strip and the dialogue panel. Nothing is an image file. The scene
// is deterministic (seeded speckles and stars) so the same state always paints
// the same frame; only the animated touches (flame, beam, pendulum, shimmer)
// move with time.

import { mulberry32 } from './rng.js';
import {
  PHASE_TITLE, PHASE_ENDING,
  FLOOR_Y, HOTSPOT_CHEST, HOTSPOT_LANTERN, HOTSPOT_CLOCK, HOTSPOT_WINDOW,
  HOTSPOT_MIRA, hotspotRect, HOTSPOT_LABEL, hotspotVerb,
  itemName, itemBlurb, itemTag, elapsedSeconds,
} from './world.js';

export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const SCENE_H = 540;

const rng = mulberry32(20261206);
const STARS = [];
for (let i = 0; i < 46; i += 1) {
  STARS.push({ x: 880 + rng() * 310, y: 60 + rng() * 180, r: 0.6 + rng() * 1.4, tw: rng() * 6.28 });
}
const SPECKLES = [];
for (let i = 0; i < 130; i += 1) {
  SPECKLES.push({ x: rng() * 1280, y: rng() * 540, r: 0.5 + rng() * 1.6, a: 0.04 + rng() * 0.08 });
}
const PLANKS = [];
for (let i = 0; i < 9; i += 1) PLANKS.push({ y: 470 + i * 8, tone: rng() });

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/* ---------------- the world outside the window ---------------- */

function drawSkyAndSea(ctx, world, timeMs, wx, wy, ww, wh) {
  const dawn = world.dawn;
  const top = dawn === 2 ? '#f7b267' : dawn === 1 ? '#3a2f5e' : '#1c2340';
  const mid = dawn === 2 ? '#e88ca0' : dawn === 1 ? '#54406e' : '#2c3358';
  const horizon = dawn === 2 ? '#f9d976' : dawn === 1 ? '#8a5a6e' : '#3d4a6e';
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh * 0.62);
  sky.addColorStop(0, top);
  sky.addColorStop(0.7, mid);
  sky.addColorStop(1, horizon);
  ctx.fillStyle = sky;
  ctx.fillRect(wx, wy, ww, wh * 0.62);

  if (dawn < 2) {
    for (const s of STARS) {
      const a = dawn === 1 ? 0.35 : 0.75;
      ctx.globalAlpha = a * (0.6 + 0.4 * Math.sin(timeMs / 700 + s.tw));
      ctx.fillStyle = '#ffeecf';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Moon, low over the water.
    ctx.fillStyle = '#f4ead0';
    ctx.beginPath();
    ctx.arc(wx + ww - 52, wy + 52, 22, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = 'rgba(210, 195, 160, 0.5)';
    ctx.beginPath();
    ctx.arc(wx + ww - 60, wy + 46, 5, 0, 6.29);
    ctx.arc(wx + ww - 44, wy + 60, 4, 0, 6.29);
    ctx.fill();
  }

  // Sea.
  const seaTop = wy + wh * 0.62;
  const sea = ctx.createLinearGradient(0, seaTop, 0, wy + wh);
  sea.addColorStop(0, dawn === 2 ? '#e89a6a' : '#26365c');
  sea.addColorStop(1, dawn === 2 ? '#7a5a78' : '#141d33');
  ctx.fillStyle = sea;
  ctx.fillRect(wx, seaTop, ww, wh - wh * 0.62);
  ctx.strokeStyle = dawn === 2 ? 'rgba(255, 230, 180, 0.55)' : 'rgba(180, 200, 240, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i += 1) {
    const y = seaTop + 14 + i * 16;
    ctx.beginPath();
    for (let x = wx + 6; x <= wx + ww - 6; x += 14) {
      const yy = y + Math.sin(x / 34 + i * 1.7 + timeMs / 1400) * 2.5;
      if (x === wx + 6) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  if (dawn === 2) {
    // Sunrise path on the water.
    ctx.fillStyle = 'rgba(255, 214, 130, 0.35)';
    ctx.beginPath();
    ctx.moveTo(wx + ww * 0.42, seaTop + 4);
    ctx.lineTo(wx + ww * 0.58, seaTop + 4);
    ctx.lineTo(wx + ww * 0.72, wy + wh - 4);
    ctx.lineTo(wx + ww * 0.28, wy + wh - 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffdf9e';
    ctx.beginPath();
    ctx.arc(wx + ww * 0.5, seaTop + 6, 20, 0, 6.29);
    ctx.fill();
  }
}

function drawLighthouse(ctx, world, timeMs, wx, wy, ww, wh) {
  // Rock and tower, seen through the window (window-local geometry).
  const baseY = wy + wh - 6;
  const rockX = wx + ww * 0.62;
  ctx.fillStyle = '#10182b';
  ctx.beginPath();
  ctx.moveTo(rockX - 52, baseY);
  ctx.quadraticCurveTo(rockX - 40, baseY - 42, rockX - 8, baseY - 46);
  ctx.quadraticCurveTo(rockX + 34, baseY - 50, rockX + 52, baseY);
  ctx.closePath();
  ctx.fill();

  const tx = rockX - 13;
  const towerH = 148;
  const ty = baseY - 46 - towerH;
  ctx.fillStyle = '#1a2438';
  ctx.beginPath();
  ctx.moveTo(tx, baseY - 46);
  ctx.lineTo(tx + 4, ty + 26);
  ctx.lineTo(tx + 22, ty + 26);
  ctx.lineTo(tx + 26, baseY - 46);
  ctx.closePath();
  ctx.fill();
  // Faint pale bands, the tower's paint catching the moon.
  ctx.fillStyle = 'rgba(220, 225, 240, 0.16)';
  ctx.fillRect(tx + 2, ty + 62, 22, 14);
  ctx.fillRect(tx + 1, ty + 108, 24, 12);

  // Lamp room.
  const lampX = tx + 13;
  const lampY = ty + 12;
  if (world.flags.lanternLit || world.dawn === 2) {
    const glow = ctx.createRadialGradient(lampX, lampY, 2, lampX, lampY, 60);
    glow.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
    glow.addColorStop(1, 'rgba(255, 214, 130, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lampX, lampY, 60, 0, 6.29);
    ctx.fill();
    // The sweeping beam.
    const angle = -0.5 + 0.55 * Math.sin(timeMs / 2600);
    ctx.save();
    ctx.translate(lampX, lampY);
    ctx.rotate(angle);
    const beam = ctx.createLinearGradient(0, 0, 260, 0);
    beam.addColorStop(0, 'rgba(255, 226, 150, 0.5)');
    beam.addColorStop(1, 'rgba(255, 226, 150, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(260, -26);
    ctx.lineTo(260, 26);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffe9a8';
  } else {
    ctx.fillStyle = '#0b1220';
  }
  ctx.fillRect(lampX - 10, lampY - 12, 20, 24);
  ctx.fillStyle = '#232f45';
  ctx.beginPath();
  ctx.moveTo(lampX - 13, lampY - 12);
  ctx.lineTo(lampX, lampY - 22);
  ctx.lineTo(lampX + 13, lampY - 12);
  ctx.closePath();
  ctx.fill();

  if (world.dawn === 2) {
    // The Kestrel, safe at last, on the horizon.
    const sx = wx + ww * 0.2;
    const sy = wy + wh * 0.74;
    ctx.fillStyle = '#1c2438';
    ctx.beginPath();
    ctx.moveTo(sx - 26, sy);
    ctx.lineTo(sx + 26, sy);
    ctx.lineTo(sx + 18, sy + 10);
    ctx.lineTo(sx - 18, sy + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f3e2c0';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 26);
    ctx.lineTo(sx, sy);
    ctx.lineTo(sx + 18, sy - 4);
    ctx.closePath();
    ctx.fill();
  }
}

/* ---------------- the cottage interior ---------------- */

function drawWallAndFloor(ctx) {
  const wall = ctx.createLinearGradient(0, 0, 0, 470);
  wall.addColorStop(0, '#c08d54');
  wall.addColorStop(0.6, '#a9763f');
  wall.addColorStop(1, '#8a5a30');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 1280, 470);

  // Warm lamplight wash from the hanging lamp.
  const wash = ctx.createRadialGradient(640, 90, 20, 640, 200, 560);
  wash.addColorStop(0, 'rgba(255, 214, 140, 0.22)');
  wash.addColorStop(1, 'rgba(255, 214, 140, 0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, 1280, 470);

  // Timber beams.
  ctx.fillStyle = '#4a2f1c';
  ctx.fillRect(0, 0, 1280, 14);
  ctx.fillRect(0, 452, 1280, 18);
  ctx.fillRect(300, 0, 16, 470);
  ctx.fillRect(830, 0, 16, 470);

  // Floor planks.
  for (const p of PLANKS) {
    ctx.fillStyle = p.tone > 0.5 ? '#6b4a2b' : '#5f4126';
    ctx.fillRect(0, p.y, 1280, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, p.y + 7, 1280, 1);
  }
  ctx.fillStyle = '#54371f';
  ctx.fillRect(0, 462, 1280, 78);
  for (let x = 60; x < 1280; x += 170) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x, 470, 2, 70);
  }

  // Speckled age on the plaster.
  for (const s of SPECKLES) {
    ctx.globalAlpha = s.a;
    ctx.fillStyle = '#3d2412';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Rug, woven red and cream.
  ctx.fillStyle = '#7e2f26';
  ctx.beginPath();
  ctx.ellipse(640, 512, 300, 26, 0, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#d9b380';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(640, 512, 262, 19, 0, 0, 6.29);
  ctx.stroke();
  ctx.strokeStyle = '#d9b380';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(640, 512, 150, 11, 0, 0, 6.29);
  ctx.stroke();
  ctx.fillStyle = '#d9b380';
  for (let i = 0; i < 7; i += 1) {
    ctx.beginPath();
    ctx.arc(430 + i * 70, 512, 4, 0, 6.29);
    ctx.fill();
  }
}

function drawClock(ctx, world, timeMs) {
  const cx = 200;
  const cy = 150;
  ctx.fillStyle = '#3d2412';
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#f3e5c3';
  ctx.beginPath();
  ctx.arc(cx, cy, 54, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#2b1d12';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * 6.283;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * 46, cy - Math.cos(a) * 46);
    ctx.lineTo(cx + Math.sin(a) * 52, cy - Math.cos(a) * 52);
    ctx.stroke();
  }
  // Half past two.
  ctx.strokeStyle = '#2b1d12';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + 26, cy + 12);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx, cy + 38);
  ctx.stroke();
  ctx.fillStyle = '#2b1d12';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, 6.29);
  ctx.fill();
  // Pendulum case and swinging bob.
  ctx.fillStyle = '#4a2f1c';
  roundRect(ctx, cx - 34, cy + 58, 68, 62, 6);
  ctx.fill();
  const swing = Math.sin(timeMs / 900) * 0.22;
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 60);
  ctx.lineTo(cx + Math.sin(swing) * 34, cy + 96);
  ctx.stroke();
  ctx.fillStyle = '#c9a227';
  ctx.beginPath();
  ctx.arc(cx + Math.sin(swing) * 34, cy + 98, 9, 0, 6.29);
  ctx.fill();
}

function drawPicture(ctx) {
  ctx.fillStyle = '#3d2412';
  roundRect(ctx, 336, 116, 118, 96, 4);
  ctx.fill();
  ctx.fillStyle = '#7fa3b8';
  ctx.fillRect(344, 124, 102, 80);
  ctx.fillStyle = '#e8d9a0';
  ctx.beginPath();
  ctx.arc(418, 142, 10, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#2c4a5e';
  ctx.fillRect(344, 168, 102, 36);
  ctx.fillStyle = '#1c2f3d';
  ctx.beginPath();
  ctx.moveTo(360, 204);
  ctx.lineTo(386, 168);
  ctx.lineTo(404, 204);
  ctx.closePath();
  ctx.fill();
}

function drawHangingLamp(ctx, world, timeMs) {
  ctx.strokeStyle = '#2b1d12';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(640, 0);
  ctx.lineTo(640, 58);
  ctx.stroke();
  const lit = world.flags.lanternLit;
  const glow = ctx.createRadialGradient(640, 96, 4, 640, 96, 130);
  glow.addColorStop(0, lit ? 'rgba(255, 220, 150, 0.5)' : 'rgba(255, 200, 120, 0.28)');
  glow.addColorStop(1, 'rgba(255, 220, 150, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(640, 96, 130, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#8a6a2f';
  ctx.beginPath();
  ctx.moveTo(606, 66);
  ctx.lineTo(674, 66);
  ctx.lineTo(660, 96);
  ctx.lineTo(620, 96);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = lit ? '#ffe9a8' : '#f7d98a';
  ctx.beginPath();
  ctx.ellipse(640, 100, 16, 10, 0, 0, 6.29);
  ctx.fill();
}

function drawWindow(ctx, world, timeMs) {
  const wx = 865;
  const wy = 45;
  const ww = 345;
  const wh = 365;
  drawSkyAndSea(ctx, world, timeMs, wx + 10, wy + 10, ww - 20, wh - 20);
  drawLighthouse(ctx, world, timeMs, wx + 10, wy + 10, ww - 20, wh - 20);
  // Frame and mullions.
  ctx.fillStyle = '#3d2412';
  ctx.fillRect(wx, wy, ww, 12);
  ctx.fillRect(wx, wy + wh - 12, ww, 12);
  ctx.fillRect(wx, wy, 12, wh);
  ctx.fillRect(wx + ww - 12, wy, 12, wh);
  ctx.fillRect(wx + ww / 2 - 5, wy, 10, wh);
  ctx.fillRect(wx, wy + wh / 2 - 5, ww, 10);
  // Sill.
  ctx.fillStyle = '#54371f';
  ctx.fillRect(wx - 14, wy + wh, ww + 28, 14);
  // Curtains, deep teal, drawn to the sides.
  ctx.fillStyle = '#2e5f5a';
  ctx.beginPath();
  ctx.moveTo(wx - 6, wy - 8);
  ctx.quadraticCurveTo(wx + 34, wy + wh * 0.4, wx + 18, wy + wh + 4);
  ctx.lineTo(wx - 6, wy + wh + 4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(wx + ww + 6, wy - 8);
  ctx.quadraticCurveTo(wx + ww - 34, wy + wh * 0.4, wx + ww - 18, wy + wh + 4);
  ctx.lineTo(wx + ww + 6, wy + wh + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(wx + 2, wy + 12, 4, wh - 24);
}

function drawTableAndLantern(ctx, world, timeMs) {
  // Table.
  ctx.fillStyle = '#4a2f1c';
  ctx.fillRect(492, 396, 268, 14);
  ctx.fillRect(508, 410, 16, 110);
  ctx.fillRect(728, 410, 16, 110);
  ctx.fillStyle = '#5f4126';
  ctx.fillRect(488, 388, 276, 10);
  // A book and a mug, for the room to feel lived in.
  ctx.fillStyle = '#5e2f3a';
  roundRect(ctx, 700, 372, 52, 14, 3);
  ctx.fill();
  ctx.fillStyle = '#e8d9a0';
  ctx.fillRect(704, 370, 44, 3);
  ctx.fillStyle = '#7a8a99';
  ctx.fillRect(516, 360, 26, 28);
  ctx.strokeStyle = '#7a8a99';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(546, 374, 8, -1.2, 1.2);
  ctx.stroke();

  // The brass lantern, the heart of the puzzle.
  const lx = 622;
  const ly = 300;
  if (world.flags.lanternLit) {
    const flick = 1 + 0.12 * Math.sin(timeMs / 130) + 0.06 * Math.sin(timeMs / 47);
    const glow = ctx.createRadialGradient(lx, ly + 44, 6, lx, ly + 44, 190 * flick);
    glow.addColorStop(0, 'rgba(255, 205, 110, 0.55)');
    glow.addColorStop(0.5, 'rgba(255, 190, 90, 0.18)');
    glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly + 44, 190 * flick, 0, 6.29);
    ctx.fill();
  }
  ctx.strokeStyle = '#8a6a2f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(lx, ly + 8, 26, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#c9a227';
  ctx.beginPath();
  ctx.moveTo(lx - 30, ly + 22);
  ctx.lineTo(lx + 30, ly + 22);
  ctx.lineTo(lx + 24, ly + 10);
  ctx.lineTo(lx - 24, ly + 10);
  ctx.closePath();
  ctx.fill();
  // Glass.
  if (world.flags.lanternLit) {
    const g = ctx.createLinearGradient(lx - 22, ly + 22, lx + 22, ly + 22);
    g.addColorStop(0, '#ffdf8a');
    g.addColorStop(0.5, '#fff3c0');
    g.addColorStop(1, '#ffdf8a');
    ctx.fillStyle = g;
  } else if (world.flags.lanternFilled) {
    ctx.fillStyle = '#b98a3e';
  } else {
    ctx.fillStyle = '#5a5148';
  }
  ctx.fillRect(lx - 22, ly + 22, 44, 48);
  ctx.strokeStyle = '#8a6a2f';
  ctx.lineWidth = 3;
  ctx.strokeRect(lx - 22, ly + 22, 44, 48);
  ctx.beginPath();
  ctx.moveTo(lx, ly + 22);
  ctx.lineTo(lx, ly + 70);
  ctx.stroke();
  if (world.flags.lanternLit) {
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(lx, ly + 30);
    ctx.quadraticCurveTo(lx + 7, ly + 44, lx, ly + 58);
    ctx.quadraticCurveTo(lx - 7, ly + 44, lx, ly + 30);
    ctx.fill();
    ctx.fillStyle = '#fff3c0';
    ctx.beginPath();
    ctx.moveTo(lx, ly + 38);
    ctx.quadraticCurveTo(lx + 4, ly + 48, lx, ly + 56);
    ctx.quadraticCurveTo(lx - 4, ly + 48, lx, ly + 38);
    ctx.fill();
  }
  ctx.fillStyle = '#8a6a2f';
  ctx.fillRect(lx - 28, ly + 70, 56, 10);
  ctx.fillRect(lx - 20, ly + 80, 40, 6);
}

function drawChest(ctx, world) {
  const x = 92;
  const y = 448;
  const w = 236;
  const h = 92;
  if (world.flags.chestOpen) {
    // Lid thrown back.
    ctx.fillStyle = '#6b4a2b';
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 6);
    ctx.lineTo(x + 8, y - 58);
    ctx.quadraticCurveTo(x + w / 2, y - 78, x + w - 8, y - 58);
    ctx.lineTo(x + w - 8, y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(x + 30, y - 52, 14, 56);
    ctx.fillRect(x + w - 44, y - 52, 14, 56);
    // Warm glow from the cedar inside.
    const glow = ctx.createRadialGradient(x + w / 2, y + 10, 4, x + w / 2, y + 10, 90);
    glow.addColorStop(0, 'rgba(255, 205, 120, 0.4)');
    glow.addColorStop(1, 'rgba(255, 205, 120, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 40, y - 60, w + 80, 100);
  }
  // Body.
  ctx.fillStyle = '#5f4126';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = '#6b4a2b';
  roundRect(ctx, x + 6, y + 6, w - 12, h - 12, 6);
  ctx.fill();
  // Brass bands and studs.
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(x + 34, y, 16, h);
  ctx.fillRect(x + w - 50, y, 16, h);
  ctx.fillStyle = '#8a6a2f';
  for (const bx of [x + 42, x + w - 42]) {
    for (const by of [y + 14, y + 46, y + 78]) {
      ctx.beginPath();
      ctx.arc(bx, by, 3, 0, 6.29);
      ctx.fill();
    }
  }
  if (!world.flags.chestOpen) {
    // Closed lid and lock.
    ctx.fillStyle = '#54371f';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w / 2, y - 34, x + w, y);
    ctx.lineTo(x + w, y + 4);
    ctx.lineTo(x, y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(x + w / 2 - 14, y - 6, 28, 26);
    ctx.fillStyle = '#2b1d12';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + 4, 4, 0, 6.29);
    ctx.fill();
    ctx.fillRect(x + w / 2 - 2, y + 4, 4, 8);
  } else {
    ctx.fillStyle = '#7a4a22';
    ctx.fillRect(x + 8, y + 2, w - 16, 12);
  }
}

/* ---------------- Mira herself ---------------- */

function drawMira(ctx, world, timeMs) {
  const x = world.miraX;
  const bob = world.walking ? Math.abs(Math.sin(timeMs / 130)) * 4 : Math.sin(timeMs / 900) * 1.2;
  const y = FLOOR_Y - bob;
  const facing = world.miraFacing;

  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x, FLOOR_Y + 4, 34, 7, 0, 0, 6.29);
  ctx.fill();

  // Long skirt, deep teal.
  ctx.fillStyle = '#2e5f5a';
  ctx.beginPath();
  ctx.moveTo(x - 20, y - 82);
  ctx.quadraticCurveTo(x - 34, y - 30, x - 38, y);
  ctx.lineTo(x + 38, y);
  ctx.quadraticCurveTo(x + 34, y - 30, x + 20, y - 82);
  ctx.closePath();
  ctx.fill();
  // Apron.
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.moveTo(x - 14, y - 78);
  ctx.lineTo(x + 14, y - 78);
  ctx.lineTo(x + 20, y - 8);
  ctx.lineTo(x - 20, y - 8);
  ctx.closePath();
  ctx.fill();
  // Bodice and the red shawl she is known by.
  ctx.fillStyle = '#3d4a3a';
  ctx.fillRect(x - 20, y - 118, 40, 40);
  ctx.fillStyle = '#a33327';
  ctx.beginPath();
  ctx.moveTo(x - 26, y - 118);
  ctx.quadraticCurveTo(x, y - 132, x + 26, y - 118);
  ctx.lineTo(x + 34, y - 74);
  ctx.quadraticCurveTo(x, y - 62, x - 34, y - 74);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c9a227';
  ctx.beginPath();
  ctx.moveTo(x - 24, y - 76);
  ctx.lineTo(x + 24, y - 76);
  ctx.lineTo(x, y - 64);
  ctx.closePath();
  ctx.fill();

  // Arms.
  const swing = world.walking ? Math.sin(timeMs / 130) * 6 : 0;
  ctx.strokeStyle = '#a33327';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 20, y - 112);
  ctx.lineTo(x - 30, y - 78 + swing);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 20, y - 112);
  ctx.lineTo(x + 30, y - 78 - swing);
  ctx.stroke();
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(x - 30, y - 76 + swing, 5, 0, 6.29);
  ctx.arc(x + 30, y - 76 - swing, 5, 0, 6.29);
  ctx.fill();

  // Head, grey bun, and a face in profile.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(x, y - 138, 17, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#8a8a86';
  ctx.beginPath();
  ctx.arc(x - 2, y - 150, 15, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - 4, y - 158, 8, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#2b1d12';
  ctx.beginPath();
  ctx.arc(x + facing * 8, y - 140, 2, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.moveTo(x + facing * 15, y - 138);
  ctx.lineTo(x + facing * 21, y - 134);
  ctx.lineTo(x + facing * 15, y - 131);
  ctx.closePath();
  ctx.fill();

  // When the lantern is lit and she carries the light, a small glow rides with her.
  if (world.flags.lanternLit && world.phase === 'play') {
    const glow = ctx.createRadialGradient(x, y - 90, 4, x, y - 90, 70);
    glow.addColorStop(0, 'rgba(255, 210, 120, 0.35)');
    glow.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y - 90, 70, 0, 6.29);
    ctx.fill();
  }
}

/* ---------------- hotspot affordances ---------------- */

function drawHotspotShimmer(ctx, world, timeMs, hoverId) {
  const ids = [HOTSPOT_CHEST, HOTSPOT_LANTERN, HOTSPOT_CLOCK, HOTSPOT_WINDOW];
  for (const id of ids) {
    const r = hotspotRect(id, world.miraX);
    const pulse = 0.45 + 0.35 * Math.sin(timeMs / 600 + r.x);
    const hovered = hoverId === id;
    ctx.save();
    ctx.globalAlpha = hovered ? 0.95 : pulse * 0.55;
    ctx.strokeStyle = hovered ? '#ffe9a8' : '#ffd970';
    ctx.lineWidth = hovered ? 3 : 2;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -timeMs / 60;
    roundRect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 12);
    ctx.stroke();
    ctx.setLineDash([]);
    // A small glint star in one corner, so the hotspot reads as usable even still.
    const gx = r.x + r.w - 14;
    const gy = r.y + 14;
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(gx, gy - 7);
    ctx.quadraticCurveTo(gx + 2, gy - 2, gx + 7, gy);
    ctx.quadraticCurveTo(gx + 2, gy + 2, gx, gy + 7);
    ctx.quadraticCurveTo(gx - 2, gy + 2, gx - 7, gy);
    ctx.quadraticCurveTo(gx - 2, gy - 2, gx, gy - 7);
    ctx.fill();
    ctx.restore();
  }
  if (hoverId === HOTSPOT_MIRA) {
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    const r = hotspotRect(HOTSPOT_MIRA, world.miraX);
    roundRect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 12);
    ctx.stroke();
    ctx.restore();
  }
}

/* ---------------- inventory strip ---------------- */

function drawItemIcon(ctx, id, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  if (id === 'key') {
    ctx.strokeStyle = '#c9a227';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-8, -6, 7, 0, 6.29);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-2, -2);
    ctx.lineTo(14, 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8, 6);
    ctx.lineTo(12, 2);
    ctx.moveTo(12, 10);
    ctx.lineTo(16, 6);
    ctx.stroke();
  } else if (id === 'oil' || id === 'empty-tin') {
    ctx.fillStyle = id === 'oil' ? '#b98a3e' : '#8a7a5e';
    roundRect(ctx, -12, -10, 24, 26, 4);
    ctx.fill();
    ctx.fillStyle = '#5f4126';
    ctx.fillRect(-12, -14, 24, 6);
    ctx.fillStyle = '#2b1d12';
    ctx.font = 'bold 9px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('OIL', 0, 8);
    if (id === 'empty-tin') {
      ctx.strokeStyle = '#e8dcc0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(8, 8);
      ctx.moveTo(8, -4);
      ctx.lineTo(-8, 8);
      ctx.stroke();
    }
  } else if (id === 'flint') {
    ctx.fillStyle = '#6e6e6e';
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.lineTo(-4, -12);
    ctx.lineTo(8, -8);
    ctx.lineTo(12, 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, -12);
    ctx.lineTo(18, -4);
    ctx.moveTo(18, -12);
    ctx.lineTo(14, -2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawInventory(ctx, world, hoverItem) {
  ctx.fillStyle = '#3d2412';
  ctx.fillRect(0, 548, 1280, 64);
  ctx.fillStyle = '#54371f';
  ctx.fillRect(0, 548, 1280, 4);
  ctx.fillStyle = '#e8dcc0';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText("Mira's pockets", 24, 588);
  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = '#c9a227';
  ctx.fillText('click an object, then click where to use it  ·  1–4 select · Esc puts it away', 24, 604);

  let x = 420;
  for (const id of world.inventory) {
    const selected = world.selected === id;
    const hovered = hoverItem === id;
    ctx.fillStyle = selected ? '#6b4a2b' : hovered ? '#54371f' : '#4a2f1c';
    roundRect(ctx, x, 556, 148, 48, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd970' : '#8a6a2f';
    ctx.lineWidth = selected ? 3 : 1.5;
    roundRect(ctx, x, 556, 148, 48, 8);
    ctx.stroke();
    drawItemIcon(ctx, id, x + 26, yCenter(556, 48), 24);
    ctx.fillStyle = '#f3e5c3';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(itemName(id), x + 46, 574);
    ctx.font = 'italic 10px Georgia, serif';
    ctx.fillStyle = '#d9b380';
    ctx.fillText(itemTag(id), x + 46, 592);
    x += 160;
  }
  // The blurb of the selected (or hovered) object, spelled out on the right.
  const shown = world.selected ?? hoverItem;
  if (shown) {
    ctx.fillStyle = '#f3e5c3';
    ctx.font = 'italic 14px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${itemName(shown)} — ${itemBlurb(shown)}`, 1256, 588);
  }
  function yCenter(top, h) {
    return top + h / 2;
  }
}

/* ---------------- dialogue panel + tooltip ---------------- */

function drawDialogue(ctx, world) {
  ctx.fillStyle = '#f3e5c3';
  roundRect(ctx, 16, 620, 1248, 84, 10);
  ctx.fill();
  ctx.strokeStyle = '#8a6a2f';
  ctx.lineWidth = 2;
  roundRect(ctx, 16, 620, 1248, 84, 10);
  ctx.stroke();
  ctx.fillStyle = '#a33327';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(world.dialogue.speaker.toUpperCase(), 36, 646);
  ctx.fillStyle = '#2b1d12';
  ctx.font = '17px Georgia, serif';
  const lines = wrapText(ctx, world.dialogue.text, 1180);
  lines.slice(0, 2).forEach((line, i) => ctx.fillText(line, 36, 672 + i * 22));
  // A small lantern mark at the panel's right edge.
  ctx.fillStyle = '#c9a227';
  ctx.beginPath();
  ctx.arc(1232, 662, 12, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#fff3c0';
  ctx.beginPath();
  ctx.arc(1232, 662, 6, 0, 6.29);
  ctx.fill();
}

function drawTooltip(ctx, world, ui) {
  if (!ui.hoverId || ui.mouseX === null) return;
  const label = HOTSPOT_LABEL[ui.hoverId];
  const verb = hotspotVerb(ui.hoverId, world);
  const text = `${verb} — ${label}`;
  ctx.font = 'bold 14px Georgia, serif';
  const w = ctx.measureText(text).width + 24;
  let x = Math.min(Math.max(8, ui.mouseX + 18), 1280 - w - 8);
  let y = Math.max(8, ui.mouseY - 34);
  ctx.fillStyle = 'rgba(30, 18, 8, 0.92)';
  roundRect(ctx, x, y, w, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'left';
  ctx.fillText(text, x + 12, y + 18);
}

/* ---------------- title + ending screens ---------------- */

function drawTitle(ctx, world, timeMs) {
  ctx.fillStyle = 'rgba(12, 10, 24, 0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f3e5c3';
  ctx.font = 'italic 26px Georgia, serif';
  ctx.fillText('a point-and-click tale of one last night', 640, 208);
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillStyle = '#ffd970';
  ctx.fillText('THE LAST LIGHT', 640, 282);
  ctx.fillText('OF GULL ROCK', 640, 344);
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(440, 372);
  ctx.lineTo(840, 372);
  ctx.stroke();
  ctx.fillStyle = '#e8dcc0';
  ctx.font = '18px Georgia, serif';
  ctx.fillText('Mira Solen has kept the lighthouse for forty years. Tonight the lamp is dark,', 640, 408);
  ctx.fillText('the supply ship comes at dawn — and the light must burn again.', 640, 436);
  const pulse = 0.65 + 0.35 * Math.sin(timeMs / 500);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('— click anywhere to begin —', 640, 500);
  ctx.globalAlpha = 1;
}

function drawEnding(ctx, world, timeMs) {
  // Dawn over the whole canvas.
  const sky = ctx.createLinearGradient(0, 0, 0, 520);
  sky.addColorStop(0, '#f7b267');
  sky.addColorStop(0.55, '#e88ca0');
  sky.addColorStop(1, '#f9d976');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 520);
  ctx.fillStyle = '#ffdf9e';
  ctx.beginPath();
  ctx.arc(640, 430, 54, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 223, 158, 0.4)';
  ctx.beginPath();
  ctx.arc(640, 430, 90, 0, 6.29);
  ctx.fill();
  // Sea.
  const sea = ctx.createLinearGradient(0, 520, 0, 720);
  sea.addColorStop(0, '#c97e6a');
  sea.addColorStop(1, '#5e4a6e');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 520, 1280, 200);
  ctx.strokeStyle = 'rgba(255, 230, 180, 0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const y = 548 + i * 26;
    ctx.beginPath();
    for (let x = 0; x <= 1280; x += 18) {
      const yy = y + Math.sin(x / 44 + i + timeMs / 1500) * 3;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // The lighthouse, lit, beam sweeping.
  ctx.fillStyle = '#20283c';
  ctx.beginPath();
  ctx.moveTo(880, 520);
  ctx.quadraticCurveTo(890, 440, 930, 430);
  ctx.quadraticCurveTo(980, 440, 990, 520);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2c3850';
  ctx.beginPath();
  ctx.moveTo(952, 430);
  ctx.lineTo(958, 268);
  ctx.lineTo(992, 268);
  ctx.lineTo(998, 430);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(240, 235, 220, 0.25)';
  ctx.fillRect(960, 300, 30, 26);
  ctx.fillRect(964, 360, 22, 22);
  const lampX = 975;
  const lampY = 250;
  const glow = ctx.createRadialGradient(lampX, lampY, 4, lampX, lampY, 130);
  glow.addColorStop(0, 'rgba(255, 224, 140, 0.95)');
  glow.addColorStop(1, 'rgba(255, 224, 140, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lampX, lampY, 130, 0, 6.29);
  ctx.fill();
  const angle = -0.6 + 0.7 * Math.sin(timeMs / 2400);
  ctx.save();
  ctx.translate(lampX, lampY);
  ctx.rotate(angle);
  const beam = ctx.createLinearGradient(0, 0, 560, 0);
  beam.addColorStop(0, 'rgba(255, 230, 160, 0.55)');
  beam.addColorStop(1, 'rgba(255, 230, 160, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(560, -52);
  ctx.lineTo(560, 52);
  ctx.lineTo(0, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(lampX - 16, lampY - 18, 32, 36);
  ctx.fillStyle = '#20283c';
  ctx.beginPath();
  ctx.moveTo(lampX - 20, lampY - 18);
  ctx.lineTo(lampX, lampY - 34);
  ctx.lineTo(lampX + 20, lampY - 18);
  ctx.closePath();
  ctx.fill();
  // The Kestrel, safe.
  ctx.fillStyle = '#20283c';
  ctx.beginPath();
  ctx.moveTo(300, 560);
  ctx.lineTo(420, 560);
  ctx.lineTo(400, 578);
  ctx.lineTo(320, 578);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f3e2c0';
  ctx.beginPath();
  ctx.moveTo(360, 560);
  ctx.lineTo(360, 500);
  ctx.lineTo(404, 540);
  ctx.closePath();
  ctx.fill();
  // Mira, small on the cliff path, waving.
  ctx.fillStyle = '#a33327';
  ctx.beginPath();
  ctx.arc(905, 500, 8, 0, 6.29);
  ctx.fill();
  ctx.fillRect(899, 506, 12, 16);

  // The end panel.
  ctx.fillStyle = 'rgba(20, 14, 8, 0.82)';
  roundRect(ctx, 340, 60, 600, 210, 14);
  ctx.fill();
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 2;
  roundRect(ctx, 340, 60, 600, 210, 14);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd970';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('THE LIGHT IS LIT', 640, 116);
  ctx.fillStyle = '#f3e5c3';
  ctx.font = '17px Georgia, serif';
  ctx.fillText('Dawn breaks over Gull Rock. The Kestrel finds her harbour,', 640, 152);
  ctx.fillText('and Mira Solen hangs up her keys at last.', 640, 178);
  const secs = elapsedSeconds(world, Date.now());
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = '#d9b380';
  const stats = secs >= 60
    ? `The night took ${world.moves} moves · ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} · every pocket emptied into the light`
    : `The night took ${world.moves} moves · every pocket emptied into the light`;
  ctx.fillText(stats, 640, 212);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 18px Georgia, serif';
  const pulse = 0.65 + 0.35 * Math.sin(timeMs / 500);
  ctx.globalAlpha = pulse;
  ctx.fillText('— click anywhere to play again —', 640, 248);
  ctx.globalAlpha = 1;
}

/* ---------------- the frame ---------------- */

/**
 * Paint one frame. `ui` carries the hover state for tooltips and outlines:
 * { hoverId, hoverItem, mouseX, mouseY }. `timeMs` drives the animation.
 */
export function render(ctx, world, ui, timeMs) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#1c1410';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  if (world.phase === PHASE_ENDING) {
    drawEnding(ctx, world, timeMs);
    return;
  }

  drawWallAndFloor(ctx);
  drawWindow(ctx, world, timeMs);
  drawClock(ctx, world, timeMs);
  drawPicture(ctx);
  drawHangingLamp(ctx, world, timeMs);
  drawTableAndLantern(ctx, world, timeMs);
  drawChest(ctx, world);
  drawMira(ctx, world, timeMs);
  drawHotspotShimmer(ctx, world, timeMs, ui.hoverId);

  // A warm veil over the room once the lantern burns.
  if (world.flags.lanternLit && world.phase === 'play') {
    const veil = ctx.createRadialGradient(622, 340, 20, 622, 340, 620);
    veil.addColorStop(0, 'rgba(255, 200, 110, 0.14)');
    veil.addColorStop(1, 'rgba(255, 200, 110, 0)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, 1280, 540);
  }

  // Vignette, so the painted scene holds a focal point.
  const vig = ctx.createRadialGradient(640, 270, 240, 640, 270, 720);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1280, 540);

  drawInventory(ctx, world, ui.hoverItem);
  drawDialogue(ctx, world);
  drawTooltip(ctx, world, ui);

  if (world.phase === 'title') {
    drawTitle(ctx, world, timeMs);
  }
}
