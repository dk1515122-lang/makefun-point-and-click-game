// world.js — the whole game state and its rules, with no DOM or canvas in it:
// a fresh world, the hotspots, the inventory, the dialogue lines and the puzzle
// chain. main.js animates the walk and calls these actions; the logic test and
// the screenshot stager both drive the same functions, so a frame is always
// what real play looks like.
//
// The story: Mira Solen, keeper of the Gull Rock lighthouse, on her last night
// before retirement. The great lamp is dark, the supply ship Kestrel makes the
// point at dawn, and the lamp must burn again before she hangs up her keys.
//
// The chain (all story-grounded, nothing combines with everything):
//   Brass Key  ->  Sea-chest   ->  Flint Striker (hidden inside, her father's)
//   Lamp Oil   ->  Brass Lantern -> lantern filled
//   Flint      ->  filled Lantern -> lantern lit
//   Window     ->  carry the lit lantern up the tower -> the ending
// The wall clock only tells the time; Mira herself gives a hint when clicked.

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_ENDING = 'ending';

export const HOTSPOT_CHEST = 'chest';
export const HOTSPOT_LANTERN = 'lantern';
export const HOTSPOT_CLOCK = 'clock';
export const HOTSPOT_WINDOW = 'window';
export const HOTSPOT_MIRA = 'mira';

export const ITEM_KEY = 'key';
export const ITEM_OIL = 'oil';
export const ITEM_FLINT = 'flint';
export const ITEM_EMPTY_TIN = 'empty-tin';

export const FLOOR_Y = 520;
export const MIRA_START_X = 800;

/** Where Mira stands to work on each hotspot (canvas x). She stands beside the
 *  lantern, not in front of it, so its light stays visible. */
export const APPROACH_X = {
  [HOTSPOT_CHEST]: 215,
  [HOTSPOT_LANTERN]: 705,
  [HOTSPOT_CLOCK]: 195,
  [HOTSPOT_WINDOW]: 1035,
  [HOTSPOT_MIRA]: MIRA_START_X,
};

/** Clickable rectangles on the 1280x720 canvas (Mira's moves with her). */
export function hotspotRect(id, miraX) {
  switch (id) {
    case HOTSPOT_CHEST: return { x: 80, y: 415, w: 260, h: 125 };
    case HOTSPOT_LANTERN: return { x: 565, y: 285, w: 115, h: 115 };
    case HOTSPOT_CLOCK: return { x: 140, y: 70, w: 120, h: 195 };
    case HOTSPOT_WINDOW: return { x: 865, y: 45, w: 345, h: 365 };
    case HOTSPOT_MIRA: return { x: miraX - 42, y: 325, w: 84, h: 195 };
    default: return null;
  }
}

export const HOTSPOT_IDS = [HOTSPOT_CHEST, HOTSPOT_LANTERN, HOTSPOT_CLOCK, HOTSPOT_WINDOW, HOTSPOT_MIRA];

export const HOTSPOT_LABEL = {
  [HOTSPOT_CHEST]: 'Sea-chest',
  [HOTSPOT_LANTERN]: 'Brass lantern',
  [HOTSPOT_CLOCK]: 'Wall clock',
  [HOTSPOT_WINDOW]: 'Window',
  [HOTSPOT_MIRA]: 'Mira Solen',
};

/** Verbs shown in the hover tooltip for each hotspot. */
export function hotspotVerb(id, world) {
  if (id === HOTSPOT_MIRA) return 'Talk';
  if (id === HOTSPOT_WINDOW && world.flags.lanternLit) return 'Carry the light up';
  if (world.selected) return `Use ${itemName(world.selected)}`;
  return 'Examine';
}

export function itemName(id) {
  switch (id) {
    case ITEM_KEY: return 'Brass Key';
    case ITEM_OIL: return 'Lamp Oil';
    case ITEM_FLINT: return 'Flint Striker';
    case ITEM_EMPTY_TIN: return 'Empty Oil Tin';
    default: return id;
  }
}

export function itemBlurb(id) {
  switch (id) {
    case ITEM_KEY: return "Father's key, warm from my pocket.";
    case ITEM_OIL: return 'Smells of the sea and summer.';
    case ITEM_FLINT: return "Sparks at a touch. Father's.";
    case ITEM_EMPTY_TIN: return 'Drained into the lantern.';
    default: return '';
  }
}

