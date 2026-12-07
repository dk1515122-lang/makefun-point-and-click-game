// main.js — the game itself: boot, the animation loop, Mira's walk, and the
// wiring between clicks, sounds and the rules in world.js. A click on a hotspot
// first walks Mira to it (she answers at once, on arrival), so the game feels
// like a place, not a menu. The window.__game hook is the test hook the
// playtest drives: it calls the same functions a player triggers.

import {
  createWorld, startGame, resetWorld, actOnHotspot, selectItem, markEnded,
  hotspotRect, APPROACH_X,
  PHASE_TITLE, PHASE_PLAY, PHASE_ENDING,
} from './world.js';
import { render, CANVAS_W, CANVAS_H } from './render.js';
import { toCanvas, hotspotAt, inventoryAt, intentForClick, intentForKey } from './input.js';
import {
  ensureAudio, playClick, playChime, playClunk, playSpark, playLight,
  playDawnChord, playStep,
} from './audio.js';
import { stageShot } from './shots.js';

const WALK_SPEED = 300; // canvas px per second
const STEP_EVERY_MS = 260;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const world = createWorld();
// ?shot=start|chest|lit|end stages a deterministic scene for screenshots:
// the same real rules, played forward from a fresh world.
const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) stageShot(shotName, world);
const ui = { hoverId: null, hoverItem: null, mouseX: null, mouseY: null };
let pendingHotspot = null;
let lastStepAt = 0;

function soundFor(worldBefore, worldAfter, hotspot) {
  if (hotspot === 'chest' && worldAfter.flags.chestOpen && !worldBefore.chestOpen) return playClunk;
  if (hotspot === 'chest' && worldAfter.flags.chestOpen) return playChime;
  if (hotspot === 'lantern' && worldAfter.flags.lanternLit && !worldBefore.lanternLit) return playLight;
  if (hotspot === 'lantern' && worldAfter.flags.lanternFilled && !worldBefore.lanternFilled) return playChime;
  if (hotspot === 'lantern' && worldAfter.flags.lanternLit) return playSpark;
  return playClick;
}

function arrive() {
  if (!pendingHotspot) return;
  const hotspot = pendingHotspot;
  pendingHotspot = null;
  world.walking = false;
  const before = { ...world.flags };
  actOnHotspot(world, hotspot);
  soundFor(before, world, hotspot)();
  if (world.phase === PHASE_ENDING) {
    markEnded(world, Date.now());
    playDawnChord();
  }
}

function startWalk(hotspot, approachX) {
  pendingHotspot = hotspot;
  if (Math.abs(world.miraX - approachX) < 6) {
    arrive();
    return;
  }
  world.walking = true;
  world.miraFacing = approachX > world.miraX ? 1 : -1;
  world.walkTarget = approachX;
}

function handleClick(x, y) {
  ensureAudio();
  const intent = intentForClick(world, x, y);
  if (intent.kind === 'start') {
    playClick();
    startGame(world, Date.now());
    return;
  }
  if (intent.kind === 'restart') {
    playClick();
    resetWorld(world, Date.now());
    pendingHotspot = null;
    return;
  }
  if (intent.kind === 'select') {
    selectItem(world, intent.item);
    playClick();
    return;
  }
  if (intent.kind === 'talk') {
    const before = { ...world.flags };
    actOnHotspot(world, 'mira');
    void before;
    playClick();
    return;
  }
  if (intent.kind === 'walk-to') {
    playClick();
    startWalk(intent.hotspot, intent.approachX);
  }
}

canvas.addEventListener('pointermove', (event) => {
  const p = toCanvas(canvas, event.clientX, event.clientY);
  ui.mouseX = p.x;
  ui.mouseY = p.y;
  ui.hoverId = world.phase === PHASE_PLAY && !world.walking ? hotspotAt(world, p.x, p.y) : null;
  ui.hoverItem = world.phase === PHASE_PLAY ? inventoryAt(world, p.x, p.y) : null;
  canvas.style.cursor = ui.hoverId || ui.hoverItem ? 'pointer' : 'default';
});

canvas.addEventListener('pointerdown', (event) => {
  const p = toCanvas(canvas, event.clientX, event.clientY);
  handleClick(p.x, p.y);
});

canvas.addEventListener('pointerleave', () => {
  ui.hoverId = null;
  ui.hoverItem = null;
  ui.mouseX = null;
  ui.mouseY = null;
  canvas.style.cursor = 'default';
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && world.phase === PHASE_TITLE) {
    ensureAudio();
    startGame(world, Date.now());
    return;
  }
  const keyIntent = intentForKey(world, event.key);
  if (keyIntent === 'deselect') {
    world.selected = null;
    playClick();
  } else if (keyIntent) {
    selectItem(world, keyIntent);
    playClick();
  }
});

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (world.walking && world.walkTarget !== undefined) {
    const dir = Math.sign(world.walkTarget - world.miraX);
    const step = WALK_SPEED * dt;
    if (Math.abs(world.walkTarget - world.miraX) <= step) {
      world.miraX = world.walkTarget;
      if (now - lastStepAt > STEP_EVERY_MS) {
        playStep();
        lastStepAt = now;
      }
      arrive();
    } else {
      world.miraX += dir * step;
      if (now - lastStepAt > STEP_EVERY_MS) {
        playStep();
        lastStepAt = now;
      }
    }
  }
  render(ctx, world, ui, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hook: the playtest and the screenshot stager drive the real game
// through this, never by poking at internals.
window.__game = {
  world,
  ui,
  /** The canvas-space rectangle of a hotspot, for real mouse clicks. */
  hotspotRect(id) {
    return hotspotRect(id, world.miraX);
  },
  /** Click a hotspot the way a player does (walks there, then acts). */
  clickHotspot(id) {
    const r = hotspotRect(id, world.miraX);
    handleClick(r.x + r.w / 2, r.y + r.h / 2);
  },
  /** Pick up an inventory item the way a player does. */
  selectItem(id) {
    selectItem(world, id);
  },
  /** Begin play from the title screen. */
  start() {
    ensureAudio();
    startGame(world, Date.now());
  },
};
