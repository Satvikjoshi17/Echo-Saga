import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RULES } from '../src/config.js';
import { LEVELS } from '../src/core/levels.js';
import { parseLevel } from '../src/core/LevelParser.js';
import { ChapterManager } from '../src/core/ChapterManager.js';
import {
  analyzeDirectorsCut,
  SLOWMO_SCALE,
  directorsCutActive,
  letterboxBarHeight
} from '../src/core/DirectorsCut.js';

function inp({ left = false, right = false, pressJump = false, holdJump = false, commit = false } = {}) {
  return {
    held: { left, right, jump: holdJump || pressJump },
    pressed: { jump: pressJump, commit, retry: false, undo: false }
  };
}

function solveLevel1() {
  const lvl = parseLevel(LEVELS[0]);
  const mgr = new ChapterManager(lvl, { readyTicks: 0, deathTicks: 0 });
  for (let t = 0; t < 500; t++) {
    const sim = mgr.simulation;
    const onPlate = sim.platePressed[0] === 1;
    const res = mgr.tick(
      inp({ right: !onPlate, commit: onPlate && sim.tickCount >= RULES.commitCooldownTicks })
    );
    if (res.event === 'committed') break;
  }
  for (let t = 0; t < 400; t++) {
    const res = mgr.tick(inp({ right: true }));
    if (res.event === 'won') break;
  }
  return { lvl, recordings: mgr.completedRecordings };
}

function solveLevel7() {
  const lvl = parseLevel(LEVELS[6]);
  const mgr = new ChapterManager(lvl, { readyTicks: 0, deathTicks: 0 });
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
    const res = mgr.tick(
      inp({
        right: true,
        pressJump,
        holdJump,
        commit: !sim.hero.grounded && sim.hero.x >= 496 && sim.tickCount >= RULES.commitCooldownTicks
      })
    );
    if (res.event === 'committed') break;
  }
  jumping = 0;
  let jumpsDone = 0;
  for (let t = 0; t < 400; t++) {
    const sim = mgr.simulation;
    const walkRight = t >= 25;
    let pressJump = false;
    if (walkRight && sim.hero.grounded) {
      if (jumpsDone === 0 && sim.hero.x >= 355) {
        pressJump = true;
        jumping = 24;
        jumpsDone = 1;
      } else if (sim.ridingEchoIndex === 0 && sim.hero.x >= 495) {
        pressJump = true;
        jumping = 24;
        jumpsDone = 2;
      }
    }
    const holdJump = jumping > 0;
    if (jumping > 0) jumping--;
    const res = mgr.tick(inp({ right: walkRight, pressJump, holdJump }));
    if (res.event === 'won') break;
  }
  return { lvl, recordings: mgr.completedRecordings };
}

test('DirectorsCut core module has zero Phaser, DOM, or random dependencies', () => {
  const src = fs.readFileSync('src/core/DirectorsCut.js', 'utf8');
  assert.doesNotMatch(src, /phaser|window|document|Math\.random|Date\.now/);
});

test('analyzeDirectorsCut detects key moments on Level 1 and Level 7 deterministically', () => {
  const s1 = solveLevel1();
  assert.ok(s1.recordings);
  const dc1A = analyzeDirectorsCut(s1.lvl, s1.recordings);
  const dc1B = analyzeDirectorsCut(s1.lvl, s1.recordings);

  assert.deepEqual(dc1A.keyMoments, dc1B.keyMoments);
  assert.ok(dc1A.keyMoments.some((m) => m.type === 'door_open'));
  assert.ok(dc1A.keyMoments.some((m) => m.type === 'exit'));

  const doorMoment = dc1A.keyMoments.find((m) => m.type === 'door_open');
  assert.ok(Math.abs(dc1A.timeScaleAt(doorMoment.tick) - SLOWMO_SCALE) < 0.01);
  assert.equal(dc1A.timeScaleAt(0), 1);

  const s7 = solveLevel7();
  assert.ok(s7.recordings);
  const dc7 = analyzeDirectorsCut(s7.lvl, s7.recordings);
  assert.ok(dc7.keyMoments.some((m) => m.type === 'hard_light'));
  assert.ok(dc7.keyMoments.some((m) => m.type === 'exit'));

  assert.equal(directorsCutActive({ directorsCut: true }, false), true);
  assert.equal(directorsCutActive({ directorsCut: true }, true), false);
  assert.equal(letterboxBarHeight(true), 30);
  assert.equal(letterboxBarHeight(false), 0);
});
