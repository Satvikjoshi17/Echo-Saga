import test from 'node:test';
import assert from 'node:assert/strict';
import { ChapterManager } from '../src/core/ChapterManager.js';
import { Playback } from '../src/core/Playback.js';

test('chapter manager and playback stubs resolve', () => {
  assert.equal(typeof ChapterManager, 'function');
  assert.equal(typeof Playback, 'function');
});
