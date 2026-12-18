export const EVENT_JUMP = 1;
export const EVENT_LAND = 2;

const STRIDE = 4;
const ANIM_IDLE = 0;
const ANIM_RUN = 1;
const ANIM_RISE = 2;
const ANIM_FALL = 3;

/**
 * Extract sorted [tick, type, ...] pairs from a Float32Array pose recording [x, y, facing, animState].
 * Pure function with zero allocations inside loops beyond the single returned Int32Array.
 */
export function extractEvents(frames, tickCount) {
  if (!frames || tickCount < 2) {
    return new Int32Array(0);
  }

  const maxTicks = Math.min(tickCount, Math.floor(frames.length / STRIDE));
  if (maxTicks < 2) {
    return new Int32Array(0);
  }

  let count = 0;
  for (let t = 1; t < maxTicks; t++) {
    const prevAnim = frames[(t - 1) * STRIDE + 3];
    const currAnim = frames[t * STRIDE + 3];
    if ((prevAnim === ANIM_IDLE || prevAnim === ANIM_RUN) && currAnim === ANIM_RISE) {
      count++;
    } else if (prevAnim === ANIM_FALL && (currAnim === ANIM_IDLE || currAnim === ANIM_RUN)) {
      count++;
    }
  }

  if (count === 0) {
    return new Int32Array(0);
  }

  const out = new Int32Array(count * 2);
  let writeIdx = 0;
  for (let t = 1; t < maxTicks; t++) {
    const prevAnim = frames[(t - 1) * STRIDE + 3];
    const currAnim = frames[t * STRIDE + 3];
    if ((prevAnim === ANIM_IDLE || prevAnim === ANIM_RUN) && currAnim === ANIM_RISE) {
      out[writeIdx++] = t;
      out[writeIdx++] = EVENT_JUMP;
    } else if (prevAnim === ANIM_FALL && (currAnim === ANIM_IDLE || currAnim === ANIM_RUN)) {
      out[writeIdx++] = t;
      out[writeIdx++] = EVENT_LAND;
    }
  }

  return out;
}
