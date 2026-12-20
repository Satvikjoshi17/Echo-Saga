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

    // Outer archive frame + glowing corner brackets
    this.add
      .rectangle(cx, cy, CANVAS_WIDTH - 48, CANVAS_HEIGHT - 48)
      .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.35)
      .setDepth(10);

    // Crest aura & counter-rotating clockwork seal rings behind logo
    this.crestAura = this.add
      .image(cx, 152, 'light_radial')
      .setScale(2.1, 0.95)
      .setTint(hexToInt(PALETTE.orange))
      .setAlpha(0.22)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(12);
    this.crestGearL = this.add
      .image(cx - 292, 154, 'gear_large')
      .setScale(0.95)
      .setTint(0xc98a2b)
      .setAlpha(0.18)
      .setDepth(13);
    this.crestGearR = this.add
      .image(cx + 292, 154, 'gear_large')
      .setScale(0.95)
      .setTint(hexToInt(PALETTE.cyan))
      .setAlpha(0.16)
      .setDepth(13);

    this.add
      .rectangle(cx, 170, 820, 166, hexToInt(PALETTE.bgDeep), 0.82)
      .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.42)
      .setDepth(15);
    // Corner accent ticks on hero crest
    for (const [bx, by] of [
      [cx - 410, 87],
      [cx + 410, 87],
      [cx - 410, 253],
      [cx + 410, 253]
    ]) {
      this.add.rectangle(bx, by, 8, 8, hexToInt(PALETTE.orange), 0.9).setDepth(16);
    }

    this.add
      .text(cx, 134, 'ECHO SAGA', {
        fontFamily: FONT_FAMILY,
        fontSize: '56px',
        color: PALETTE.orange,
        stroke: PALETTE.white,
        strokeThickness: 5
      })
      .setOrigin(0.5)
      .setDepth(20);

    this.add
      .rectangle(cx, 184, 340, 2, hexToInt(PALETTE.cyan), 0.55)
      .setDepth(19);

    this.add
      .text(cx, 214, 'Every attempt becomes a chapter. Every chapter becomes your ally.', {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: PALETTE.white,
        align: 'center',
        wordWrap: { width: 760 }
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
        label: 'LEVEL FORGE',
        action: () => this.scene.start('LevelForgeScene')
      },
      {
        label: 'CHRONO RIFT  *',
        accent: '#ff5edb',
        action: () => this.scene.start('ChronoRiftScene')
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

    const startY = 266;
    const gapY = 46;

    menuSpecs.forEach((spec, idx) => {
      const y = startY + idx * gapY;
      const baseColor = spec.accent || PALETTE.cyan;
      const box = this.add
        .rectangle(cx, y, 396, 38, hexToInt(PALETTE.bgMid), 0.94)
        .setStrokeStyle(2, hexToInt(baseColor), 0.72)
        .setDepth(20)
        .setInteractive({ useHandCursor: true });
      const bar = this.add
        .rectangle(cx - 196, y, 5, 38, hexToInt(baseColor), 0.78)
        .setDepth(21);

      const initialText = typeof spec.label === 'function' ? spec.label() : spec.label;
      const txt = this.add
        .text(cx, y, initialText, {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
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

      this.menuItems.push({ box, bar, txt, spec });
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
    const floorY = 644;
    this.demoTime = 0;

    // Luminous Dark stone floor strip with cyan top trim
    this.add
      .rectangle(CANVAS_WIDTH / 2, floorY + 12, CANVAS_WIDTH - 96, 24, hexToInt(PALETTE.stone), 0.92)
      .setDepth(5);
    this.add
      .rectangle(CANVAS_WIDTH / 2, floorY + 2, CANVAS_WIDTH - 96, 4, hexToInt(PALETTE.grassTop), 1)
      .setDepth(6);
    this.add
      .rectangle(CANVAS_WIDTH / 2, floorY + 4, CANVAS_WIDTH - 96, 1, hexToInt(PALETTE.cyan), 0.55)
      .setDepth(6);

    this.demoPlate = this.add.image(340, floorY - 20, 'plate_off').setDepth(6);

    // Mini Clockwork Gate that opens live when Echo #1 reaches the plate
    this.demoDoorOpen = [
      this.add.image(760, floorY - 40, 'door_open_tile').setOrigin(0.5, 0).setDepth(6),
      this.add.image(760, floorY - 80, 'door_open_tile').setOrigin(0.5, 0).setDepth(6)
    ];
    this.demoDoorClosed = [
      this.add.image(760, floorY - 40, 'door_closed_tile').setOrigin(0.5, 0).setDepth(7),
      this.add.image(760, floorY - 80, 'door_closed_tile').setOrigin(0.5, 0).setDepth(7)
    ];
    this.demoDoorSlide = 0;

    this.demoPortalAura = this.add
      .image(1080, floorY - 20, 'light_radial')
      .setScale(0.52)
      .setTint(hexToInt(PALETTE.cyan))
      .setAlpha(0.32)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(5);
    this.demoPortalRings = [
      this.add.image(1080, floorY - 20, 'exit_ring_0').setDepth(6),
      this.add.image(1080, floorY - 20, 'exit_ring_1').setDepth(6),
      this.add.image(1080, floorY - 20, 'exit_ring_2').setDepth(6)
    ];

    this.demoEcho1Light = this.add
      .image(160, floorY - 18, 'light_radial')
      .setScale(0.45)
      .setTint(hexToInt(ECHO_COLORS[0]))
      .setAlpha(0.28)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(6);
    this.demoHeroLight = this.add
      .image(160, floorY - 18, 'light_radial')
      .setScale(0.52)
      .setTint(0xffd9a0)
      .setAlpha(0.26)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(6);

    this.demoEcho1 = this.add
      .sprite(340, floorY, 'echo_idle_0')
      .setOrigin(0.5, 1)
      .setTint(hexToInt(ECHO_COLORS[0]))
      .setAlpha(0.68)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(7);

    this.demoEcho2 = this.add
      .sprite(240, floorY, 'echo_run_0')
      .setOrigin(0.5, 1)
      .setTint(hexToInt(ECHO_COLORS[1]))
      .setAlpha(0.62)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(7);

    this.demoHero = this.add
      .sprite(160, floorY, 'hero_run_0')
      .setOrigin(0.5, 1)
      .setDepth(8);
  }

  _createColdOpenGate(cx, cy) {
    // Glowing Entrance CTA Capsule
    const gateY = cy + 36;
    const ctaGlow = this.add
      .image(cx, gateY, 'light_radial')
      .setScale(1.8, 0.55)
      .setTint(hexToInt(PALETTE.cyan))
      .setAlpha(0.24)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(19);
    const ctaBox = this.add
      .rectangle(cx, gateY, 470, 52, hexToInt(PALETTE.bgMid), 0.94)
      .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.92)
      .setDepth(20)
      .setInteractive({ useHandCursor: true });
    this._coldOpenPrompt = this.add
      .text(cx, gateY, 'PRESS ANY KEY OR TAP TO BEGIN', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: PALETTE.orange
      })
      .setOrigin(0.5)
      .setDepth(22);

    // 3-step visual hook pills
    const steps = ['1. RECORD RUN', '2. REWIND TIME', '3. CO-OP WITH SELF'];
    steps.forEach((lbl, idx) => {
      const sx = cx + (idx - 1) * 218;
      const sy = gateY + 54;
      const accent = idx === 1 ? PALETTE.orange : idx === 2 ? PALETTE.grassTop : PALETTE.cyan;
      this.add
        .rectangle(sx, sy, 200, 26, hexToInt(PALETTE.bgDeep), 0.88)
        .setStrokeStyle(1, hexToInt(accent), 0.65)
        .setDepth(20);
      this.add
        .text(sx, sy, lbl, {
          fontFamily: FONT_FAMILY,
          fontSize: '8px',
          color: accent
        })
        .setOrigin(0.5)
        .setDepth(21);
    });

    this.add
      .text(cx, gateY + 94, '♪  Headphones recommended • Adaptive Web Audio soundtrack', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.white
      })
      .setOrigin(0.5)
      .setAlpha(0.75)
      .setDepth(22);

    this.tweens.add({
      targets: [this._coldOpenPrompt, ctaGlow],
      alpha: 0.55,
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

    ctaBox.on('pointerdown', () => beginColdOpen());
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
    const soundItem = this.menuItems.find((m) => typeof m.spec.label === 'function');
    if (soundItem) {
      soundItem.txt.setText(soundItem.spec.label());
    }
  }

  _refreshSelection() {
    for (let i = 0; i < this.menuItems.length; i++) {
      const item = this.menuItems[i];
      const active = i === this.selectedIdx;
      const idleColor = item.spec.accent || PALETTE.cyan;
      item.box.setStrokeStyle(2, hexToInt(active ? PALETTE.orange : idleColor), active ? 1 : 0.65);
      item.box.setFillStyle(hexToInt(active ? PALETTE.stone : PALETTE.bgMid), 0.95);
      if (item.bar) {
        item.bar.setFillStyle(hexToInt(active ? PALETTE.orange : idleColor), active ? 1 : 0.55);
      }
      item.txt.setColor(active ? PALETTE.orange : item.spec.accent || PALETTE.white);
    }
  }

  update(_time, delta) {
    const dtSec = Math.min(delta, 100) / 1000;
    if (this.parallax) {
      this.parallax.update(dtSec);
    }
    if (this.crestGearL) this.crestGearL.rotation += dtSec * 0.25;
    if (this.crestGearR) this.crestGearR.rotation -= dtSec * 0.32;

    // Looping attract choreography: Echo 1 holds plate -> Gate A opens -> Echo 2 & Hero enter portal
    this.demoTime = (this.demoTime + dtSec) % 5.4;
    const frameIdx = Math.floor(this.demoTime * 10) % 4;
    const floorY = 644;

    // Echo 1 (cyan): runs 160 -> 340 then holds plate
    const e1t = Math.min(1, this.demoTime / 1.1);
    this.demoEcho1.x = 160 + e1t * 180;
    this.demoEcho1.setTexture(e1t < 1 ? `echo_run_${frameIdx}` : 'echo_idle_0');
    if (this.demoEcho1Light) {
      this.demoEcho1Light.setPosition(this.demoEcho1.x, this.demoEcho1.y - 18);
    }

    const plateActive = e1t >= 0.95;
    this.demoPlate.setTexture(plateActive ? 'plate_on' : 'plate_off');

    const targetSlide = plateActive ? 1 : 0;
    this.demoDoorSlide += (targetSlide - this.demoDoorSlide) * Math.min(1, dtSec * 12);
    const doorScaleY = Math.max(0, 1 - this.demoDoorSlide);
    for (let i = 0; i < this.demoDoorClosed.length; i++) {
      this.demoDoorClosed[i].setVisible(doorScaleY > 0.03);
      this.demoDoorClosed[i].setScale(1, doorScaleY);
      this.demoDoorOpen[i].setAlpha(0.45 + 0.5 * this.demoDoorSlide);
    }

    // Echo 2 (magenta): runs 160 -> 920 with a mid hop
    const e2t = Math.min(1, Math.max(0, (this.demoTime - 0.5) / 3.2));
    this.demoEcho2.x = 160 + e2t * 760;
    const hop2 = e2t > 0.36 && e2t < 0.6 ? Math.sin(((e2t - 0.36) / 0.24) * Math.PI) * 52 : 0;
    this.demoEcho2.y = floorY - hop2;
    this.demoEcho2.setTexture(hop2 > 2 ? 'echo_rise' : e2t < 1 ? `echo_run_${frameIdx}` : 'echo_idle_0');

    // Live Hero: runs 160 -> 1080 through opened Gate A into the Exit Portal
    const ht = Math.min(1, Math.max(0, (this.demoTime - 0.9) / 3.6));
    this.demoHero.x = 160 + ht * 920;
    const hopH = ht > 0.42 && ht < 0.62 ? Math.sin(((ht - 0.42) / 0.2) * Math.PI) * 54 : 0;
    this.demoHero.y = floorY - hopH;
    this.demoHero.setTexture(hopH > 2 ? 'hero_rise' : ht < 1 ? `hero_run_${frameIdx}` : 'hero_idle_0');
    if (this.demoHeroLight) {
      this.demoHeroLight.setPosition(this.demoHero.x, this.demoHero.y - 18);
    }

    if (this.demoPortalRings) {
      this.demoPortalRings[0].rotation += dtSec * 1.4;
      this.demoPortalRings[1].rotation -= dtSec * 2.1;
      this.demoPortalRings[2].rotation += dtSec * 3.0;
    }
    if (this.demoPortalAura) {
      this.demoPortalAura.setAlpha(0.28 + 0.08 * Math.sin(this.demoTime * 3));
    }
  }
}
