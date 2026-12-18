import fs from 'node:fs';
import { LEVELS } from '../src/core/levels.js';
import { parseLevel } from '../src/core/LevelParser.js';
import { runChapters } from '../src/core/Headless.js';

let passed = 0;

for (const level of LEVELS) {
  const fileUrl = new URL(`../tests/solutions/level-${level.id}.json`, import.meta.url);
  if (!fs.existsSync(fileUrl)) {
    console.error(`FAIL: Missing solution script tests/solutions/level-${level.id}.json`);
    process.exit(1);
  }

  const script = JSON.parse(fs.readFileSync(fileUrl, 'utf8'));
  const parsed = parseLevel(level);
  const result = runChapters(
    parsed,
    script.chaptersRle.map((rle) => ({ rle: new Uint8Array(rle) }))
  );

  if (!result.won || result.chaptersUsed !== level.par) {
    console.error(
      `FAIL Level ${level.id} (${level.name}): won=${result.won}, chapters=${result.chaptersUsed}, par=${level.par}`
    );
    process.exit(1);
  }

  console.log(
    `OK  Level ${level.id} (${level.name}): ${result.chaptersUsed}/${level.par} chapters (${result.stars} stars)`
  );
  passed++;
}

console.log(`All ${passed}/${LEVELS.length} levels solved headlessly at par.`);