/** A short purpose tag, printed inside the inventory slot (kept short on purpose). */
export function itemTag(id) {
  switch (id) {
    case ITEM_KEY: return 'unlocks the chest';
    case ITEM_OIL: return 'fills the lantern';
    case ITEM_FLINT: return 'lights the lantern';
    case ITEM_EMPTY_TIN: return 'spent, but kept';
    default: return '';
  }
}

const INTRO_LINE = {
  speaker: 'Mira',
  text: 'One last night, Gull Rock. The lamp is dark, the Kestrel comes at dawn — and I will not let her find us blind.',
};

export function createWorld() {
  return {
    phase: PHASE_TITLE,
    miraX: MIRA_START_X,
    miraFacing: -1,
    walking: false,
    inventory: [ITEM_KEY, ITEM_OIL],
    selected: null,
    flags: {
      chestOpen: false,
      lanternFilled: false,
      lanternLit: false,
      flintTaken: false,
      clockChecked: false,
      windowChecked: false,
      talked: 0,
    },
    dialogue: { speaker: 'Mira', text: 'Click anywhere to begin the last night.' },
    moves: 0,
    startedAt: 0,
    endedAt: 0,
    dawn: 0,
    lastAction: null,
  };
}

/** Begin play from the title screen. */
export function startGame(world, nowMs) {
  world.phase = PHASE_PLAY;
  world.startedAt = nowMs;
  world.dialogue = { ...INTRO_LINE };
  world.lastAction = 'start';
  return world.dialogue;
}

/** Reset a world to a fresh play state (used by Play again). */
export function resetWorld(world, nowMs) {
  const fresh = createWorld();
  fresh.phase = PHASE_PLAY;
  fresh.startedAt = nowMs;
  fresh.dialogue = { ...INTRO_LINE };
  Object.assign(world, fresh);
  return world.dialogue;
}

function setDialogue(world, speaker, text) {
  world.dialogue = { speaker, text };
  return world.dialogue;
}

/** Mira's hint, shaped by exactly what the player has already done. */
export function miraHint(world) {
  const f = world.flags;
  world.flags.talked += 1;
  if (f.lanternLit) {
    return setDialogue(world, 'Mira', 'The lantern burns steady. Now — up the tower, and let the sea see us. Click the window.');
  }
  if (f.lanternFilled) {
    return setDialogue(world, 'Mira', 'She is full of oil and waiting. The flint striker is in the chest — strike it on the lantern.');
  }
  if (f.chestOpen) {
    return setDialogue(world, 'Mira', 'The flint is in my hand. The lantern on the table needs oil first — then a spark.');
  }
  return setDialogue(world, 'Mira', "The chest is locked, and Father's key is in my pocket. Start there — then the lantern, then the light.");
}

