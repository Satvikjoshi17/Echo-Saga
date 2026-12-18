export const QUALITY_WINDOW_FRAMES = 90;
export const SLOW_FRAME_THRESHOLD_MS = 20;
export const CONSECUTIVE_SLOW_WINDOWS_TO_DROP = 2;

export function detectInitialTier({
  isMobile = false,
  hardwareConcurrency = 8,
  qualityOverride = null
} = {}) {
  if (qualityOverride === 'low') return 0;
  if (qualityOverride === 'mid') return 1;
  if (qualityOverride === 'high') return 2;
  if (isMobile || (typeof hardwareConcurrency === 'number' && hardwareConcurrency <= 4)) {
    return 1;
  }
  return 2;
}

/**
 * Tracks a rolling 90-frame average frame duration and downgrades one quality tier
 * after two consecutive slow windows (> 20 ms). Never auto-upgrades within a session.
 */
export class QualityGovernor {
  constructor(initialTier = 2, locked = false) {
    this.tier = Math.max(0, Math.min(2, initialTier));
    this.locked = Boolean(locked);
    this.samples = new Float32Array(QUALITY_WINDOW_FRAMES);
    this.sampleCount = 0;
    this.sampleSum = 0;
    this.consecutiveSlowWindows = 0;
    this.lastAvgMs = 16.67;
  }

  recordFrame(deltaMs) {
    const dt = Math.max(0, Math.min(100, deltaMs));
    this.samples[this.sampleCount++] = dt;
    this.sampleSum += dt;

    if (this.sampleCount < QUALITY_WINDOW_FRAMES) {
      return false;
    }

    const avg = this.sampleSum / QUALITY_WINDOW_FRAMES;
    this.lastAvgMs = avg;
    this.sampleCount = 0;
    this.sampleSum = 0;

    if (avg > SLOW_FRAME_THRESHOLD_MS) {
      this.consecutiveSlowWindows++;
      if (this.consecutiveSlowWindows >= CONSECUTIVE_SLOW_WINDOWS_TO_DROP && this.tier > 0 && !this.locked) {
        this.tier--;
        this.consecutiveSlowWindows = 0;
        return true;
      }
    } else {
      this.consecutiveSlowWindows = 0;
    }
    return false;
  }
}
