import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LEVELS } from '../src/core/levels.js';
import { parseLevel } from '../src/core/LevelParser.js';
import { runChapters } from '../src/core/Headless.js';

test('All 9 levels complete at par chapters (3 stars) via headless solution scripts', () => {
  for (const level of LEVELS) {
    const fileUrl = new URL(`./solutions/level-${level.id}.json`, import.meta.url);
    assert.equal(fs.existsSync(fileUrl), true, `Missing solution script for level ${level.id}`);

    const script = JSON.parse(fs.readFileSync(fileUrl, 'utf8'));
    assert.equal(script.levelId, level.id);

    const parsed = parseLevel(level);
    const result = runChapters(
      parsed,
      script.chaptersRle.map((rle) => ({ rle: new Uint8Array(rle) }))
    );

    assert.equal(result.won, true, `Level ${level.id} (${level.name}) should solve headlessly`);
    assert.equal(
      result.chaptersUsed,
      level.par,
      `Level ${level.id} expected par ${level.par}, got ${result.chaptersUsed}`
    );
    assert.equal(result.stars, 3, `Level ${level.id} should earn 3 stars`);
  }
});
