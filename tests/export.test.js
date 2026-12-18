import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/core/levels.js';
import { parseLevel } from '../src/core/LevelParser.js';
import { Recording } from '../src/core/Recording.js';
import {
  renderSagaCardToCanvas,
  downloadSagaCard,
  SAGA_CARD_WIDTH,
  SAGA_CARD_HEIGHT
} from '../src/systems/SagaCard.js';
import { ClipRecorder, isClipRecordingSupported, selectRecorderMimeType } from '../src/systems/ClipRecorder.js';

function createMock2dContext() {
  const calls = [];
  const gradient = { addColorStop() {} };
  return {
    calls,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    createLinearGradient: () => gradient,
    fillRect: (...a) => calls.push(['fillRect', ...a]),
    strokeRect: (...a) => calls.push(['strokeRect', ...a]),
    beginPath: () => calls.push(['beginPath']),
    moveTo: (...a) => calls.push(['moveTo', ...a]),
    lineTo: (...a) => calls.push(['lineTo', ...a]),
    arc: (...a) => calls.push(['arc', ...a]),
    fill: () => calls.push(['fill']),
    stroke: () => calls.push(['stroke']),
    fillText: (...a) => calls.push(['fillText', ...a])
  };
}

test('renderSagaCardToCanvas draws Echo Saga metadata, level geometry, and echo paths cleanly', () => {
  const ctx = createMock2dContext();
  const mockCanvas = {
    width: SAGA_CARD_WIDTH,
    height: SAGA_CARD_HEIGHT,
    getContext: (type) => (type === '2d' ? ctx : null)
  };
  const parsed = parseLevel(LEVELS[0]);
  const rec = new Recording(16);
  rec.push(80, 560, 1, 1);
  rec.push(140, 560, 1, 1);
  rec.push(220, 560, 1, 0);

  const ok = renderSagaCardToCanvas(mockCanvas, {
    parsedLevel: parsed,
    recordings: [rec],
    chaptersUsed: 2,
    stars: 3,
    medals: ['Swift']
  });

  assert.equal(ok, true);
  assert.ok(ctx.calls.some((c) => c[0] === 'fillText' && c[1] === 'ECHO SAGA'));
  assert.ok(ctx.calls.some((c) => c[0] === 'fillText' && String(c[1]).includes('FIRST ECHO')));
  assert.ok(ctx.calls.some((c) => c[0] === 'fillText' && c[1] === '★★★'));
  assert.ok(ctx.calls.some((c) => c[0] === 'lineTo'));

  // Missing document degrades gracefully in Node
  assert.equal(downloadSagaCard({ parsedLevel: parsed, recordings: [rec] }), false);
});

test('ClipRecorder and capability detection degrade safely when MediaRecorder is unavailable', () => {
  assert.equal(isClipRecordingSupported(null), false);
  assert.equal(selectRecorderMimeType(), '');
  const rec = new ClipRecorder();
  assert.equal(rec.start(null), false);
  assert.doesNotThrow(() => rec.stop());
  assert.doesNotThrow(() => rec.destroy());
});
