import { decodeInputMasks } from './InputLog.js';
import { runChapters } from './Headless.js';

const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const B64_LOOKUP = new Int16Array(128).fill(-1);
for (let i = 0; i < B64_ALPHABET.length; i++) {
  B64_LOOKUP[B64_ALPHABET.charCodeAt(i)] = i;
}

export const SAGA_CODE_PREFIX = 'S1-';

export function bytesToBase64Url(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;

    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += B64_ALPHABET[(triple >>> 18) & 63];
    out += B64_ALPHABET[(triple >>> 12) & 63];
    if (has1) out += B64_ALPHABET[(triple >>> 6) & 63];
    if (has2) out += B64_ALPHABET[triple & 63];
  }
  return out;
}

export function base64UrlToBytes(str) {
  if (typeof str !== 'string' || str.length === 0) {
    throw new Error('Empty base64url string.');
  }
  const rem = str.length % 4;
  if (rem === 1) {
    throw new Error('Invalid base64url length.');
  }
  const byteLen = (str.length * 3) >> 2;
  const out = new Uint8Array(byteLen);
  let outIdx = 0;

  for (let i = 0; i < str.length; i += 4) {
    const c0 = str.charCodeAt(i);
    const c1 = str.charCodeAt(i + 1);
    const v0 = c0 < 128 ? B64_LOOKUP[c0] : -1;
    const v1 = c1 < 128 ? B64_LOOKUP[c1] : -1;
    if (v0 < 0 || v1 < 0) throw new Error('Invalid base64url character.');

    const has2 = i + 2 < str.length;
    const has3 = i + 3 < str.length;
    const v2 = has2 ? (str.charCodeAt(i + 2) < 128 ? B64_LOOKUP[str.charCodeAt(i + 2)] : -1) : 0;
    const v3 = has3 ? (str.charCodeAt(i + 3) < 128 ? B64_LOOKUP[str.charCodeAt(i + 3)] : -1) : 0;
    if (v2 < 0 || v3 < 0) throw new Error('Invalid base64url character.');

    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    out[outIdx++] = (triple >>> 16) & 0xff;
    if (has2) out[outIdx++] = (triple >>> 8) & 0xff;
    if (has3) out[outIdx++] = triple & 0xff;
  }

  return out;
}

/**
 * Encodes a level clear's per-chapter RLE input logs into a compact URL-safe Saga Code (`S1-...`).
 */
export function encodeSagaCode(levelId, chapterRles) {
  const lvl = Number(levelId) | 0;
  if (lvl < 1 || lvl > 99) {
    throw new Error(`Invalid levelId for Saga Code: ${levelId}`);
  }
  if (!Array.isArray(chapterRles) || chapterRles.length === 0 || chapterRles.length > 7) {
    throw new Error('chapterRles must contain 1 to 7 chapters.');
  }

  let totalBytes = 3;
  for (let i = 0; i < chapterRles.length; i++) {
    const rle = chapterRles[i];
    if (!(rle instanceof Uint8Array)) {
      throw new Error('Each chapter RLE must be a Uint8Array.');
    }
    if (rle.length > 4096) {
      throw new Error('Chapter RLE exceeds maximum challenge size.');
    }
    totalBytes += 2 + rle.length;
  }

  const packet = new Uint8Array(totalBytes);
  packet[0] = 1;
  packet[1] = lvl & 0xff;
  packet[2] = chapterRles.length & 0xff;

  let offset = 3;
  for (let i = 0; i < chapterRles.length; i++) {
    const rle = chapterRles[i];
    packet[offset++] = (rle.length >>> 8) & 0xff;
    packet[offset++] = rle.length & 0xff;
    packet.set(rle, offset);
    offset += rle.length;
  }

  return SAGA_CODE_PREFIX + bytesToBase64Url(packet);
}

/**
 * Decodes and validates a Saga Code back into `{ version, levelId, chapterRles }`.
 */
export function decodeSagaCode(code) {
  if (typeof code !== 'string' || !code.startsWith(SAGA_CODE_PREFIX)) {
    throw new Error('Invalid Saga Code prefix.');
  }
  const bytes = base64UrlToBytes(code.slice(SAGA_CODE_PREFIX.length));
  if (bytes.length < 3) {
    throw new Error('Truncated Saga Code header.');
  }
  const version = bytes[0];
  if (version !== 1) {
    throw new Error(`Unsupported Saga Code version: ${version}`);
  }
  const levelId = bytes[1];
  const count = bytes[2];
  if (levelId < 1 || count < 1 || count > 7) {
    throw new Error('Invalid Saga Code levelId or chapter count.');
  }

  let offset = 3;
  const chapterRles = [];
  for (let c = 0; c < count; c++) {
    if (offset + 2 > bytes.length) {
      throw new Error('Truncated chapter length in Saga Code.');
    }
    const len = (bytes[offset] << 8) | bytes[offset + 1];
    offset += 2;
    if (offset + len > bytes.length) {
      throw new Error('Truncated chapter payload in Saga Code.');
    }
    const rle = bytes.slice(offset, offset + len);
    decodeInputMasks(rle);
    chapterRles.push(rle);
    offset += len;
  }

  if (offset !== bytes.length) {
    throw new Error('Trailing bytes in Saga Code.');
  }

  return { version, levelId, chapterRles };
}

export function tryDecodeSagaCode(code) {
  try {
    return decodeSagaCode(code);
  } catch {
    return null;
  }
}

export function extractSagaCodeFromLocation({ hash = '', search = '' } = {}) {
  const tryParams = (raw) => {
    if (!raw || raw.length < 2) return '';
    const cleaned = raw.startsWith('#') || raw.startsWith('?') ? raw.slice(1) : raw;
    const parts = cleaned.split('&');
    for (let i = 0; i < parts.length; i++) {
      const eq = parts[i].indexOf('=');
      if (eq <= 0) continue;
      const key = parts[i].slice(0, eq);
      if (key === 'saga') {
        return decodeURIComponent(parts[i].slice(eq + 1));
      }
    }
    return '';
  };

  return tryParams(hash) || tryParams(search) || '';
}

export function reconstructChallengePlayback(parsedLevel, chapterRles) {
  const result = runChapters(
    parsedLevel,
    chapterRles.map((rle) => (rle instanceof Uint8Array ? { rle } : rle)),
    { readyTicks: 0, deathTicks: 0 }
  );
  const recordings = Array.isArray(result.recordings) ? result.recordings : [];
  return {
    won: result.won,
    chaptersUsed: result.chaptersUsed || recordings.length || chapterRles.length,
    stars: result.stars || 1,
    recordings
  };
}
