import Phaser from 'phaser';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  PALETTE,
  ECHO_COLORS,
  FONT_FAMILY
} from '../config.js';
import { FEATURES } from '../config/features.js';
import { LEVELS } from '../core/levels.js';
import {
  getContinueLevelIndex,
  loadSaveData,
  setMutedPreference,
  setMusicEnabledPreference
} from '../systems/Storage.js';
import { shouldRunColdOpen } from '../systems/ColdOpenDirector.js';
import { audioSynth } from '../systems/AudioSynth.js';
import { musicEngine } from '../systems/MusicEngine.js';
import { ParallaxBackground } from '../render/Effects.js';
import { Backdrop } from '../render/Backdrop.js';
import { drawFullscreenIcon } from '../render/HudIcons.js';

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

export default class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene');
  }

  init(data) {
    this.forceMenu = Boolean(data?.showMenu);
  }

  create() {
    const cx = CANVAS_WIDTH / 2;
    const cy = CANVAS_HEIGHT / 2;

    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);
    this.parallax = FEATURES.backdrops
      ? new Backdrop(this, 1, { tier: 2 })
      : new ParallaxBackground(this);

    this._createTitleDemo();

    this.add
      .rectangle(cx, cy, CANVAS_WIDTH - 48, CANVAS_HEIGHT - 48)
      .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.35)
      .setDepth(10);

    this.add
      .rectangle(cx, 178, 860, 170, hexToInt(PALETTE.bgDeep), 0.78)
      .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.25)
      .setDepth(15);

    this.add
      .text(cx, 146, 'ECHO SAGA', {
        fontFamily: FONT_FAMILY,
        fontSize: '56px',
        color: PALETTE.orange,
        stroke: PALETTE.white,
        strokeThickness: 5
      })
      .setOrigin(0.5)
      .setDepth(20);

    this.add
      .text(cx, 224, 'Every attempt becomes a chapter. Every chapter becomes your ally.', {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: PALETTE.white,
        align: 'center',
        wordWrap: { width: 780 }
      })
      .setOrigin(0.5)
      .setDepth(20);

    const continueIdx = getContinueLevelIndex(LEVELS);
    const save = loadSaveData();
    this.muted = save.muted;
    this.musicOn = save.musicOn;
    this._ambientStarted = false;
    audioSynth.setMuted(this.muted);
    audioSynth.setSfxEnabled(save.sfxOn);
    musicEngine.setMusicEnabled(this.musicOn);

    if (shouldRunColdOpen(save, FEATURES) && !this.forceMenu) {
      this._createColdOpenGate(cx, cy);
      return;
    }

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

    const startY = 312;
    const gapY = 58;

    menuSpecs.forEach((spec, idx) => {
      const y = startY + idx * gapY;
      const box = this.add
        .rectangle(cx, y, 380, 46, hexToInt(PALETTE.bgMid), 0.94)
        .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.65)
        .setDepth(20)
        .setInteractive({ useHandCursor: true });

      const initialText = typeof spec.label === 'function' ? spec.label() : spec.label;
      const txt = this.add
        .text(cx, y, initialText, {
          fontFamily: FONT_FAMILY,
          fontSize: '14px',
          color: PALETTE.white
        })
        .setOrigin(0.5)
        .setDepth(21);

      box.on('pointerover', () => {
        if (this.selectedIdx !== idx) {
          this.selectedIdx = idx;
          audioSynth.playHover();
          this._refreshSelection();
        }
      });
      box.on('pointerdown', () => {
        audioSynth.resume();
        this._maybeStartAmbient();
        audioSynth.play('ui_click');
        spec.action();
      });

      this.menuItems.push({ box, txt, spec });
    });

    this.add
      .rectangle(cx, CANVAS_HEIGHT - 36, 860, 26, hexToInt(PALETTE.bgDeep), 0.85)
      .setDepth(19);
    this.add
      .text(cx, CANVAS_HEIGHT - 36, 'ARROWS / W S: SELECT   ENTER / TAP: CONFIRM   M: MUTE   N: MUSIC', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.cyan
      })
      .setOrigin(0.5)
      .setDepth(20);

    if (this.scale && this.scale.fullscreen && this.scale.fullscreen.available) {
      const fsX = CANVAS_WIDTH - 58;
      const fsY = 56;
      const fsBox = this.add
        .rectangle(fsX, fsY, 38, 34, hexToInt(PALETTE.bgDeep), 0.88)
        .setStrokeStyle(1.5, hexToInt(PALETTE.cyan), 0.8)
        .setDepth(22)
        .setInteractive({ useHandCursor: true });
      const fsGfx = this.add.graphics().setDepth(23);
      const drawFs = () => {
        const isFs = Boolean(this.scale.isFullscreen);
        const col = hexToInt(isFs ? PALETTE.orange : PALETTE.cyan);
        fsGfx.clear();
        drawFullscreenIcon(fsGfx, fsX, fsY, col, isFs);
        fsBox.setStrokeStyle(1.5, col, 0.85);
      };
      drawFs();
      fsBox.on('pointerover', () => {
        audioSynth.playHover();
        fsBox.setFillStyle(hexToInt(PALETTE.bgMid), 0.98);
      });
      fsBox.on('pointerout', () => {
        fsBox.setFillStyle(hexToInt(PALETTE.bgDeep), 0.88);
      });
      fsBox.on('pointerdown', () => {
        audioSynth.resume();
        this._maybeStartAmbient();
        audioSynth.play('ui_click');
        if (this.scale.isFullscreen) {
          this.scale.stopFullscreen();
        } else {
          this.scale.startFullscreen();
        }
        this.time.delayedCall(60, drawFs);
      });
    }

    this._refreshSelection();

    this._onAnyPointer = () => {
      audioSynth.resume();
      this._maybeStartAmbient();
    };
    this.input.on('pointerdown', this._onAnyPointer);

    this._onKeyDown = (event) => {
      audioSynth.resume();
      this._maybeStartAmbient();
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
      } else if (code === 'n' || code === 'N') {
        this.musicOn = !this.musicOn;
        this.registry.set('musicOn', this.musicOn);
        musicEngine.setMusicEnabled(this.musicOn);
        setMusicEnabledPreference(this.musicOn);
        audioSynth.play('ui_click');
        if (this.musicOn) {
          this._ambientStarted = false;
          this._maybeStartAmbient();
        }
      }
    };

    this.input.keyboard.on('keydown', this._onKeyDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      musicEngine.stopForRewind();
      if (this._onAnyPointer) {
        this.input.off('pointerdown', this._onAnyPointer);
        this._onAnyPointer = null;
      }
      if (this.input.keyboard && this._onKeyDown) {
        this.input.keyboard.off('keydown', this._onKeyDown);
      }
      if (this.parallax) {
        this.parallax.destroy();
        this.parallax = null;
      }
    });
  }

  _createTitleDemo() {
    const floorY = 640;
    this.demoTime = 0;

    // Stone floor strip for the looping title attract demo
    this.add
      .rectangle(CANVAS_WIDTH / 2, floorY + 12, CANVAS_WIDTH - 96, 24, hexToInt(PALETTE.stone), 0.9)
      .setDepth(5);
    this.add
      .rectangle(CANVAS_WIDTH / 2, floorY + 2, CANVAS_WIDTH - 96, 4, hexToInt(PALETTE.grassTop), 1)
      .setDepth(6);

    this.demoPlate = this.add.image(420, floorY - 20, 'plate_on').setDepth(6);
    this.demoPortal = this.add.image(1040, floorY - 20, 'exit_ring_0').setDepth(6);

    this.demoEcho1 = this.add
      .sprite(420, floorY, 'echo_idle_0')
      .setOrigin(0.5, 1)
      .setTint(hexToInt(ECHO_COLORS[0]))
      .setAlpha(0.6)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(7);

    this.demoEcho2 = this.add
      .sprite(240, floorY, 'echo_run_0')
      .setOrigin(0.5, 1)
      .setTint(hexToInt(ECHO_COLORS[1]))
      .setAlpha(0.6)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(7);

    this.demoHero = this.add
      .sprite(180, floorY, 'hero_run_0')
      .setOrigin(0.5, 1)
      .setDepth(8);
  }

  _createColdOpenGate(cx, cy) {
    this._coldOpenPrompt = this.add
      .text(cx, cy + 56, 'Press any key / Tap to begin', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        color: PALETTE.cyan
      })
      .setOrigin(0.5)
      .setDepth(22);

    this.add
      .text(cx, cy + 104, 'Headphones recommended', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.white
      })
      .setOrigin(0.5)
      .setAlpha(0.68)
      .setDepth(22);

    this.tweens.add({
      targets: this._coldOpenPrompt,
      alpha: 0.4,
      duration: 950,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    let triggered = false;
    const beginColdOpen = () => {
      if (triggered) return;
      triggered = true;
      audioSynth.resume();
      audioSynth.play('ui_click');
      this.cameras.main.fadeOut(320, 11, 16, 51);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.start('GameScene', { levelIndex: 0, coldOpen: true });
      });
    };

    this._onAnyPointer = () => beginColdOpen();
    this._onKeyDown = () => beginColdOpen();
    this.input.on('pointerdown', this._onAnyPointer);
    this.input.keyboard.on('keydown', this._onKeyDown);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this._onAnyPointer) {
        this.input.off('pointerdown', this._onAnyPointer);
        this._onAnyPointer = null;
      }
      if (this.input.keyboard && this._onKeyDown) {
        this.input.keyboard.off('keydown', this._onKeyDown);
        this._onKeyDown = null;
      }
      if (this.parallax) {
        this.parallax.destroy();
        this.parallax = null;
      }
    });
  }

  _maybeStartAmbient() {
    if (this._ambientStarted || this.muted || !musicEngine.musicEnabled) return;
    const ctx = audioSynth.getContext();
    if (!ctx) return;
    this._ambientStarted = true;
    musicEngine.startTitleAmbient();
  }

  _toggleMute() {
    this.muted = !this.muted;
    this.registry.set('muted', this.muted);
    audioSynth.setMuted(this.muted);
    setMutedPreference(this.muted);
    if (!this.muted) {
      audioSynth.play('ui_click');
      this._maybeStartAmbient();
    }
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

  update(_time, delta) {
    const dtSec = Math.min(delta, 100) / 1000;
    if (this.parallax) {
      this.parallax.update(dtSec);
    }

    // Looping attract choreography: Echo 1 walks to plate, Echo 2 & Hero run toward exit
    this.demoTime = (this.demoTime + dtSec) % 5.0;
    const frameIdx = Math.floor(this.demoTime * 10) % 4;
    const floorY = 640;

    // Echo 1 (cyan): runs 160 -> 420 then stands on plate
    const e1t = Math.min(1, this.demoTime / 1.4);
    this.demoEcho1.x = 160 + e1t * 260;
    this.demoEcho1.setTexture(e1t < 1 ? `echo_run_${frameIdx}` : 'echo_idle_0');
    this.demoPlate.setTexture(e1t >= 0.95 ? 'plate_on' : 'plate_off');

    // Echo 2 (magenta): runs 160 -> 880 with a little hop mid-way
    const e2t = Math.min(1, Math.max(0, (this.demoTime - 0.3) / 3.2));
    this.demoEcho2.x = 160 + e2t * 720;
    const hop2 = e2t > 0.4 && e2t < 0.65 ? Math.sin(((e2t - 0.4) / 0.25) * Math.PI) * 52 : 0;
    this.demoEcho2.y = floorY - hop2;
    this.demoEcho2.setTexture(hop2 > 2 ? 'echo_rise' : e2t < 1 ? `echo_run_${frameIdx}` : 'echo_idle_0');

    // Live Hero: runs 160 -> 1040 across the ledge
    const ht = Math.min(1, Math.max(0, (this.demoTime - 0.7) / 3.6));
    this.demoHero.x = 160 + ht * 880;
    const hopH = ht > 0.42 && ht < 0.64 ? Math.sin(((ht - 0.42) / 0.22) * Math.PI) * 56 : 0;
    this.demoHero.y = floorY - hopH;
    this.demoHero.setTexture(hopH > 2 ? 'hero_rise' : ht < 1 ? `hero_run_${frameIdx}` : 'hero_idle_0');

    this.demoPortal.rotation += dtSec * 1.8;
  }
}
