import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RULES } from '../src/config.js';
import { LEVELS } from '../src/core/levels.js';
import { parseLevel } from '../src/core/LevelParser.js';
import { ChapterManager } from '../src/core/ChapterManager.js';
import { InputLog } from '../src/core/InputLog.js';
import {
  encodeSagaCode,
  decodeSagaCode,
  tryDecodeSagaCode,
  extractSagaCodeFromLocation,
  reconstructChallengePlayback,
  SAGA_CODE_PREFIX
} from '../src/core/SagaCode.js';

function recordBotLevel1() {
  const lvl = parseLevel(LEVELS[0]);
  const mgr = new ChapterManager(lvl, { readyTicks: 0, deathTicks: 0 });
  const logs = [];

  let log = new InputLog(256);
  for (let t = 0; t < 400; t++) {
    const onPlate = mgr.simulation.platePressed[0] === 1;
    const right = !onPlate;
    const commit = onPlate && mgr.simulation.tickCount >= RULES.commitCooldownTicks;
    if (!commit) log.push(false, right, false);
    const res = mgr.tick({
      held: { left: false, right, jump: false },
      pressed: { jump: false, commit }
    });
    if (res.event === 'committed') {
      logs.push(log.encode());
      break;
    }
  }

  log = new InputLog(400);
  for (let t = 0; t < 400; t++) {
    log.push(false, true, false);
    const res = mgr.tick({
      held: { left: false, right: true, jump: false },
      pressed: { jump: false, commit: false }
    });
    if (res.event === 'won') {
      logs.push(log.encode());
      break;
    }
  }
  return { lvl, logs, originalRecordings: mgr.completedRecordings };
}

test('SagaCode pure module has zero Phaser, DOM, Node Buffer, or random dependencies', () => {
  const src = fs.readFileSync('src/core/SagaCode.js', 'utf8');
  assert.doesNotMatch(src, /phaser|window|document|Buffer|Math\.random|Date\.now/);
});

test('encodeSagaCode and decodeSagaCode round trip compactly and reject invalid inputs', () => {
  const { lvl, logs, originalRecordings } = recordBotLevel1();
  const code = encodeSagaCode(lvl.id, logs);
  assert.ok(code.startsWith(SAGA_CODE_PREFIX));
  assert.match(code, /^[A-Za-z0-9\-_]+$/);

  const decoded = decodeSagaCode(code);
  assert.equal(decoded.version, 1);
  assert.equal(decoded.levelId, 1);
  assert.equal(decoded.chapterRles.length, logs.length);
  for (let i = 0; i < logs.length; i++) {
    assert.deepEqual(decoded.chapterRles[i], logs[i]);
  }

  assert.equal(tryDecodeSagaCode('bad-code'), null);
  assert.equal(tryDecodeSagaCode(code.slice(0, -3)), null);

  const extracted = extractSagaCodeFromLocation({
    search: `?unlock=1&saga=${encodeURIComponent(code)}`
  });
  assert.equal(extracted, code);
  assert.equal(extractSagaCodeFromLocation({ hash: `#saga=${code}` }), code);

  const replayed = reconstructChallengePlayback(lvl, decoded.chapterRles);
  assert.equal(replayed.won, true);
  assert.equal(replayed.chaptersUsed, originalRecordings.length);
  assert.equal(replayed.recordings.length, originalRecordings.length);
  for (let i = 0; i < originalRecordings.length; i++) {
    assert.equal(replayed.recordings[i].length, originalRecordings[i].length);
  }
});
