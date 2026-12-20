import { parseLevel } from './LevelParser.js';
import { bytesToBase64Url, base64UrlToBytes } from './SagaCode.js';

export const CUSTOM_CODE_PREFIX = 'C1-';

const PALETTE_CHARS = ['.', '#', '^', 'P', 'E', 'a', 'b', '1', 'A', 'B'];
const CHAR_TO_NIBBLE = new Map(PALETTE_CHARS.map((ch, idx) => [ch, idx]));

export function createDefaultCustomRows() {
  const rows = [];
  for (let r = 0; r < 18; r++) {
    if (r === 0 || r >= 16) {
      rows.push('################################');
    } else if (r === 15) {
      rows.push('#.P.........................E..#');
    } else {
      rows.push('#..............................#');
    }
  }
  return rows;
}

export function buildCustomLevelObject({
  rows,
  name = 'Custom Forge',
  par = 2,
  loopSeconds = 15,
  padSeconds = 2.0,
  echoPlatforms = true,
  echoBounce = false
}) {
  const hasA = rows.some((r) => r.includes('A'));
  const hasB = rows.some((r) => r.includes('B'));
  const hasPlateA = rows.some((r) => r.includes('a'));
  const hasPlateB = rows.some((r) => r.includes('b'));
  const hasPad1 = rows.some((r) => r.includes('1'));

  const doors = {};
  if (hasA) {
    doors.A = {
      requires: hasPlateA ? ['a'] : hasPad1 ? ['1'] : ['a'],
      logic: 'all'
    };
  }
  if (hasB) {
    doors.B = {
      requires: hasPlateB ? ['b'] : hasPad1 ? ['1'] : ['a'],
      logic: 'all'
    };
  }

  return {
    id: 99,
    act: echoBounce ? 3 : echoPlatforms ? 2 : 1,
    echoPlatforms: Boolean(echoPlatforms),
    echoBounce: Boolean(echoBounce),
    name,
    chapterTitle: 'Level Forge',
    par,
    loopSeconds,
    padSeconds: hasPad1 ? padSeconds : 0,
    intro: 'Custom level forged in Echo Saga.',
    hint: 'Use your echoes to reach the exit!',
    doors,
    rows: rows.slice()
  };
}

export function validateCustomLevel(levelObj) {
  try {
    const parsed = parseLevel(levelObj);
    return { ok: true, parsed, error: '' };
  } catch (err) {
    return { ok: false, parsed: null, error: err?.message || 'Invalid level layout.' };
  }
}

export function encodeCustomLevel(levelObj) {
  const rows = levelObj.rows || [];
  if (rows.length !== 18) throw new Error('Custom level must have 18 rows.');
  const packed = new Uint8Array(2 + 288);
  packed[0] = (levelObj.echoPlatforms ? 1 : 0) | (levelObj.echoBounce ? 2 : 0);
  packed[1] = Math.min(255, Math.max(1, Math.round((levelObj.padSeconds || 2) * 10)));

  let cellIdx = 0;
  for (let r = 0; r < 18; r++) {
    const row = rows[r];
    for (let c = 0; c < 32; c++) {
      const nib = CHAR_TO_NIBBLE.get(row[c]) ?? 0;
      const byteIdx = 2 + (cellIdx >> 1);
      if ((cellIdx & 1) === 0) {
        packed[byteIdx] = nib << 4;
      } else {
        packed[byteIdx] |= nib;
      }
      cellIdx++;
    }
  }
  return CUSTOM_CODE_PREFIX + bytesToBase64Url(packed);
}

export function decodeCustomLevel(code) {
  if (typeof code !== 'string' || !code.startsWith(CUSTOM_CODE_PREFIX)) {
    return null;
  }
  try {
    const bytes = base64UrlToBytes(code.slice(CUSTOM_CODE_PREFIX.length));
    if (bytes.length !== 290) return null;
    const echoPlatforms = (bytes[0] & 1) !== 0;
    const echoBounce = (bytes[0] & 2) !== 0;
    const padSeconds = Math.max(0.5, bytes[1] / 10);

    const rows = [];
    let cellIdx = 0;
    for (let r = 0; r < 18; r++) {
      let line = '';
      for (let c = 0; c < 32; c++) {
        const b = bytes[2 + (cellIdx >> 1)];
        const nib = (cellIdx & 1) === 0 ? (b >>> 4) & 0xf : b & 0xf;
        line += PALETTE_CHARS[nib] || '.';
        cellIdx++;
      }
      rows.push(line);
    }
    return buildCustomLevelObject({ rows, echoPlatforms, echoBounce, padSeconds });
  } catch {
    return null;
  }
}

export function extractCustomCodeFromLocation({ hash = '', search = '' } = {}) {
  const tryParams = (raw) => {
    if (!raw || raw.length < 2) return '';
    const cleaned = raw.startsWith('#') || raw.startsWith('?') ? raw.slice(1) : raw;
    const parts = cleaned.split('&');
    for (let i = 0; i < parts.length; i++) {
      const eq = parts[i].indexOf('=');
      if (eq <= 0) continue;
      if (parts[i].slice(0, eq) === 'custom') {
        return decodeURIComponent(parts[i].slice(eq + 1));
      }
    }
    return '';
  };
  return tryParams(hash) || tryParams(search) || '';
}
