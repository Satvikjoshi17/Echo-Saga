import Phaser from 'phaser';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  TICK_MS,
  MAX_CATCHUP_TICKS,
  MAX_DELTA_MS,
  PALETTE,
  ECHO_COLORS,
  FONT_FAMILY
} from '../config.js';
import { FEATURES } from '../config/features.js';
import { LEVELS } from '../core/levels.js';
import { parseLevel } from '../core/LevelParser.js';
import { Playback } from '../core/Playback.js';
import { toRoman } from '../core/ChapterManager.js';
import { formatMedalLabels } from '../core/Medals.js';
import { encodeSagaCode } from '../core/SagaCode.js';
import { analyzeDirectorsCut, directorsCutActive, letterboxBarHeight } from '../core/DirectorsCut.js';
import { LevelRenderer } from '../render/LevelRenderer.js';
import { ActorSprites } from '../render/ActorSprites.js';
import { ParallaxBackground } from '../render/Effects.js';
import { Backdrop } from '../render/Backdrop.js';
import { Lighting } from '../render/Lighting.js';
import { detectInitialTier } from '../systems/QualityGovernor.js';
import { audioSynth } from '../systems/AudioSynth.js';
import { musicEngine } from '../systems/MusicEngine.js';
import { buildShareText, copyToClipboard } from '../systems/Share.js';
import { downloadSagaCard } from '../systems/SagaCard.js';
import { ClipRecorder, isClipRecordingSupported } from '../systems/ClipRecorder.js';
import { loadSaveData, setMutedPreference, setMusicEnabledPreference } from '../systems/Storage.js';

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

const LANE_X = 140;
const LANE_W = 1000;
const LANE_TOP = 646;
const LANE_BOTTOM = 712;

export default class ReplayScene extends Phaser.Scene {
  constructor() {
    super('ReplayScene');
  }

  init(data) {
    this.levelIndex = typeof data?.levelIndex === 'number' ? data.levelIndex : 0;
    this.parsedLevel = data?.parsedLevel || parseLevel(LEVELS[this.levelIndex] || LEVELS[0]);
    this.recordings = data?.recordings || [];
    this.chapterInputLogs = Array.isArray(data?.chapterInputLogs) ? data.chapterInputLogs : [];
    this.chaptersUsed = data?.chaptersUsed || this.recordings.length || 1;
    this.stars = data?.stars || 1;
    this.medals = data?.medals || { swift: false, flawless: false };
    this.coldOpenAutoAdvance = Boolean(data?.coldOpenAutoAdvance);
    this.fromChallenge = Boolean(data?.fromChallenge);
  }

  create() {
    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);

    const save = loadSaveData();
    const isMobile =
      typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');
    const hw = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 8 : 8;
    const qualityOverride =
      FEATURES.qualityOverride !== undefined && FEATURES.qualityOverride !== null
        ? Number(FEATURES.qualityOverride)
        : null;
    const tier = detectInitialTier({
      isMobile,
      hardwareConcurrency: hw,
      qualityOverride: Number.isFinite(qualityOverride) ? qualityOverride : null
    });

    this.playback = new Playback(this.parsedLevel, this.recordings);
    this.parallax = FEATURES.backdrops
      ? new Backdrop(this, this.parsedLevel.act || 1, { tier })
      : new ParallaxBackground(this);
    this.levelRenderer = new LevelRenderer(this, this.parsedLevel);
    this.actorSprites = new ActorSprites(this, { showHero: false });
    this.lighting = new Lighting(this, this.parsedLevel, {
      tier,
      enabled: FEATURES.lighting,
      highContrast: Boolean(save.highContrast)
    });

    this.directorsCutEnabled = directorsCutActive(FEATURES, save.reduceEffects);
    this.directorsCut = this.directorsCutEnabled
      ? analyzeDirectorsCut(this.parsedLevel, this.recordings)
      : null;
    this.directorRing = this.add
      .circle(0, 0, 26, hexToInt(PALETTE.cyan), 0)
      .setStrokeStyle(2.5, hexToInt(PALETTE.orange), 0.9)
      .setDepth(89)
      .setVisible(false);

