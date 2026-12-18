export const COLD_OPEN_STATES = Object.freeze({
  SPLASH: 'SPLASH',
  TAP_TO_BEGIN: 'TAP_TO_BEGIN',
  TITLE_LIT: 'TITLE_LIT',
  L1_ZOOMED_PLAY: 'L1_ZOOMED_PLAY',
  L1_COMMIT_HINT: 'L1_COMMIT_HINT',
  REWIND: 'REWIND',
  REVEAL: 'REVEAL',
  L1_FINISH: 'L1_FINISH',
  CHAPTER_CARD: 'CHAPTER_CARD',
  L2_PLAY: 'L2_PLAY',
  NORMAL_FLOW: 'NORMAL_FLOW'
});

export function shouldRunColdOpen(saveData, features) {
  if (!features || !features.coldOpen) return false;
  if (features.coldOpenForced) return true;
  if (!saveData) return true;
  const hasStars = saveData.stars && Object.keys(saveData.stars).length > 0;
  return !saveData.coldOpenDone && !hasStars;
}

/**
 * Finite state machine orchestrating the first-60-seconds cold open beat sheet
 * without modifying deterministic simulation behaviour.
 */
export class ColdOpenDirector {
  constructor(enabled = true) {
    this.enabled = Boolean(enabled);
    this.state = this.enabled ? COLD_OPEN_STATES.L1_ZOOMED_PLAY : COLD_OPEN_STATES.NORMAL_FLOW;
    this.plateHoldTicks = 0;
    this.commitHintShown = false;
    this.revealShown = false;
  }

  isZoomedPhase() {
    return (
      this.enabled &&
      (this.state === COLD_OPEN_STATES.L1_ZOOMED_PLAY ||
        this.state === COLD_OPEN_STATES.L1_COMMIT_HINT)
    );
  }

  onPlateTick(isPressed, chapterNumber) {
    if (!this.enabled || chapterNumber !== 1) return null;
    if (
      this.state !== COLD_OPEN_STATES.L1_ZOOMED_PLAY &&
      this.state !== COLD_OPEN_STATES.L1_COMMIT_HINT
    ) {
      return null;
    }

    if (isPressed) {
      this.plateHoldTicks++;
      // Beat sheet: after 0.8 s (48 ticks) standing on plate a, pulse ENTER/ECHO glyph
      if (this.plateHoldTicks >= 48 && !this.commitHintShown) {
        this.commitHintShown = true;
        this.state = COLD_OPEN_STATES.L1_COMMIT_HINT;
        return { action: 'show_commit_hint' };
      }
    } else {
      this.plateHoldTicks = 0;
    }
    return null;
  }

  onCommitStarted() {
    if (!this.enabled) return;
    if (
      this.state === COLD_OPEN_STATES.L1_ZOOMED_PLAY ||
      this.state === COLD_OPEN_STATES.L1_COMMIT_HINT
    ) {
      this.state = COLD_OPEN_STATES.REWIND;
    }
  }

  onRewindFinished() {
    if (!this.enabled) return null;
    if (this.state === COLD_OPEN_STATES.REWIND && !this.revealShown) {
      this.revealShown = true;
      this.state = COLD_OPEN_STATES.REVEAL;
      return { action: 'reveal_room' };
    }
    return null;
  }

  onLevelCleared(levelId) {
    if (!this.enabled) return null;
    if (levelId === 1) {
      this.state = COLD_OPEN_STATES.L1_FINISH;
      return { action: 'auto_directors_cut' };
    }
    if (levelId === 2) {
      this.state = COLD_OPEN_STATES.NORMAL_FLOW;
      this.enabled = false;
    }
    return null;
  }
}
