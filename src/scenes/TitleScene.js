import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE, FONT_FAMILY } from '../config.js';
import { LEVELS } from '../core/levels.js';
import {
  getContinueLevelIndex,
  loadSaveData,
  setMutedPreference
} from '../systems/Storage.js';
import { audioSynth } from '../systems/AudioSynth.js';

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

export default class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene');
  }

  create() {
    const cx = CANVAS_WIDTH / 2;
    const cy = CANVAS_HEIGHT / 2;

    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);

    this.add
      .rectangle(cx, cy, CANVAS_WIDTH - 48, CANVAS_HEIGHT - 48)
      .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.35);

    this.add
      .text(cx, 170, 'ECHO SAGA', {
        fontFamily: FONT_FAMILY,
        fontSize: '58px',
        color: PALETTE.orange,
        stroke: PALETTE.white,
        strokeThickness: 5
      })
      .setOrigin(0.5);

    this.add
      .text(cx, 250, 'Every attempt becomes a chapter. Every chapter becomes your ally.', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: PALETTE.white,
        align: 'center',
        wordWrap: { width: CANVAS_WIDTH - 160 }
      })
      .setOrigin(0.5);

    const continueIdx = getContinueLevelIndex(LEVELS);
    const save = loadSaveData();
    this.muted = save.muted;

    const menuSpecs = [
      {
        label: `PLAY (LEVEL ${LEVELS[continueIdx].id})`,
        action: () => this.scene.start('GameScene', { levelIndex: continueIdx })
      },
      {
        label: 'LEVELS',
        action: () => this.scene.start('LevelSelectScene')
      },
      {
        label: 'HOW TO PLAY',
        action: () => this.scene.start('HowToPlayScene')
      },
      {
        label: () => `SOUND: ${this.muted ? 'OFF' : 'ON'}`,
        action: () => this._toggleMute()
      }
    ];

    this.selectedIdx = 0;
    this.menuItems = [];

    const startY = 345;
    const gapY = 64;

    menuSpecs.forEach((spec, idx) => {
      const y = startY + idx * gapY;
      const box = this.add
        .rectangle(cx, y, 360, 48, hexToInt(PALETTE.bgMid), 0.92)
        .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.65)
        .setInteractive({ useHandCursor: true });

      const initialText = typeof spec.label === 'function' ? spec.label() : spec.label;
      const txt = this.add
        .text(cx, y, initialText, {
          fontFamily: FONT_FAMILY,
          fontSize: '15px',
          color: PALETTE.white
        })
        .setOrigin(0.5);

      box.on('pointerover', () => {
        this.selectedIdx = idx;
        this._refreshSelection();
      });
      box.on('pointerdown', () => {
        audioSynth.resume();
        audioSynth.play('ui_click');
        spec.action();
      });

      this.menuItems.push({ box, txt, spec });
    });

    this.add
      .text(cx, CANVAS_HEIGHT - 54, 'ARROWS / W S: SELECT   ENTER / SPACE: CONFIRM   M: MUTE', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.cyan
      })
      .setOrigin(0.5);

    this._refreshSelection();

    this._onKeyDown = (event) => {
      audioSynth.resume();
      const code = event.key;
      if (code === 'ArrowUp' || code === 'w' || code === 'W') {
        this.selectedIdx = (this.selectedIdx + this.menuItems.length - 1) % this.menuItems.length;
        audioSynth.play('ui_click');
        this._refreshSelection();
      } else if (code === 'ArrowDown' || code === 's' || code === 'S') {
        this.selectedIdx = (this.selectedIdx + 1) % this.menuItems.length;
        audioSynth.play('ui_click');
        this._refreshSelection();
      } else if (code === 'Enter' || code === ' ') {
        audioSynth.play('ui_click');
        this.menuItems[this.selectedIdx].spec.action();
      } else if (code === 'm' || code === 'M') {
        this._toggleMute();
      }
    };

    this.input.keyboard.on('keydown', this._onKeyDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.input.keyboard && this._onKeyDown) {
        this.input.keyboard.off('keydown', this._onKeyDown);
      }
    });
  }

  _toggleMute() {
    this.muted = !this.muted;
    this.registry.set('muted', this.muted);
    audioSynth.setMuted(this.muted);
    setMutedPreference(this.muted);
    if (!this.muted) audioSynth.play('ui_click');
    const soundItem = this.menuItems[3];
    soundItem.txt.setText(soundItem.spec.label());
  }

  _refreshSelection() {
    for (let i = 0; i < this.menuItems.length; i++) {
      const item = this.menuItems[i];
      const active = i === this.selectedIdx;
      item.box.setStrokeStyle(2, hexToInt(active ? PALETTE.orange : PALETTE.cyan), active ? 1 : 0.55);
      item.box.setFillStyle(hexToInt(active ? PALETTE.stone : PALETTE.bgMid), 0.95);
      item.txt.setColor(active ? PALETTE.orange : PALETTE.white);
    }
  }
}
