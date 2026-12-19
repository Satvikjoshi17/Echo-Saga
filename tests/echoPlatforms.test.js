import test from 'node:test';
import assert from 'node:assert/strict';
import { PHYSICS, RULES, TILE_SIZE, TICK_RATE } from '../src/config.js';
import { LEVELS } from '../src/core/levels.js';
import { parseLevel, validateAllLevels } from '../src/core/LevelParser.js';
import { Simulation } from '../src/core/Simulation.js';
import { Recording } from '../src/core/Recording.js';
import { ChapterManager } from '../src/core/ChapterManager.js';
import { loadSaveData } from '../src/systems/Storage.js';
import { AudioSynth } from '../src/systems/AudioSynth.js';

function inp({ left = false, right = false, pressJump = false, holdJump = false, commit = false } = {}) {
  return {
    held: { left, right, jump: holdJump || pressJump },
    pressed: { jump: pressJump, commit, retry: false, undo: false }
  };
}

function makeRoom(rowsOverride = null, extra = {}) {
  const baseRows = [
    '################################',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#.P..........................E.#',
    '################################',
    '################################'
  ];
  return parseLevel({
    id: 99,
    act: 2,
    echoPlatforms: true,
    name: 'Test Hard-Light Room',
    chapterTitle: 'Test',
    par: 2,
    loopSeconds: 15,
    doors: {},
    padSeconds: 0,
    rows: rowsOverride || baseRows,
    ...extra
  });
}

function makeConstantRecording(ticks, x, y) {
  const rec = new Recording(ticks + 4);
  for (let i = 0; i < ticks; i++) {
    rec.push(x, y, 1, 0);
  }
  return rec;
}

function runLevel7Bot() {
  const level7 = parseLevel(LEVELS[6]);
  const mgr = new ChapterManager(level7, { readyTicks: 0, deathTicks: 0 });

  // Chapter I: Run right, jump just before the spikes (col 10 = x 400), commit mid-air over spikes
  let ch1Done = false;
  let jumping = 0;
  for (let t = 0; t < 200; t++) {
    const sim = mgr.simulation;
    let pressJump = false;
    if (sim.hero.grounded && sim.hero.x >= 355 && jumping === 0) {
      pressJump = true;
      jumping = 24;
    }
    const holdJump = jumping > 0;
    if (jumping > 0) jumping--;

    // Commit mid-air around x >= 500 while high enough above the spikes
    const commit = !sim.hero.grounded && sim.hero.x >= 496 && sim.tickCount >= RULES.commitCooldownTicks;
    const res = mgr.tick(inp({ right: true, pressJump, holdJump, commit }));
    if (res.event === 'committed') {
      ch1Done = true;
      break;
    }
  }
  assert.equal(ch1Done, true, 'Chapter I should commit mid-air above spikes');

  // Chapter II: Wait briefly so Echo 1 freezes before jump apex, run, jump onto Echo 1, then jump to exit
  let won = null;
  jumping = 0;
  let jumpsDone = 0;
  for (let t = 0; t < 400; t++) {
    const sim = mgr.simulation;
    const waitTicks = 25;
    const walkRight = t >= waitTicks;
    let pressJump = false;

    if (walkRight && sim.hero.grounded) {
      if (jumpsDone === 0 && sim.hero.x >= 355) {
        // First jump from floor toward Echo 1
        pressJump = true;
        jumping = 24;
        jumpsDone = 1;
      } else if (sim.ridingEchoIndex === 0 && sim.hero.x >= 495) {
        // Second jump from on top of Echo 1 onto the far ledge
        pressJump = true;
        jumping = 24;
        jumpsDone = 2;
      }
    }

    const holdJump = jumping > 0;
    if (jumping > 0) jumping--;

    const res = mgr.tick(inp({ right: walkRight, pressJump, holdJump }));
    if (res.event === 'won') {
      won = res;
      break;
    }
    assert.notEqual(res.event, 'died', `Bot should not die on tick ${t}`);
  }

  return { mgr, won };
}

