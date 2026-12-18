import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE, FONT_FAMILY } from '../config.js';
import { LEVELS } from '../core/levels.js';
import { audioSynth } from '../systems/AudioSynth.js';
import { musicEngine } from '../systems/MusicEngine.js';
import {
  loadSaveData,
  setMutedPreference,
  setReduceEffectsPreference,
  setHighContrastPreference,
  setMusicEnabledPreference,
  setSfxEnabledPreference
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
    this.onHighContrastCallback =
      typeof data?.onHighContrast === 'function' ? data.onHighContrast : null;
    this.onAudioPrefsChangedCallback =
      typeof data?.onAudioPrefsChanged === 'function' ? data.onAudioPrefsChanged : null;
  }

  create() {
    const cx = CANVAS_WIDTH / 2;
    const cy = CANVAS_HEIGHT / 2;

    const save = loadSaveData();
    this.muted = Boolean(this.registry.get('muted') ?? save.muted);
    this.musicOn = Boolean(this.registry.get('musicOn') ?? save.musicOn);
    this.sfxOn = Boolean(this.registry.get('sfxOn') ?? save.sfxOn);
    this.reduceEffects = Boolean(this.registry.get('reduceEffects') ?? save.reduceEffects);
    this.highContrast = Boolean(this.registry.get('highContrast') ?? save.highContrast);

    const currentLevel = LEVELS[this.levelIndex] || LEVELS[0];

    // Dim backdrop blocking clicks
    this.add
      .rectangle(cx, cy, CANVAS_WIDTH, CANVAS_HEIGHT, 0x050718, 0.8)
      .setInteractive();

    // Two-column architectural Pause Modal
    const panelW = 696;
    const panelH = 492;
    this.add
      .rectangle(cx, cy, panelW, panelH, hexToInt(PALETTE.bgMid), 0.96)
      .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.9);
    this.add
      .rectangle(cx, cy, panelW - 14, panelH - 14)
      .setStrokeStyle(1, hexToInt(PALETTE.cyan), 0.25);

    // Corner rivets
    for (const [rx, ry] of [
      [cx - panelW / 2 + 12, cy - panelH / 2 + 12],
      [cx + panelW / 2 - 12, cy - panelH / 2 + 12],
      [cx - panelW / 2 + 12, cy + panelH / 2 - 12],
      [cx + panelW / 2 - 12, cy + panelH / 2 - 12]
    ]) {
      this.add.rectangle(rx, ry, 5, 5, hexToInt(PALETTE.orange), 0.9);
    }

    this.add
      .text(cx, cy - 208, 'PAUSED', {
        fontFamily: FONT_FAMILY,
        fontSize: '24px',
        color: PALETTE.orange,
        stroke: PALETTE.white,
        strokeThickness: 3
      })
      .setOrigin(0.5);

    this.add
      .text(
        cx,
        cy - 178,
        `LVL ${String(currentLevel.id).padStart(2, '0')} — ${currentLevel.name.toUpperCase()}`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '9px',
          color: PALETTE.cyan
        }
      )
      .setOrigin(0.5);

    // Vertical divider between Navigation & Settings columns
    this.add.rectangle(cx, cy + 8, 1.5, 316, hexToInt(PALETTE.cyan), 0.28);

    const leftX = cx - 166;
    const rightX = cx + 166;
    const headerY = cy - 134;

    this.add
      .text(leftX, headerY, 'CHRONICLE', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.orange
      })
      .setOrigin(0.5);
    this.add
      .text(rightX, headerY, 'AUDIO & ACCESSIBILITY', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.cyan
      })
      .setOrigin(0.5);

    const navSpecs = [
      { label: '▶  RESUME', action: () => this._resumeGame() },
      { label: '↻  RESTART LEVEL', action: () => this._restartLevel() },
      { label: '❖  LEVEL SELECT', action: () => this._goLevelSelect() },
      { label: '⌂  HOME (TITLE)', action: () => this._goHome() },
      ...(this.levelIndex !== 6
        ? [
            {
              label: '★  HARD-LIGHT (LVL 7)',
              accent: PALETTE.cyan,
              action: () => this._goHardLightShowcase()
            }
          ]
        : [])
    ];

    const toggleSpecs = [
      { key: 'SOUND', label: 'SOUND (M)', value: () => !this.muted, action: () => this._toggleMute() },
      { key: 'MUSIC', label: 'MUSIC (N)', value: () => this.musicOn, action: () => this._toggleMusic() },
      { key: 'SFX', label: 'SFX', value: () => this.sfxOn, action: () => this._toggleSfx() },
      {
        key: 'REDUCE',
        label: 'REDUCE FX',
        value: () => this.reduceEffects,
        action: () => this._toggleReduceEffects()
      },
      {
        key: 'CONTRAST',
        label: 'HIGH CONTRAST',
        value: () => this.highContrast,
        action: () => this._toggleHighContrast()
      }
    ];

    this.items = [];
    this.navCount = navSpecs.length;
    this.toggleCount = toggleSpecs.length;
    this.selectedIdx = 0;

    const startY = cy - 92;
    const gapY = 52;
    const cardW = 294;
    const cardH = 40;

    // Left Column: Navigation Buttons
    navSpecs.forEach((spec, rowIdx) => {
      const idx = this.items.length;
      const y = startY + rowIdx * gapY;
      const box = this.add
        .rectangle(leftX, y, cardW, cardH, hexToInt(PALETTE.bgDeep), 0.94)
        .setStrokeStyle(2, hexToInt(spec.accent || PALETTE.cyan), 0.65)
        .setInteractive({ useHandCursor: true });

      const txt = this.add
        .text(leftX, y, spec.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          color: spec.accent || PALETTE.white
        })
        .setOrigin(0.5);

      box.on('pointerover', () => {
        if (this.selectedIdx !== idx) {
          this.selectedIdx = idx;
          audioSynth.playHover();
          this._refresh();
        }
      });
      box.on('pointerdown', () => {
        audioSynth.resume();
        audioSynth.play('ui_click');
        spec.action();
      });

      this.items.push({ box, txt, spec, col: 0, row: rowIdx, pillBox: null, pillTxt: null });
    });

    // Right Column: Toggle Rows with ON/OFF Pills
    toggleSpecs.forEach((spec, rowIdx) => {
      const idx = this.items.length;
      const y = startY + rowIdx * gapY;
      const box = this.add
        .rectangle(rightX, y, cardW, cardH, hexToInt(PALETTE.bgDeep), 0.94)
        .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.55)
        .setInteractive({ useHandCursor: true });

      const txt = this.add
        .text(rightX - cardW / 2 + 14, y, spec.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          color: PALETTE.white
        })
        .setOrigin(0, 0.5);

      const pillBox = this.add
        .rectangle(rightX + cardW / 2 - 38, y, 54, 24, hexToInt(PALETTE.bgMid), 0.98)
        .setStrokeStyle(1.5, hexToInt(PALETTE.cyan), 0.8);
      const pillTxt = this.add
        .text(rightX + cardW / 2 - 38, y, '', {
          fontFamily: FONT_FAMILY,
          fontSize: '9px',
          color: PALETTE.cyan
        })
        .setOrigin(0.5);

      box.on('pointerover', () => {
        if (this.selectedIdx !== idx) {
          this.selectedIdx = idx;
          audioSynth.playHover();
          this._refresh();
        }
      });
      box.on('pointerdown', () => {
        audioSynth.resume();
        audioSynth.play('ui_click');
        spec.action();
      });

      this.items.push({ box, txt, spec, col: 1, row: rowIdx, pillBox, pillTxt });
    });

    this.add
      .text(cx, cy + 206, 'ARROWS: NAVIGATE   ENTER/SPACE: SELECT   ESC / P: RESUME', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.cyan
      })
      .setOrigin(0.5);

    this._refresh();

    this._onKeyDown = (event) => {
      audioSynth.resume();
      const k = event.key;
      const cur = this.items[this.selectedIdx];

      if (k === 'Escape' || k === 'p' || k === 'P') {
        audioSynth.play('ui_click');
        this._resumeGame();
      } else if (k === 'ArrowUp' || k === 'w' || k === 'W') {
        const count = cur.col === 0 ? this.navCount : this.toggleCount;
        const base = cur.col === 0 ? 0 : this.navCount;
        this.selectedIdx = base + ((cur.row + count - 1) % count);
        audioSynth.playHover();
        this._refresh();
      } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
        const count = cur.col === 0 ? this.navCount : this.toggleCount;
        const base = cur.col === 0 ? 0 : this.navCount;
        this.selectedIdx = base + ((cur.row + 1) % count);
        audioSynth.playHover();
        this._refresh();
      } else if (k === 'ArrowLeft' || k === 'a' || k === 'A' || k === 'ArrowRight' || k === 'd' || k === 'D') {
        if (cur.col === 0) {
          this.selectedIdx = this.navCount + Math.min(this.toggleCount - 1, cur.row);
        } else {
          this.selectedIdx = Math.min(this.navCount - 1, cur.row);
        }
        audioSynth.playHover();
        this._refresh();
      } else if (k === 'm' || k === 'M') {
        this._toggleMute();
      } else if (k === 'n' || k === 'N') {
        audioSynth.play('ui_click');
        this._toggleMusic();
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
    musicEngine.stopForRewind();
    if (this.scene.isActive('HudScene') || this.scene.isPaused('HudScene')) {
      this.scene.stop('HudScene');
    }
    this.scene.stop('GameScene');
    this.scene.stop();
    this.scene.start('GameScene', { levelIndex: this.levelIndex });
  }

  _goLevelSelect() {
    musicEngine.stopForRewind();
    if (this.scene.isActive('HudScene') || this.scene.isPaused('HudScene')) {
      this.scene.stop('HudScene');
    }
    this.scene.stop('GameScene');
    this.scene.stop();
    this.scene.start('LevelSelectScene');
  }

  _goHome() {
    musicEngine.stopForRewind();
    if (this.scene.isActive('HudScene') || this.scene.isPaused('HudScene')) {
      this.scene.stop('HudScene');
    }
    this.scene.stop('GameScene');
    this.scene.stop();
    this.scene.start('TitleScene', { showMenu: true });
  }

  _goHardLightShowcase() {
    musicEngine.stopForRewind();
    if (this.scene.isActive('HudScene') || this.scene.isPaused('HudScene')) {
      this.scene.stop('HudScene');
    }
    this.scene.stop('GameScene');
    this.scene.stop();
    this.scene.start('GameScene', { levelIndex: 6 });
  }

  _toggleMute() {
    this.muted = !this.muted;
    this.registry.set('muted', this.muted);
    audioSynth.setMuted(this.muted);
    setMutedPreference(this.muted);
    if (!this.muted) audioSynth.play('ui_click');
    this._refresh();
    if (this.onAudioPrefsChangedCallback) this.onAudioPrefsChangedCallback();
  }

  _toggleMusic() {
    this.musicOn = !this.musicOn;
    this.registry.set('musicOn', this.musicOn);
    musicEngine.setMusicEnabled(this.musicOn);
    setMusicEnabledPreference(this.musicOn);
    this._refresh();
    if (this.onAudioPrefsChangedCallback) this.onAudioPrefsChangedCallback();
  }

  _toggleSfx() {
    this.sfxOn = !this.sfxOn;
    this.registry.set('sfxOn', this.sfxOn);
    audioSynth.setSfxEnabled(this.sfxOn);
    setSfxEnabledPreference(this.sfxOn);
    if (this.sfxOn) audioSynth.play('ui_click');
    this._refresh();
    if (this.onAudioPrefsChangedCallback) this.onAudioPrefsChangedCallback();
  }

  _toggleReduceEffects() {
    this.reduceEffects = !this.reduceEffects;
    this.registry.set('reduceEffects', this.reduceEffects);
    setReduceEffectsPreference(this.reduceEffects);
    if (this.onReduceEffectsCallback) {
      this.onReduceEffectsCallback(this.reduceEffects);
    }
    this._refresh();
  }

  _toggleHighContrast() {
    this.highContrast = !this.highContrast;
    this.registry.set('highContrast', this.highContrast);
    setHighContrastPreference(this.highContrast);
    if (this.onHighContrastCallback) {
      this.onHighContrastCallback(this.highContrast);
    }
    this._refresh();
  }

  _refresh() {
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      const active = i === this.selectedIdx;
      const baseStroke = item.spec.accent || PALETTE.cyan;
      item.box.setStrokeStyle(
        active ? 2.5 : 1.5,
        hexToInt(active ? PALETTE.orange : baseStroke),
        active ? 1 : 0.6
      );
      item.box.setFillStyle(hexToInt(active ? PALETTE.stone : PALETTE.bgDeep), 0.95);
      item.txt.setColor(active ? PALETTE.orange : item.spec.accent || PALETTE.white);

      if (item.pillBox && item.pillTxt && typeof item.spec.value === 'function') {
        const isOn = item.spec.value();
        item.pillTxt.setText(isOn ? 'ON' : 'OFF');
        item.pillTxt.setColor(isOn ? PALETTE.grassTop : '#7a83b5');
        item.pillBox.setStrokeStyle(1.5, hexToInt(isOn ? PALETTE.grassTop : '#4a5282'), 0.9);
      }
    }
  }
}
