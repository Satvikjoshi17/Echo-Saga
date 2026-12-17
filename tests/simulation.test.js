import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LEVELS } from '../src/core/levels.js';
import { parseLevel } from '../src/core/LevelParser.js';
import { Simulation } from '../src/core/Simulation.js';
import { Recording } from '../src/core/Recording.js';
import { TILE_SIZE, PHYSICS } from '../src/config.js';

function makeInput(left = false, right = false, holdJump = false, pressJump = false, commit = false) {
  return {
    held: { left, right, jump: holdJump },
    pressed: { jump: pressJump, commit, retry: false, undo: false, restartAll: false }
  };
}

function makeRoom(rows, overrides = {}) {
  return parseLevel({
    id: 99,
    name: 'Test Room',
    par: 2,
    loopSeconds: 10,
    padSeconds: 0,
    doors: {},
    rows,
    ...overrides
  });
}

function emptyRows(overrides = {}) {
  const grid = Array.from({ length: 18 }, (_, r) => {
    if (r === 0 || r === 16 || r === 17) return '#'.repeat(32);
    return '#' + '.'.repeat(30) + '#';
  });
  for (const [r, str] of Object.entries(overrides)) {
    grid[Number(r)] = str;
  }
  return grid;
}

test('pure core modules contain no Phaser imports, Math.random, Date.now, or DOM', () => {
  const simSrc = fs.readFileSync(new URL('../src/core/Simulation.js', import.meta.url), 'utf8');
  const mgrSrc = fs.readFileSync(new URL('../src/core/ChapterManager.js', import.meta.url), 'utf8');
  for (const src of [simSrc, mgrSrc]) {
    assert.equal(/\bphaser\b/i.test(src), false);
    assert.equal(/\bMath\.random\b/.test(src), false);
    assert.equal(/\bDate\.now\b/.test(src), false);
    assert.equal(/\bwindow\b|\bdocument\b/.test(src), false);
  }
});

test('(a) determinism: identical scripted input produces byte-identical recordings', () => {
  const level = parseLevel(LEVELS[1]);
  const script = [];
  for (let t = 0; t < 180; t++) {
    const right = t >= 5 && t < 150;
    const pressJump = t === 45 || t === 95;
    const holdJump = (t >= 45 && t < 65) || (t >= 95 && t < 105);
    script.push(makeInput(false, right, holdJump, pressJump, false));
  }

  const simA = new Simulation(level);
  const simB = new Simulation(level);
  for (const inp of script) {
    simA.step(inp);
    simB.step(inp);
  }

  const bytesA = new Uint8Array(simA.recording.toFloat32Array().buffer);
  const bytesB = new Uint8Array(simB.recording.toFloat32Array().buffer);
  assert.equal(bytesA.length, bytesB.length);
  assert.deepEqual(bytesA, bytesB);
});

test('(b) hero lands, walks, and jumps 2 tiles up onto a step', () => {
  const rows = emptyRows({
    14: '#.P.....####...................#',
    15: '#.......####................E..#'
  });
  const level = makeRoom(rows);
  const sim = new Simulation(level);

  // Hero spawns in the air (row 14) and must fall and land on the floor (row 16)
  assert.equal(sim.hero.grounded, false);
  for (let t = 0; t < 40; t++) {
    sim.step(makeInput());
    if (sim.hero.grounded) break;
  }
  assert.equal(sim.hero.grounded, true);
  assert.equal(sim.hero.y + PHYSICS.playerBox.h, 16 * TILE_SIZE);

  // Walk right toward the 2-tile step (col 8, x=320)
  const startX = sim.hero.x;
  for (let t = 0; t < 45; t++) {
    sim.step(makeInput(false, true, false, false));
  }
  assert.ok(sim.hero.x > startX + 100);
  assert.equal(sim.hero.grounded, true);

  // Jump 2 tiles up onto the step (rows 14-15, top at row 14 -> y=560)
  let landedOnStep = false;
  for (let t = 0; t < 80; t++) {
    const pressJump = t === 0;
    const holdJump = t < 30;
    sim.step(makeInput(false, true, holdJump, pressJump));
    if (sim.hero.grounded && sim.hero.y + PHYSICS.playerBox.h === 14 * TILE_SIZE) {
      landedOnStep = true;
      break;
    }
  }
  assert.equal(landedOnStep, true);
});

