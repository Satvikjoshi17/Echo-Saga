import Phaser from 'phaser';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  TICK_MS,
  MAX_CATCHUP_TICKS,
  MAX_DELTA_MS,
  PALETTE,
  FONT_FAMILY,
  TICK_RATE
} from '../config.js';
import { LEVELS } from '../core/levels.js';
import { parseLevel } from '../core/LevelParser.js';
import { ChapterManager, toRoman } from '../core/ChapterManager.js';
import { LevelRenderer } from '../render/LevelRenderer.js';
import { ActorSprites } from '../render/ActorSprites.js';
import { InputController } from '../systems/Input.js';

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  init(data) {
    this.levelIndex = typeof data?.levelIndex === 'number' ? data.levelIndex : 0;
  }

  create() {
    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);

    const rawLevel = LEVELS[this.levelIndex] || LEVELS[0];
    this.parsedLevel = parseLevel(rawLevel);
    this.chapterManager = new ChapterManager(this.parsedLevel);

    this.levelRenderer = new LevelRenderer(this, this.parsedLevel);
    this.actorSprites = new ActorSprites(this);
    this.inputController = new InputController(this);

    this.accumulator = 0;

    // Minimal HUD for Step 2 (replaced/expanded by HudScene in Step 3)
    this.topText = this.add
      .text(20, 12, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: PALETTE.white
      })
      .setDepth(100);

    this.bottomText = this.add
      .text(20, CANVAS_HEIGHT - 28, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.cyan
      })
      .setDepth(100);

    this.winBanner = this.add
      .text(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 40, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '20px',
        color: PALETTE.orange,
        stroke: PALETTE.bgDeep,
        strokeThickness: 6,
        align: 'center'
      })
      .setOrigin(0.5)
      .setDepth(110)
      .setVisible(false);

    this._syncVisuals(0);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  _syncVisuals(dtSec) {
    const mgr = this.chapterManager;
    const sim = mgr.simulation;

    this.levelRenderer.sync(sim.worldState, sim.padDurationTicks, dtSec);
    this.actorSprites.setHeroVisible(!mgr.isDying);
    this.actorSprites.syncHero(sim.hero, sim.tickCount, dtSec);
    this.actorSprites.syncEchoes(mgr.echoes, sim.tickCount, true);

    const roman = toRoman(mgr.chapterNumber);
    const secLeft = Math.max(
      0,
      (sim.maxLoopTicks - sim.tickCount) / TICK_RATE
    ).toFixed(1);
    this.topText.setText(
      `LVL ${this.parsedLevel.id}: ${this.parsedLevel.name.toUpperCase()}   CHAPTER ${roman} / PAR ${this.parsedLevel.par}   TIME ${secLeft}s`
    );

    if (mgr.atChapterCap) {
      this.bottomText.setText('No more echoes - press Z to undo or R to retry');
      this.bottomText.setColor(PALETTE.danger);
    } else {
      this.bottomText.setText(
        'MOVE: A/D or ARROWS   JUMP: SPACE/W/UP   COMMIT: ENTER   RETRY: R   UNDO: Z   RESET: SHIFT+R'
      );
      this.bottomText.setColor(PALETTE.cyan);
    }
  }

  update(_time, delta) {
    const clampedDelta = Math.min(delta, MAX_DELTA_MS);
    this.accumulator += clampedDelta;

    const mgr = this.chapterManager;
    let steps = 0;

    while (this.accumulator >= TICK_MS && steps < MAX_CATCHUP_TICKS) {
      const inp = this.inputController.consumeTickInput();
      if (mgr.isWon) {
        if (inp.pressed.retry || inp.pressed.restartAll || inp.pressed.commit) {
          this.winBanner.setVisible(false);
          mgr.restartLevel();
        }
      } else {
        const prevReady = mgr.isReady;
        const res = mgr.tick(inp);
        const ev = mgr.simulation.lastTickEvents;
        if (!prevReady && ev.jumped) {
          this.actorSprites.triggerSquash(0.8, 1.25);
        } else if (!prevReady && ev.landed) {
          this.actorSprites.triggerSquash(1.22, 0.78);
        }
        if (res.event === 'won') {
          this.winBanner.setText(
            `LEVEL COMPLETE!\n${res.chaptersUsed} CHAPTERS  (${res.stars} STARS)\nPRESS ENTER OR R TO PLAY AGAIN`
          );
          this.winBanner.setVisible(true);
        }
      }

      this.accumulator -= TICK_MS;
      steps++;
    }

    this._syncVisuals(clampedDelta / 1000);
  }

  cleanup() {
    if (this.inputController) {
      this.inputController.destroy();
      this.inputController = null;
    }
    if (this.actorSprites) {
      this.actorSprites.destroy();
      this.actorSprites = null;
    }
    if (this.levelRenderer) {
      this.levelRenderer.destroy();
      this.levelRenderer = null;
    }
  }
}