test('1. Validation: all 9 levels parse, Levels 1-6 echoPlatforms=false, Levels 7-9 echoPlatforms=true, Level 7 empty doors', () => {
  assert.equal(LEVELS.length, 12);
  const parsed = validateAllLevels(LEVELS);
  assert.equal(parsed.length, 12);

  for (let i = 0; i < 6; i++) {
    assert.equal(parsed[i].act, 1);
    assert.equal(parsed[i].echoPlatforms, false);
  }
  for (let i = 6; i < 9; i++) {
    assert.equal(parsed[i].act, 2);
    assert.equal(parsed[i].echoPlatforms, true);
  }
  assert.equal(parsed[6].id, 7);
  assert.equal(parsed[6].doorsList.length, 0);
});

test('2. Backward compatibility: echoes remain non-solid when echoPlatforms=false', () => {
  const level = makeRoom(null, { act: 1, echoPlatforms: false });
  const sim = new Simulation(level);

  // Echo fixed at spawn X, floating above floor (y = 560)
  const echo = makeConstantRecording(120, level.spawn.x, 560);
  sim.reset([echo]);

  // Place hero directly above echo and let hero fall downward
  sim.hero.x = level.spawn.x;
  sim.hero.y = 500;
  sim.hero.vy = 0;
  sim.hero.grounded = false;

  let passedThroughEchoY = false;
  for (let t = 0; t < 40; t++) {
    sim.step(inp());
    if (sim.hero.y + PHYSICS.playerBox.h > 560 && !sim.hero.grounded) {
      passedThroughEchoY = true;
    }
    assert.equal(sim.ridingEchoIndex, -1);
    assert.equal(sim.landedOnEcho, false);
    if (sim.hero.grounded) break;
  }

  assert.equal(passedThroughEchoY, true);
  assert.equal(sim.hero.y, 16 * TILE_SIZE - PHYSICS.playerBox.h);
});

test('3. One-way landing & pass-through: vy < 0 passes up through echo; vy >= 0 lands cleanly on top', () => {
  const level = makeRoom();
  const sim = new Simulation(level);

  // Hero spawns on floor at (86, 604). Place floating echo centered at same X, 76px above hero head (y = 528).
  // Max jump rise ~125px so hero jumps cleanly THROUGH y=528 to ~479 then lands on top of y=528!
  const echoY = 528;
  const echo = makeConstantRecording(180, level.spawn.x, echoY);
  sim.reset([echo]);

  let roseAboveEchoHead = false;
  let landedTick = -1;

  for (let t = 0; t < 90; t++) {
    const res = sim.step(inp({ pressJump: t === 0, holdJump: t < 24 }));
    assert.equal(res, 'running');

    if (sim.hero.vy < 0 && sim.hero.y < echoY) {
      roseAboveEchoHead = true;
      assert.equal(sim.ridingEchoIndex, -1, 'Should not catch while moving upward');
    }
    if (sim.landedOnEcho) {
      landedTick = t;
      assert.equal(sim.hero.y, echoY - PHYSICS.playerBox.h);
      assert.equal(sim.hero.grounded, true);
      assert.equal(sim.ridingEchoIndex, 0);
      assert.equal(sim.lastTickEvents.landedOnEcho, true);
      break;
    }
  }

  assert.equal(roseAboveEchoHead, true, 'Hero should pass upward through echo');
  assert.ok(landedTick > 0, 'Hero should land on echo after apex');

  // Next tick standing still keeps ridingEchoIndex === 0 and resets landedOnEcho
  sim.step(inp());
  assert.equal(sim.landedOnEcho, false);
  assert.equal(sim.ridingEchoIndex, 0);
  assert.equal(sim.hero.grounded, true);
  assert.equal(sim.hero.y, echoY - PHYSICS.playerBox.h);
});

