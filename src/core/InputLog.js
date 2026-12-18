export const MASK_LEFT = 1;
export const MASK_RIGHT = 2;
export const MASK_JUMP = 4;
const VALID_MASK = MASK_LEFT | MASK_RIGHT | MASK_JUMP;

export function packMask({ left = false, right = false, jump = false } = {}) {
  return (left ? MASK_LEFT : 0) | (right ? MASK_RIGHT : 0) | (jump ? MASK_JUMP : 0);
}

export function unpackMask(mask) {
  const m = mask & VALID_MASK;
  return {
    left: (m & MASK_LEFT) !== 0,
    right: (m & MASK_RIGHT) !== 0,
    jump: (m & MASK_JUMP) !== 0
  };
}

/**
 * Run-length encode an array or Uint8Array of 3-bit input masks as (mask, runLength varint) pairs.
 */
export function encodeInputMasks(masks, length = masks ? masks.length : 0) {
  if (!masks || length <= 0) {
    return new Uint8Array(0);
  }

  const out = [];
  let runMask = masks[0] & VALID_MASK;
  let runLen = 1;

  const flush = () => {
    out.push(runMask);
    let v = runLen;
    while (v >= 0x80) {
      out.push((v & 0x7f) | 0x80);
      v >>>= 7;
    }
    out.push(v & 0x7f);
  };

  for (let i = 1; i < length; i++) {
    const m = masks[i] & VALID_MASK;
    if (m === runMask) {
      runLen++;
    } else {
      flush();
      runMask = m;
      runLen = 1;
    }
  }
  flush();

  return new Uint8Array(out);
}

/**
 * Decode RLE (mask, varint runLength) bytes back into per-tick 3-bit masks.
 */
export function decodeInputMasks(bytes) {
  if (!bytes || bytes.length === 0) {
    return new Uint8Array(0);
  }

  const runs = [];
  let total = 0;
  let i = 0;

  while (i < bytes.length) {
    const mask = bytes[i++];
    if (mask > VALID_MASK) {
      throw new Error(`Invalid input mask byte: ${mask}`);
    }
    if (i >= bytes.length) {
      throw new Error('Truncated RLE input log: missing run length.');
    }

    let runLen = 0;
    let shift = 0;
    let terminated = false;
    while (i < bytes.length) {
      const b = bytes[i++];
      runLen |= (b & 0x7f) << shift;
      if ((b & 0x80) === 0) {
        terminated = true;
        break;
      }
      shift += 7;
      if (shift > 28) {
        throw new Error('Varint overflow in RLE input log.');
      }
    }

    if (!terminated || runLen <= 0) {
      throw new Error('Invalid or truncated varint run length in RLE input log.');
    }
    runs.push(mask, runLen);
    total += runLen;
  }

  const out = new Uint8Array(total);
  let writeIdx = 0;
  for (let r = 0; r < runs.length; r += 2) {
    const mask = runs[r];
    const len = runs[r + 1];
    out.fill(mask, writeIdx, writeIdx + len);
    writeIdx += len;
  }
  return out;
}

/**
 * Growable per-tick input recorder for deterministic headless replay and Saga Codes.
 */
export class InputLog {
  constructor(initialCapacity = 256) {
    this.capacity = Math.max(16, initialCapacity);
    this.data = new Uint8Array(this.capacity);
    this.length = 0;
  }

  pushMask(mask) {
    if (this.length >= this.capacity) {
      const nextCap = this.capacity * 2;
      const next = new Uint8Array(nextCap);
      next.set(this.data);
      this.data = next;
      this.capacity = nextCap;
    }
    this.data[this.length++] = mask & VALID_MASK;
  }

  push(left, right, jump) {
    this.pushMask(packMask({ left, right, jump }));
  }

  clear() {
    this.length = 0;
  }

  toUint8Array() {
    return this.data.slice(0, this.length);
  }

  encode() {
    return encodeInputMasks(this.data, this.length);
  }

  static decode(bytes) {
    return decodeInputMasks(bytes);
  }
}
