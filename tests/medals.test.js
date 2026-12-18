import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RULES } from '../src/config.js';
import { LEVELS } from '../src/core/levels.js';
import { parseLevel } from '../src/core/LevelParser.js';
import { ChapterManager } from '../src/core/ChapterManager.js';
import { Recording } from '../src/core/Recording.js';
import {
  evaluateMedals,
  swiftTickBudget,
  formatMedalLabels,
  countMedals
} from '../src/core/Medals.js';
import { loadSaveData, recordLevelClear } from '../src/systems/Storage.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(k, String(v));
    }
  };
}

function makeRec(ticks) {
  const r = new Recording(Math.max(4, ticks));
  for (let i = 0; i < ticks; i++) r.push(100, 500, 1, 0);
  return r;
}

test('Medals pure core module has zero Phaser, DOM, or random dependencies', () => {
  const src = fs.readFileSync('src/core/Medals.js', 'utf8');
  assert.doesNotMatch(src, /phaser|window|document|Math\.random|Date\.now/);
});

test('evaluateMedals awards Swift and Flawless under clean par fast clear and rejects deaths/retries', () => {
  const lvl1 = parseLevel(LEVELS[0]);
  const budget = swiftTickBudget(lvl1);
  assert.equal(budget, Math.round(lvl1.par * lvl1.loopSeconds * 60 * 0.55));

  const perfect = evaluateMedals({
    parsedLevel: lvl1,
    completedRecordings: [makeRec(50), makeRec(230)],
    chaptersUsed: 2,
    deathsInRun: 0,
    retriesInRun: 0
  });
  assert.equal(perfect.swift, true);
  assert.equal(perfect.flawless, true);
  assert.deepEqual(formatMedalLabels(perfect), ['Swift', 'Flawless']);

  const withDeath = evaluateMedals({
    parsedLevel: lvl1,
    completedRecordings: [makeRec(50), makeRec(230)],
    chaptersUsed: 2,
    deathsInRun: 1,
    retriesInRun: 0
  });
  assert.equal(withDeath.swift, true);
  assert.equal(withDeath.flawless, false);

  const slowRun = evaluateMedals({
    parsedLevel: lvl1,
    completedRecordings: [makeRec(500), makeRec(500)],
    chaptersUsed: 2,
    deathsInRun: 0,
    retriesInRun: 0
  });
  assert.equal(slowRun.swift, false);
  assert.equal(slowRun.flawless, true);
});

test('ChapterManager tracks totalDeaths and totalRetriesOrUndos across retries/deaths and resets on restartLevel', () => {
  const lvl1 = parseLevel(LEVELS[0]);
  const mgr = new ChapterManager(lvl1, { readyTicks: 0, deathTicks: 0 });
  mgr.tick({ held: { left: false, right: false, jump: false }, pressed: { retry: true } });
  mgr.tick({ held: { left: false, right: false, jump: false }, pressed: { commit: false } });
  assert.equal(mgr.totalRetriesOrUndos, 1);
  mgr.restartLevel();
  assert.equal(mgr.totalRetriesOrUndos, 0);
  assert.equal(mgr.totalDeaths, 0);
});

test('Storage persists and OR-merges Swift and Flawless medals', () => {
  const prevWindow = globalThis.window;
  globalThis.window = { localStorage: createMemoryStorage() };
  try {
    recordLevelClear(1, 3, 2, 9, { swift: true, flawless: false });
    let save = loadSaveData();
    assert.deepEqual(save.medals[1], { swift: true, flawless: false });

    recordLevelClear(1, 3, 2, 9, { swift: false, flawless: true });
    save = loadSaveData();
    assert.deepEqual(save.medals[1], { swift: true, flawless: true });
    assert.equal(countMedals(save.medals), 2);
  } finally {
    globalThis.window = prevWindow;
  }
});

test('Level 1 bot achieves both Swift and Flawless medals cleanly', () => {
  const lvl1 = parseLevel(LEVELS[0]);
  const mgr = new ChapterManager(lvl1, { readyTicks: 0, deathTicks: 0 });
  for (let t = 0; t < 400; t++) {
    const onPlate = mgr.simulation.platePressed[0] === 1;
    const res = mgr.tick({
      held: { left: false, right: !onPlate, jump: false },
      pressed: { jump: false, commit: onPlate && mgr.simulation.tickCount >= RULES.commitCooldownTicks }
    });
    if (res.event === 'committed') break;
  }
  let win = null;
  for (let t = 0; t < 400; t++) {
    const res = mgr.tick({
      held: { left: false, right: true, jump: false },
      pressed: { jump: false, commit: false }
    });
    if (res.event === 'won') {
      win = res;
      break;
    }
  }
  assert.ok(win);
  const m = evaluateMedals({
    parsedLevel: lvl1,
    completedRecordings: mgr.completedRecordings,
    chaptersUsed: win.chaptersUsed,
    deathsInRun: mgr.totalDeaths,
    retriesInRun: mgr.totalRetriesOrUndos
  });
  assert.equal(m.swift, true);
  assert.equal(m.flawless, true);
});
