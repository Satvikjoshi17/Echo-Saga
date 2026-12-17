import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/core/levels.js';
import { parseLevel } from '../src/core/LevelParser.js';
import { ChapterManager, computeStars } from '../src/core/ChapterManager.js';
import { Playback } from '../src/core/Playback.js';
import { buildShareText } from '../src/systems/Share.js';
import { AudioSynth } from '../src/systems/AudioSynth.js';
import { RULES, TICK_RATE } from '../src/config.js';

function input(opts = {}) {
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

test('(g) commit before 15 ticks is ignored, and undo removes the last echo', () => {
  const level = parseLevel(LEVELS[0]);
  const mgr = new ChapterManager(level, { readyTicks: 0, deathTicks: 0 });

  for (let t = 0; t < RULES.commitCooldownTicks; t++) {
    const res = mgr.tick(input({ commit: true }));
    assert.equal(mgr.chapterNumber, 1);
    assert.equal(mgr.echoes.length, 0);
    assert.notEqual(res.event, 'committed');
  }

  // At tick 15, commit succeeds
  const committed = mgr.tick(input({ commit: true }));
  assert.equal(committed.event, 'committed');
  assert.equal(mgr.chapterNumber, 2);
  assert.equal(mgr.echoes.length, 1);

  // Undo returns to chapter 1 with 0 echoes
  const undone = mgr.tick(input({ undo: true }));
  assert.equal(undone.event, 'undo');
  assert.equal(mgr.chapterNumber, 1);
  assert.equal(mgr.echoes.length, 0);
});

test('(i) scripted bot completes Level 1 in 2 chapters (3 stars) and Playback reproduces door state', () => {
  const level = parseLevel(LEVELS[0]);
  const mgr = new ChapterManager(level, { readyTicks: 20, deathTicks: 25 });

  // Verify initial ready freeze lasts 20 ticks without advancing simulation
  for (let t = 0; t < 20; t++) {
    mgr.tick(input({ right: true }));
  }
  assert.equal(mgr.isReady, false);
  assert.equal(mgr.simulation.tickCount, 0);

  // Chapter I: walk right onto plate a (platePressed[0] === 1), wait until tick >= 15, then commit
  let committed = false;
  for (let t = 0; t < 200; t++) {
    const onPlate = mgr.simulation.platePressed[0] === 1;
    const canCommit = mgr.simulation.tickCount >= RULES.commitCooldownTicks;
    const res = mgr.tick(input({ right: !onPlate, commit: onPlate && canCommit }));
    if (res.event === 'committed') {
      committed = true;
      break;
    }
  }
  assert.equal(committed, true);
  assert.equal(mgr.chapterNumber, 2);
  assert.equal(mgr.echoes.length, 1);

  // Clear 20-tick ready freeze for Chapter II
  for (let t = 0; t < 20; t++) {
    mgr.tick(input());
  }
  assert.equal(mgr.isReady, false);

  // Chapter II: run right through door A to exit E
  let wonResult = null;
  for (let t = 0; t < 400; t++) {
    const res = mgr.tick(input({ right: true }));
    if (res.event === 'won') {
      wonResult = res;
      break;
    }
  }
  assert.ok(wonResult);
  assert.equal(wonResult.chaptersUsed, 2);
  assert.equal(wonResult.stars, 3);
  assert.equal(mgr.completedRecordings.length, 2);

  // Verify Playback reproduces the clear using recordings only
  const playback = new Playback(level, mgr.completedRecordings);
  let doorWasOpenDuringClear = false;
  while (!playback.finished) {
    playback.step();
    if (playback.doorOpen[0] === 1) {
      doorWasOpenDuringClear = true;
    }
  }
  assert.equal(doorWasOpenDuringClear, true);
  assert.equal(playback.tickCount, playback.maxTicks);
});

test('death restarts same chapter without changing echoes or chapter number, and cap blocks commit', () => {
  const level = parseLevel(LEVELS[1]); // par 3 -> maxChapters 6
  const mgr = new ChapterManager(level, { readyTicks: 0, deathTicks: 25 });
  assert.equal(mgr.maxChapters, 6);

  // Commit 1 echo
  for (let t = 0; t < 20; t++) mgr.tick(input({ right: true }));
  mgr.tick(input({ commit: true }));
  assert.equal(mgr.chapterNumber, 2);

  // Walk into spikes in Chapter II until dead
  let died = false;
  for (let t = 0; t < 300; t++) {
    const res = mgr.tick(input({ right: true }));
    if (res.event === 'died') {
      died = true;
      break;
    }
  }
  assert.equal(died, true);
  assert.equal(mgr.isDying, true);

  for (let t = 0; t < 25; t++) {
    mgr.tick(input());
  }
  assert.equal(mgr.isDying, false);
  assert.equal(mgr.chapterNumber, 2);
  assert.equal(mgr.echoes.length, 1);

  // Advance to cap (chapter 6)
  while (!mgr.atChapterCap) {
    for (let t = 0; t < 16; t++) mgr.tick(input());
    mgr.tick(input({ commit: true }));
  }
  assert.equal(mgr.chapterNumber, 6);
  for (let t = 0; t < 20; t++) mgr.tick(input());
  const blocked = mgr.tick(input({ commit: true }));
  assert.notEqual(blocked.event, 'committed');
  assert.equal(mgr.chapterNumber, 6);
});

test('R5 auto-commit at loopSeconds and R10 star thresholds', () => {
  const level = parseLevel(LEVELS[0]); // loopSeconds 12 -> 720 ticks, par 2
  const mgr = new ChapterManager(level, { readyTicks: 0, deathTicks: 0 });
  const totalTicks = level.loopSeconds * TICK_RATE;

  let lastRes = null;
  for (let t = 0; t < totalTicks; t++) {
    lastRes = mgr.tick(input());
  }
  assert.equal(lastRes.event, 'auto_committed');
  assert.equal(mgr.chapterNumber, 2);
  assert.equal(mgr.echoes.length, 1);
  assert.equal(mgr.echoes[0].length, totalTicks);

  assert.equal(computeStars(1, 2), 3);
  assert.equal(computeStars(2, 2), 3);
  assert.equal(computeStars(3, 2), 2);
  assert.equal(computeStars(4, 2), 1);
});

test('Share text matches exact format and chapter square emoji order', () => {
  const txt = buildShareText({
    levelNumber: 3,
    levelName: 'Gatekeepers',
    stars: 3,
    chaptersUsed: 3,
    par: 3,
    url: 'https://example.com/echo-saga/'
  });
  assert.equal(
    txt,
    'ECHO SAGA - Level 3 "Gatekeepers"\n⭐⭐⭐  🟦🟪🟩 (3 chapters, par 3)\nhttps://example.com/echo-saga/'
  );

  const seven = buildShareText({
    levelNumber: 6,
    levelName: "Saga's End",
    stars: 1,
    chaptersUsed: 7,
    par: 4,
    url: 'https://example.com/'
  });
  assert.equal(
    seven,
    'ECHO SAGA - Level 6 "Saga\'s End"\n⭐  🟦🟪🟩🟧🟨⬜🟥 (7 chapters, par 4)\nhttps://example.com/'
  );
});

test('AudioSynth handles mute state and missing Web Audio cleanly', () => {
  const synth = new AudioSynth();
  assert.equal(synth.muted, false);
  synth.setMuted(true);
  assert.equal(synth.muted, true);
  assert.doesNotThrow(() => {
    synth.resume();
    for (const fx of [
      'jump',
      'land',
      'plate_on',
      'plate_off',
      'pad_fire',
      'door_open',
      'door_close',
      'commit',
      'chapter_start',
      'death',
      'exit',
      'star',
      'ui_click'
    ]) {
      synth.play(fx, 1);
    }
  });
});
