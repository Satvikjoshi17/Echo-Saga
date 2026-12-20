import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  createDefaultCustomRows,
  buildCustomLevelObject,
  validateCustomLevel,
  encodeCustomLevel,
  decodeCustomLevel,
  extractCustomCodeFromLocation,
  CUSTOM_CODE_PREFIX
} from '../src/core/CustomLevel.js';

test('CustomLevel pure module has zero Phaser, DOM, or random dependencies', () => {
  const src = fs.readFileSync('src/core/CustomLevel.js', 'utf8');
  assert.doesNotMatch(src, /phaser|window|document|Math\.random|Date\.now/);
});

test('CustomLevel encodes, decodes, and validates custom 32x18 rooms cleanly', () => {
  const rows = createDefaultCustomRows();
  const obj = buildCustomLevelObject({ rows, echoPlatforms: true, echoBounce: true });
  const val = validateCustomLevel(obj);
  assert.equal(val.ok, true);

  const code = encodeCustomLevel(obj);
  assert.ok(code.startsWith(CUSTOM_CODE_PREFIX));

  const decoded = decodeCustomLevel(code);
  assert.ok(decoded);
  assert.deepEqual(decoded.rows, rows);
  assert.equal(decoded.echoPlatforms, true);
  assert.equal(decoded.echoBounce, true);

  assert.equal(extractCustomCodeFromLocation({ search: `?custom=${encodeURIComponent(code)}` }), code);
  assert.equal(decodeCustomLevel('bad-code'), null);
});
