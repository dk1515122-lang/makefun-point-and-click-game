// input.js — mouse and keyboard, turned into game intents. The canvas is a
// fixed 1280x720 scene scaled by CSS, so every pointer position is mapped back
// into canvas coordinates first. Hovering a hotspot or an inventory slot only
// changes the cursor and the tooltip; a click is what acts. Nothing here draws.

import {
  HOTSPOT_IDS, hotspotRect, APPROACH_X,
  PHASE_TITLE, PHASE_PLAY, PHASE_ENDING,
} from './world.js';

export const INVENTORY_SLOT = { x: 420, y: 556, w: 148, h: 48, gap: 160 };

/** Map a pointer event on the canvas element to canvas coordinates. */
export function toCanvas(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * 1280,
    y: ((clientY - rect.top) / rect.height) * 720,
  };
}

/** Which hotspot (if any) sits under a canvas point. Mira's rect moves with her. */
export function hotspotAt(world, x, y) {
  for (const id of HOTSPOT_IDS) {
    const r = hotspotRect(id, world.miraX);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return id;
  }
  return null;
}

/** Which inventory item (if any) sits under a canvas point. */
export function inventoryAt(world, x, y) {
  const s = INVENTORY_SLOT;
  if (y < s.y || y > s.y + s.h) return null;
  for (let i = 0; i < world.inventory.length; i += 1) {
    const sx = s.x + i * s.gap;
    if (x >= sx && x <= sx + s.w) return world.inventory[i];
  }
  return null;
}

/**
 * Work out what a click means, without doing it: the caller (main.js) owns the
 * walk, the sounds and the state changes. Returns one of:
 *   { kind: 'start' }                 title screen
 *   { kind: 'restart' }               ending screen
 *   { kind: 'select', item }          an inventory slot
 *   { kind: 'walk-to', hotspot }      a hotspot Mira must reach first
 *   { kind: 'talk' }                  Mira herself (no walk needed)
 *   { kind: 'none' }
 */
export function intentForClick(world, x, y) {
  if (world.phase === PHASE_TITLE) return { kind: 'start' };
  if (world.phase === PHASE_ENDING) return { kind: 'restart' };
  if (world.phase !== PHASE_PLAY) return { kind: 'none' };
  if (world.walking) return { kind: 'none' };

  const item = inventoryAt(world, x, y);
  if (item) return { kind: 'select', item };

  const hotspot = hotspotAt(world, x, y);
  if (!hotspot) return { kind: 'none' };
  if (hotspot === 'mira') return { kind: 'talk' };
  return { kind: 'walk-to', hotspot, approachX: APPROACH_X[hotspot] };
}

/**
 * Keyboard: number keys 1-4 select inventory items, Escape puts the selected
 * object away. Returns the item id to select, 'deselect', or null.
 */
export function intentForKey(world, key) {
  if (world.phase !== PHASE_PLAY || world.walking) return null;
  if (key === 'Escape') return 'deselect';
  const n = Number.parseInt(key, 10);
  if (n >= 1 && n <= world.inventory.length) return world.inventory[n - 1];
  return null;
}