test('4. Moving echo carry & no crush: carries by exact (dx, dy), jumps cleanly, never clips ceiling', () => {
  // Part A: Exact horizontal and vertical carry + clean jump off moving echo
  {
    const level = makeRoom();
    const sim = new Simulation(level);

    // Record echo moving horizontally (+2 px/tick) then diagonally (+2, -2 px/tick) then descending (+1, +2 px/tick)
    const rec = new Recording(120);
    let ex = 120;
    let ey = 560;
    for (let t = 0; t < 120; t++) {
      if (t >= 10 && t < 30) {
        ex += 2;
      } else if (t >= 30 && t < 50) {
        ex += 2;
        ey -= 2;
      } else if (t >= 50 && t < 70) {
        ex += 1;
        ey += 2;
      }
      rec.push(ex, ey, 1, 1);
    }

    sim.reset([rec]);
    // Start hero just above stationary echo so hero lands immediately by tick 4
    sim.hero.x = 120;
    sim.hero.y = 560 - PHYSICS.playerBox.h - 2;
    sim.hero.vy = 0;
    sim.hero.grounded = false;

    for (let t = 0; t < 10; t++) {
      sim.step(inp());
    }
    assert.equal(sim.ridingEchoIndex, 0);

    // Track horizontal + diagonal upward + downward carry ticks 10..65
    for (let t = 10; t < 65; t++) {
      const prevX = sim.hero.x;
      const expected = rec.poseAt(t);
      sim.step(inp());
      assert.equal(sim.ridingEchoIndex, 0, `Still riding on tick ${t}`);
      assert.equal(sim.hero.grounded, true, `Grounded on moving echo at tick ${t}`);
      assert.equal(sim.carriedByEcho, true);
      assert.ok(Math.abs(sim.hero.x - expected.x) < 1e-4, `Carried X matches echo at tick ${t}`);
      assert.ok(Math.abs(sim.hero.y - (expected.y - PHYSICS.playerBox.h)) < 1e-4, `Carried Y matches echo at tick ${t}`);
      assert.notEqual(sim.hero.x, prevX);
    }

    // Jump off moving echo cleanly
    sim.step(inp({ pressJump: true, holdJump: true }));
    assert.equal(sim.lastTickEvents.jumped, true);
    assert.equal(sim.ridingEchoIndex, -1);
    assert.ok(sim.hero.vy < 0);
  }

  // Part B: Ceiling crush prevention
  {
    const rows = [
      '################################',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..#######.....................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#.P..........................E.#',
      '################################',
      '################################'
    ];
    const level = makeRoom(rows);
    const sim = new Simulation(level);
    const ceilingBottom = 12 * TILE_SIZE; // row 11 spans y=440..480

    // Echo starts below ceiling and moves upward toward and past row 11
    const rec = new Recording(60);
    for (let t = 0; t < 60; t++) {
      rec.push(160, 520 - t * 3, 1, 2);
    }

    sim.reset([rec]);
    sim.hero.x = 160;
    sim.hero.y = 520 - PHYSICS.playerBox.h;
    sim.hero.vy = 0;
    sim.hero.grounded = true;

    for (let t = 0; t < 35; t++) {
      sim.step(inp());
      assert.ok(
        sim.hero.y >= ceilingBottom,
        `Hero must never be pushed into solid ceiling at y=${sim.hero.y} (ceilingBottom=${ceilingBottom})`
      );
    }
    assert.equal(sim.ridingEchoIndex, -1, 'Should detach instead of crushing into ceiling');
  }
});

test('5. Unsolvable solo proof (Level 7): max-speed jump without Hard-Light Echo dies on spikes', () => {
  const level7 = parseLevel(LEVELS[6]);
  const mgr = new ChapterManager(level7, { readyTicks: 0, deathTicks: 0 });

  let died = false;
  let jumping = 0;
  for (let t = 0; t < 200; t++) {
    const sim = mgr.simulation;
    let pressJump = false;
    // Best possible jump right on the last safe ground pixel before col 10 spikes (x=400)
    if (sim.hero.grounded && sim.hero.x >= 368 && jumping === 0) {
      pressJump = true;
      jumping = 30;
    }
    const holdJump = jumping > 0;
    if (jumping > 0) jumping--;

    const res = mgr.tick(inp({ right: true, pressJump, holdJump }));
    if (res.event === 'died') {
      died = true;
      break;
    }
    assert.notEqual(res.event, 'won');
  }

  assert.equal(died, true, 'Solo hero cannot clear Level 7 6-tile chasm without an echo platform');
});

test('6. Full bot clear (Level 7): solves Leap of Faith in 2 chapters (par 2, 3 stars)', () => {
  const { won } = runLevel7Bot();
  assert.ok(won, 'Level 7 bot should win');
  assert.equal(won.chaptersUsed, 2);
  assert.equal(won.stars, 3);
});

test('7. Determinism: running Level 7 bot twice produces byte-identical Float32Array recordings', () => {
  const run1 = runLevel7Bot();
  const run2 = runLevel7Bot();

  assert.equal(run1.mgr.completedRecordings.length, 2);
  assert.equal(run2.mgr.completedRecordings.length, 2);

  for (let i = 0; i < 2; i++) {
    const recA = run1.mgr.completedRecordings[i];
    const recB = run2.mgr.completedRecordings[i];
    assert.equal(recA.length, recB.length);
    assert.deepEqual(recA.toFloat32Array(), recB.toFloat32Array());
  }
});

