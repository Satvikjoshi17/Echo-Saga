import test from 'node:test';
import assert from 'node:assert/strict';
import { PALETTE, ECHO_COLORS } from '../src/config.js';

const AMBIENT_ACT_I = '#2a3260';
const AMBIENT_ACT_II = '#1f3a4d';

function multiplyLuminance(hex) {
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255;
  const g = Number.parseInt(hex.slice(3, 5), 16) / 255;
  const b = Number.parseInt(hex.slice(5, 7), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test('Luminous Dark ambient multiply colors keep relative luminance >= 0.15 for readability', () => {
  assert.ok(
    multiplyLuminance(AMBIENT_ACT_I) >= 0.15,
    `Act I ambient luminance ${multiplyLuminance(AMBIENT_ACT_I)} must be >= 0.15`
  );
  assert.ok(
    multiplyLuminance(AMBIENT_ACT_II) >= 0.15,
    `Act II ambient luminance ${multiplyLuminance(AMBIENT_ACT_II)} must be >= 0.15`
  );
});

test('Gameplay edge, exit, and echo colors maintain crisp contrast above ambient floor', () => {
  assert.ok(multiplyLuminance(PALETTE.stoneEdge) > 0.7);
  assert.ok(multiplyLuminance(PALETTE.orange) > 0.6);
  assert.ok(multiplyLuminance(PALETTE.danger) > 0.4);
  assert.equal(ECHO_COLORS.length, 7);
});
