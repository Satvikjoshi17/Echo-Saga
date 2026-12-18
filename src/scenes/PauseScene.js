import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE, FONT_FAMILY } from '../config.js';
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

    this.add
      .rectangle(cx, cy, CANVAS_WIDTH, CANVAS_HEIGHT, hexToInt(PALETTE.bgDeep), 0.78)
      .setInteractive();

    this.add
      .rectangle(cx, cy, 480, 580, hexToInt(PALETTE.bgMid), 0.96)
      .setStrokeStyle(3, hexToInt(PALETTE.cyan), 0.9);

    this.add
      .text(cx, cy - 248, 'PAUSED', {
        fontFamily: FONT_FAMILY,
        fontSize: '26px',
        color: PALETTE.orange,
        stroke: PALETTE.white,
        strokeThickness: 3
      })
      .setOrigin(0.5);

    const specs = [
      { label: 'RESUME', action: () => this._resumeGame() },
      { label: 'RESTART LEVEL', action: () => this._restartLevel() },
      { label: 'LEVEL SELECT', action: () => this._goLevelSelect() },
      { label: 'HOME (TITLE)', action: () => this._goHome() },
      ...(this.levelIndex !== 6
        ? [{ label: 'TRY HARD-LIGHT (LVL 7)', action: () => this._goHardLightShowcase() }]
        : []),
      { label: () => `SOUND (ALL): ${this.muted ? 'OFF' : 'ON'}`, action: () => this._toggleMute() },
      { label: () => `MUSIC (N): ${this.musicOn ? 'ON' : 'OFF'}`, action: () => this._toggleMusic() },
      { label: () => `SFX: ${this.sfxOn ? 'ON' : 'OFF'}`, action: () => this._toggleSfx() },
      {
        label: () => `REDUCE EFFECTS: ${this.reduceEffects ? 'ON' : 'OFF'}`,
        action: () => this._toggleReduceEffects()
      },
      {
        label: () => `HIGH CONTRAST: ${this.highContrast ? 'ON' : 'OFF'}`,
        action: () => this._toggleHighContrast()
      }
    ];

    this.selectedIdx = 0;
    this.items = [];
    const startY = cy - 188;
    const gapY = 40;

    specs.forEach((spec, idx) => {
      const y = startY + idx * gapY;
      const box = this.add
        .rectangle(cx, y, 396, 34, hexToInt(PALETTE.bgDeep), 0.94)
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

      this.items.push({ box, txt, spec });
    });

    this.add
      .text(cx, cy + 258, 'ESC / P: RESUME   M: MUTE   N: MUSIC', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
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

  _refreshLabel(prefix) {
    const found = this.items.find((it) => typeof it.spec.label === 'function' && it.spec.label().startsWith(prefix));
    if (found) found.txt.setText(found.spec.label());
  }

  _toggleMute() {
    this.muted = !this.muted;
    this.registry.set('muted', this.muted);
    audioSynth.setMuted(this.muted);
    setMutedPreference(this.muted);
    if (!this.muted) audioSynth.play('ui_click');
    this._refreshLabel('SOUND');
    if (this.onAudioPrefsChangedCallback) this.onAudioPrefsChangedCallback();
  }

  _toggleMusic() {
    this.musicOn = !this.musicOn;
    this.registry.set('musicOn', this.musicOn);
    musicEngine.setMusicEnabled(this.musicOn);
    setMusicEnabledPreference(this.musicOn);
    this._refreshLabel('MUSIC');
    if (this.onAudioPrefsChangedCallback) this.onAudioPrefsChangedCallback();
  }

  _toggleSfx() {
    this.sfxOn = !this.sfxOn;
    this.registry.set('sfxOn', this.sfxOn);
    audioSynth.setSfxEnabled(this.sfxOn);
    setSfxEnabledPreference(this.sfxOn);
    if (this.sfxOn) audioSynth.play('ui_click');
    this._refreshLabel('SFX');
    if (this.onAudioPrefsChangedCallback) this.onAudioPrefsChangedCallback();
  }

  _toggleReduceEffects() {
    this.reduceEffects = !this.reduceEffects;
    this.registry.set('reduceEffects', this.reduceEffects);
    setReduceEffectsPreference(this.reduceEffects);
    if (this.onReduceEffectsCallback) {
      this.onReduceEffectsCallback(this.reduceEffects);
    }
    this._refreshLabel('REDUCE EFFECTS');
  }

  _toggleHighContrast() {
    this.highContrast = !this.highContrast;
    this.registry.set('highContrast', this.highContrast);
    setHighContrastPreference(this.highContrast);
    if (this.onHighContrastCallback) {
      this.onHighContrastCallback(this.highContrast);
    }
    this._refreshLabel('HIGH CONTRAST');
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