/** The one action behind every click: walk-to is handled by main.js; this is what happens on arrival. */
export function actOnHotspot(world, id) {
  const f = world.flags;
  const item = world.selected;
  world.moves += 1;
  world.lastAction = `${id}:${item ?? 'examine'}`;

  if (id === HOTSPOT_MIRA) {
    world.selected = null;
    return miraHint(world);
  }

  if (id === HOTSPOT_CHEST) {
    if (f.chestOpen) {
      world.selected = null;
      return setDialogue(world, 'Mira', 'The chest stands open, empty now but for the smell of cedar and old voyages.');
    }
    if (item === ITEM_KEY) {
      f.chestOpen = true;
      f.flintTaken = true;
      world.inventory.push(ITEM_FLINT);
      world.selected = null;
      return setDialogue(world, 'Mira', "There — the flint striker! Father kept it oiled and ready. He always said: a keeper's fire starts in the chest.");
    }
    if (item === ITEM_OIL) {
      return setDialogue(world, 'Mira', "Oil won't open a lock. The brass key will.");
    }
    if (item === ITEM_FLINT) {
      return setDialogue(world, 'Mira', "Striking flint on iron won't open it — and I'd rather not spark the rug.");
    }
    return setDialogue(world, 'Mira', "Father's sea-chest. Locked after all these years — the brass key should fit.");
  }

  if (id === HOTSPOT_LANTERN) {
    if (item === ITEM_OIL) {
      if (f.lanternFilled) {
        return setDialogue(world, 'Mira', 'She is full already — the oil sloshes, gold and ready.');
      }
      f.lanternFilled = true;
      const oilAt = world.inventory.indexOf(ITEM_OIL);
      if (oilAt !== -1) world.inventory[oilAt] = ITEM_EMPTY_TIN;
      world.selected = null;
      return setDialogue(world, 'Mira', "Oil, slow and gold. She drinks it like she's thirsty.");
    }
    if (item === ITEM_FLINT) {
      if (!f.lanternFilled) {
        return setDialogue(world, 'Mira', 'The wick is dry as old rope — a spark would only cough. Oil first.');
      }
      if (f.lanternLit) {
        return setDialogue(world, 'Mira', 'She burns already, steady as a heartbeat. No more sparks needed.');
      }
      f.lanternLit = true;
      world.dawn = 1;
      world.selected = null;
      return setDialogue(world, 'Mira', "There she burns! Oh, look at her — steady as a heartbeat.");
    }
    if (item === ITEM_KEY) {
      return setDialogue(world, 'Mira', 'The lantern has no keyhole — only a thirsty wick.');
    }
    if (!f.lanternFilled) {
      return setDialogue(world, 'Mira', 'My brass lantern. The wick is dry as old rope.');
    }
    if (!f.lanternLit) {
      return setDialogue(world, 'Mira', 'Full of oil, waiting on a spark. The flint striker will do it.');
    }
    return setDialogue(world, 'Mira', 'She burns warm and gold. The tower is waiting for her light.');
  }

  if (id === HOTSPOT_CLOCK) {
    if (item === ITEM_OIL) {
      return setDialogue(world, 'Mira', 'The clock keeps its own time. It needs no oil.');
    }
    if (item === ITEM_KEY) {
      return setDialogue(world, 'Mira', 'The clock is wound already. It only needs me to be on time.');
    }
    if (item === ITEM_FLINT) {
      return setDialogue(world, 'Mira', 'No fire near the clock, thank you — its hands are older than I am.');
    }
    if (!f.clockChecked) {
      f.clockChecked = true;
      return setDialogue(world, 'Mira', 'Half past two. The Kestrel makes the point at dawn — four hours, no more.');
    }
    return setDialogue(world, 'Mira', 'Still half past two? No — the clock only ticks when I look away. (She smiles.)');
  }

  if (id === HOTSPOT_WINDOW) {
    if (item === ITEM_KEY) {
      return setDialogue(world, 'Mira', 'The window is already open to the sea air.');
    }
    if (item === ITEM_OIL) {
      return setDialogue(world, 'Mira', 'Oil on the glass would only blur the tower.');
    }
    if (item === ITEM_FLINT) {
      return setDialogue(world, 'Mira', 'Nothing to light out there — the lamp is the light.');
    }
    if (f.lanternLit) {
      world.phase = PHASE_ENDING;
      world.dawn = 2;
      world.selected = null;
      return setDialogue(world, 'Mira', 'Up the tower, then. One last climb — and the dawn will do the rest.');
    }
    if (!f.windowChecked) {
      f.windowChecked = true;
      return setDialogue(world, 'Mira', 'The tower stands black against the sea. No ship should ever have to guess where the rock is.');
    }
    return setDialogue(world, 'Mira', 'Dark water, dark tower. The light is the only thing between the Kestrel and the rock.');
  }

  return world.dialogue;
}

/** Select (or toggle off) an inventory item. Returns the new selection. */
export function selectItem(world, id) {
  if (!world.inventory.includes(id)) return world.selected;
  world.selected = world.selected === id ? null : id;
  return world.selected;
}

/** How long the night has run, in whole seconds (0 until started). */
export function elapsedSeconds(world, nowMs) {
  if (!world.startedAt) return 0;
  const end = world.phase === PHASE_ENDING && world.endedAt ? world.endedAt : nowMs;
  return Math.max(0, Math.floor((end - world.startedAt) / 1000));
}

/** Mark the ending moment (called once when the ending screen appears). */
export function markEnded(world, nowMs) {
  if (!world.endedAt) world.endedAt = nowMs;
}

/** The puzzle is complete when the lantern burns. */
export function isPuzzleSolved(world) {
  return world.flags.lanternLit;
}