    const barH = letterboxBarHeight(this.directorsCutEnabled);
    if (barH > 0) {
      this.topLetterbox = this.add
        .rectangle(CANVAS_WIDTH / 2, 0, CANVAS_WIDTH, barH, 0x050714, 0.92)
        .setOrigin(0.5, 0)
        .setDepth(90);
      this.bottomLetterbox = this.add
        .rectangle(CANVAS_WIDTH / 2, CANVAS_HEIGHT, CANVAS_WIDTH, barH, 0x050714, 0.84)
        .setOrigin(0.5, 1)
        .setDepth(90);
      this.slowMoBadge = this.add
        .text(CANVAS_WIDTH - 20, 16, "DIRECTOR'S CUT", {
          fontFamily: FONT_FAMILY,
          fontSize: '9px',
          color: PALETTE.cyan
        })
        .setOrigin(1, 0.5)
        .setDepth(91);
    }

    this.accumulator = 0;
    this.loopPauseMs = 0;
    this.starTimers = [];
    this.autoAdvanceTimer = null;
    this.clipRecorder = new ClipRecorder();
    this._lastNoteStamps = new Float64Array(7);
    this._echoSyncOpts = {
      echoPlatforms: Boolean(this.parsedLevel.echoPlatforms),
      ridingEchoIndex: -1,
      landedOnEcho: false,
      dtSec: 0
    };

    musicEngine.setMusicEnabled(save.musicOn);
    audioSynth.setSfxEnabled(save.sfxOn);
    audioSynth.playCardTock();
    if (musicEngine.musicEnabled && !audioSynth.muted) {
      musicEngine.startReplayEnsemble({
        loopSeconds: this.parsedLevel.loopSeconds,
        layerCount: this.recordings.length,
        gainScale: 1
      });
    }

    this._createLaneTimeline();
    this._createSummaryCard();

    this.levelRenderer.sync(this.playback.worldState, this.playback.padDurationTicks, 0);
    this.actorSprites.syncEchoes(this.recordings, 0, true, this._echoSyncOpts);
    if (this.lighting) {
      this.lighting.updatePlayback(0, this.playback, this.recordings);
    }

    if (this.coldOpenAutoAdvance) {
      this.autoAdvanceTimer = this.time.delayedCall(3000, () => {
        if (this.scene && this.scene.isActive('ReplayScene')) {
          this.scene.start('GameScene', {
            levelIndex: 1,
            coldOpen: false,
            showChapterCard: true
          });
        }
      });
      this._coldOpenSkipArmed = false;
      this.time.delayedCall(300, () => {
        this._coldOpenSkipArmed = true;
      });
      this.input.on('pointerdown', () => {
        if (this._coldOpenSkipArmed && this.coldOpenAutoAdvance) {
          this.scene.start('GameScene', {
            levelIndex: 1,
            coldOpen: false,
            showChapterCard: true
          });
        }
      });
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  _createLaneTimeline() {
    const count = Math.max(1, this.recordings.length);
    const totalH = LANE_BOTTOM - LANE_TOP;
    const laneH = Math.max(5, Math.min(12, Math.floor((totalH - 6) / count)));
    const gap = Math.max(1, Math.floor((totalH - laneH * count) / (count + 1)));

    this.add
      .rectangle(LANE_X - 8, LANE_TOP - 4, LANE_W + 16, totalH + 8, hexToInt(PALETTE.bgDeep), 0.9)
      .setOrigin(0, 0)
      .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.7)
      .setDepth(95);

    this.add
      .text(LANE_X - 16, LANE_TOP + totalH / 2, 'SAGA', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.orange
      })
      .setOrigin(1, 0.5)
      .setDepth(96);

