import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE, ECHO_COLORS, FONT_FAMILY } from '../config.js';
import { FEATURES } from '../config/features.js';
import { generateTextures } from '../render/Textures.js';
import { loadSaveData } from '../systems/Storage.js';
import { audioSynth } from '../systems/AudioSynth.js';
import { musicEngine } from '../systems/MusicEngine.js';
import { LEVELS } from '../core/levels.js';
import { parseLevel } from '../core/LevelParser.js';
import { validateAllLevels } from '../core/LevelParser.js';
import { extractSagaCodeFromLocation, tryDecodeSagaCode, reconstructChallengePlayback } from '../core/SagaCode.js';
import { extractCustomCodeFromLocation, decodeCustomLevel } from '../core/CustomLevel.js';

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

function yieldFrame() {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  _dismissHtmlSplash() {
    if (typeof document === 'undefined') return;
    const splash = document.getElementById('splash');
    if (!splash) return;
    splash.classList.add('hidden');
    setTimeout(() => {
      if (splash.parentNode) splash.parentNode.removeChild(splash);
    }, 320);
  }

  async create() {
    const cx = CANVAS_WIDTH / 2;
    const cy = CANVAS_HEIGHT / 2;
    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);

    this._dismissHtmlSplash();

    // Framed Luminous Dark Awakening Card + Orbital Chrono Rings
    const uiGroup = [];
    const glow = this.add.circle(cx, cy - 64, 54, hexToInt(PALETTE.cyan), 0.1);
    const outerRing = this.add.circle(cx, cy - 64, 34).setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.65);
    const innerRing = this.add.circle(cx, cy - 64, 22).setStrokeStyle(2, hexToInt(PALETTE.orange), 0.85);
    const coreOrb = this.add.circle(cx, cy - 64, 7, 0xffd9a0, 1);

    const cardBg = this.add
      .rectangle(cx, cy + 28, 460, 118, hexToInt(PALETTE.bgMid), 0.94)
      .setStrokeStyle(1.5, hexToInt(PALETTE.cyan), 0.72);
    const titleTxt = this.add
      .text(cx, cy - 6, 'AWAKENING CHRONICLE', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        color: PALETTE.orange
      })
      .setOrigin(0.5);
    const stepTxt = this.add
      .text(cx, cy + 20, 'VALIDATING 9 LEVEL ARCHIVES...', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.cyan
      })
      .setOrigin(0.5);

    const barW = 360;
    const barBg = this.add
      .rectangle(cx, cy + 48, barW, 12, hexToInt(PALETTE.bgDeep), 0.98)
      .setStrokeStyle(1.5, hexToInt(PALETTE.cyan), 0.75);
    const barFill = this.add
      .rectangle(cx - barW / 2 + 2, cy + 48, 8, 8, hexToInt(PALETTE.orange), 1)
      .setOrigin(0, 0.5);
    const pctTxt = this.add
      .text(cx + barW / 2, cy + 70, '0%', {
        fontFamily: FONT_FAMILY,
        fontSize: '8px',
        color: PALETTE.white
      })
      .setOrigin(1, 0.5);

    uiGroup.push(glow, outerRing, innerRing, coreOrb, cardBg, titleTxt, stepTxt, barBg, barFill, pctTxt);

    // 7-chapter echo color spectrum along bottom-left of progress bar
    for (let i = 0; i < ECHO_COLORS.length; i++) {
      const dot = this.add.rectangle(
        cx - barW / 2 + 4 + i * 14,
        cy + 70,
        7,
        7,
        hexToInt(ECHO_COLORS[i]),
        0.92
      );
      uiGroup.push(dot);
    }

    const spinTween = this.tweens.add({
      targets: [outerRing, innerRing],
      scale: { from: 0.94, to: 1.08 },
      alpha: { from: 0.55, to: 1 },
      duration: 650,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    const setProgress = (p, label) => {
      const clamped = Math.min(1, Math.max(0, p));
      barFill.width = Math.max(8, Math.round((barW - 4) * clamped));
      pctTxt.setText(`${Math.round(clamped * 100)}%`);
      if (label) stepTxt.setText(label);
    };

    try {
      validateAllLevels(LEVELS);
    } catch (err) {
      console.error('Level validation failed at boot:', err);
    }
    setProgress(0.25, 'TUNING WEB AUDIO SYNTH...');
    await yieldFrame();

    const save = loadSaveData();
    const effectiveMuted = FEATURES.muteOverride || save.muted;
    this.registry.set('muted', effectiveMuted);
    this.registry.set('reduceEffects', save.reduceEffects);
    this.registry.set('highContrast', save.highContrast);
    this.registry.set('musicOn', save.musicOn);
    this.registry.set('sfxOn', save.sfxOn);
    audioSynth.setMuted(effectiveMuted);
    audioSynth.setSfxEnabled(save.sfxOn);
    musicEngine.setMusicEnabled(save.musicOn);
    setProgress(0.5, 'LOADING PIXEL TYPOGRAPHY...');

    try {
      if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
        await Promise.race([
          document.fonts.load('48px "Press Start 2P"'),
          new Promise((r) => setTimeout(r, 800))
        ]);
      }
    } catch {
      // Proceed with fallback monospace font if font API fails.
    }
    setProgress(0.78, 'FORGING PROCEDURAL ART...');
    await yieldFrame();

    generateTextures(this);
    setProgress(1, 'CHRONICLE READY');

    if (FEATURES.devTools && typeof window !== 'undefined' && typeof window.__ECHO_BOOT_START === 'number') {
      const bootMs = Math.round((performance.now ? performance.now() : Date.now()) - window.__ECHO_BOOT_START);
      console.log(`[Echo Saga] Boot completed in ${bootMs} ms`);
    }

    spinTween.stop();
    for (const obj of uiGroup) {
      obj.destroy();
    }

    if (FEATURES.sagaCode && typeof window !== 'undefined' && window.location) {
      const code = extractSagaCodeFromLocation(window.location);
      const decoded = code ? tryDecodeSagaCode(code) : null;
      if (decoded) {
        const levelIndex = LEVELS.findIndex((l) => l.id === decoded.levelId);
        if (levelIndex >= 0) {
          const parsedLevel = parseLevel(LEVELS[levelIndex]);
          const challenge = reconstructChallengePlayback(parsedLevel, decoded.chapterRles);
          if (challenge.recordings.length > 0) {
            this.scene.start('ReplayScene', {
              levelIndex,
              parsedLevel,
              recordings: challenge.recordings,
              chapterInputLogs: decoded.chapterRles,
              chaptersUsed: challenge.chaptersUsed,
              stars: challenge.stars,
              fromChallenge: true
            });
            return;
          }
        }
      }
    }

    if (typeof window !== 'undefined' && window.location) {
      const customCode = extractCustomCodeFromLocation(window.location);
      const customLevel = customCode ? decodeCustomLevel(customCode) : null;
      if (customLevel) {
        this.scene.start('GameScene', { customLevel });
        return;
      }
    }

    this.scene.start('TitleScene');
  }
}
