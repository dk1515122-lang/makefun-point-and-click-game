// audio.js — every sound in the game, synthesized live with WebAudio: no audio
// files, no network. The context is created on the first user gesture (a click
// or key), so the game is silent until the player starts it. Every function is
// safe to call before the context exists: it simply does nothing.

let ctx = null;
let master = null;

/** Create (or resume) the audio context from a user gesture. */
export function ensureAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return true;
  } catch {
    return false;
  }
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (!ctx || !master) return;
  try {
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch {
    /* a sound that fails must never break the game */
  }
}

function noise(dur, vol, filterFreq, when = 0) {
  if (!ctx || !master) return;
  try {
    const t0 = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  } catch {
    /* see tone() */
  }
}

/** A soft wooden click for a hotspot or an inventory pick. */
export function playClick() {
  tone(620, 0.07, 'triangle', 0.25);
  tone(310, 0.09, 'sine', 0.18, 0.01);
}

/** A bright two-note chime when something is found or unlocked. */
export function playChime() {
  tone(880, 0.35, 'sine', 0.22);
  tone(1318, 0.5, 'sine', 0.18, 0.09);
}

/** A low wooden clunk for the sea-chest opening. */
export function playClunk() {
  tone(140, 0.18, 'sine', 0.4, 0, 70);
  noise(0.12, 0.25, 500);
}

/** A quick spark-crackle for the flint striking. */
export function playSpark() {
  noise(0.09, 0.35, 3200);
  tone(2400, 0.06, 'square', 0.08, 0.02);
  noise(0.12, 0.25, 2400, 0.07);
}

/** A warm rising whoosh as the lantern catches and the room warms. */
export function playLight() {
  noise(0.7, 0.18, 900);
  tone(220, 0.8, 'sine', 0.12, 0, 440);
  tone(330, 0.9, 'sine', 0.1, 0.15, 660);
}

/** A gentle major chord for the dawn ending. */
export function playDawnChord() {
  tone(261.6, 1.6, 'sine', 0.16);
  tone(329.6, 1.6, 'sine', 0.14, 0.05);
  tone(392.0, 1.8, 'sine', 0.14, 0.1);
  tone(523.3, 2.0, 'sine', 0.1, 0.18);
}

/** A soft footstep tick while Mira walks. */
export function playStep() {
  tone(190, 0.05, 'sine', 0.12, 0, 120);
}
