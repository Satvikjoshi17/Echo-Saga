import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/core/levels.js';
import { parseLevel, validateAllLevels } from '../src/core/LevelParser.js';
import { ChapterManager } from '../src/core/ChapterManager.js';
import {
  loadSaveData,
  saveSaveData,
  recordLevelClear,
  setMutedPreference,
  getContinueLevelIndex
} from '../src/systems/Storage.js';
import { GRID_COLS, GRID_ROWS, RULES, TILE_SIZE } from '../src/config.js';

function inp(opts = {}) {
  return {
    held: {
      left: Boolean(opts.left),
      right: Boolean(opts.right),
      jump: Boolean(opts.holdJump)
    },
    pressed: {
      jump: Boolean(opts.pressJump),
      commit: Boolean(opts.commit),
      retry: Boolean(opts.retry),
      undo: Boolean(opts.undo),
      restartAll: Boolean(opts.restartAll)
    }
  };
}

function jumpWhenSpikeAhead(sim) {
  const hero = sim.hero;
  if (!hero.grounded) return false;
  const frontX = hero.x + hero.w;
  for (const spike of sim.level.spikes) {
    if (spike.x > frontX && spike.x - frontX < 28 && Math.abs(spike.y - hero.y) < TILE_SIZE) {
      return true;
    }
  }
  return false;
}

function jumpWhenWallAhead(sim) {
  const hero = sim.hero;
  if (!hero.grounded) return false;
  const probeCol = Math.floor((hero.x + hero.w + 8) / TILE_SIZE);
  const footRow = Math.floor((hero.y + hero.h - 2) / TILE_SIZE);
  return sim._isTileSolid(probeCol, footRow);
}

function walkToPlateAndCommit(mgr, plateIdx, maxTicks = 500, jumpMode = 'none') {
  const sim = mgr.simulation;
  let jumpingTicks = 0;
  for (let t = 0; t < maxTicks; t++) {
    const onPlate = sim.platePressed[plateIdx] === 1;
    let pressJump = false;
    if (!onPlate && sim.hero.grounded) {
      if (jumpMode === 'spike' && jumpWhenSpikeAhead(sim)) pressJump = true;
      else if (jumpMode === 'wall' && jumpWhenWallAhead(sim)) pressJump = true;
      else if (jumpMode === 'both' && (jumpWhenSpikeAhead(sim) || jumpWhenWallAhead(sim))) pressJump = true;
    }
    if (pressJump) jumpingTicks = 24;
    const holdJump = jumpingTicks > 0;
    if (jumpingTicks > 0) jumpingTicks--;

    const canCommit = sim.tickCount >= RULES.commitCooldownTicks;
    const res = mgr.tick(
      inp({
        right: !onPlate,
        pressJump,
        holdJump,
        commit: onPlate && canCommit
      })
    );
    if (res.event === 'committed') return true;
  }
  return false;
}

test('(h) all 9 levels parse and validate with exact 18x32 grids', () => {
  assert.equal(LEVELS.length, 15);
  const parsed = validateAllLevels(LEVELS);
  assert.equal(parsed.length, 15);

  for (const lvl of parsed) {
    assert.equal(lvl.rows.length, GRID_ROWS);
    for (const row of lvl.rows) {
      assert.equal(row.length, GRID_COLS);
    }
    assert.ok(lvl.spawn);
    assert.ok(lvl.exit);
  }
});

