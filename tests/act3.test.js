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

test('Act III Levels 10-12 parse cleanly with echoBounce=true', () => {
  assert.equal(LEVELS.length, 12);
  for (let i = 9; i < 12; i++) {
    const parsed = parseLevel(LEVELS[i]);
    assert.equal(parsed.act, 3);
    assert.equal(parsed.echoPlatforms, true);
    assert.equal(parsed.echoBounce, true);
  }
});

test('Level 10 solves at par using Chrono-Bounce (bouncedOnEcho=true, vy=-940)', () => {
  const lvl10 = parseLevel(LEVELS[9]);
  const mgr10 = new ChapterManager(lvl10, { readyTicks: 0, deathTicks: 0 });
  for (let t = 0; t < 200; t++) {
    const right = mgr10.simulation.hero.x < 630;
    const res = mgr10.tick(inp({ right, commit: !right && mgr10.simulation.tickCount >= 15 }));
    if (res.event === 'committed') break;
  }
  let win10 = null;
  let sawBounce = false;
  for (let t = 0; t < 400; t++) {
    const sim = mgr10.simulation;
    const pressJump = sim.hero.grounded && sim.hero.x >= 460 && sim.hero.x <= 500;
    const res = mgr10.tick(inp({ right: true, pressJump, holdJump: true }));
    if (sim.bouncedOnEcho) {
      sawBounce = true;
    }
    if (res.event === 'won') {
      win10 = res;
      break;
    }
  }
  assert.equal(sawBounce, true);
  assert.ok(win10);
  assert.equal(win10.chaptersUsed, 2);
});
