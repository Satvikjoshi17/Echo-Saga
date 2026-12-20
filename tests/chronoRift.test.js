import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ChronoRiftSim,
  MAX_BASE_ECHOES,
  LOOP_TICKS,
  SYMMETRY_MODES,
  EVENT_SPLIT,
  EVENT_NOVA,
  writeSymmetryPoint
} from '../src/core/ChronoRift.js';

test('ChronoRift pure core has zero Phaser, DOM, Web Audio, or random dependencies', () => {
  const src = fs.readFileSync('src/core/ChronoRift.js', 'utf8');
  assert.doesNotMatch(src, /phaser|window|document|AudioContext|Math\.random|Date\.now/);
});

test('ChronoRift simulation is strictly deterministic for identical input streams', () => {
  const a = new ChronoRiftSim(42);
  const b = new ChronoRiftSim(42);

  for (let t = 0; t < 420; t++) {
    const inp = {
      ax: Math.sin(t * 0.07),
      ay: Math.cos(t * 0.05),
      nova: t === 120 || t === 300,
      split: t === 180
    };
    a.tick(inp);
    b.tick(inp);
  }

  assert.equal(a.score, b.score);
  assert.equal(a.echoCount, b.echoCount);
  assert.equal(a.shardsCollected, b.shardsCollected);
  assert.equal(a.kills, b.kills);
  assert.equal(a.heroX, b.heroX);
  assert.equal(a.heroY, b.heroY);
});

test('ChronoRift fractures echoes on split/loop and caps base echoes at MAX_BASE_ECHOES', () => {
  const sim = new ChronoRiftSim(7);
  sim.reset({ seedEchoes: false });
  assert.equal(sim.echoCount, 0);

  let sawSplit = false;
  for (let t = 0; t < LOOP_TICKS * (MAX_BASE_ECHOES + 3); t++) {
    sim.tick({ ax: 0.6, ay: -0.4 });
    for (let i = 0; i < sim.eventCount; i++) {
      if (sim.eventType[i] === EVENT_SPLIT) sawSplit = true;
    }
  }
  assert.equal(sawSplit, true);
  assert.equal(sim.echoCount, MAX_BASE_ECHOES);
});

test('ChronoRift symmetry cloning expands coordinates accurately for 1x, 2x, 4x, and 8x', () => {
  const out = { x: 0, y: 0 };
  for (const mode of SYMMETRY_MODES) {
    writeSymmetryPoint(740, 260, mode, 0, out);
    assert.equal(out.x, 740);
    assert.equal(out.y, 260);
  }

  writeSymmetryPoint(740, 260, 2, 1, out);
  assert.equal(out.x, 540);
  assert.equal(out.y, 260);

  writeSymmetryPoint(740, 260, 4, 3, out);
  assert.equal(out.x, 540);
  assert.equal(out.y, 460);

  const sim = new ChronoRiftSim(99);
  sim.setSymmetryIndex(3); // 8x
  assert.equal(sim.symmetry, 8);
  assert.equal(sim.totalVisibleEchoes(), sim.echoCount * 8);
});

test('ChronoRift nova shockwave emits event and shatters nearby glitches', () => {
  const sim = new ChronoRiftSim(123);
  sim.glitchActive[0] = 1;
  sim.glitchX[0] = sim.heroX + 35;
  sim.glitchY[0] = sim.heroY;
  sim.glitchVx[0] = 0;
  sim.glitchVy[0] = 0;
  sim.glitchRadius[0] = 12;

  sim.tick({ nova: true });
  let sawNova = false;
  for (let i = 0; i < sim.eventCount; i++) {
    if (sim.eventType[i] === EVENT_NOVA) sawNova = true;
  }
  assert.equal(sawNova, true);

  for (let t = 0; t < 12; t++) {
    sim.tick({});
  }
  assert.equal(sim.glitchActive[0], 0);
  assert.ok(sim.kills >= 1);
  assert.ok(sim.score > 0);
});
