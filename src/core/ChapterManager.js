import { RULES } from '../config.js';
import { Simulation } from './Simulation.js';

export function computeMaxChapters(par) {
  return Math.min(RULES.maxChaptersHardCap, par + RULES.maxChapterCapOffset);
}

export function computeStars(chaptersUsed, par) {
  if (chaptersUsed <= par) return 3;
  if (chaptersUsed === par + 1) return 2;
  return 1;
}

export function toRoman(num) {
  const numerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  return numerals[num - 1] || String(num);
}

/**
 * Coordinates chapters, echoes, commit/undo/retry/restart, caps, death restarts, and win state.
 */
export class ChapterManager {
  constructor(parsedLevel, options = {}) {
    this.level = parsedLevel;
    this.maxChapters = computeMaxChapters(parsedLevel.par);
    this.readyTicks =
      typeof options.readyTicks === 'number' ? options.readyTicks : RULES.readyFreezeTicks;
    this.deathTicks =
      typeof options.deathTicks === 'number' ? options.deathTicks : RULES.deathRestartTicks;

    this.simulation = new Simulation(parsedLevel);
    this.echoes = [];
    this.completedRecordings = null;

    this.chapterNumber = 1;
    this.chapterRetries = 0;
    this.state = 'ready';
    this.readyTimer = this.readyTicks;
    this.deathTimer = 0;
    this.starsEarned = 0;

    this.restartLevel();
  }

  get atChapterCap() {
    return this.chapterNumber >= this.maxChapters;
  }

  get isReady() {
    return this.state === 'ready';
  }

  get isDying() {
    return this.state === 'dying';
  }

  get isWon() {
    return this.state === 'won';
  }

  _beginCurrentChapter() {
    this.simulation.reset(this.echoes);
    this.deathTimer = 0;
    if (this.readyTicks > 0) {
      this.state = 'ready';
      this.readyTimer = this.readyTicks;
    } else {
      this.state = 'playing';
      this.readyTimer = 0;
    }
  }

  restartLevel() {
    this.echoes = [];
    this.completedRecordings = null;
    this.chapterNumber = 1;
    this.chapterRetries = 0;
    this.totalDeaths = 0;
    this.totalRetriesOrUndos = 0;
    this.starsEarned = 0;
    this._beginCurrentChapter();
  }

  retryChapter() {
    if (this.state === 'won') return false;
    this.chapterRetries++;
    this.totalRetriesOrUndos++;
    this._beginCurrentChapter();
    return true;
  }

  undoLastEcho() {
    if (this.state === 'won') return false;
    if (this.echoes.length === 0) return false;
    this.echoes.pop();
    this.chapterNumber = this.echoes.length + 1;
    this.chapterRetries = 0;
    this.totalRetriesOrUndos++;
    this._beginCurrentChapter();
    return true;
  }

  _commitCurrentRecording() {
    if (this.atChapterCap) {
      return false;
    }
    this.echoes.push(this.simulation.recording.clone());
    this.chapterNumber = this.echoes.length + 1;
    this.chapterRetries = 0;
    this._beginCurrentChapter();
    return true;
  }

  tick(input) {
    if (this.state === 'won') {
      return { event: 'won', state: this.state };
    }

    if (input?.pressed?.restartAll) {
      this.restartLevel();
      return { event: 'restart_level', state: this.state };
    }
    if (input?.pressed?.undo) {
      if (this.undoLastEcho()) {
        return { event: 'undo', state: this.state };
      }
    }
    if (input?.pressed?.retry) {
      if (this.retryChapter()) {
        return { event: 'retry', state: this.state };
      }
    }

    if (this.state === 'ready') {
      this.readyTimer--;
      if (this.readyTimer <= 0) {
        this.state = 'playing';
        return { event: 'ready_done', state: this.state };
      }
      return { event: 'ready', state: this.state };
    }

    if (this.state === 'dying') {
      this.deathTimer--;
      if (this.deathTimer <= 0) {
        this._beginCurrentChapter();
        return { event: 'death_respawn', state: this.state };
      }
      return { event: 'dying', state: this.state };
    }

    const effectiveInput =
      this.atChapterCap && input?.pressed?.commit
        ? {
            held: input.held,
            pressed: { ...input.pressed, commit: false }
          }
        : input;

    const result = this.simulation.step(effectiveInput);

    if (result === 'committed' || result === 'auto_commit') {
      if (!this.atChapterCap) {
        this._commitCurrentRecording();
        return {
          event: result === 'auto_commit' ? 'auto_committed' : 'committed',
          state: this.state
        };
      }
      if (result === 'auto_commit') {
        // At cap: loop time ran out without extra echo slot, retry current chapter.
        this.retryChapter();
        return { event: 'cap_timeout_retry', state: this.state };
      }
    }

    if (result === 'dead') {
      this.totalDeaths++;
      if (this.deathTicks > 0) {
        this.state = 'dying';
        this.deathTimer = this.deathTicks;
      } else {
        this._beginCurrentChapter();
      }
      return { event: 'died', state: this.state };
    }

    if (result === 'won') {
      this.state = 'won';
      this.completedRecordings = [...this.echoes, this.simulation.recording.clone()];
      this.starsEarned = computeStars(this.completedRecordings.length, this.level.par);
      return {
        event: 'won',
        state: this.state,
        chaptersUsed: this.completedRecordings.length,
        stars: this.starsEarned
      };
    }

    return { event: 'tick', state: this.state };
  }
}