test('LevelParser rejects invalid dimensions, missing spawn/exit, missing door specs, and zero padSeconds', () => {
  const base = structuredClone(LEVELS[0]);

  const badRows = structuredClone(base);
  badRows.rows = badRows.rows.slice(0, 17);
  assert.throws(() => parseLevel(badRows), /expected 18 rows/);

  const noSpawn = structuredClone(base);
  noSpawn.rows[15] = noSpawn.rows[15].replace('P', '.');
  assert.throws(() => parseLevel(noSpawn), /missing spawn/);

  const noExit = structuredClone(base);
  noExit.rows[15] = noExit.rows[15].replace('E', '.');
  assert.throws(() => parseLevel(noExit), /missing exit/);

  const badDoor = structuredClone(base);
  badDoor.doors = {};
  assert.throws(() => parseLevel(badDoor), /missing a non-empty requires/);

  const badTrigger = structuredClone(base);
  badTrigger.doors.A.requires = ['d'];
  assert.throws(() => parseLevel(badTrigger), /missing trigger/);

  const badPad = structuredClone(LEVELS[4]);
  badPad.padSeconds = 0;
  assert.throws(() => parseLevel(badPad), /padSeconds must be > 0/);
});

test('Levels 1, 2, 3, 4, and 6 are each solvable in par chapters (3 stars)', () => {
  // Level 1 (par 2)
  {
    const mgr = new ChapterManager(parseLevel(LEVELS[0]), { readyTicks: 0, deathTicks: 0 });
    assert.equal(walkToPlateAndCommit(mgr, 0), true);
    let won = null;
    for (let t = 0; t < 400; t++) {
      const res = mgr.tick(inp({ right: true }));
      if (res.event === 'won') {
        won = res;
        break;
      }
    }
    assert.equal(won?.chaptersUsed, 2);
    assert.equal(won?.stars, 3);
  }

  // Level 2 (par 3)
  {
    const mgr = new ChapterManager(parseLevel(LEVELS[1]), { readyTicks: 0, deathTicks: 0 });
    assert.equal(walkToPlateAndCommit(mgr, 0), true);
    assert.equal(walkToPlateAndCommit(mgr, 1, 500, 'spike'), true);
    let won = null;
    let jumping = 0;
    for (let t = 0; t < 500; t++) {
      const pj = jumpWhenWallAhead(mgr.simulation) || jumpWhenSpikeAhead(mgr.simulation);
      if (pj) jumping = 22;
      const res = mgr.tick(inp({ right: true, pressJump: pj, holdJump: jumping > 0 }));
      if (jumping > 0) jumping--;
      if (res.event === 'won') {
        won = res;
        break;
      }
    }
    assert.equal(won?.chaptersUsed, 3);
    assert.equal(won?.stars, 3);
  }

  // Level 3 (par 3)
  {
    const mgr = new ChapterManager(parseLevel(LEVELS[2]), { readyTicks: 0, deathTicks: 0 });
    assert.equal(walkToPlateAndCommit(mgr, 0), true);
    assert.equal(walkToPlateAndCommit(mgr, 1, 500, 'wall'), true);
    let won = null;
    let jumping = 0;
    for (let t = 0; t < 500; t++) {
      const pj = jumpWhenWallAhead(mgr.simulation) || jumpWhenSpikeAhead(mgr.simulation);
      if (pj) jumping = 22;
      const res = mgr.tick(inp({ right: true, pressJump: pj, holdJump: jumping > 0 }));
      if (jumping > 0) jumping--;
      if (res.event === 'won') {
        won = res;
        break;
      }
    }
    assert.equal(won?.chaptersUsed, 3);
    assert.equal(won?.stars, 3);
  }

  // Level 4 (par 3): Ch 1 crawls under stairs to plate a, Ch 2 climbs stairs to plate b, Ch 3 climbs and exits
  {
    const mgr = new ChapterManager(parseLevel(LEVELS[3]), { readyTicks: 0, deathTicks: 0 });
    assert.equal(walkToPlateAndCommit(mgr, 0, 600, 'spike'), true);

    const shouldClimbStairs = (sim) => {
      if (!sim.hero.grounded) return false;
      // Jump onto first step (row 14, col 4-5) instead of walking into the 1-tile tunnel beneath it
      if (sim.hero.y + sim.hero.h === 16 * TILE_SIZE && sim.hero.x >= 2.3 * TILE_SIZE && sim.hero.x < 4 * TILE_SIZE) {
        return true;
      }
      return jumpWhenWallAhead(sim);
    };

    let ch2Committed = false;
    let j2 = 0;
    for (let t = 0; t < 700; t++) {
      const sim = mgr.simulation;
      const onB = sim.platePressed[1] === 1;
      const pj = !onB && shouldClimbStairs(sim);
      if (pj) j2 = 18;
      const res = mgr.tick(
        inp({
          right: !onB,
          pressJump: pj,
          holdJump: j2 > 0,
          commit: onB && sim.tickCount >= RULES.commitCooldownTicks
        })
      );
      if (j2 > 0) j2--;
      if (res.event === 'committed') {
        ch2Committed = true;
        break;
      }
    }
    assert.equal(ch2Committed, true);

    let won = null;
    let j3 = 0;
    for (let t = 0; t < 700; t++) {
      const pj = shouldClimbStairs(mgr.simulation);
      if (pj) j3 = 18;
      const res = mgr.tick(inp({ right: true, pressJump: pj, holdJump: j3 > 0 }));
      if (j3 > 0) j3--;
      if (res.event === 'won') {
        won = res;
        break;
      }
    }
    assert.equal(won?.chaptersUsed, 3);
    assert.equal(won?.stars, 3);
  }

  // Level 6 (par 4): Ch 1 plate a, Ch 2 plate b, Ch 3 plate c, Ch 4 exit
  {
    const mgr = new ChapterManager(parseLevel(LEVELS[5]), { readyTicks: 0, deathTicks: 0 });
    assert.equal(walkToPlateAndCommit(mgr, 0), true);

    const shouldJumpLevel6 = (sim, climbToTop = false) => {
      if (!sim.hero.grounded) return false;
      const feetRow = Math.round((sim.hero.y + sim.hero.h) / TILE_SIZE);
      if (jumpWhenWallAhead(sim)) return true;
      if (feetRow === 14 && sim.hero.x >= 8.8 * TILE_SIZE) return true;
      if (feetRow === 12 && sim.hero.x >= 12.0 * TILE_SIZE) return true;
      if (climbToTop && feetRow === 10 && sim.hero.x >= 18.8 * TILE_SIZE) return true;
      return false;
    };

    // Ch 2: climb steps onto middle platform (row 10, col 14..19) to plate b
    let ch2Done = false;
    let j2 = 0;
    for (let t = 0; t < 700; t++) {
      const sim = mgr.simulation;
      const onB = sim.platePressed[1] === 1;
      const pj = !onB && shouldJumpLevel6(sim, false);
      if (pj) j2 = 22;
      const res = mgr.tick(
        inp({
          right: !onB,
          pressJump: pj,
          holdJump: j2 > 0,
          commit: onB && sim.tickCount >= RULES.commitCooldownTicks
        })
      );
      if (j2 > 0) j2--;
      if (res.event === 'committed') {
        ch2Done = true;
        break;
      }
    }
    assert.equal(ch2Done, true);

    // Ch 3: climb steps -> middle platform -> top platform (row 8, col 21..26) -> plate c
    let ch3Done = false;
    let j3 = 0;
    for (let t = 0; t < 700; t++) {
      const sim = mgr.simulation;
      const onC = sim.platePressed[2] === 1;
      const pj = !onC && shouldJumpLevel6(sim, true);
      if (pj) j3 = 22;
      const res = mgr.tick(
        inp({
          right: !onC,
          pressJump: pj,
          holdJump: j3 > 0,
          commit: onC && sim.tickCount >= RULES.commitCooldownTicks
        })
      );
      if (j3 > 0) j3--;
      if (res.event === 'committed') {
        ch3Done = true;
        break;
      }
    }
    assert.equal(ch3Done, true);

    // Ch 4: climb over steps, jump spikes, pass door A to exit E
    let won = null;
    let j4 = 0;
    for (let t = 0; t < 700; t++) {
      const sim = mgr.simulation;
      const pj =
        sim.hero.grounded &&
        (jumpWhenWallAhead(sim) ||
          jumpWhenSpikeAhead(sim) ||
          (Math.round((sim.hero.y + sim.hero.h) / TILE_SIZE) === 14 && sim.hero.x >= 8.8 * TILE_SIZE));
      if (pj) j4 = 24;
      const res = mgr.tick(inp({ right: true, pressJump: pj, holdJump: j4 > 0 }));
      if (j4 > 0) j4--;
      if (res.event === 'won') {
        won = res;
        break;
      }
    }
    assert.equal(won?.chaptersUsed, 4);
    assert.equal(won?.stars, 3);
  }
});

