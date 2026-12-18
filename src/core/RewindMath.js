export function easeInCubic(p) {
  return p * p * p;
}

export function rewindDurationSeconds(reduceEffects) {
  return reduceEffects ? 0.2 : 0.6;
}

export function rewindFrameIndex(length, p) {
  if (length <= 1) return 0;
  const clamped = p < 0 ? 0 : p > 1 ? 1 : p;
  return Math.floor((1 - easeInCubic(clamped)) * (length - 1));
}
