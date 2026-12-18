import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/core/levels.js';
import {
  STEPS_PER_LOOP,
  bpmForLoop,
  stepDuration,
  CHORDS,
  A_MINOR_PITCH_CLASSES,
  chordIndexForStep,
  midiToHz,
  BASE,
  LAYERS,
  brightnessFor,
  cutoffForBrightness
} from '../src/core/MusicData.js';

test('MusicData tempo and stepDuration align every level loop exactly', () => {
  assert.equal(bpmForLoop(12), 160);
  assert.equal(bpmForLoop(15), 128);
  assert.equal(bpmForLoop(16), 120);
  assert.equal(bpmForLoop(20), 96);
  assert.ok(Math.abs(bpmForLoop(18) - 106.6666666667) < 1e-6);

  for (const lvl of LEVELS) {
    const total = STEPS_PER_LOOP * stepDuration(lvl.loopSeconds);
    assert.ok(
      Math.abs(total - lvl.loopSeconds) < 1e-9,
      `Level ${lvl.id} loopSeconds mismatch: ${total}`
    );
  }
});

test('chordIndexForStep maps 128 steps across 4 chords and wraps cleanly', () => {
  assert.equal(chordIndexForStep(0), 0);
  assert.equal(chordIndexForStep(31), 0);
  assert.equal(chordIndexForStep(32), 1);
  assert.equal(chordIndexForStep(64), 2);
  assert.equal(chordIndexForStep(127), 3);
  assert.equal(chordIndexForStep(128), 0);
});

test('LAYERS patterns and harmonic pitch classes strictly stay inside A natural minor', () => {
  assert.equal(LAYERS.length, 7);
  const allowed = new Set(A_MINOR_PITCH_CLASSES);

  for (const layer of LAYERS) {
    assert.equal(layer.pattern.length, 16);
    for (const val of layer.pattern) {
      assert.ok(val === -1 || val === 0 || val === 1 || val === 2 || val === 3);
    }

    for (const chord of CHORDS) {
      for (const val of layer.pattern) {
        if (val === -1) continue;
        if (val === 3) {
          for (const note of chord) {
            const midi = note + layer.octave;
            assert.ok(allowed.has(((midi % 12) + 12) % 12));
          }
        } else {
          const midi = chord[val] + layer.octave;
          assert.ok(allowed.has(((midi % 12) + 12) % 12));
        }
      }
    }
  }

  for (const chord of CHORDS) {
    const bassMidi = chord[0] + BASE.bass.octave;
    assert.ok(allowed.has(((bassMidi % 12) + 12) % 12));
  }

  assert.ok(Math.abs(midiToHz(69) - 440) < 1e-9);
});

test('brightnessFor handles triggers, progress fallback, riding bonus, and clamping', () => {
  assert.equal(brightnessFor({ satisfied: 1, total: 2, riding: false }), 0.5);
  assert.equal(brightnessFor({ satisfied: 2, total: 2, riding: true }), 1);
  assert.equal(brightnessFor({ total: 0, heroX: 500, spawnX: 100, exitX: 900, riding: false }), 0.5);
  assert.ok(
    Math.abs(brightnessFor({ total: 0, heroX: 500, spawnX: 100, exitX: 900, riding: true }) - 0.6) < 1e-9
  );
  assert.equal(brightnessFor({ total: 0, heroX: -50, spawnX: 100, exitX: 900, riding: false }), 0);
  assert.equal(cutoffForBrightness(0), 900);
  assert.equal(cutoffForBrightness(1), 9000);
});
