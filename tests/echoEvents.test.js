import test from 'node:test';
import assert from 'node:assert/strict';
import { EVENT_JUMP, EVENT_LAND, extractEvents } from '../src/core/EchoEvents.js';

function packAnimStates(states) {
  const arr = new Float32Array(states.length * 4);
  for (let i = 0; i < states.length; i++) {
    arr[i * 4 + 3] = states[i];
  }
  return arr;
}

test('extractEvents detects jump and land transitions accurately', () => {
  const f1 = packAnimStates([0, 0, 2, 2, 3, 3, 0]);
  assert.deepEqual(Array.from(extractEvents(f1, 7)), [2, EVENT_JUMP, 6, EVENT_LAND]);

  const f2 = packAnimStates([1, 1, 2]);
  assert.deepEqual(Array.from(extractEvents(f2, 3)), [2, EVENT_JUMP]);

  const f3 = packAnimStates([2, 3, 3, 0]);
  assert.deepEqual(Array.from(extractEvents(f3, 4)), [3, EVENT_LAND]);
});

test('extractEvents handles empty, length-1, ordering, and even output length', () => {
  assert.equal(extractEvents(new Float32Array(0), 0).length, 0);
  assert.equal(extractEvents(packAnimStates([0]), 1).length, 0);

  const complex = packAnimStates([0, 1, 2, 3, 1, 2, 2, 3, 0, 1, 2, 3, 3, 1]);
  const ev = extractEvents(complex, 14);
  assert.equal(ev.length % 2, 0);

  for (let i = 2; i < ev.length; i += 2) {
    assert.ok(ev[i] >= ev[i - 2], 'Events must be sorted ascending by tick');
  }
});
