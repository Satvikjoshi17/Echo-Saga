import { TICK_RATE, PHYSICS } from '../config.js';
import {
  createWorldTriggerState,
  evaluateWorldTriggersAndDoors
} from './Simulation.js';

/**
 * Deterministic playback of committed chapter recordings without physics.
 * Evaluates plates, pads and doors using the exact same evaluator as Simulation.
 */
export class Playback {
  constructor(parsedLevel, recordings = []) {
    this.level = parsedLevel;
    this.recordings = recordings;
    this.padDurationTicks = Math.round(parsedLevel.padSeconds * TICK_RATE);

    this.maxTicks = 1;
    for (let i = 0; i < recordings.length; i++) {
      if (recordings[i].length > this.maxTicks) {
        this.maxTicks = recordings[i].length;
      }
    }

    this.worldState = createWorldTriggerState(parsedLevel);
    this.platePressed = this.worldState.platePressed;
    this.padTimers = this.worldState.padTimers;
    this.padPrevCounts = this.worldState.padPrevCounts;
    this.padActive = this.worldState.padActive;
    this.doorOpen = this.worldState.doorOpen;
    this.doorLogicallyOpen = this.worldState.doorLogicallyOpen;

    this.poses = recordings.map(() => ({ x: 0, y: 0, facing: 1, animState: 0 }));
    this.actorBoxes = recordings.map(() => ({
      x: 0,
      y: 0,
      w: PHYSICS.playerBox.w,
      h: PHYSICS.playerBox.h
    }));
    this.tickCount = 0;
    this.finished = false;

    this.reset();
  }

  reset() {
    this.tickCount = 0;
    this.finished = false;
    this.platePressed.fill(0);
    this.padTimers.fill(0);
    this.padPrevCounts.fill(0);
    this.padActive.fill(0);
    this.doorOpen.fill(0);
    this.doorLogicallyOpen.fill(0);

    this._evaluateAtTick(0);
  }

  _evaluateAtTick(tick) {
    for (let i = 0; i < this.recordings.length; i++) {
      const pose = this.recordings[i].poseAt(tick, this.poses[i]);
      this.actorBoxes[i].x = pose.x;
      this.actorBoxes[i].y = pose.y;
    }

    const crushHeroBox =
      this.actorBoxes.length > 0 ? this.actorBoxes[this.actorBoxes.length - 1] : null;

    evaluateWorldTriggersAndDoors(
      this.level,
      this.actorBoxes,
      this.actorBoxes.length,
      crushHeroBox,
      this.worldState,
      this.padDurationTicks
    );
  }

  step() {
    if (this.finished) {
      return false;
    }

    this._evaluateAtTick(this.tickCount);
    this.tickCount++;
    if (this.tickCount >= this.maxTicks) {
      this.finished = true;
    }
    return true;
  }

  seek(targetTick) {
    const clamped = Math.max(0, Math.min(this.maxTicks - 1, targetTick));
    this.reset();
    for (let t = 0; t <= clamped; t++) {
      this.step();
    }
  }
}
