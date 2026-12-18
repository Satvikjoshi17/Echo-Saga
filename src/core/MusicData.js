export const TICKS_PER_SECOND = 60;
export const STEPS_PER_LOOP = 128;
export const STEPS_PER_BAR = 16;

export function bpmForLoop(loopSeconds) {
  return (32 * 60) / loopSeconds;
}

export function stepDuration(loopSeconds) {
  return loopSeconds / STEPS_PER_LOOP;
}

// Four 3-note chords (Am, F, C, G), one per 2 bars (32 sixteenth-steps).
export const CHORDS = Object.freeze([
  Object.freeze([45, 48, 52]),
  Object.freeze([41, 45, 48]),
  Object.freeze([48, 52, 55]),
  Object.freeze([43, 47, 50])
]);

export const A_MINOR_PITCH_CLASSES = Object.freeze([9, 11, 0, 2, 4, 5, 7]);

export function chordIndexForStep(step) {
  const wrapped = ((step % STEPS_PER_LOOP) + STEPS_PER_LOOP) % STEPS_PER_LOOP;
  return Math.floor(wrapped / 32);
}

export function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export const BASE = Object.freeze({
  clock: Object.freeze({
    tickGain: 0.05,
    tickFilterHz: 3200,
    tickDuration: 0.003,
    tockGain: 0.08,
    tockFreq: 220,
    tockDuration: 0.04
  }),
  bass: Object.freeze({
    wave: 'triangle',
    filterHz: 600,
    gain: 0.16,
    beats: 0.9,
    octave: 0
  }),
  pad: Object.freeze({
    wave: 'sine',
    detuneCents: Object.freeze([-6, 6]),
    attack: 0.4,
    release: 0.4,
    gain: 0.05
  })
});

export const LAYERS = Object.freeze([
  Object.freeze({
    id: 'L1',
    wave: 'triangle',
    octave: 12,
    gain: 0.07,
    pan: -0.6,
    filterHz: 0,
    attack: 0.006,
    decay: 0.18,
    rootOnly: false,
    sustainChord: false,
    pattern: Object.freeze([0, -1, 1, -1, 2, -1, 1, -1, 0, -1, 1, -1, 2, -1, 1, -1])
  }),
  Object.freeze({
    id: 'L2',
    wave: 'sine',
    octave: 24,
    gain: 0.06,
    pan: 0.6,
    filterHz: 0,
    attack: 0.004,
    decay: 0.12,
    rootOnly: false,
    sustainChord: false,
    pattern: Object.freeze([-1, -1, 2, -1, -1, -1, 1, -1, -1, -1, 2, -1, -1, 1, -1, 0])
  }),
  Object.freeze({
    id: 'L3',
    wave: 'fm_bell',
    octave: 24,
    gain: 0.05,
    pan: -0.3,
    filterHz: 0,
    attack: 0.003,
    decay: 0.3,
    fmRatio: 2,
    fmDepthRatio: 2,
    fmDecay: 0.3,
    rootOnly: false,
    sustainChord: false,
    pattern: Object.freeze([2, -1, -1, -1, 1, -1, -1, -1, 0, -1, -1, -1, 1, -1, -1, -1])
  }),
  Object.freeze({
    id: 'L4',
    wave: 'sawtooth',
    octave: 12,
    gain: 0.05,
    pan: 0.3,
    filterHz: 1400,
    attack: 0.005,
    decay: 0.15,
    rootOnly: false,
    sustainChord: false,
    pattern: Object.freeze([3, -1, -1, 3, -1, -1, 3, -1, -1, -1, 3, -1, -1, -1, -1, -1])
  }),
  Object.freeze({
    id: 'L5',
    wave: 'sine',
    octave: 36,
    gain: 0.03,
    pan: -0.8,
    filterHz: 0,
    attack: 0.004,
    decay: 0.1,
    rootOnly: false,
    sustainChord: false,
    pattern: Object.freeze([2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1])
  }),
  Object.freeze({
    id: 'L6',
    wave: 'sine',
    octave: -12,
    gain: 0.11,
    pan: 0.0,
    filterHz: 0,
    attack: 0.008,
    decay: 0.24,
    rootOnly: true,
    sustainChord: false,
    pattern: Object.freeze([-1, -1, -1, -1, 0, -1, -1, -1, -1, -1, -1, -1, 0, -1, 0, -1])
  }),
  Object.freeze({
    id: 'L7',
    wave: 'choir',
    octave: 0,
    gain: 0.04,
    pan: 0.8,
    filterHz: 900,
    attack: 0.5,
    decay: 0.5,
    detuneCents: Object.freeze([-8, 0, 8]),
    rootOnly: false,
    sustainChord: true,
    pattern: Object.freeze([3, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1])
  })
]);

export function brightnessFor({
  satisfied = 0,
  total = 0,
  heroX = 0,
  spawnX = 0,
  exitX = 1,
  riding = false
} = {}) {
  let b = 0;
  if (total > 0) {
    b = satisfied / total;
  } else {
    const span = exitX - spawnX;
    b = span !== 0 ? Math.min(1, Math.max(0, (heroX - spawnX) / span)) : 0;
  }
  if (riding) {
    b += 0.1;
  }
  return Math.min(1, Math.max(0, b));
}

export function cutoffForBrightness(b) {
  const clamped = Math.min(1, Math.max(0, b));
  return 900 + clamped * (9000 - 900);
}
