import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/core/levels.js';
import { parseLevel } from '../src/core/LevelParser.js';

test('level stubs resolve', () => {
  assert.ok(Array.isArray(LEVELS));
  assert.equal(typeof parseLevel, 'function');
});
