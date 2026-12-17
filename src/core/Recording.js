const STRIDE = 4;

/**
 * Growable Float32Array pose recorder storing [x, y, facing, animState] per tick.
 */
export class Recording {
  constructor(initialCapacity = 256) {
    this.capacity = Math.max(16, initialCapacity);
    this.data = new Float32Array(this.capacity * STRIDE);
    this.length = 0;
  }

  push(x, y, facing, animState) {
    if (this.length >= this.capacity) {
      const nextCapacity = this.capacity * 2;
      const nextData = new Float32Array(nextCapacity * STRIDE);
      nextData.set(this.data);
      this.data = nextData;
      this.capacity = nextCapacity;
    }
    const base = this.length * STRIDE;
    this.data[base] = x;
    this.data[base + 1] = y;
    this.data[base + 2] = facing;
    this.data[base + 3] = animState;
    this.length++;
  }

  poseAt(tick, out = null) {
    const target = out || { x: 0, y: 0, facing: 1, animState: 0 };
    if (this.length === 0) {
      target.x = 0;
      target.y = 0;
      target.facing = 1;
      target.animState = 0;
      return target;
    }
    const clamped = tick < 0 ? 0 : tick >= this.length ? this.length - 1 : tick;
    const base = clamped * STRIDE;
    target.x = this.data[base];
    target.y = this.data[base + 1];
    target.facing = this.data[base + 2];
    target.animState = this.data[base + 3];
    return target;
  }

  toFloat32Array() {
    return this.data.slice(0, this.length * STRIDE);
  }

  clone() {
    const copy = new Recording(Math.max(16, this.length));
    copy.data.set(this.data.subarray(0, this.length * STRIDE));
    copy.length = this.length;
    return copy;
  }

  clear() {
    this.length = 0;
  }

  static fromFloat32Array(arr) {
    const count = Math.floor(arr.length / STRIDE);
    const rec = new Recording(Math.max(16, count));
    rec.data.set(arr.subarray(0, count * STRIDE));
    rec.length = count;
    return rec;
  }
}