test('Storage forward migration: clearing Level 6 in v1.0 automatically unlocks Level 7', () => {
  const prevWindow = globalThis.window;
  try {
    const store = new Map();
    store.set(
      'echoSaga.v1',
      JSON.stringify({
        unlocked: 6,
        stars: { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 2 },
        bestChapters: { 6: 5 },
        muted: false,
        reduceEffects: false
      })
    );
    globalThis.window = {
      localStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v))
      }
    };

    const migrated = loadSaveData();
    assert.equal(migrated.unlocked, 7);
    assert.equal(migrated.stars[6], 2);
  } finally {
    if (prevWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = prevWindow;
    }
  }
});

test('Act II Bonus Check: Levels 8 and 9 are solvable within par using Hard-Light echoes', () => {
  // Level 8 (Sky Elevator, par 3, sky floor at row 11 => top y=440, hero floor at y=604)
  {
    const level8 = parseLevel(LEVELS[7]);
    const mgr = new ChapterManager(level8, { readyTicks: 0, deathTicks: 0 });

    // Chapter I: Walk to plate a (col 8 => x ~ 320), commit
    let ch1 = false;
    for (let t = 0; t < 200; t++) {
      const sim = mgr.simulation;
      const onPlate = sim.platePressed[0] === 1;
      const res = mgr.tick(
        inp({
          right: !onPlate,
          commit: onPlate && sim.tickCount >= RULES.commitCooldownTicks
        })
      );
      if (res.event === 'committed') {
        ch1 = true;
        break;
      }
    }
    assert.equal(ch1, true);

    // Chapter II: Run near col 15 (x ~ 580), stop, jump up and commit mid-air near apex (y ~ 485)
    let ch2 = false;
    let jumping = 0;
    for (let t = 0; t < 240; t++) {
      const sim = mgr.simulation;
      const reachedX = sim.hero.x >= 580;
      const stopped = reachedX && Math.abs(sim.hero.vx) < 1;
      let pressJump = false;
      if (stopped && sim.hero.grounded && jumping === 0) {
        pressJump = true;
        jumping = 24;
      }
      const holdJump = jumping > 0;
      if (jumping > 0) jumping--;

      const commit = !sim.hero.grounded && sim.hero.y <= 535 && sim.tickCount >= RULES.commitCooldownTicks;
      const res = mgr.tick(inp({ right: !reachedX, pressJump, holdJump, commit }));
      if (res.event === 'committed') {
        ch2 = true;
        break;
      }
    }
    assert.equal(ch2, true);

    // Chapter III: Wait until Echo 2 reaches apex, jump onto Echo 2 (col 15, y~485), then jump onto sky ledge (col 17, y=440) and exit
    const echo2Rec = mgr.echoes[1];
    const echo2Final = echo2Rec.poseAt(echo2Rec.length - 1);
    let won = null;
    jumping = 0;
    let stepStage = 0;
    for (let t = 0; t < 500; t++) {
      const sim = mgr.simulation;
      const echo2Ready = t >= echo2Rec.length - 25;
      let pressJump = false;
      let moveRight = false;

      if (stepStage === 0) {
        moveRight = sim.hero.x < echo2Final.x - 95;
        if (!moveRight && echo2Ready && sim.hero.grounded) {
          pressJump = true;
          jumping = 24;
          stepStage = 1;
        }
      } else if (stepStage === 1) {
        moveRight = sim.hero.x < echo2Final.x;
        if (sim.ridingEchoIndex === 1) {
          pressJump = true;
          jumping = 24;
          stepStage = 2;
          moveRight = true;
        }
      } else {
        moveRight = true;
      }

      const holdJump = jumping > 0;
      if (jumping > 0) jumping--;

      const res = mgr.tick(inp({ right: moveRight, pressJump, holdJump }));
      if (res.event === 'won') {
        won = res;
        break;
      }
    }
    assert.ok(won, 'Level 8 should be solvable in 3 chapters');
    assert.equal(won.chaptersUsed, 3);
    assert.equal(won.stars, 3);
  }

  // Level 9 (The Grand Bridge, par 4)
  {
    const level9 = parseLevel(LEVELS[8]);
    const mgr = new ChapterManager(level9, { readyTicks: 0, deathTicks: 0 });

    // Chapter I: Run under alcove, jump before spikes (col 9 = x 360), freeze mid-air over spikes around x >= 470
    let ch1 = false;
    let jumping = 0;
    for (let t = 0; t < 240; t++) {
      const sim = mgr.simulation;
      let pressJump = false;
      if (sim.hero.grounded && sim.hero.x >= 325 && jumping === 0) {
        pressJump = true;
        jumping = 24;
      }
      const holdJump = jumping > 0;
      if (jumping > 0) jumping--;

      const commit = !sim.hero.grounded && sim.hero.x >= 468 && sim.tickCount >= RULES.commitCooldownTicks;
      const res = mgr.tick(inp({ right: true, pressJump, holdJump, commit }));
      if (res.event === 'committed') {
        ch1 = true;
        break;
      }
    }
    assert.equal(ch1, true);

    // Chapter II: Vault off Echo 1 across spikes onto plate a (col 18 = x 720), commit
    let ch2 = false;
    jumping = 0;
    let jumps = 0;
    for (let t = 0; t < 350; t++) {
      const sim = mgr.simulation;
      const waitTicks = 25;
      const walkRight = t >= waitTicks && sim.platePressed[0] === 0;
      let pressJump = false;
      if (t >= waitTicks && sim.hero.grounded) {
        if (jumps === 0 && sim.hero.x >= 325) {
          pressJump = true;
          jumping = 24;
          jumps = 1;
        } else if (sim.ridingEchoIndex === 0 && sim.hero.x >= 468) {
          pressJump = true;
          jumping = 24;
          jumps = 2;
        }
      }
      const holdJump = jumping > 0;
      if (jumping > 0) jumping--;

      const res = mgr.tick(
        inp({
          right: walkRight,
          pressJump,
          holdJump,
          commit: sim.platePressed[0] === 1 && sim.tickCount >= RULES.commitCooldownTicks
        })
      );
      if (res.event === 'committed') {
        ch2 = true;
        break;
      }
    }
    assert.equal(ch2, true);

    // Chapter III: Wait 175 ticks, run/jump onto pad alcove (row 14 col 4-6, pad 1 at col 5 row 13), fire pad 1 & commit
    let ch3 = false;
    jumping = 0;
    for (let t = 0; t < 400; t++) {
      const sim = mgr.simulation;
      const startWalk = t >= 175;
      let pressJump = false;
      if (startWalk && sim.hero.grounded && sim.hero.x >= 100 && jumping === 0) {
        pressJump = true;
        jumping = 22;
      }
      const holdJump = jumping > 0;
      if (jumping > 0) jumping--;
      const padFired = sim.padActive[0] === 1;
      const res = mgr.tick(
        inp({
          right: startWalk && !padFired,
          pressJump,
          holdJump,
          commit: padFired && sim.tickCount >= RULES.commitCooldownTicks
        })
      );
      if (res.event === 'committed') {
        ch3 = true;
        break;
      }
    }
    assert.equal(ch3, true);

    // Chapter IV: Dash across Echo 1, through open Door A & timed Door B into Exit E (col 29)
    let won = null;
    jumping = 0;
    jumps = 0;
    for (let t = 0; t < 450; t++) {
      const sim = mgr.simulation;
      const waitTicks = 25;
      const walkRight = t >= waitTicks;
      let pressJump = false;
      if (walkRight && sim.hero.grounded) {
        if (jumps === 0 && sim.hero.x >= 325) {
          pressJump = true;
          jumping = 24;
          jumps = 1;
        } else if (sim.ridingEchoIndex === 0 && sim.hero.x >= 468) {
          pressJump = true;
          jumping = 24;
          jumps = 2;
        }
      }
      const holdJump = jumping > 0;
      if (jumping > 0) jumping--;

      const res = mgr.tick(inp({ right: walkRight, pressJump, holdJump }));
      if (res.event === 'won') {
        won = res;
        break;
      }
    }
    assert.ok(won, 'Level 9 should be solvable in 4 chapters');
    assert.equal(won.chaptersUsed, 4);
    assert.equal(won.stars, 3);
  }
});

test('AudioSynth.playEchoLand executes safely with and without mute', () => {
  const synth = new AudioSynth();
  assert.doesNotThrow(() => {
    synth.playEchoLand();
    synth.setMuted(true);
    synth.playEchoLand();
  });
});
