import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE, FONT_FAMILY } from '../config.js';
import { FEATURES } from '../config/features.js';
import { generateTextures } from '../render/Textures.js';
import { loadSaveData } from '../systems/Storage.js';
import { audioSynth } from '../systems/AudioSynth.js';
import { musicEngine } from '../systems/MusicEngine.js';
import { LEVELS } from '../core/levels.js';
import { parseLevel } from '../core/LevelParser.js';
import { validateAllLevels } from '../core/LevelParser.js';
import { extractSagaCodeFromLocation, tryDecodeSagaCode, reconstructChallengePlayback } from '../core/SagaCode.js';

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

    this._dismissHtmlSplash();

    const loadingText = this.add
      .text(cx, cy - 16, 'AWAKENING ARCHIVE...', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        color: PALETTE.cyan
      })
      .setOrigin(0.5);

    const barW = 280;
    const barBg = this.add
      .rectangle(cx, cy + 16, barW, 8, hexToInt(PALETTE.bgMid), 0.9)
      .setStrokeStyle(1, hexToInt(PALETTE.cyan), 0.6);
    const barFill = this.add
      .rectangle(cx - barW / 2 + 1, cy + 16, 4, 6, hexToInt(PALETTE.orange), 1)
      .setOrigin(0, 0.5);

    const setProgress = (p) => {
      barFill.width = Math.max(4, Math.round((barW - 2) * Math.min(1, Math.max(0, p))));
    };

    try {
      validateAllLevels(LEVELS);
    } catch (err) {
      console.error('Level validation failed at boot:', err);
    }
    setProgress(0.25);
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
    setProgress(0.45);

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
    setProgress(0.72);
    await yieldFrame();

    generateTextures(this);
    setProgress(1);

    if (FEATURES.devTools && typeof window !== 'undefined' && typeof window.__ECHO_BOOT_START === 'number') {
      const bootMs = Math.round((performance.now ? performance.now() : Date.now()) - window.__ECHO_BOOT_START);
      console.log(`[Echo Saga] Boot completed in ${bootMs} ms`);
    }

    loadingText.destroy();
    barBg.destroy();
    barFill.destroy();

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

    this.scene.start('TitleScene');
  }
}
