import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LEVELS } from '../src/core/levels.js';
import { createFeatureFlags } from '../src/config/features.js';

test('Submission pack assets, configs, and OG metadata exist and are valid', () => {
  const requiredFiles = [
    'index.html',
    'vercel.json',
    'LICENSE',
    'README.md',
    'public/favicon.svg',
    'public/og.png',
    'public/_headers',
    'scripts/check-budget.mjs',
    'scripts/solve-all.mjs'
  ];
  for (const rel of requiredFiles) {
    assert.ok(fs.existsSync(rel), `Missing required submission file: ${rel}`);
  }

  const html = fs.readFileSync('index.html', 'utf8');
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /property="og:title"/);
  assert.match(html, /property="og:image"/);
  assert.match(html, /id="splash"/);
  assert.match(html, /id="fatal-error"/);

  const flags = createFeatureFlags();
  assert.equal(flags.unlockAll, true);
  assert.equal(flags.lighting, true);
  assert.equal(flags.backdrops, true);
  assert.equal(flags.directorsCut, true);
  assert.equal(flags.sagaCode, true);
  assert.equal(LEVELS.length, 15);
});
