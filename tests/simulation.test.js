import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/core/Simulation.js';
import { Recording } from '../src/core/Recording.js';

test('simulation and recording stubs resolve', () => {
  assert.equal(typeof Simulation, 'function');
  assert.equal(typeof Recording, 'function');
});
