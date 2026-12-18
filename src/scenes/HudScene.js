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
import { audioSynth } from '../systems/AudioSynth.js';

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
    this.inputController = data.inputController || null;
  }

  create() {
    const save = loadSaveData();
    const bestStars = Number(save.stars[this.parsedLevel.id] || 0);
    this.hintToggled = false;
    this.padSegments = [];
    this.lastEchoCount = -1;
    this.pulseTime = 0;
    this.introTimer = null;
    this.touchContainers = [];

    this.add
      .rectangle(CANVAS_WIDTH / 2, 20, CANVAS_WIDTH, 40, hexToInt(PALETTE.bgDeep), 0.72)
      .setDepth(5);

    this.levelNameText = this.add
      .text(16, 20, `LVL ${this.parsedLevel.id}: ${this.parsedLevel.name.toUpperCase()}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: PALETTE.white
      })
      .setOrigin(0, 0.5)
      .setDepth(10);

    if (this.parsedLevel.echoPlatforms) {
      const pillX = this.levelNameText.x + this.levelNameText.width + 12 + 52;
      this.add
        .rectangle(pillX, 20, 104, 20, hexToInt(PALETTE.bgMid), 0.95)
        .setStrokeStyle(1, hexToInt(PALETTE.cyan), 0.95)
        .setDepth(9);
      this.add
        .text(pillX, 20, 'HARD-LIGHT', {
          fontFamily: FONT_FAMILY,
          fontSize: '8px',
          color: PALETTE.cyan
        })
        .setOrigin(0.5)
        .setDepth(10);
    }

    this.chapterLabel = this.add
      .text(CANVAS_WIDTH / 2, 11, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.cyan
      })
      .setOrigin(0.5, 0.5)
      .setDepth(10);

    this.pipCircles = [];
    const pipSpacing = 22;
    const pipStartX = CANVAS_WIDTH / 2 - ((this.maxChapters - 1) * pipSpacing) / 2;
    for (let i = 0; i < this.maxChapters; i++) {
      const circle = this.add
        .circle(pipStartX + i * pipSpacing, 29, 6, hexToInt(PALETTE.bgDeep), 1)
        .setStrokeStyle(2, hexToInt(PALETTE.white), 0.7)
        .setDepth(10);
      this.pipCircles.push(circle);
    }

    const starIcons = '★'.repeat(bestStars) + '☆'.repeat(3 - bestStars);
    this.parText = this.add
      .text(CANVAS_WIDTH - 16, 20, `PAR ${this.parsedLevel.par}  ${starIcons}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: PALETTE.orange
      })
      .setOrigin(1, 0.5)
      .setDepth(10);

    this.hintBg = this.add
      .rectangle(CANVAS_WIDTH / 2, 60, 760, 28, hexToInt(PALETTE.bgDeep), 0.94)
      .setStrokeStyle(1, hexToInt(PALETTE.cyan), 0.85)
      .setDepth(110)
      .setVisible(false);
    this.hintText = this.add
      .text(CANVAS_WIDTH / 2, 60, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.white,
        align: 'center'
      })
      .setOrigin(0.5)
      .setDepth(111)
      .setVisible(false);

    this.introContainer = this.add.container(CANVAS_WIDTH / 2, 126).setDepth(120).setAlpha(0);
    const introBg = this.add
      .rectangle(0, 0, 860, 74, hexToInt(PALETTE.bgDeep), 0.92)
      .setStrokeStyle(2, hexToInt(PALETTE.orange), 0.9);
    const introChapter = this.add
      .text(0, -16, `${this.parsedLevel.chapterTitle.toUpperCase()} — ${this.parsedLevel.name.toUpperCase()}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: PALETTE.orange
      })
      .setOrigin(0.5);
    const introBody = this.add
      .text(0, 14, this.parsedLevel.intro, {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.white,
        align: 'center',
        wordWrap: { width: 820 }
      })
      .setOrigin(0.5);
    this.introContainer.add([introBg, introChapter, introBody]);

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

    this.add
      .rectangle(CANVAS_WIDTH / 2, 680, CANVAS_WIDTH, 80, hexToInt(PALETTE.bgDeep), 0.66)
      .setDepth(5);

    this.add
      .text(TIMELINE_X - 12, TIMELINE_Y + TIMELINE_H / 2, 'TIMELINE', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.white
      })
      .setOrigin(1, 0.5)
      .setDepth(10);

    this.timelineBg = this.add
      .rectangle(TIMELINE_X, TIMELINE_Y, TIMELINE_W, TIMELINE_H, hexToInt(PALETTE.bgDeep), 0.96)
      .setOrigin(0, 0)
      .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.8)
      .setDepth(10);

    this.timelineGfx = this.add.graphics().setDepth(11);
    this.playheadFill = this.add
      .rectangle(TIMELINE_X + 1, TIMELINE_Y + 1, 0, TIMELINE_H - 2, hexToInt(PALETTE.white), 0.14)
      .setOrigin(0, 0)
      .setDepth(12);
    this.playheadBar = this.add
      .rectangle(TIMELINE_X, TIMELINE_Y - 2, 3, TIMELINE_H + 4, hexToInt(PALETTE.white), 1)
      .setOrigin(0.5, 0)
      .setDepth(13);

    this.timeText = this.add
      .text(TIMELINE_X + TIMELINE_W + 12, TIMELINE_Y + TIMELINE_H / 2, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.cyan
      })
      .setOrigin(0, 0.5)
      .setDepth(10);

    this.controlsText = this.add
      .text(CANVAS_WIDTH / 2 - 44, 694, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.white
      })
      .setOrigin(0.5)
      .setDepth(10);

    this.musicIndicatorText = this.add
      .text(CANVAS_WIDTH - 16, 694, '♪ 0', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.cyan
      })
      .setOrigin(1, 0.5)
      .setDepth(10);

    this.isRewindingHud = false;

    this._createTouchControls();

    this._onHudUpdate = (snapshot) => this._applySnapshot(snapshot);
    this._onHudRewind = (payload) => this._applyRewind(payload);
    this._onToggleHint = () => {
      this.hintToggled = !this.hintToggled;
    };
    this._onShowIntro = () => this._showIntroBanner();
    this._onToast = (msg) => this._showToast(msg);

    if (this.emitter) {
      this.emitter.on('hud:update', this._onHudUpdate);
      this.emitter.on('hud:rewind', this._onHudRewind);
      this.emitter.on('hud:toggleHint', this._onToggleHint);
      this.emitter.on('hud:intro', this._onShowIntro);
      this.emitter.on('hud:toast', this._onToast);
    }

    this.toastContainer = this.add.container(CANVAS_WIDTH / 2, 98).setDepth(130).setAlpha(0);
    this.toastBg = this.add
      .rectangle(0, 0, 220, 28, hexToInt(PALETTE.bgDeep), 0.95)
      .setStrokeStyle(1, hexToInt(PALETTE.orange), 0.9);
    this.toastText = this.add
      .text(0, 0, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: PALETTE.orange
      })
      .setOrigin(0.5);
    this.toastContainer.add([this.toastBg, this.toastText]);
    this.toastTimer = null;

    this._showIntroBanner();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  _isTouchDevice() {
    if (this.sys.game.device.input.touch) return true;
    if (typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)) {
      return true;
    }
    return false;
  }

  _createTouchControls() {
    const showTouch = this._isTouchDevice();

    const makeHoldBtn = (x, y, size, label, action, accentHex) => {
      const box = this.add
        .rectangle(x, y, size, size, hexToInt(PALETTE.bgDeep), 0.52)
        .setStrokeStyle(3, hexToInt(accentHex), 0.8)
        .setDepth(200)
        .setInteractive();
      const txt = this.add
        .text(x, y, label, {
          fontFamily: FONT_FAMILY,
          fontSize: '18px',
          color: accentHex
        })
        .setOrigin(0.5)
        .setAlpha(0.85)
        .setDepth(201);

      box.on('pointerdown', (pointer) => {
        audioSynth.resume();
        if (this.inputController) {
          this.inputController.setTouchPointer(pointer.id, action);
        }
        box.setFillStyle(hexToInt(accentHex), 0.32);
      });
      const release = (pointer) => {
        if (this.inputController) {
          this.inputController.releaseTouchPointer(pointer.id);
        }
        box.setFillStyle(hexToInt(PALETTE.bgDeep), 0.52);
      };
      box.on('pointerup', release);
      box.on('pointerout', release);
      box.on('pointercancel', release);

      box.setVisible(showTouch);
      txt.setVisible(showTouch);
      this.touchContainers.push(box, txt);
      return { box, txt };
    };

    const makeTapBtn = (x, y, w, h, label, action, accentHex, fontSize = '12px', alwaysShow = false) => {
      const box = this.add
        .rectangle(x, y, w, h, hexToInt(PALETTE.bgDeep), 0.62)
        .setStrokeStyle(2, hexToInt(accentHex), 0.85)
        .setDepth(200)
        .setInteractive({ useHandCursor: true });
      const txt = this.add
        .text(x, y, label, {
          fontFamily: FONT_FAMILY,
          fontSize,
          color: accentHex
        })
        .setOrigin(0.5)
        .setDepth(201);

      box.on('pointerdown', () => {
        audioSynth.resume();
        audioSynth.play('ui_click');
        if (this.inputController) {
          this.inputController.triggerAction(action);
        }
        box.setFillStyle(hexToInt(accentHex), 0.35);
      });
      const unhighlight = () => box.setFillStyle(hexToInt(PALETTE.bgDeep), 0.62);
      box.on('pointerup', unhighlight);
      box.on('pointerout', unhighlight);
      box.on('pointercancel', unhighlight);

      const visible = alwaysShow || showTouch;
      box.setVisible(visible);
      txt.setVisible(visible);
      if (!alwaysShow) {
        this.touchContainers.push(box, txt);
      }
      return { box, txt };
    };

    // Large thumb buttons (>= 96px on 1280x720)
    makeHoldBtn(84, 592, 104, '<', 'left', PALETTE.cyan);
    makeHoldBtn(208, 592, 104, '>', 'right', PALETTE.cyan);
    this.touchCommitBtn = makeTapBtn(1068, 592, 104, 104, 'ECHO', 'commit', PALETTE.orange, '13px', false);
    makeHoldBtn(1196, 592, 104, 'UP', 'jump', PALETTE.cyan);

    // Top-right small icon buttons for retry, undo and pause
    makeTapBtn(1110, 64, 54, 34, 'R', 'retry', PALETTE.white, '11px', false);
    makeTapBtn(1172, 64, 54, 34, 'Z', 'undo', PALETTE.white, '11px', false);
    makeTapBtn(1234, 64, 54, 34, 'II', 'pause', PALETTE.cyan, '11px', true);

    // Also reveal touch buttons automatically if user taps screen on hybrid touch devices
    this._onFirstTouchPointer = (pointer) => {
      if (pointer.wasTouch && !this.touchVisible) {
        this.touchVisible = true;
        for (const obj of this.touchContainers) {
          obj.setVisible(true);
        }
      }
    };
    this.touchVisible = showTouch;
    this.input.on('pointerdown', this._onFirstTouchPointer);
  }

  _showToast(message) {
    if (!this.toastContainer || !this.toastText) return;
    if (this.toastTimer) {
      this.toastTimer.remove(false);
      this.toastTimer = null;
    }
    this.tweens.killTweensOf(this.toastContainer);
    this.toastText.setText(message);
    this.toastBg.width = Math.max(180, this.toastText.width + 32);
    this.toastContainer.setAlpha(1);
    const delayMs = message.length > 16 ? 2000 : 1000;
    this.toastTimer = this.time.delayedCall(delayMs, () => {
      if (!this.toastContainer || !this.toastContainer.scene) return;
      this.tweens.add({
        targets: this.toastContainer,
        alpha: 0,
        duration: 250
      });
    });
  }

  _showIntroBanner() {
    if (!this.introContainer) return;
    if (this.introTimer) {
      this.introTimer.remove(false);
      this.introTimer = null;
    }
    this.tweens.killTweensOf(this.introContainer);
    this.introContainer.setAlpha(1);
    this.introTimer = this.time.delayedCall(2000, () => {
      if (!this.introContainer || !this.introContainer.scene) return;
      this.tweens.add({
        targets: this.introContainer,
        alpha: 0,
        duration: 300,
        ease: 'Sine.easeOut'
      });
    });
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
        g.fillStyle(hexToInt(PALETTE.white), 0.95);
        g.fillRect(TIMELINE_X + w - 2, TIMELINE_Y + 1, 2, TIMELINE_H - 2);
      }
    }

    if (this.padSegments.length > 0) {
      g.fillStyle(hexToInt(PALETTE.orange), 1);
      for (const seg of this.padSegments) {
        const x1 = TIMELINE_X + Math.round((seg.start / maxLoopTicks) * TIMELINE_W);
        const x2 = TIMELINE_X + Math.round((seg.end / maxLoopTicks) * TIMELINE_W);
        g.fillRect(x1, TIMELINE_Y + TIMELINE_H - 3, Math.max(2, x2 - x1), 3);
      }
    }
  }

  _applyRewind(payload) {
    this.isRewindingHud = Boolean(payload && payload.active);
    if (!payload || !payload.active) return;

    const maxTicks = Math.max(1, payload.maxLoopTicks || 1);
    const ratio = Math.min(1, Math.max(0, payload.tick / maxTicks));
    const px = Math.round(TIMELINE_W * ratio);
    this.playheadFill.width = px;
    this.playheadBar.x = TIMELINE_X + px;

    const elapsedSec = (payload.tick / TICK_RATE).toFixed(1);
    const totalSec = (maxTicks / TICK_RATE).toFixed(1);
    this.timeText.setText(`${elapsedSec}s/${totalSec}s`);
    this.readyText.setVisible(false);

    const pulseIdx = Math.max(0, Math.min(this.pipCircles.length - 1, (payload.chapterNumber || 1) - 1));
    const s = 1 + 0.32 * Math.abs(Math.sin(payload.progress * Math.PI * 3));
    if (this.pipCircles[pulseIdx]) {
      this.pipCircles[pulseIdx].setScale(s);
    }
  }

  _applySnapshot(s) {
    this.isRewindingHud = false;
    this.chapterLabel.setText(`CHAPTER ${toRoman(s.chapterNumber)} / PAR ${this.parsedLevel.par}`);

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
        'A/D MOVE  |  SPACE JUMP  |  ENTER COMMIT  |  R RETRY  |  Z UNDO  |  SHIFT+R RESET  |  H HINT  |  ESC PAUSE'
      );
      this.controlsText.setColor(PALETTE.white);
    }

    if (this.touchCommitBtn) {
      const canCommit = !s.atChapterCap && s.tickCount >= 15;
      this.touchCommitBtn.box.setAlpha(canCommit ? 1 : 0.35);
      this.touchCommitBtn.txt.setAlpha(canCommit ? 1 : 0.35);
    }

    const activeLayers = s.echoes ? s.echoes.length : 0;
    if (this.musicIndicatorText) {
      const musicActive = Boolean(s.musicOn);
      this.musicIndicatorText.setText(`♪ ${activeLayers}`);
      this.musicIndicatorText.setColor(musicActive ? PALETTE.cyan : '#556091');
      this.musicIndicatorText.setAlpha(musicActive ? 1 : 0.55);
    }

    if (s.isReady) {
      this.readyText.setText(`CHAPTER ${toRoman(s.chapterNumber)}`);
      this.readyText.setVisible(true);
    } else {
      this.readyText.setVisible(false);
    }

    let prompt = '';
    if (this.hintToggled || s.chapterRetries >= 3) {
      prompt = this.parsedLevel.hint;
    } else if (this.parsedLevel.id === 1 && !s.isWon) {
      if (s.chapterNumber === 1) {
        prompt = s.platePressed[0] === 1 ? 'Press ENTER to commit' : 'Step on the plate';
      } else {
        prompt = 'Your echo repeats your run - reach the exit';
      }
    } else if (this.parsedLevel.id === 7 && !s.isWon) {
      if (s.chapterNumber === 1) {
        prompt = 'Jump over spikes + press ENTER mid-air';
      } else {
        prompt = 'Leap off your frozen Hard-Light Echo!';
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
    if (this._onFirstTouchPointer) {
      this.input.off('pointerdown', this._onFirstTouchPointer);
      this._onFirstTouchPointer = null;
    }
    if (this.toastTimer) {
      this.toastTimer.remove(false);
      this.toastTimer = null;
    }
    if (this.introTimer) {
      this.introTimer.remove(false);
      this.introTimer = null;
    }
    if (this.emitter) {
      this.emitter.off('hud:update', this._onHudUpdate);
      this.emitter.off('hud:rewind', this._onHudRewind);
      this.emitter.off('hud:toggleHint', this._onToggleHint);
      this.emitter.off('hud:intro', this._onShowIntro);
      this.emitter.off('hud:toast', this._onToast);
      this.emitter = null;
    }
  }
}
