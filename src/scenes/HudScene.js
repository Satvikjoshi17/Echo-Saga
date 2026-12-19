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
import { drawPauseIcon, drawHomeIcon, drawFullscreenIcon } from '../render/HudIcons.js';

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

const TIMELINE_W = 980;
const TIMELINE_X = (CANVAS_WIDTH - TIMELINE_W) / 2;
const TIMELINE_Y = 650;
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
    this.coldOpen = Boolean(data.coldOpen);
    this.showChapterCard = Boolean(data.showChapterCard);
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

    if (this.parsedLevel.echoBounce) {
      const pillX = this.levelNameText.x + this.levelNameText.width + 12 + 62;
      this.add
        .rectangle(pillX, 20, 124, 20, hexToInt(PALETTE.bgMid), 0.95)
        .setStrokeStyle(1, 0xff5edb, 0.95)
        .setDepth(9);
      this.add
        .text(pillX, 20, 'CHRONO-BOUNCE', {
          fontFamily: FONT_FAMILY,
          fontSize: '8px',
          color: '#ff5edb'
        })
        .setOrigin(0.5)
        .setDepth(10);
    } else if (this.parsedLevel.echoPlatforms) {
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

    this.hintContainer = this.add.container(CANVAS_WIDTH / 2, 68).setDepth(110).setVisible(false);
    this.hintBg = this.add
      .rectangle(0, 0, 560, 44, hexToInt(PALETTE.bgDeep), 0.94)
      .setStrokeStyle(1.5, hexToInt(PALETTE.cyan), 0.85);
    this.hintAccentBar = this.add.rectangle(-278, 0, 4, 44, hexToInt(PALETTE.cyan), 1);
    this.hintTagText = this.add
      .text(0, -10, 'TIP', {
        fontFamily: FONT_FAMILY,
        fontSize: '8px',
        color: PALETTE.cyan
      })
      .setOrigin(0, 0.5);
    this.hintText = this.add
      .text(0, 6, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.white,
        align: 'left',
        lineSpacing: 6,
        wordWrap: { width: 520, useAdvancedWrap: true }
      })
      .setOrigin(0, 0.5);
    this.hintContainer.add([this.hintBg, this.hintAccentBar, this.hintTagText, this.hintText]);
    this._lastHintKey = '';

    this.introContainer = this.add.container(CANVAS_WIDTH / 2, 168).setDepth(120).setAlpha(0);
    const introBg = this.add
      .rectangle(0, 0, 700, 82, hexToInt(PALETTE.bgDeep), 0.94)
      .setStrokeStyle(2, hexToInt(PALETTE.orange), 0.9);
    const introChapter = this.add
      .text(0, -18, `${this.parsedLevel.chapterTitle.toUpperCase()} — ${this.parsedLevel.name.toUpperCase()}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: PALETTE.orange
      })
      .setOrigin(0.5);
    const introBody = this.add
      .text(0, 14, this.parsedLevel.intro, {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.white,
        align: 'center',
        lineSpacing: 5,
        wordWrap: { width: 650, useAdvancedWrap: true }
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

    this.timelineLabel = this.add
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
      .text(CANVAS_WIDTH / 2, 694, '', {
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

    this.portraitHintText = this.add
      .text(CANVAS_WIDTH / 2, 50, '↻ ROTATE FOR LANDSCAPE', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.cyan,
        backgroundColor: '#0b1033cc',
        padding: { x: 8, y: 3 }
      })
      .setOrigin(0.5)
      .setDepth(95)
      .setVisible(false);

    this.isRewindingHud = false;

    this._createTouchControls();

    this._onHudUpdate = (snapshot) => this._applySnapshot(snapshot);
    this._onHudRewind = (payload) => this._applyRewind(payload);
    this._onCaption = (msg) => this._showCaption(msg);
    this._onInputMode = (mode) => {
      if (mode === 'keyboard' && !this._isPrimaryCoarseTouch()) {
        this._setTouchVisible(false);
      } else if (mode === 'touch') {
        this._setTouchVisible(true);
      }
    };
    this._onToggleHint = () => {
      this.hintToggled = !this.hintToggled;
    };
    this._onShowIntro = () => this._showIntroBanner();
    this._onToast = (msg) => this._showToast(msg);

    if (this.emitter) {
      this.emitter.on('hud:update', this._onHudUpdate);
      this.emitter.on('hud:rewind', this._onHudRewind);
      this.emitter.on('hud:caption', this._onCaption);
      this.emitter.on('hud:inputMode', this._onInputMode);
      this.emitter.on('hud:toggleHint', this._onToggleHint);
      this.emitter.on('hud:intro', this._onShowIntro);
      this.emitter.on('hud:toast', this._onToast);
    }

    this.captionContainer = this.add.container(CANVAS_WIDTH / 2, 68).setDepth(125).setAlpha(0);
    this.captionBg = this.add
      .rectangle(0, 0, 380, 34, hexToInt(PALETTE.bgDeep), 0.92)
      .setStrokeStyle(1.5, hexToInt(PALETTE.cyan), 0.85);
    this.captionText = this.add
      .text(0, 0, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.white,
        align: 'center',
        lineSpacing: 5,
        wordWrap: { width: 480, useAdvancedWrap: true }
      })
      .setOrigin(0.5);
    this.captionContainer.add([this.captionBg, this.captionText]);
    this.captionTimer = null;

    this.progressiveMode = this.parsedLevel.id <= 2;
    this.progressiveRevealed = !this.progressiveMode;
    if (this.progressiveMode) {
      this._setProgressiveElementsVisible(false);
      if (!this.coldOpen) {
        this.time.delayedCall(3000, () => {
          if (this.levelNameText && this.levelNameText.scene) {
            this.tweens.add({ targets: this.levelNameText, alpha: 0.25, duration: 500 });
          }
        });
      } else {
        this.levelNameText.setAlpha(0);
      }
    }

    if (this.showChapterCard) {
      this._showIntroBanner();
    } else if (!this.coldOpen) {
      this._showIntroBanner();
    }

    this.toastContainer = this.add.container(CANVAS_WIDTH / 2, 66).setDepth(130).setAlpha(0);
    this.toastBg = this.add
      .rectangle(0, 0, 260, 34, hexToInt(PALETTE.bgDeep), 0.95)
      .setStrokeStyle(1.5, hexToInt(PALETTE.orange), 0.9);
    this.toastAccentBar = this.add.rectangle(-128, 0, 4, 34, hexToInt(PALETTE.orange), 1);
    this.toastText = this.add
      .text(0, 0, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.white,
        align: 'center',
        lineSpacing: 5,
        wordWrap: { width: 460, useAdvancedWrap: true }
      })
      .setOrigin(0.5);
    this.toastContainer.add([this.toastBg, this.toastAccentBar, this.toastText]);
    this.toastTimer = null;

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  _isPrimaryCoarseTouch() {
    try {
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        if (window.matchMedia('(pointer: coarse)').matches) return true;
        if (window.matchMedia('(pointer: fine)').matches) return false;
      }
    } catch {
      // Ignore matchMedia issues.
    }
    if (this.sys.game.device.input.touch) return true;
    return typeof window !== 'undefined' && 'ontouchstart' in window;
  }

  _setTouchVisible(visible) {
    const next = Boolean(visible);
    if (this.touchVisible === next) return;
    this.touchVisible = next;
    for (let i = 0; i < this.touchContainers.length; i++) {
      this.touchContainers[i].setVisible(next);
    }
    if (!next) {
      this._clearHoldPointers();
    }
  }

  _clearHoldPointers() {
    if (this._activeHoldPointers) {
      this._activeHoldPointers.clear();
    }
    if (this.inputController) {
      this.inputController.releaseAllTouch();
    }
    this._refreshHoldVisuals();
  }

  _refreshHoldVisuals() {
    if (!this.holdButtons) return;
    for (let i = 0; i < this.holdButtons.length; i++) {
      const btn = this.holdButtons[i];
      let pressed = false;
      for (const act of this._activeHoldPointers.values()) {
        if (act === btn.action) {
          pressed = true;
          break;
        }
      }
      btn.box.setFillStyle(
        hexToInt(pressed ? btn.accentHex : PALETTE.bgDeep),
        pressed ? 0.34 : 0.36
      );
      btn.box.setStrokeStyle(3, hexToInt(btn.accentHex), pressed ? 1 : 0.78);
    }
  }

  _hitHoldAction(x, y, slop = 20) {
    if (!this.holdButtons) return null;
    for (let i = 0; i < this.holdButtons.length; i++) {
      const b = this.holdButtons[i];
      if (Math.abs(x - b.x) <= b.half + slop && Math.abs(y - b.y) <= b.half + slop) {
        return b.action;
      }
    }
    return null;
  }

  _createTouchControls() {
    const showTouch = this._isPrimaryCoarseTouch();
    this.touchVisible = showTouch;
    this.holdButtons = [];
    this._activeHoldPointers = new Map();

    const makeHoldBtn = (x, y, size, label, action, accentHex) => {
      const box = this.add
        .rectangle(x, y, size, size, hexToInt(PALETTE.bgDeep), 0.36)
        .setStrokeStyle(3, hexToInt(accentHex), 0.78)
        .setDepth(200);
      const txt = this.add
        .text(x, y, label, {
          fontFamily: FONT_FAMILY,
          fontSize: '20px',
          color: accentHex
        })
        .setOrigin(0.5)
        .setAlpha(0.9)
        .setDepth(201);

      box.setVisible(showTouch);
      txt.setVisible(showTouch);
      this.touchContainers.push(box, txt);
      const spec = { box, txt, action, accentHex, x, y, half: size / 2 };
      this.holdButtons.push(spec);
      return spec;
    };

    const makeTapBtn = (x, y, w, h, label, onTap, accentHex, fontSize = '12px', alwaysShow = false) => {
      const box = this.add
        .rectangle(x, y, w, h, hexToInt(PALETTE.bgDeep), 0.56)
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

      box.on('pointerdown', (pointer) => {
        audioSynth.resume();
        if (pointer.wasTouch && !this.touchVisible) {
          this._setTouchVisible(true);
        }
        audioSynth.play('ui_click');
        onTap(pointer);
        box.setFillStyle(hexToInt(accentHex), 0.34);
      });
      const unhighlight = () => box.setFillStyle(hexToInt(PALETTE.bgDeep), 0.56);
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

    // Large thumb buttons (>= 108px on 1280x720) with seamless sliding between < and >
    makeHoldBtn(84, 590, 108, '<', 'left', PALETTE.cyan);
    makeHoldBtn(208, 590, 108, '>', 'right', PALETTE.cyan);
    this.touchCommitBtn = makeTapBtn(
      1064,
      590,
      108,
      108,
      'ECHO',
      () => this.inputController && this.inputController.triggerAction('commit'),
      PALETTE.orange,
      '13px',
      false
    );
    makeHoldBtn(1196, 590, 108, 'UP', 'jump', PALETTE.cyan);

    // Top-right crisp icon utility bar (always available on desktop & mobile)
    const makeIconBtn = (x, y, w, h, accentHex, drawFn, onTap, alwaysShow = true) => {
      const box = this.add
        .rectangle(x, y, w, h, hexToInt(PALETTE.bgDeep), 0.86)
        .setStrokeStyle(1.5, hexToInt(accentHex), 0.85)
        .setDepth(200)
        .setInteractive({ useHandCursor: true });
      const gfx = this.add.graphics().setDepth(201);
      drawFn(gfx, x, y, hexToInt(accentHex));

      box.on('pointerover', () => {
        audioSynth.playHover();
        box.setFillStyle(hexToInt(PALETTE.bgMid), 0.98);
        box.setStrokeStyle(2, hexToInt(accentHex), 1);
      });
      box.on('pointerout', () => {
        box.setFillStyle(hexToInt(PALETTE.bgDeep), 0.86);
        box.setStrokeStyle(1.5, hexToInt(accentHex), 0.85);
      });
      box.on('pointerdown', (pointer) => {
        audioSynth.resume();
        if (pointer.wasTouch && !this.touchVisible) {
          this._setTouchVisible(true);
        }
        audioSynth.play('ui_click');
        onTap(pointer);
        box.setFillStyle(hexToInt(accentHex), 0.28);
      });
      box.on('pointerup', () => box.setFillStyle(hexToInt(PALETTE.bgDeep), 0.86));
      box.on('pointercancel', () => box.setFillStyle(hexToInt(PALETTE.bgDeep), 0.86));

      const visible = alwaysShow || showTouch;
      box.setVisible(visible);
      gfx.setVisible(visible);
      if (!alwaysShow) {
        this.touchContainers.push(box, gfx);
      }
      return { box, gfx, x, y, accentHex };
    };

    const hasFs = Boolean(this.scale && this.scale.fullscreen && this.scale.fullscreen.available);
    const btnY = 62;
    const iconSize = 36;
    const iconGap = 44;
    const pauseX = 1244;

    makeIconBtn(
      pauseX,
      btnY,
      iconSize,
      34,
      PALETTE.cyan,
      (g, bx, by, col) => drawPauseIcon(g, bx, by, col),
      () => this.inputController && this.inputController.triggerAction('pause'),
      true
    );

    let nextSlotX = pauseX - iconGap;
    if (hasFs) {
      this._lastFsState = Boolean(this.scale.isFullscreen);
      this.fsButton = makeIconBtn(
        nextSlotX,
        btnY,
        iconSize,
        34,
        PALETTE.white,
        (g, bx, by, col) => drawFullscreenIcon(g, bx, by, col, this._lastFsState),
        () => {
          if (this.scale.isFullscreen) {
            this.scale.stopFullscreen();
          } else {
            this.scale.startFullscreen();
          }
        },
        true
      );
      nextSlotX -= iconGap;
    } else {
      this.fsButton = null;
    }

    makeIconBtn(
      nextSlotX,
      btnY,
      iconSize,
      34,
      PALETTE.orange,
      (g, bx, by, col) => drawHomeIcon(g, bx, by, col),
      () => this.emitter && this.emitter.emit('hud:home'),
      true
    );

    const stepX = 48;
    nextSlotX -= stepX;
    makeTapBtn(
      nextSlotX,
      btnY,
      40,
      34,
      'Z',
      () => this.inputController && this.inputController.triggerAction('undo'),
      PALETTE.white,
      '11px',
      false
    );
    makeTapBtn(
      nextSlotX - stepX,
      btnY,
      40,
      34,
      'R',
      () => this.inputController && this.inputController.triggerAction('retry'),
      PALETTE.white,
      '11px',
      false
    );
    makeTapBtn(
      nextSlotX - stepX * 2,
      btnY,
      40,
      34,
      '?',
      () => {
        this.hintToggled = !this.hintToggled;
      },
      PALETTE.orange,
      '11px',
      false
    );

    // Unified multi-touch & slide handler so sliding thumb across < and > stays smooth
    this._onTouchDown = (pointer) => {
      if (pointer.wasTouch && !this.touchVisible) {
        this._setTouchVisible(true);
      }
      if (!this.touchVisible && !pointer.wasTouch) return;
      const act = this._hitHoldAction(pointer.x, pointer.y, 18);
      if (act) {
        audioSynth.resume();
        this._activeHoldPointers.set(pointer.id, act);
        if (this.inputController) {
          this.inputController.setTouchPointer(pointer.id, act);
        }
        this._refreshHoldVisuals();
      }
    };

    this._onTouchMove = (pointer) => {
      if (!this._activeHoldPointers.has(pointer.id)) return;
      const act = this._hitHoldAction(pointer.x, pointer.y, 26);
      if (act) {
        if (this._activeHoldPointers.get(pointer.id) !== act) {
          this._activeHoldPointers.set(pointer.id, act);
          if (this.inputController) {
            this.inputController.setTouchPointer(pointer.id, act);
          }
          this._refreshHoldVisuals();
        }
      } else {
        this._activeHoldPointers.delete(pointer.id);
        if (this.inputController) {
          this.inputController.releaseTouchPointer(pointer.id);
        }
        this._refreshHoldVisuals();
      }
    };

    this._onTouchUp = (pointer) => {
      if (!this._activeHoldPointers.has(pointer.id)) return;
      this._activeHoldPointers.delete(pointer.id);
      if (this.inputController) {
        this.inputController.releaseTouchPointer(pointer.id);
      }
      this._refreshHoldVisuals();
    };

    this._onHudPause = () => this._clearHoldPointers();

    this.input.on('pointerdown', this._onTouchDown);
    this.input.on('pointermove', this._onTouchMove);
    this.input.on('pointerup', this._onTouchUp);
    this.input.on('pointerupoutside', this._onTouchUp);
    this.input.on('pointercancel', this._onTouchUp);
    this.input.on('gameout', this._onHudPause);
    this.events.on(Phaser.Scenes.Events.PAUSE, this._onHudPause);
  }

  _showToast(message) {
    if (!this.toastContainer || !this.toastText) return;
    if (this.toastTimer) {
      this.toastTimer.remove(false);
      this.toastTimer = null;
    }
    this.tweens.killTweensOf(this.toastContainer);
    this.toastText.setText(String(message || ''));

    const cardW = Math.min(540, Math.max(200, Math.ceil(this.toastText.width) + 46));
    const cardH = Math.max(32, Math.ceil(this.toastText.height) + 18);
    this.toastBg.setSize(cardW, cardH);
    this.toastAccentBar.setPosition(-cardW / 2 + 2, 0);
    this.toastAccentBar.setSize(4, cardH);

    // Position cleanly below hint if a hint banner is currently visible
    const hintBottom =
      this.hintContainer && this.hintContainer.visible
        ? this.hintContainer.y + this.hintBg.height / 2 + 8
        : 48;
    const targetY = hintBottom + cardH / 2;

    this.toastContainer.setPosition(CANVAS_WIDTH / 2, targetY - 6);
    this.toastContainer.setAlpha(0);
    this.tweens.add({
      targets: this.toastContainer,
      y: targetY,
      alpha: 1,
      duration: 160,
      ease: 'Sine.easeOut'
    });

    const delayMs = message && message.length > 22 ? 2200 : 1200;
    this.toastTimer = this.time.delayedCall(delayMs, () => {
      if (!this.toastContainer || !this.toastContainer.scene) return;
      this.tweens.add({
        targets: this.toastContainer,
        alpha: 0,
        duration: 240
      });
    });
  }

  _showIntroBanner() {
    if (!this.introContainer) return;
    if (this.introTimer) {
      this.introTimer.remove(false);
      this.introTimer = null;
    }
    audioSynth.playCardTock();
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

  _setProgressiveElementsVisible(vis) {
    const a = vis ? 1 : 0;
    this.chapterLabel.setAlpha(a);
    this.parText.setAlpha(a);
    for (let i = 0; i < this.pipCircles.length; i++) {
      this.pipCircles[i].setAlpha(a);
    }
    this.timelineLabel.setAlpha(a);
    this.timelineBg.setAlpha(vis ? 0.96 : 0);
    this.timelineGfx.setAlpha(a);
    this.playheadFill.setAlpha(vis ? 0.14 : 0);
    this.playheadBar.setAlpha(a);
    this.timeText.setAlpha(a);
  }

  _showCaption(message) {
    if (!this.captionContainer || !this.captionText) return;
    if (this.captionTimer) {
      this.captionTimer.remove(false);
      this.captionTimer = null;
    }
    this.tweens.killTweensOf(this.captionContainer);
    this.captionText.setText(String(message || ''));
    const cardW = Math.min(560, Math.max(220, Math.ceil(this.captionText.width) + 40));
    const cardH = Math.max(32, Math.ceil(this.captionText.height) + 16);
    this.captionBg.setSize(cardW, cardH);

    const hintBottom =
      this.hintContainer && this.hintContainer.visible
        ? this.hintContainer.y + this.hintBg.height / 2 + 8
        : 48;
    const targetY = hintBottom + cardH / 2;
    this.captionContainer.setPosition(CANVAS_WIDTH / 2, targetY - 6);
    this.captionContainer.setAlpha(0);
    this.tweens.add({
      targets: this.captionContainer,
      y: targetY,
      alpha: 1,
      duration: 180,
      ease: 'Sine.easeOut'
    });

    this.captionTimer = this.time.delayedCall(3000, () => {
      if (!this.captionContainer || !this.captionContainer.scene) return;
      this.tweens.add({
        targets: this.captionContainer,
        alpha: 0,
        duration: 380,
        ease: 'Sine.easeOut'
      });
    });
  }

  _applySnapshot(s) {
    this.isRewindingHud = false;
    if (this.progressiveMode && !this.progressiveRevealed && s.echoes && s.echoes.length > 0) {
      this.progressiveRevealed = true;
      this._setProgressiveElementsVisible(true);
    }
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
      this.controlsText.setText(
        this.touchVisible
          ? 'No more echoes - tap Z to undo or R to retry'
          : 'No more echoes - press Z to undo or R to retry'
      );
      this.controlsText.setColor(PALETTE.danger);
    } else if (this.touchVisible) {
      this.controlsText.setText(
        'HOLD < > MOVE   |   HOLD UP JUMP   |   TAP ECHO COMMIT   |   TOP-RIGHT: ? / R / Z / II'
      );
      this.controlsText.setColor(PALETTE.white);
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

    if (this.fsButton && this.scale) {
      const isFs = Boolean(this.scale.isFullscreen);
      if (isFs !== this._lastFsState) {
        this._lastFsState = isFs;
        const accentHex = isFs ? PALETTE.orange : PALETTE.white;
        this.fsButton.gfx.clear();
        drawFullscreenIcon(this.fsButton.gfx, this.fsButton.x, this.fsButton.y, hexToInt(accentHex), isFs);
        this.fsButton.box.setStrokeStyle(1.5, hexToInt(accentHex), 0.85);
      }
    }

    const activeLayers = s.echoes ? s.echoes.length : 0;
    if (this.musicIndicatorText) {
      const musicActive = Boolean(s.musicOn);
      this.musicIndicatorText.setText(`♪ ${activeLayers}`);
      this.musicIndicatorText.setColor(musicActive ? PALETTE.cyan : '#556091');
      this.musicIndicatorText.setAlpha(musicActive ? 1 : 0.55);
    }

    if (this.portraitHintText && typeof window !== 'undefined') {
      const isPortraitPhone = this.touchVisible && window.innerHeight > window.innerWidth;
      this.portraitHintText.setVisible(isPortraitPhone);
    }

    if (s.isReady) {
      this.readyText.setText(`CHAPTER ${toRoman(s.chapterNumber)}`);
      this.readyText.setVisible(true);
    } else {
      this.readyText.setVisible(false);
    }

    let prompt = '';
    let tagLabel = 'TIP';
    let accentHex = PALETTE.cyan;
    if (this.hintToggled || s.chapterRetries >= 3) {
      prompt = this.parsedLevel.hint;
      tagLabel = 'HINT';
      accentHex = PALETTE.orange;
    } else if (this.parsedLevel.id === 1 && !s.isWon && !this.coldOpen) {
      if (s.chapterNumber === 1) {
        prompt =
          s.platePressed[0] === 1
            ? this.touchVisible
              ? 'Tap ECHO to commit'
              : 'Press ENTER to commit'
            : 'Step on the plate';
      } else {
        prompt = 'Your echo repeats your run - reach the exit';
      }
    } else if (this.parsedLevel.id === 7 && !s.isWon) {
      if (s.chapterNumber === 1) {
        prompt = this.touchVisible
          ? 'Jump over spikes + tap ECHO mid-air'
          : 'Jump over spikes + press ENTER mid-air';
      } else {
        prompt = 'Leap off your frozen Hard-Light Echo!';
      }
    }

    if (prompt) {
      const hintKey = `${tagLabel}|${prompt}`;
      if (hintKey !== this._lastHintKey) {
        this._lastHintKey = hintKey;
        this.hintText.setText(prompt);
        this.hintTagText.setText(tagLabel).setColor(accentHex);

        const bodyW = Math.ceil(this.hintText.width);
        const bodyH = Math.ceil(this.hintText.height);
        const cardW = Math.min(580, Math.max(260, bodyW + 38));
        const cardH = Math.max(48, bodyH + 34);
        const leftX = -cardW / 2 + 16;

        this.hintBg.setSize(cardW, cardH);
        this.hintBg.setStrokeStyle(1.5, hexToInt(accentHex), 0.85);
        this.hintAccentBar.setSize(4, cardH);
        this.hintAccentBar.setPosition(-cardW / 2 + 2, 0);
        this.hintAccentBar.setFillStyle(hexToInt(accentHex), 1);

        this.hintTagText.setPosition(leftX, -cardH / 2 + 11);
        this.hintText.setPosition(leftX, -cardH / 2 + 22 + bodyH / 2);
        this.hintContainer.setPosition(CANVAS_WIDTH / 2, 48 + cardH / 2);
      }
      this.hintContainer.setVisible(true);
    } else {
      this._lastHintKey = '';
      this.hintContainer.setVisible(false);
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
    if (this._onTouchDown) {
      this.input.off('pointerdown', this._onTouchDown);
      this.input.off('pointermove', this._onTouchMove);
      this.input.off('pointerup', this._onTouchUp);
      this.input.off('pointerupoutside', this._onTouchUp);
      this.input.off('pointercancel', this._onTouchUp);
      this.input.off('gameout', this._onHudPause);
      this.events.off(Phaser.Scenes.Events.PAUSE, this._onHudPause);
      this._onTouchDown = null;
    }
    this._clearHoldPointers();
    if (this.toastTimer) {
      this.toastTimer.remove(false);
      this.toastTimer = null;
    }
    if (this.introTimer) {
      this.introTimer.remove(false);
      this.introTimer = null;
    }
    if (this.captionTimer) {
      this.captionTimer.remove(false);
      this.captionTimer = null;
    }
    if (this.emitter) {
      this.emitter.off('hud:update', this._onHudUpdate);
      this.emitter.off('hud:rewind', this._onHudRewind);
      this.emitter.off('hud:caption', this._onCaption);
      this.emitter.off('hud:inputMode', this._onInputMode);
      this.emitter.off('hud:toggleHint', this._onToggleHint);
      this.emitter.off('hud:intro', this._onShowIntro);
      this.emitter.off('hud:toast', this._onToast);
      this.emitter = null;
    }
  }
}
