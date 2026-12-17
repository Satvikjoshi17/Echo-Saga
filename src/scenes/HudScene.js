import Phaser from 'phaser';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  TICK_RATE,
  PALETTE,
  ECHO_COLORS,
  FONT_FAMILY,
  PHYSICS
} from '../config.js';
import { toRoman } from '../core/ChapterManager.js';
import {
  createWorldTriggerState,
  evaluateWorldTriggersAndDoors
} from '../core/Simulation.js';
import { loadSaveData } from '../systems/Storage.js';

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

const TIMELINE_X = 140;
const TIMELINE_Y = 650;
const TIMELINE_W = 980;
const TIMELINE_H = 16;

export default class HudScene extends Phaser.Scene {
  constructor() {
    super('HudScene');
  }

  init(data) {
    this.parsedLevel = data.parsedLevel;
    this.maxChapters = data.maxChapters;
    this.emitter = data.emitter;
  }

  create() {
    const save = loadSaveData();
    const bestStars = Number(save.stars[this.parsedLevel.id] || 0);
    this.hintToggled = false;
    this.padSegments = [];
    this.lastEchoCount = -1;
    this.pulseTime = 0;

    // Top band (row 0, y=0..40)
    this.levelNameText = this.add
      .text(16, 20, `LVL ${this.parsedLevel.id}: ${this.parsedLevel.name.toUpperCase()}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: PALETTE.white
      })
      .setOrigin(0, 0.5);

    this.chapterLabel = this.add
      .text(CANVAS_WIDTH / 2, 11, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.cyan
      })
      .setOrigin(0.5, 0.5);

    this.pipCircles = [];
    const pipSpacing = 22;
    const pipStartX = CANVAS_WIDTH / 2 - ((this.maxChapters - 1) * pipSpacing) / 2;
    for (let i = 0; i < this.maxChapters; i++) {
      const circle = this.add
        .circle(pipStartX + i * pipSpacing, 29, 6, hexToInt(PALETTE.bgDeep), 1)
        .setStrokeStyle(2, hexToInt(PALETTE.white), 0.7);
      this.pipCircles.push(circle);
    }

    const starIcons = '★'.repeat(bestStars) + '☆'.repeat(3 - bestStars);
    this.parText = this.add
      .text(CANVAS_WIDTH - 16, 20, `PAR ${this.parsedLevel.par}  ${starIcons}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: PALETTE.orange
      })
      .setOrigin(1, 0.5);

