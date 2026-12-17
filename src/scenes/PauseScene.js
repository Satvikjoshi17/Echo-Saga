import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE, FONT_FAMILY } from '../config.js';
import { audioSynth } from '../systems/AudioSynth.js';
import {
  loadSaveData,
  setMutedPreference,
  setReduceEffectsPreference
} from '../systems/Storage.js';

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

export default class PauseScene extends Phaser.Scene {
  constructor() {
    super('PauseScene');
  }

  init(data) {
    this.levelIndex = typeof data?.levelIndex === 'number' ? data.levelIndex : 0;
    this.onResumeCallback = typeof data?.onResume === 'function' ? data.onResume : null;
    this.onReduceEffectsCallback =
      typeof data?.onReduceEffects === 'function' ? data.onReduceEffects : null;
  }

  create() {
    const cx = CANVAS_WIDTH / 2;
    const cy = CANVAS_HEIGHT / 2;

    const save = loadSaveData();
    this.muted = Boolean(this.registry.get('muted') ?? save.muted);
    this.reduceEffects = Boolean(this.registry.get('reduceEffects') ?? save.reduceEffects);

    this.add
      .rectangle(cx, cy, CANVAS_WIDTH, CANVAS_HEIGHT, hexToInt(PALETTE.bgDeep), 0.78)
      .setInteractive();

    this.add
      .rectangle(cx, cy, 480, 430, hexToInt(PALETTE.bgMid), 0.96)
      .setStrokeStyle(3, hexToInt(PALETTE.cyan), 0.9);

    this.add
      .text(cx, cy - 166, 'PAUSED', {
        fontFamily: FONT_FAMILY,
        fontSize: '28px',
        color: PALETTE.orange,
        stroke: PALETTE.white,
        strokeThickness: 3
      })
      .setOrigin(0.5);

    const specs = [
      { label: 'RESUME', action: () => this._resumeGame() },
      { label: 'RESTART LEVEL', action: () => this._restartLevel() },
      { label: 'LEVEL SELECT', action: () => this._goLevelSelect() },
      { label: () => `SOUND: ${this.muted ? 'OFF' : 'ON'}`, action: () => this._toggleMute() },
      {
        label: () => `REDUCE EFFECTS: ${this.reduceEffects ? 'ON' : 'OFF'}`,
        action: () => this._toggleReduceEffects()
      }
    ];

    this.selectedIdx = 0;
    this.items = [];
    const startY = cy - 92;
    const gapY = 58;

    specs.forEach((spec, idx) => {
      const y = startY + idx * gapY;
      const box = this.add
        .rectangle(cx, y, 390, 44, hexToInt(PALETTE.bgDeep), 0.94)
        .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.65)
        .setInteractive({ useHandCursor: true });

      const labelText = typeof spec.label === 'function' ? spec.label() : spec.label;
      const txt = this.add
        .text(cx, y, labelText, {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          color: PALETTE.white
        })
        .setOrigin(0.5);

      box.on('pointerover', () => {
        this.selectedIdx = idx;
        this._refresh();
      });
      box.on('pointerdown', () => {
        audioSynth.resume();
        audioSynth.play('ui_click');
        spec.action();
      });

      this.items.push({ box, txt, spec });
    });

    this.add
      .text(cx, cy + 186, 'ESC / P: RESUME', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.cyan
      })
      .setOrigin(0.5);

    this._refresh();

    this._onKeyDown = (event) => {
      audioSynth.resume();
      const k = event.key;
      if (k === 'Escape' || k === 'p' || k === 'P') {
        audioSynth.play('ui_click');
        this._resumeGame();
      } else if (k === 'ArrowUp' || k === 'w' || k === 'W') {
        this.selectedIdx = (this.selectedIdx + this.items.length - 1) % this.items.length;
        audioSynth.play('ui_click');
        this._refresh();
      } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
        this.selectedIdx = (this.selectedIdx + 1) % this.items.length;
        audioSynth.play('ui_click');
        this._refresh();
      } else if (k === 'm' || k === 'M') {
        this._toggleMute();
      } else if (k === 'Enter' || k === ' ') {
        audioSynth.play('ui_click');
        this.items[this.selectedIdx].spec.action();
      }
    };

    this.input.keyboard.on('keydown', this._onKeyDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.input.keyboard && this._onKeyDown) {
        this.input.keyboard.off('keydown', this._onKeyDown);
        this._onKeyDown = null;
      }
    });
  }

  _resumeGame() {
    if (this.onResumeCallback) {
      this.onResumeCallback();
    }
    this.scene.resume('GameScene');
    if (this.scene.isPaused('HudScene')) {
      this.scene.resume('HudScene');
    }
    this.scene.stop();
  }

  _restartLevel() {
    if (this.scene.isActive('HudScene') || this.scene.isPaused('HudScene')) {
      this.scene.stop('HudScene');
    }
    this.scene.stop('GameScene');
    this.scene.stop();
    this.scene.start('GameScene', { levelIndex: this.levelIndex });
  }

  _goLevelSelect() {
    if (this.scene.isActive('HudScene') || this.scene.isPaused('HudScene')) {
      this.scene.stop('HudScene');
    }
    this.scene.stop('GameScene');
    this.scene.stop();
    this.scene.start('LevelSelectScene');
  }

  _toggleMute() {
    this.muted = !this.muted;
    this.registry.set('muted', this.muted);
    audioSynth.setMuted(this.muted);
    setMutedPreference(this.muted);
    if (!this.muted) audioSynth.play('ui_click');
    this.items[3].txt.setText(this.items[3].spec.label());
  }

  _toggleReduceEffects() {
    this.reduceEffects = !this.reduceEffects;
    this.registry.set('reduceEffects', this.reduceEffects);
    setReduceEffectsPreference(this.reduceEffects);
    if (this.onReduceEffectsCallback) {
      this.onReduceEffectsCallback(this.reduceEffects);
    }
    this.items[4].txt.setText(this.items[4].spec.label());
  }

  _refresh() {
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      const active = i === this.selectedIdx;
      item.box.setStrokeStyle(2, hexToInt(active ? PALETTE.orange : PALETTE.cyan), active ? 1 : 0.65);
      item.box.setFillStyle(hexToInt(active ? PALETTE.stone : PALETTE.bgDeep), 0.95);
      item.txt.setColor(active ? PALETTE.orange : PALETTE.white);
    }
  }
}