test('(c) plate pressed by an echo opens a door for the hero', () => {
  const level = parseLevel(LEVELS[0]);
  // Echo stands on plate a (col 8 -> x = 326, y = 604)
  const echoRec = new Recording();
  for (let t = 0; t < 120; t++) {
    echoRec.push(8 * TILE_SIZE + 6, 15 * TILE_SIZE + 4, 1, 0);
  }

  const sim = new Simulation(level);
  assert.equal(sim.doorOpen[0], 0);

  sim.reset([echoRec]);
  assert.equal(sim.platePressed[0], 1);
  assert.equal(sim.doorOpen[0], 1);
});

test('(d) pad rising-edge timing: door opens at press tick and closes exactly padSeconds later even if echo stays', () => {
  const rows = emptyRows({
    12: '#..............A...............#',
    13: '#..............A...............#',
    14: '#..............A...............#',
    15: '#.P.....1......A............E..#'
  });
  const level = makeRoom(rows, {
    padSeconds: 2.0,
    doors: { A: { requires: ['1'], logic: 'all' } }
  });

  // Echo starts off pad (x=86) for ticks 0..9, then moves onto pad 1 (col 8, x=326) at tick 10 and stays forever.
  const echoRec = new Recording();
  for (let t = 0; t < 200; t++) {
    const x = t < 10 ? 86 : 8 * TILE_SIZE + 6;
    echoRec.push(x, 15 * TILE_SIZE + 4, 1, 0);
  }

  const sim = new Simulation(level);
  sim.reset([echoRec]);
  assert.equal(sim.doorOpen[0], 0);

  const openTicks = [];
  for (let t = 0; t < 150; t++) {
    sim.step(makeInput());
    if (sim.doorOpen[0] === 1) {
      openTicks.push(t);
    }
  }

  // Rising edge happens at tick 10 -> timer = 120.
  // Ticks 10..129 (120 ticks) have timer 120..1 (open). Tick 130 has timer 0 (closed).
  assert.equal(openTicks[0], 10);
  assert.equal(openTicks.length, 120);
  assert.equal(openTicks[openTicks.length - 1], 129);
  assert.equal(sim.doorOpen[0], 0);
});

test('(e) closed door is solid and open door is passable', () => {
  const level = parseLevel(LEVELS[0]);
  const sim = new Simulation(level);

  // Without echo, walk right until blocked by closed door A (col 16 -> x = 640)
  for (let t = 0; t < 200; t++) {
    sim.step(makeInput(false, true, false, false));
  }
  assert.equal(sim.doorOpen[0], 0);
  assert.equal(sim.hero.x + PHYSICS.playerBox.w, 16 * TILE_SIZE);

  // With echo holding plate a, walk right past col 16
  const echoRec = new Recording();
  echoRec.push(8 * TILE_SIZE + 6, 15 * TILE_SIZE + 4, 1, 0);
  sim.reset([echoRec]);
  for (let t = 0; t < 200; t++) {
    sim.step(makeInput(false, true, false, false));
  }
  assert.ok(sim.hero.x > 16 * TILE_SIZE);
});

test('(f) door never crushes the hero when its plate releases while hero overlaps door', () => {
  const level = parseLevel(LEVELS[0]);
  // Echo stands on plate a for ticks 0..179, then steps off at tick 180
  const echoRec = new Recording();
  for (let t = 0; t < 240; t++) {
    const x = t < 180 ? 8 * TILE_SIZE + 6 : 2 * TILE_SIZE + 6;
    echoRec.push(x, 15 * TILE_SIZE + 4, 1, 0);
  }

  const sim = new Simulation(level);
  sim.reset([echoRec]);

  // Walk hero to inside door A (col 16, x=640..680) before tick 180
  let overlappedDoor = false;
  for (let t = 0; t < 195; t++) {
    const inDoor = sim.hero.x + PHYSICS.playerBox.w > 16 * TILE_SIZE && sim.hero.x < 17 * TILE_SIZE;
    // Stop inside the door once reached
    sim.step(makeInput(false, !inDoor, false, false));
    if (t >= 180) {
      overlappedDoor = true;
      assert.equal(sim.doorLogicallyOpen[0], 0);
      assert.equal(sim.doorOpen[0], 1);
    }
  }
  assert.equal(overlappedDoor, true);

  // Once hero walks clear of the door, it closes
  for (let t = 0; t < 20; t++) {
    sim.step(makeInput(false, true, false, false));
  }
  assert.ok(sim.hero.x >= 17 * TILE_SIZE);
  assert.equal(sim.doorOpen[0], 0);
});