    const maxTicks = Math.max(1, this.playback.maxTicks);
    for (let i = 0; i < this.recordings.length; i++) {
      const y = LANE_TOP + gap + i * (laneH + gap);
      const ratio = Math.min(1, this.recordings[i].length / maxTicks);
      const barW = Math.max(4, Math.round(LANE_W * ratio));
      const colorHex = ECHO_COLORS[i % ECHO_COLORS.length];

      this.add
        .text(LANE_X - 14, y + laneH / 2, toRoman(i + 1), {
          fontFamily: FONT_FAMILY,
          fontSize: '8px',
          color: colorHex
        })
        .setOrigin(1, 0.5)
        .setDepth(96);

      this.add
        .rectangle(LANE_X, y, LANE_W, laneH, hexToInt(PALETTE.bgMid), 0.6)
        .setOrigin(0, 0)
        .setDepth(96);

      this.add
        .rectangle(LANE_X, y, barW, laneH, hexToInt(colorHex), 0.9)
        .setOrigin(0, 0)
        .setDepth(97);
    }

    this.playhead = this.add
      .rectangle(LANE_X, LANE_TOP - 4, 3, totalH + 8, hexToInt(PALETTE.white), 1)
      .setOrigin(0.5, 0)
      .setDepth(99);
  }

  _createSummaryCard() {
    const cx = CANVAS_WIDTH / 2;
    const cardY = 160;

    this.add
      .rectangle(cx, cardY, 760, 242, hexToInt(PALETTE.bgDeep), 0.95)
      .setStrokeStyle(2, hexToInt(PALETTE.orange), 0.95)
      .setDepth(100);

    this.add
      .text(cx, cardY - 94, this.fromChallenge ? 'CHALLENGE REPLAY' : 'CHAPTER SUMMARY', {
        fontFamily: FONT_FAMILY,
        fontSize: '20px',
        color: this.fromChallenge ? PALETTE.cyan : PALETTE.orange
      })
      .setOrigin(0.5)
      .setDepth(101);

    this.add
      .text(
        cx,
        cardY - 64,
        `${this.parsedLevel.name} - ${this.chaptersUsed} chapters (par ${this.parsedLevel.par})`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          color: PALETTE.white
        }
      )
      .setOrigin(0.5)
      .setDepth(101);

    // Animated star row
    this.starIcons = [];
    for (let i = 0; i < 3; i++) {
      const earned = i < this.stars;
      const star = this.add
        .text(cx + (i - 1) * 56, cardY - 22, earned ? '★' : '☆', {
          fontFamily: FONT_FAMILY,
          fontSize: '30px',
          color: earned ? PALETTE.orange : '#4e568a'
        })
        .setOrigin(0.5)
        .setScale(earned ? 0.01 : 1)
        .setDepth(102);
      this.starIcons.push(star);

      if (earned) {
        const timer = this.time.delayedCall(260 + i * 240, () => {
          if (!star.scene) return;
          if (i === 0) {
            musicEngine.playStinger('win');
          }
          audioSynth.play('star', i);
          this.tweens.add({
            targets: star,
            scale: 1,
            duration: 280,
            ease: 'Back.easeOut'
          });
        });
        this.starTimers.push(timer);
      }
    }

    // Colored note icons representing each chapter's musical layer
    this.layerNoteIcons = [];
    const layerCount = Math.min(this.recordings.length, 7);
    for (let i = 0; i < layerCount; i++) {
      const nx = cx + (i - (layerCount - 1) / 2) * 26;
      const note = this.add
        .text(nx, cardY + 10, '♪', {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          color: ECHO_COLORS[i % ECHO_COLORS.length]
        })
        .setOrigin(0.5)
        .setDepth(102);
      this.layerNoteIcons.push(note);
    }

    // Earned Swift / Flawless medal badges flanking the stars
    const medalDefs = [];
    if (this.medals.swift) medalDefs.push({ label: 'SWIFT', color: PALETTE.cyan, x: cx - 220 });
    if (this.medals.flawless) medalDefs.push({ label: 'FLAWLESS', color: PALETTE.grassTop, x: cx + 220 });
    for (const m of medalDefs) {
      this.add
        .rectangle(m.x, cardY - 22, 118, 22, hexToInt(PALETTE.bgMid), 0.96)
        .setStrokeStyle(1.5, hexToInt(m.color), 0.95)
        .setDepth(101);
      this.add
        .text(m.x, cardY - 22, m.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '9px',
          color: m.color
        })
        .setOrigin(0.5)
        .setDepth(102);
    }

    const isLastLevel = this.levelIndex >= LEVELS.length - 1;
    const canRecordClip = isClipRecordingSupported(this.sys?.game?.canvas);
    const row1Defs = [
      {
        label: isLastLevel ? 'FINISH SAGA' : 'NEXT LEVEL',
        action: () => {
          if (isLastLevel) {
            this.scene.start('EndingScene');
          } else {
            this.scene.start('GameScene', { levelIndex: this.levelIndex + 1 });
          }
        }
      },
      {
        label: 'REPLAY',
        action: () => this.scene.start('GameScene', { levelIndex: this.levelIndex })
      },
      {
        label: 'LEVELS',
        action: () => this.scene.start('LevelSelectScene')
      },
      {
        label: 'SHARE',
        action: () => this._handleShare()
      }
    ];
    const row2Defs = [
      {
        label: 'SAVE CARD',
        action: () => this._handleSaveCard()
      },
      {
        label: () => (this.clipRecorder?.isRecording ? 'STOP CLIP' : canRecordClip ? 'SAVE CLIP' : 'NO CLIP API'),
        action: () => this._handleSaveClip()
      },
      ...(FEATURES.sagaCode && this.chapterInputLogs.length > 0
        ? [
            {
              label: 'CHALLENGE LINK',
              action: () => this._handleChallengeLink()
            }
          ]
        : []),
      {
        label: 'HOME',
        action: () => this.scene.start('TitleScene', { showMenu: true })
      }
    ];

    this.selectedBtn = 0;
    this.buttons = [];
    const btnW = 152;
    const btnGap = 16;

    const addButtonRow = (defs, y, width) => {
      const totalW = defs.length * width + (defs.length - 1) * btnGap;
      const startX = cx - totalW / 2 + width / 2;
      defs.forEach((def, idx) => {
        const globalIdx = this.buttons.length;
        const bx = startX + idx * (width + btnGap);
        const box = this.add
          .rectangle(bx, y, width, 36, hexToInt(PALETTE.bgMid), 0.96)
          .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.75)
          .setDepth(101)
          .setInteractive({ useHandCursor: true });

        const labelText = typeof def.label === 'function' ? def.label() : def.label;
        const txt = this.add
          .text(bx, y, labelText, {
            fontFamily: FONT_FAMILY,
            fontSize: '10px',
            color: PALETTE.white
          })
          .setOrigin(0.5)
          .setDepth(102);

        box.on('pointerover', () => {
          if (this.selectedBtn !== globalIdx) {
            this.selectedBtn = globalIdx;
            audioSynth.playHover();
            this._refreshButtons();
          }
        });
        box.on('pointerdown', () => {
          audioSynth.resume();
          audioSynth.play('ui_click');
          def.action();
        });

        this.buttons.push({ box, txt, def });
      });
    };

    addButtonRow(row1Defs, cardY + 46, btnW);
    addButtonRow(row2Defs, cardY + 90, 164);

    this.shareStatusText = this.add
      .text(cx, cardY + 136, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.grassTop
      })
      .setOrigin(0.5)
      .setDepth(103);

    // Showcase nudge after Level 2 so judges can jump directly to Hard-Light (Level 7)
    if (this.parsedLevel.id === 2) {
      const hlBox = this.add
        .rectangle(cx, cardY + 168, 330, 32, hexToInt(PALETTE.bgDeep), 0.94)
        .setStrokeStyle(1.5, hexToInt(PALETTE.cyan), 0.95)
        .setDepth(102)
        .setInteractive({ useHandCursor: true });
      this.add
        .text(cx, cardY + 168, 'TRY HARD-LIGHT — LEVEL 7  ▶', {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          color: PALETTE.cyan
        })
        .setOrigin(0.5)
        .setDepth(103);
      hlBox.on('pointerdown', () => {
        audioSynth.resume();
        audioSynth.play('ui_click');
        this.scene.start('GameScene', { levelIndex: 6 });
      });
    }

    this._refreshButtons();

    this._onKeyDown = (event) => {
      audioSynth.resume();
      if (this.coldOpenAutoAdvance && this._coldOpenSkipArmed) {
        audioSynth.play('ui_click');
        this.scene.start('GameScene', {
          levelIndex: 1,
          coldOpen: false,
          showChapterCard: true
        });
        return;
      }
      const k = event.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
        this.selectedBtn = (this.selectedBtn + this.buttons.length - 1) % this.buttons.length;
        audioSynth.playHover();
        this._refreshButtons();
      } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
        this.selectedBtn = (this.selectedBtn + 1) % this.buttons.length;
        audioSynth.playHover();
        this._refreshButtons();
      } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
        if (this.selectedBtn < 4) {
          this.selectedBtn = Math.min(this.buttons.length - 1, 4 + Math.floor((this.selectedBtn * (this.buttons.length - 4)) / 4));
        } else {
          this.selectedBtn = Math.min(3, this.selectedBtn - 4);
        }
        audioSynth.playHover();
        this._refreshButtons();
      } else if (k === 'ArrowUp' || k === 'w' || k === 'W') {
        if (this.selectedBtn >= 4) {
          this.selectedBtn = Math.min(3, this.selectedBtn - 4);
        } else {
          this.selectedBtn = Math.min(this.buttons.length - 1, 4 + Math.floor((this.selectedBtn * (this.buttons.length - 4)) / 4));
        }
        audioSynth.playHover();
        this._refreshButtons();
      } else if (k === 'Enter' || k === ' ') {
        audioSynth.play('ui_click');
        this.buttons[this.selectedBtn].def.action();
      } else if (k === 'm' || k === 'M') {
        const nextMuted = !audioSynth.muted;
        audioSynth.setMuted(nextMuted);
        this.registry.set('muted', nextMuted);
        setMutedPreference(nextMuted);
        if (!nextMuted) audioSynth.play('ui_click');
      } else if (k === 'n' || k === 'N') {
        const nextMusic = !musicEngine.musicEnabled;
        musicEngine.setMusicEnabled(nextMusic);
        this.registry.set('musicOn', nextMusic);
        setMusicEnabledPreference(nextMusic);
        audioSynth.play('ui_click');
        if (nextMusic && !audioSynth.muted) {
          musicEngine.startReplayEnsemble({
            loopSeconds: this.parsedLevel.loopSeconds,
            layerCount: this.recordings.length,
            gainScale: 1
          });
        }
      } else if (k === 'Escape') {
        audioSynth.play('ui_click');
        this.scene.start('LevelSelectScene');
      }
    };
    this.input.keyboard.on('keydown', this._onKeyDown);
  }

  _handleSaveCard() {
    const ok = downloadSagaCard({
      parsedLevel: this.parsedLevel,
      recordings: this.recordings,
      chaptersUsed: this.chaptersUsed,
      stars: this.stars,
      medals: formatMedalLabels(this.medals)
    });
    if (this.shareStatusText && this.shareStatusText.scene) {
      this.shareStatusText.setColor(ok ? PALETTE.grassTop : PALETTE.danger);
      this.shareStatusText.setText(ok ? 'DOWNLOADED SAGA CARD (.PNG)!' : 'CARD EXPORT FAILED');
    }
  }

  _handleSaveClip() {
    const canvas = this.sys?.game?.canvas;
    if (!this.clipRecorder) return;

    if (this.clipRecorder.isRecording) {
      this.clipRecorder.stop();
      this._refreshButtons();
      return;
    }

    if (!isClipRecordingSupported(canvas)) {
      if (this.shareStatusText && this.shareStatusText.scene) {
        this.shareStatusText.setColor(PALETTE.danger);
        this.shareStatusText.setText('WEBM RECORDING NOT SUPPORTED IN THIS BROWSER');
      }
      return;
    }

    const lvlNum = String(this.parsedLevel.id).padStart(2, '0');
    const loopMs = Math.min(18000, Math.max(3000, (this.parsedLevel.loopSeconds || 8) * 1000 + 800));
    this.playback.reset();
    const started = this.clipRecorder.start(canvas, {
      filename: `echo-saga-replay-lvl-${lvlNum}.webm`,
      maxDurationMs: loopMs,
      onComplete: (saved) => {
        if (!this.scene || !this.scene.isActive('ReplayScene')) return;
        this._refreshButtons();
        if (this.shareStatusText && this.shareStatusText.scene) {
          this.shareStatusText.setColor(saved ? PALETTE.grassTop : PALETTE.danger);
          this.shareStatusText.setText(saved ? 'DOWNLOADED REPLAY CLIP (.WEBM)!' : 'CLIP EXPORT FAILED');
        }
      }
    });
    this._refreshButtons();
    if (this.shareStatusText && this.shareStatusText.scene) {
      this.shareStatusText.setColor(started ? PALETTE.cyan : PALETTE.danger);
      this.shareStatusText.setText(started ? 'RECORDING REPLAY CLIP...' : 'COULD NOT START CLIP RECORDING');
    }
  }

  async _handleChallengeLink() {
    if (!this.chapterInputLogs || this.chapterInputLogs.length === 0) return;
    try {
      const code = encodeSagaCode(this.parsedLevel.id, this.chapterInputLogs);
      const base =
        typeof window !== 'undefined' && window.location
          ? `${window.location.origin}${window.location.pathname}`
          : '';
      const challengeUrl = `${base}?saga=${code}`;
      const ok = await copyToClipboard(challengeUrl);
      if (this.shareStatusText && this.shareStatusText.scene) {
        this.shareStatusText.setColor(ok ? PALETTE.cyan : PALETTE.danger);
        this.shareStatusText.setText(ok ? 'COPIED SAGA CHALLENGE LINK!' : 'CHALLENGE COPY FAILED');
      }
    } catch {
      if (this.shareStatusText && this.shareStatusText.scene) {
        this.shareStatusText.setColor(PALETTE.danger);
        this.shareStatusText.setText('COULD NOT ENCODE SAGA CODE');
      }
    }
  }

  async _handleShare() {
    const shareText = buildShareText({
      levelNumber: this.parsedLevel.id,
      levelName: this.parsedLevel.name,
      stars: this.stars,
      chaptersUsed: this.chaptersUsed,
      par: this.parsedLevel.par
    });
    const ok = await copyToClipboard(shareText);
    if (this.shareStatusText && this.shareStatusText.scene) {
      this.shareStatusText.setColor(ok ? PALETTE.grassTop : PALETTE.danger);
      this.shareStatusText.setText(ok ? 'COPIED SHARE CARD TO CLIPBOARD!' : 'COPY FAILED - TRY MANUAL');
    }
  }

  _refreshButtons() {
    for (let i = 0; i < this.buttons.length; i++) {
      const b = this.buttons[i];
      const active = i === this.selectedBtn;
      const labelText = typeof b.def.label === 'function' ? b.def.label() : b.def.label;
      b.txt.setText(labelText);
      b.box.setStrokeStyle(2, hexToInt(active ? PALETTE.orange : PALETTE.cyan), active ? 1 : 0.65);
      b.box.setFillStyle(hexToInt(active ? PALETTE.stone : PALETTE.bgMid), 0.96);
      b.txt.setColor(active ? PALETTE.orange : PALETTE.white);
    }
  }

  update(_time, delta) {
    const clampedDelta = Math.min(delta, MAX_DELTA_MS);
    if (this.parallax) {
      this.parallax.update(clampedDelta / 1000);
    }

    const displayTick = Math.max(0, this.playback.tickCount - 1);
    const activeMoment = this.directorsCut ? this.directorsCut.activeMomentAt(displayTick) : null;
    const timeScale =
      this.directorsCut && !this.playback.finished
        ? this.directorsCut.timeScaleAt(displayTick)
        : 1;

    if (this.playback.finished) {
      this.loopPauseMs += clampedDelta;
      if (this.loopPauseMs >= 1200) {
        this.loopPauseMs = 0;
        this.playback.reset();
        if (musicEngine.musicEnabled && !audioSynth.muted) {
          musicEngine.startReplayEnsemble({
            loopSeconds: this.parsedLevel.loopSeconds,
            layerCount: this.recordings.length,
            gainScale: 1
          });
        }
      }
    } else {
      this.accumulator += clampedDelta * timeScale;
      let steps = 0;
      while (this.accumulator >= TICK_MS && steps < MAX_CATCHUP_TICKS && !this.playback.finished) {
        this.playback.step();
        this.accumulator -= TICK_MS;
        steps++;
      }
    }

    const updatedTick = Math.max(0, this.playback.tickCount - 1);
    this.levelRenderer.sync(this.playback.worldState, this.playback.padDurationTicks, clampedDelta / 1000);
    this._echoSyncOpts.dtSec = (clampedDelta / 1000) * timeScale;
    this.actorSprites.syncEchoes(this.recordings, updatedTick, true, this._echoSyncOpts);
    if (this.lighting) {
      this.lighting.updatePlayback(clampedDelta / 1000, this.playback, this.recordings);
    }

    if (this.directorRing) {
      if (activeMoment && timeScale < 0.8) {
        const pulse = 1 + 0.35 * (1 - timeScale);
        this.directorRing.setPosition(activeMoment.x, activeMoment.y);
        this.directorRing.setScale(pulse);
        this.directorRing.setAlpha(0.75 * (1 - (timeScale - 0.4) * 0.8));
        this.directorRing.setVisible(true);
      } else {
        this.directorRing.setVisible(false);
      }
    }
    if (this.slowMoBadge) {
      const inSlow = timeScale < 0.78 && !this.playback.finished;
      this.slowMoBadge.setText(inSlow ? "DIRECTOR'S CUT • SLOW-MO" : "DIRECTOR'S CUT");
      this.slowMoBadge.setColor(inSlow ? PALETTE.orange : PALETTE.cyan);
    }

    const musicActive = musicEngine.musicEnabled && !audioSynth.muted;
    const relax = Math.min(1, (clampedDelta / 1000) * 12);
    for (let i = 0; i < this.layerNoteIcons.length; i++) {
      const icon = this.layerNoteIcons[i];
      const stamp = musicEngine.layerNoteStamp[i];
      if (musicActive && stamp > this._lastNoteStamps[i]) {
        this._lastNoteStamps[i] = stamp;
        icon.setScale(1.42);
      } else {
        icon.setScale(icon.scaleX + (1 - icon.scaleX) * relax);
      }
      icon.setAlpha(musicActive ? 0.95 : 0.35);
    }

    const ratio = Math.min(1, this.playback.tickCount / Math.max(1, this.playback.maxTicks));
    this.playhead.x = LANE_X + Math.round(LANE_W * ratio);
  }

  cleanup() {
    musicEngine.stopForRewind();
    if (this.clipRecorder) {
      this.clipRecorder.destroy();
      this.clipRecorder = null;
    }
    if (this.input.keyboard && this._onKeyDown) {
      this.input.keyboard.off('keydown', this._onKeyDown);
      this._onKeyDown = null;
    }
    for (const timer of this.starTimers) {
      timer.remove(false);
    }
    this.starTimers.length = 0;
    if (this.autoAdvanceTimer) {
      this.autoAdvanceTimer.remove(false);
      this.autoAdvanceTimer = null;
    }
    if (this.lighting) {
      this.lighting.destroy();
      this.lighting = null;
    }
    if (this.actorSprites) {
      this.actorSprites.destroy();
      this.actorSprites = null;
    }
    if (this.levelRenderer) {
      this.levelRenderer.destroy();
      this.levelRenderer = null;
    }
    if (this.parallax) {
      this.parallax.destroy();
      this.parallax = null;
    }
  }
}
