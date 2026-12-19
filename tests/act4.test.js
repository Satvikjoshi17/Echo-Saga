import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/core/levels.js';
import { parseLevel } from '../src/core/LevelParser.js';
import { ChapterManager } from '../src/core/ChapterManager.js';

function inp({ left = false, right = false, pressJump = false, holdJump = false, commit = false } = {}) {
  return {
    held: { left, right, jump: holdJump || pressJump },
    pressed: { jump: pressJump, commit, retry: false, undo: false }
  };
}

test('Act IV Levels 13-15 parse cleanly with inverted Phase Doors', () => {
  assert.equal(LEVELS.length, 15);
  for (let i = 12; i < 15; i++) {
    const parsed = parseLevel(LEVELS[i]);
    assert.equal(parsed.act, 4);
    assert.equal(parsed.doorsList[0].inverted, true);
  }
});

test('Inverted Phase Gate A starts open and slams shut when plate a is pressed', () => {
  const lvl13 = parseLevel(LEVELS[12]);
  const mgr = new ChapterManager(lvl13, { readyTicks: 0, deathTicks: 0 });
  assert.equal(mgr.simulation.doorOpen[0], 1);
  assert.equal(mgr.simulation.doorOpen[1], 0);

  for (let t = 0; t < 100; t++) {
    mgr.tick(inp({ right: mgr.simulation.platePressed[0] === 0 }));
    if (mgr.simulation.platePressed[0] === 1) break;
  }
  assert.equal(mgr.simulation.doorOpen[0], 0);
  assert.equal(mgr.simulation.doorOpen[1], 1);
});
