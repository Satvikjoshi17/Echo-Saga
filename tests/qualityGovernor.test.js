import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUALITY_WINDOW_FRAMES,
  detectInitialTier,
  QualityGovernor
} from '../src/systems/QualityGovernor.js';

test('detectInitialTier respects query overrides and low-spec/mobile heuristics', () => {
  assert.equal(detectInitialTier({ qualityOverride: 'low' }), 0);
  assert.equal(detectInitialTier({ qualityOverride: 'mid' }), 1);
  assert.equal(detectInitialTier({ qualityOverride: 'high', isMobile: true }), 2);
  assert.equal(detectInitialTier({ isMobile: true, hardwareConcurrency: 8 }), 1);
  assert.equal(detectInitialTier({ isMobile: false, hardwareConcurrency: 4 }), 1);
  assert.equal(detectInitialTier({ isMobile: false, hardwareConcurrency: 8 }), 2);
});

test('QualityGovernor downgrades one tier after two consecutive >20ms 90-frame windows and never upgrades', () => {
  const gov = new QualityGovernor(2, false);

  // Fast window (16.6 ms) -> stays 2
  for (let i = 0; i < QUALITY_WINDOW_FRAMES; i++) {
    assert.equal(gov.recordFrame(16.6), false);
  }
  assert.equal(gov.tier, 2);

  // One slow window (25 ms) -> not enough to drop yet
  for (let i = 0; i < QUALITY_WINDOW_FRAMES; i++) {
    assert.equal(gov.recordFrame(25), false);
  }
  assert.equal(gov.tier, 2);

  // Second consecutive slow window -> drops 2 -> 1
  let dropped = false;
  for (let i = 0; i < QUALITY_WINDOW_FRAMES; i++) {
    if (gov.recordFrame(24)) dropped = true;
  }
  assert.equal(dropped, true);
  assert.equal(gov.tier, 1);

  // Fast frames never raise tier back up
  for (let i = 0; i < QUALITY_WINDOW_FRAMES * 3; i++) {
    assert.equal(gov.recordFrame(10), false);
  }
  assert.equal(gov.tier, 1);

  // Two more slow windows -> drops 1 -> 0, then floors at 0
  for (let w = 0; w < 4; w++) {
    for (let i = 0; i < QUALITY_WINDOW_FRAMES; i++) gov.recordFrame(28);
  }
  assert.equal(gov.tier, 0);
});
