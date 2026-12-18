import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { rewindDurationSeconds, rewindFrameIndex } from '../src/core/RewindMath.js';

test('rewindFrameIndex and rewindDurationSeconds satisfy boundary and monotonicity invariants', () => {
  assert.equal(rewindFrameIndex(100, 0), 99);
  assert.equal(rewindFrameIndex(100, 1), 0);
  assert.equal(rewindFrameIndex(1, 0.5), 0);
  assert.equal(rewindFrameIndex(0, 0.5), 0);
  assert.equal(rewindFrameIndex(100, -0.5), 99);
  assert.equal(rewindFrameIndex(100, 1.5), 0);

  let prev = Infinity;
  for (let i = 0; i <= 100; i++) {
    const idx = rewindFrameIndex(100, i / 100);
    assert.ok(idx <= prev, `Expected monotonic non-increasing at step ${i}: ${idx} > ${prev}`);
    prev = idx;
  }

  assert.equal(rewindDurationSeconds(false), 0.6);
  assert.equal(rewindDurationSeconds(true), 0.2);
});

test('Step 10 pure core modules contain no Phaser, AudioContext, DOM, or Math.random', () => {
  const files = [
    'src/core/EchoEvents.js',
    'src/core/MusicData.js',
    'src/core/RewindMath.js'
  ];

  for (const rel of files) {
    const src = fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
    assert.equal(/phaser/i.test(src), false, `${rel} must not reference Phaser`);
    assert.equal(/AudioContext/.test(src), false, `${rel} must not reference AudioContext`);
    assert.equal(/\bwindow\b/.test(src), false, `${rel} must not reference window`);
    assert.equal(/\bdocument\b/.test(src), false, `${rel} must not reference document`);
    assert.equal(/Math\.random/.test(src), false, `${rel} must not call Math.random`);
  }
});
