import { RULES } from '../config.js';
import { ChapterManager } from './ChapterManager.js';
import { MASK_LEFT, MASK_RIGHT, MASK_JUMP, decodeInputMasks } from './InputLog.js';

/**
 * Replay scripted chapter input masks headlessly through the real Simulation and ChapterManager.
 * Derives jump press edges from held transitions identically to Input.js.
 */
export function runChapters(parsedLevel, chapterInputs, options = {}) {
  const mgr = new ChapterManager(parsedLevel, {
    readyTicks: options.readyTicks ?? 0,
    deathTicks: options.deathTicks ?? 0
  });

  const reusableInput = {
    held: { left: false, right: false, jump: false },
    pressed: { jump: false, commit: false, retry: false, undo: false, restartAll: false }
  };

  const events = [];
  let won = false;
  let winResult = null;

  for (let c = 0; c < chapterInputs.length; c++) {
    const entry = chapterInputs[c];
    const masks =
      entry && entry.rle
        ? decodeInputMasks(entry.rle)
        : entry && entry.masks
          ? entry.masks
          : entry;

    let prevJump = false;
    let chapterEnded = false;

    for (let t = 0; t < masks.length; t++) {
      const m = masks[t];
      const left = (m & MASK_LEFT) !== 0;
      const right = (m & MASK_RIGHT) !== 0;
      const jumpHeld = (m & MASK_JUMP) !== 0;
      const pressJump = jumpHeld && !prevJump;
      prevJump = jumpHeld;

      reusableInput.held.left = left;
      reusableInput.held.right = right;
      reusableInput.held.jump = jumpHeld;
      reusableInput.pressed.jump = pressJump;
      reusableInput.pressed.commit = false;

      const res = mgr.tick(reusableInput);
      if (res.event === 'won') {
        won = true;
        winResult = res;
        events.push({ chapter: c + 1, tick: t, event: 'won' });
        chapterEnded = true;
        break;
      }
      if (res.event === 'auto_committed' || res.event === 'committed') {
        events.push({ chapter: c + 1, tick: t, event: res.event });
        chapterEnded = true;
        break;
      }
      if (res.event === 'died') {
        events.push({ chapter: c + 1, tick: t, event: 'died' });
        chapterEnded = true;
        break;
      }
    }

    if (won) break;

    if (!chapterEnded && c < chapterInputs.length - 1) {
      // Commit after the chapter's recorded masks once past cooldown
      while (mgr.simulation.tickCount < RULES.commitCooldownTicks) {
        reusableInput.held.left = false;
        reusableInput.held.right = false;
        reusableInput.held.jump = false;
        reusableInput.pressed.jump = false;
        reusableInput.pressed.commit = false;
        const padRes = mgr.tick(reusableInput);
        if (padRes.event === 'won') {
          won = true;
          winResult = padRes;
          break;
        }
      }
      if (won) break;

      reusableInput.held.left = false;
      reusableInput.held.right = false;
      reusableInput.held.jump = false;
      reusableInput.pressed.jump = false;
      reusableInput.pressed.commit = true;
      const commitRes = mgr.tick(reusableInput);
      events.push({ chapter: c + 1, tick: masks.length, event: commitRes.event });
    }
  }

  return {
    won,
    chaptersUsed: winResult ? winResult.chaptersUsed : mgr.echoes.length + (won ? 1 : 0),
    stars: winResult ? winResult.stars : 0,
    recordings: mgr.completedRecordings || mgr.echoes,
    events
  };
}
