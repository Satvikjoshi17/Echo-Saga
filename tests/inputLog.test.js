import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  MASK_LEFT,
  MASK_RIGHT,
  MASK_JUMP,
  packMask,
  unpackMask,
  encodeInputMasks,
  decodeInputMasks,
  InputLog
} from '../src/core/InputLog.js';

test('InputLog pack/unpack and RLE encode/decode round trips including empty and long chapters', () => {
  assert.equal(packMask({ left: true, right: false, jump: true }), MASK_LEFT | MASK_JUMP);
  assert.deepEqual(unpackMask(MASK_RIGHT | MASK_JUMP), { left: false, right: true, jump: true });

  // Empty chapter
  const emptyEnc = encodeInputMasks(new Uint8Array(0));
  assert.equal(emptyEnc.length, 0);
  assert.equal(decodeInputMasks(emptyEnc).length, 0);

  // Long chapter (> 128 identical ticks to exercise multi-byte varint encoding)
  const log = new InputLog(16);
  for (let i = 0; i < 320; i++) log.push(false, true, false);
  for (let i = 0; i < 24; i++) log.push(false, true, true);
  for (let i = 0; i < 190; i++) log.push(true, false, false);

  const raw = log.toUint8Array();
  const rle = log.encode();
  assert.ok(rle.length < 15, `Expected compact RLE encoding, got ${rle.length} bytes`);
  assert.deepEqual(InputLog.decode(rle), raw);
});

test('decodeInputMasks rejects truncated or invalid RLE streams', () => {
  assert.throws(() => decodeInputMasks(new Uint8Array([1])), /missing run length/);
  assert.throws(() => decodeInputMasks(new Uint8Array([1, 0x80])), /truncated/i);
  assert.throws(() => decodeInputMasks(new Uint8Array([9, 1])), /Invalid input mask/);
});

test('InputLog and Headless contain no Phaser, DOM, Web Audio, Math.random, or Date.now', () => {
  for (const rel of ['src/core/InputLog.js', 'src/core/Headless.js']) {
    const src = fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
    assert.equal(/phaser/i.test(src), false);
    assert.equal(/AudioContext/.test(src), false);
    assert.equal(/\bwindow\b/.test(src), false);
    assert.equal(/\bdocument\b/.test(src), false);
    assert.equal(/Math\.random/.test(src), false);
    assert.equal(/Date\.now/.test(src), false);
  }
});
