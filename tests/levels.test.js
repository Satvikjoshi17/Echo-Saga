import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/core/levels.js';
import { parseLevel, validateAllLevels } from '../src/core/LevelParser.js';
import { GRID_COLS, GRID_ROWS } from '../src/config.js';

test('(h) all 6 levels parse and validate with exact 18x32 grids', () => {
  assert.equal(LEVELS.length, 6);
  const parsed = validateAllLevels(LEVELS);
  assert.equal(parsed.length, 6);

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
