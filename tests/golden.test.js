import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { RULES } from '../src/config.js';
import { LEVELS } from '../src/core/levels.js';
import { parseLevel } from '../src/core/LevelParser.js';
import { ChapterManager } from '../src/core/ChapterManager.js';

function inp({ left = false, right = false, pressJump = false, holdJump = false, commit = false } = {}) {
  return {
    held: { left, right, jump: holdJump || pressJump },
    pressed: { jump: pressJump, commit, retry: false, undo: false }
  };
}

function hashRecording(rec) {
  const f32 = rec.toFloat32Array();
  return createHash('sha256')
    .update(Buffer.from(f32.buffer, f32.byteOffset, f32.byteLength))
    .digest('hex');
}

const GOLDEN_LEVEL_1 = [
  {
    length: 51,
    sha256: 'e990321ace4bfe94210a3d11fa7b7b01e1ca8f22b0ba7472bfdda94b37f8ba18'
  },
  {
    length: 235,
    sha256: '1e2b4ae5e001c197b9adf74e1817bddd73e57a62e1719c57ac8574113ad4f294'
  }
];

const GOLDEN_LEVEL_7 = [
  {
    length: 97,
    sha256: 'c04f4e8044e90f6f2603acbf93087ae7a56ff017587a0ae4b73c105f76f6c0ba'
  },
  {
    length: 260,
    sha256: 'e357dea8ba202611c6414a59e28599e2a469d48bacdd34053f73371ab09ae168'
  }
];

test('Golden hashes: Level 1 2-chapter bot recordings match committed SHA-256 constants and lengths', () => {
  const mgr = new ChapterManager(parseLevel(LEVELS[0]), { readyTicks: 0, deathTicks: 0 });

  for (let t = 0; t < 500; t++) {
    const sim = mgr.simulation;
    const onPlate = sim.platePressed[0] === 1;
    const res = mgr.tick(
      inp({ right: !onPlate, commit: onPlate && sim.tickCount >= RULES.commitCooldownTicks })
    );
    if (res.event === 'committed') break;
  }

  let won = null;
  for (let t = 0; t < 400; t++) {
    const res = mgr.tick(inp({ right: true }));
    if (res.event === 'won') {
      won = res;
      break;
    }
  }

  assert.ok(won);
  assert.equal(mgr.completedRecordings.length, GOLDEN_LEVEL_1.length);
  for (let i = 0; i < GOLDEN_LEVEL_1.length; i++) {
    assert.equal(mgr.completedRecordings[i].length, GOLDEN_LEVEL_1[i].length);
    assert.equal(hashRecording(mgr.completedRecordings[i]), GOLDEN_LEVEL_1[i].sha256);
  }
});

test('Golden hashes: Level 7 2-chapter bot recordings match committed SHA-256 constants and lengths', () => {
  const mgr = new ChapterManager(parseLevel(LEVELS[6]), { readyTicks: 0, deathTicks: 0 });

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

  let won = null;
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
    if (res.event === 'won') {
      won = res;
      break;
    }
  }

  assert.ok(won);
  assert.equal(mgr.completedRecordings.length, GOLDEN_LEVEL_7.length);
  for (let i = 0; i < GOLDEN_LEVEL_7.length; i++) {
    assert.equal(mgr.completedRecordings[i].length, GOLDEN_LEVEL_7[i].length);
    assert.equal(hashRecording(mgr.completedRecordings[i]), GOLDEN_LEVEL_7[i].sha256);
  }
});