test('Level 5 cannot be solved in a single chapter and IS solved in 2 chapters by waiting in Chapter I', () => {
  const level5 = parseLevel(LEVELS[4]);

  // Single-chapter sprint: door B closes before hero can reach it
  {
    const mgr = new ChapterManager(level5, { readyTicks: 0, deathTicks: 0 });
    let won = false;
    let jumping = 0;
    for (let t = 0; t < 400; t++) {
      const pj = jumpWhenSpikeAhead(mgr.simulation);
      if (pj) jumping = 22;
      const res = mgr.tick(inp({ right: true, pressJump: pj, holdJump: jumping > 0 }));
      if (jumping > 0) jumping--;
      if (res.event === 'won') {
        won = true;
        break;
      }
    }
    assert.equal(won, false);
    assert.equal(mgr.simulation.doorOpen[0], 0);
  }

  // Two-chapter solution: Ch 1 waits 115 ticks (~1.9s) at spawn, then steps onto pad 1 and commits
  {
    const mgr = new ChapterManager(level5, { readyTicks: 0, deathTicks: 0 });
    let committed = false;
    for (let t = 0; t < 400; t++) {
      const sim = mgr.simulation;
      const walkRight = t >= 115;
      const padFired = sim.padActive[0] === 1;
      const res = mgr.tick(
        inp({
          right: walkRight && !padFired,
          commit: padFired && sim.tickCount >= RULES.commitCooldownTicks
        })
      );
      if (res.event === 'committed') {
        committed = true;
        break;
      }
    }
    assert.equal(committed, true);

    let won = null;
    let jumping = 0;
    for (let t = 0; t < 400; t++) {
      const pj = jumpWhenSpikeAhead(mgr.simulation);
      if (pj) jumping = 22;
      const res = mgr.tick(inp({ right: true, pressJump: pj, holdJump: jumping > 0 }));
      if (jumping > 0) jumping--;
      if (res.event === 'won') {
        won = res;
        break;
      }
    }
    assert.equal(won?.chaptersUsed, 2);
    assert.equal(won?.stars, 3);
  }
});

test('Storage persists progress across reloads and gracefully handles disabled localStorage', () => {
  const prevWindow = globalThis.window;

  try {
    const store = new Map();
    globalThis.window = {
      localStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v))
      }
    };

    const initial = loadSaveData();
    assert.equal(initial.unlocked, 1);

    recordLevelClear(1, 2, 3, 6);
    recordLevelClear(1, 3, 2, 6);
    setMutedPreference(true);

    const reloaded = loadSaveData();
    assert.equal(reloaded.unlocked, 2);
    assert.equal(reloaded.stars[1], 3);
    assert.equal(reloaded.bestChapters[1], 2);
    assert.equal(reloaded.muted, true);
    assert.equal(getContinueLevelIndex(LEVELS), 1);

    // Disabled storage throwing SecurityError
    globalThis.window = {
      get localStorage() {
        throw new Error('SecurityError: storage disabled');
      }
    };
    const fallback = loadSaveData();
    assert.equal(fallback.unlocked, 1);
    assert.equal(saveSaveData(fallback), false);
    assert.doesNotThrow(() => recordLevelClear(2, 3, 3, 6));
  } finally {
    if (prevWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = prevWindow;
    }
  }
});