    // Contextual hint banner
    this.hintBg = this.add
      .rectangle(CANVAS_WIDTH / 2, 58, 760, 28, hexToInt(PALETTE.bgDeep), 0.84)
      .setStrokeStyle(1, hexToInt(PALETTE.cyan), 0.65)
      .setVisible(false);
    this.hintText = this.add
      .text(CANVAS_WIDTH / 2, 58, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.white,
        align: 'center'
      })
      .setOrigin(0.5)
      .setVisible(false);

    // Ready banner
    this.readyText = this.add
      .text(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 80, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '20px',
        color: PALETTE.white,
        stroke: PALETTE.bgDeep,
        strokeThickness: 6
      })
      .setOrigin(0.5)
      .setVisible(false);

    // Bottom band timeline (rows 16-17, y=640..720)
    this.add
      .text(TIMELINE_X - 12, TIMELINE_Y + TIMELINE_H / 2, 'TIMELINE', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.white
      })
      .setOrigin(1, 0.5);

    this.timelineBg = this.add
      .rectangle(TIMELINE_X, TIMELINE_Y, TIMELINE_W, TIMELINE_H, hexToInt(PALETTE.bgDeep), 0.95)
      .setOrigin(0, 0)
      .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.75);

    this.timelineGfx = this.add.graphics();
    this.playheadFill = this.add
      .rectangle(TIMELINE_X + 1, TIMELINE_Y + 1, 0, TIMELINE_H - 2, hexToInt(PALETTE.white), 0.14)
      .setOrigin(0, 0);
    this.playheadBar = this.add
      .rectangle(TIMELINE_X, TIMELINE_Y - 2, 3, TIMELINE_H + 4, hexToInt(PALETTE.white), 1)
      .setOrigin(0.5, 0);

    this.timeText = this.add
      .text(TIMELINE_X + TIMELINE_W + 12, TIMELINE_Y + TIMELINE_H / 2, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.cyan
      })
      .setOrigin(0, 0.5);

    this.controlsText = this.add
      .text(CANVAS_WIDTH / 2, 694, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.white
      })
      .setOrigin(0.5);

    this._onHudUpdate = (snapshot) => this._applySnapshot(snapshot);
    this._onToggleHint = () => {
      this.hintToggled = !this.hintToggled;
    };

    if (this.emitter) {
      this.emitter.on('hud:update', this._onHudUpdate);
      this.emitter.on('hud:toggleHint', this._onToggleHint);
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  _recomputePadWindows(echoes, maxLoopTicks, padDurationTicks) {
    this.padSegments.length = 0;
    if (echoes.length === 0 || this.parsedLevel.pads.length === 0 || padDurationTicks <= 0) {
      return;
    }

    const state = createWorldTriggerState(this.parsedLevel);
    const poses = echoes.map(() => ({ x: 0, y: 0, facing: 1, animState: 0 }));
    const boxes = echoes.map(() => ({
      x: 0,
      y: 0,
      w: PHYSICS.playerBox.w,
      h: PHYSICS.playerBox.h
    }));

    let windowStart = -1;
    for (let t = 0; t < maxLoopTicks; t++) {
      for (let i = 0; i < echoes.length; i++) {
        const pose = echoes[i].poseAt(t, poses[i]);
        boxes[i].x = pose.x;
        boxes[i].y = pose.y;
      }
      evaluateWorldTriggersAndDoors(
        this.parsedLevel,
        boxes,
        boxes.length,
        null,
        state,
        padDurationTicks
      );

      let anyActive = false;
      for (let p = 0; p < state.padActive.length; p++) {
        if (state.padActive[p] === 1) {
          anyActive = true;
          break;
        }
      }
      if (anyActive && windowStart < 0) {
        windowStart = t;
      } else if (!anyActive && windowStart >= 0) {
        this.padSegments.push({ start: windowStart, end: t });
        windowStart = -1;
      }
    }
    if (windowStart >= 0) {
      this.padSegments.push({ start: windowStart, end: maxLoopTicks });
    }
  }

  _redrawStaticTimeline(echoes, maxLoopTicks, padDurationTicks) {
    this._recomputePadWindows(echoes, maxLoopTicks, padDurationTicks);
    const g = this.timelineGfx;
    g.clear();

    const count = echoes.length;
    if (count > 0) {
      const innerH = TIMELINE_H - 4;
      const laneH = Math.max(2, Math.floor(innerH / count));
      for (let i = 0; i < count; i++) {
        const ratio = Math.min(1, echoes[i].length / maxLoopTicks);
        const w = Math.max(2, Math.round(TIMELINE_W * ratio));
        const y = TIMELINE_Y + 2 + i * laneH;
        const color = hexToInt(ECHO_COLORS[i % ECHO_COLORS.length]);
        g.fillStyle(color, 0.85);
        g.fillRect(TIMELINE_X + 1, y, Math.max(1, w - 2), Math.max(2, laneH - 1));
        // Bright end-marker at the tick where echo stopped
        g.fillStyle(hexToInt(PALETTE.white), 0.95);
        g.fillRect(TIMELINE_X + w - 2, TIMELINE_Y + 1, 2, TIMELINE_H - 2);
      }
    }

    // Pad active windows along bottom edge of timeline bar
    if (this.padSegments.length > 0) {
      g.fillStyle(hexToInt(PALETTE.orange), 1);
      for (const seg of this.padSegments) {
        const x1 = TIMELINE_X + Math.round((seg.start / maxLoopTicks) * TIMELINE_W);
        const x2 = TIMELINE_X + Math.round((seg.end / maxLoopTicks) * TIMELINE_W);
        g.fillRect(x1, TIMELINE_Y + TIMELINE_H - 3, Math.max(2, x2 - x1), 3);
      }
    }
  }

  _applySnapshot(s) {
    this.chapterLabel.setText(`CHAPTER ${toRoman(s.chapterNumber)} / PAR ${this.parsedLevel.par}`);

    // Update pips
    for (let i = 0; i < this.pipCircles.length; i++) {
      const pip = this.pipCircles[i];
      if (i < s.echoes.length) {
        const col = hexToInt(ECHO_COLORS[i % ECHO_COLORS.length]);
        pip.setFillStyle(col, 1);
        pip.setStrokeStyle(2, hexToInt(PALETTE.white), 0.9);
        pip.setScale(1);
      } else if (i === s.chapterNumber - 1) {
        pip.setFillStyle(hexToInt(PALETTE.white), 1);
        pip.setStrokeStyle(2, hexToInt(PALETTE.cyan), 1);
      } else {
        pip.setFillStyle(hexToInt(PALETTE.bgDeep), 1);
        pip.setStrokeStyle(2, hexToInt(PALETTE.white), 0.45);
        pip.setScale(1);
      }
    }

    // Redraw timeline echo segments only when echo count changes
    if (this.lastEchoCount !== s.echoes.length) {
      this.lastEchoCount = s.echoes.length;
      this._redrawStaticTimeline(s.echoes, s.maxLoopTicks, s.padDurationTicks);
    }

    const ratio = Math.min(1, s.tickCount / s.maxLoopTicks);
    const px = Math.round(TIMELINE_W * ratio);
    this.playheadFill.width = px;
    this.playheadBar.x = TIMELINE_X + px;

    const elapsedSec = (s.tickCount / TICK_RATE).toFixed(1);
    const totalSec = (s.maxLoopTicks / TICK_RATE).toFixed(1);
    this.timeText.setText(`${elapsedSec}s/${totalSec}s`);

    if (s.atChapterCap) {
      this.controlsText.setText('No more echoes - press Z to undo or R to retry');
      this.controlsText.setColor(PALETTE.danger);
    } else {
      this.controlsText.setText(
        'A/D MOVE  |  SPACE JUMP  |  ENTER COMMIT  |  R RETRY  |  Z UNDO  |  SHIFT+R RESET  |  H HINT'
      );
      this.controlsText.setColor(PALETTE.white);
    }

    // Ready banner
    if (s.isReady) {
      this.readyText.setText(`CHAPTER ${toRoman(s.chapterNumber)}`);
      this.readyText.setVisible(true);
    } else {
      this.readyText.setVisible(false);
    }

    // Contextual hint logic
    let prompt = '';
    if (this.hintToggled || s.chapterRetries >= 3) {
      prompt = this.parsedLevel.hint;
    } else if (this.parsedLevel.id === 1 && !s.isWon) {
      if (s.chapterNumber === 1) {
        prompt = s.platePressed[0] === 1 ? 'Press ENTER to commit' : 'Step on the plate';
      } else {
        prompt = 'Your echo repeats your run - reach the exit';
      }
    }

    if (prompt) {
      this.hintText.setText(prompt);
      this.hintBg.width = Math.min(1160, Math.max(340, this.hintText.width + 36));
      this.hintBg.setVisible(true);
      this.hintText.setVisible(true);
    } else {
      this.hintBg.setVisible(false);
      this.hintText.setVisible(false);
    }
  }

  update(_time, delta) {
    this.pulseTime += delta * 0.006;
    const currentIdx = this.lastEchoCount;
    if (currentIdx >= 0 && currentIdx < this.pipCircles.length) {
      const s = 1 + 0.16 * Math.sin(this.pulseTime);
      this.pipCircles[currentIdx].setScale(s);
    }
  }

  cleanup() {
    if (this.emitter) {
      this.emitter.off('hud:update', this._onHudUpdate);
      this.emitter.off('hud:toggleHint', this._onToggleHint);
      this.emitter = null;
    }
  }
}
