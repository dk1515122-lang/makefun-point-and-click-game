// shots.js — the screenshot scenes behind ?shot=start|chest|lit|end. Each one
// plays the real rules forward from a fresh world, calling the same actions a
// player triggers (select an item, use it on a hotspot), and parks Mira where
// she would be standing — so every frame is what a short game really looks
// like, and the same scene always paints the same frame.

import {
  startGame, actOnHotspot, selectItem, markEnded,
  APPROACH_X, PHASE_ENDING,
} from './world.js';

/**
 * Set `world` to the named scene and return the dialogue the frame should show.
 * Unknown names stage the start scene.
 */
export function stageShot(name, world) {
  const now = Date.now();
  startGame(world, now);
  if (name === 'chest') {
    world.miraX = APPROACH_X.chest;
    selectItem(world, 'key');
    actOnHotspot(world, 'chest');
    world.miraX = APPROACH_X.chest;
    return world.dialogue;
  }
  if (name === 'lit') {
    world.miraX = APPROACH_X.chest;
    selectItem(world, 'key');
    actOnHotspot(world, 'chest');
    world.miraX = APPROACH_X.lantern;
    selectItem(world, 'oil');
    actOnHotspot(world, 'lantern');
    selectItem(world, 'flint');
    actOnHotspot(world, 'lantern');
    world.miraX = APPROACH_X.lantern;
    return world.dialogue;
  }
  if (name === 'end') {
    world.miraX = APPROACH_X.chest;
    selectItem(world, 'key');
    actOnHotspot(world, 'chest');
    world.miraX = APPROACH_X.lantern;
    selectItem(world, 'oil');
    actOnHotspot(world, 'lantern');
    selectItem(world, 'flint');
    actOnHotspot(world, 'lantern');
    world.miraX = APPROACH_X.window;
    actOnHotspot(world, 'window');
    if (world.phase === PHASE_ENDING) markEnded(world, now);
    return world.dialogue;
  }
  // start: the fresh night, Mira by the window, the intro line up.
  return world.dialogue;
}
