import Phaser from 'phaser';
import {
  TICK_MS,
  MAX_CATCHUP_TICKS,
  MAX_DELTA_MS,
  PALETTE,
  ECHO_COLORS,
  PHYSICS,
  ANIM_STATES
} from '../config.js';
import { FEATURES } from '../config/features.js';
import { LEVELS } from '../core/levels.js';
import { parseLevel } from '../core/LevelParser.js';
import { ChapterManager } from '../core/ChapterManager.js';
import { InputLog } from '../core/InputLog.js';
import { evaluateMedals } from '../core/Medals.js';
import { brightnessFor } from '../core/MusicData.js';
import { rewindDurationSeconds } from '../core/RewindMath.js';
import { LevelRenderer } from '../render/LevelRenderer.js';
import { ActorSprites } from '../render/ActorSprites.js';
import { Effects, ParallaxBackground } from '../render/Effects.js';
import { Lighting } from '../render/Lighting.js';
import { Backdrop } from '../render/Backdrop.js';
import { RewindFx } from '../render/RewindFx.js';
import { CameraDirector } from '../render/CameraDirector.js';
import { KeyGlyph } from '../render/KeyGlyph.js';
import { InputController } from '../systems/Input.js';
import { audioSynth } from '../systems/AudioSynth.js';
import { musicEngine } from '../systems/MusicEngine.js';
import { echoAudio } from '../systems/EchoAudio.js';
import { Diagnostics } from '../systems/Diagnostics.js';
import { ColdOpenDirector } from '../systems/ColdOpenDirector.js';
import { QualityGovernor, detectInitialTier } from '../systems/QualityGovernor.js';
import {
  loadSaveData,
  recordLevelClear,
  setMutedPreference,
  setMusicEnabledPreference,
  markTipShown,
  markColdOpenDone
} from '../systems/Storage.js';

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  init(data) {
    this.levelIndex = typeof data?.levelIndex === 'number' ? data.levelIndex : 0;
    this.customLevel = data?.customLevel || null;
    this.coldOpenMode = Boolean(data?.coldOpen);
    this.showChapterCard = Boolean(data?.showChapterCard);
  }

  create() {
    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);

    const rawLevel = this.customLevel || LEVELS[this.levelIndex] || LEVELS[0];
    this.parsedLevel = parseLevel(rawLevel);
    const save = loadSaveData();

    musicEngine.setMusicEnabled(save.musicOn);
    audioSynth.setSfxEnabled(save.sfxOn);

    this.chapterManager = new ChapterManager(this.parsedLevel, { readyTicks: 12 });
    if (save.reduceEffects) {
      this.chapterManager.readyTimer = Math.min(this.chapterManager.readyTimer, 6);
    }

    const isMobile =
      typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');
    const hw = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 8 : 8;
    const qualityOverride = FEATURES.quality !== undefined && FEATURES.quality !== null ? Number(FEATURES.quality) : null;
    const initialTier = detectInitialTier({
      isMobile,
      hardwareConcurrency: hw,
      qualityOverride: Number.isFinite(qualityOverride) ? qualityOverride : null
    });
    this.qualityGovernor = new QualityGovernor(initialTier, Number.isFinite(qualityOverride));

    this.parallax = FEATURES.backdrops
      ? new Backdrop(this, this.parsedLevel.act || 1, { tier: this.qualityGovernor.tier })
      : new ParallaxBackground(this);
    this.levelRenderer = new LevelRenderer(this, this.parsedLevel);
    this.actorSprites = new ActorSprites(this);
    this.effects = new Effects(this);
    this.lighting = new Lighting(this, this.parsedLevel, {
      tier: this.qualityGovernor.tier,
      enabled: FEATURES.lighting,
      highContrast: Boolean(save.highContrast)
    });
    this._syncPostFX(Boolean(save.highContrast || save.reduceEffects));
    this.rewindFx = new RewindFx(this, this.parsedLevel);
    this.cameraDirector = new CameraDirector(this);
    this.keyGlyph = new KeyGlyph(this);
    this.coldOpen = new ColdOpenDirector(
      Boolean(this.coldOpenMode && this.levelIndex === 0 && FEATURES.coldOpen)
    );
    this.inputController = new InputController(this);

    this.hudEmitter = new Phaser.Events.EventEmitter();
    this._onHudHome = () => {
      if (this.transitioning) return;
      this.transitioning = true;
      musicEngine.stopForRewind();
      if (this.scene.isActive('PauseScene')) {
        this.scene.stop('PauseScene');
      }
      if (this.scene.isActive('HudScene')) {
        this.scene.stop('HudScene');
      }
      this.scene.start('TitleScene', { showMenu: true });
    };
    this.hudEmitter.once('hud:home', this._onHudHome);
    this.scene.launch('HudScene', {
      parsedLevel: this.parsedLevel,
      maxChapters: this.chapterManager.maxChapters,
      emitter: this.hudEmitter,
      inputController: this.inputController,
      coldOpen: this.coldOpen.enabled,
      showChapterCard: this.showChapterCard
    });

    if (this.coldOpen.isZoomedPhase() && !this.effects.reduceEffects) {
      this.cameraDirector.pushIn(
        this.parsedLevel.spawn.x + PHYSICS.playerBox.w / 2,
        this.parsedLevel.spawn.y + PHYSICS.playerBox.h / 2,
        1.6,
        0
      );
    }

    this.accumulator = 0;
    this.transitioning = false;
    this.rewinding = false;
    this._rewindTapSkip = false;
    this._lastEmittedInputMode = null;
    this._audioStartedThisChapter = false;
    this.idleTicks = 0;
    this.chapterInputLogs = [];
    this.currentInputLog = new InputLog(Math.max(256, this.chapterManager.simulation.maxLoopTicks + 16));
    this.diagnostics = new Diagnostics(this, () => ({
      levelId: this.parsedLevel.id,
      name: this.parsedLevel.name,
      par: this.parsedLevel.par,
      chaptersRle:
        this.currentInputLog.length > 0
          ? [...this.chapterInputLogs, this.currentInputLog.encode()]
          : this.chapterInputLogs.slice()
    }));
    this.prevAnimState = ANIM_STATES.IDLE;
    this._landedOnEchoVisual = false;
    this._echoSyncOpts = {
      echoPlatforms: Boolean(this.parsedLevel.echoPlatforms),
      ridingEchoIndex: -1,
      landedOnEcho: false,
      dtSec: 0
    };
    this._rewindHudPayload = {
      active: false,
      progress: 0,
      tick: 0,
      maxLoopTicks: 1,
      chapterNumber: 1
    };
    this._hudSnapshot = {
      chapterNumber: 1,
      echoes: [],
      tickCount: 0,
      maxLoopTicks: 1,
      padDurationTicks: 0,
      atChapterCap: false,
      isReady: true,
      isWon: false,
      chapterRetries: 0,
      platePressed: this.chapterManager.simulation.platePressed,
      musicOn: musicEngine.musicEnabled && !audioSynth.muted
    };

    echoAudio.resetForChapter(this.chapterManager.echoes);

    this._onAnyGesture = () => {
      audioSynth.resume();
      if (
        !this._audioStartedThisChapter &&
        !this.rewinding &&
        !this.chapterManager.isReady &&
        !this.chapterManager.isDying &&
        !this.transitioning
      ) {
        this._startChapterAudio();
      }
    };
    this._onPointerTapRewind = () => {
      if (this.rewinding) {
        this._rewindTapSkip = true;
      }
    };
    this.input.on('pointerdown', this._onAnyGesture);
    this.input.on('pointerdown', this._onPointerTapRewind);
    if (this.input.keyboard) {
      this.input.keyboard.on('keydown', this._onAnyGesture);
    }

    this._onVisibilityPause = () => {
      this.accumulator = 0;
      musicEngine.pause();
      audioSynth.suspendOnHidden();
      if (this.inputController) {
        this.inputController.resetAll();
      }
      if (!this.transitioning && !this.scene.isPaused('GameScene') && !this.scene.isActive('PauseScene')) {
        this._openPauseMenu();
      }
    };

    this.game.events.on(Phaser.Core.Events.HIDDEN, this._onVisibilityPause);
    this.game.events.on(Phaser.Core.Events.BLUR, this._onVisibilityPause);

    this._onDocumentVisibility = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        this._onVisibilityPause();
      } else {
        this.accumulator = 0;
        audioSynth.resumeOnVisible();
        if (!this.scene.isPaused('GameScene') && !this.scene.isActive('PauseScene')) {
          musicEngine.resumeFromPause();
        }
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._onDocumentVisibility);
    }

    this._emitChapterStartEffects(false);
    this._syncVisuals(0);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  _computeBrightness() {
    const sim = this.chapterManager.simulation;
    const plates = sim.platePressed;
    const pads = sim.padActive;
    let satisfied = 0;
    for (let i = 0; i < plates.length; i++) satisfied += plates[i];
    for (let i = 0; i < pads.length; i++) satisfied += pads[i];
    const total = plates.length + pads.length;
    return brightnessFor({
      satisfied,
      total,
      heroX: sim.hero.x,
      spawnX: this.parsedLevel.spawn.x,
      exitX: this.parsedLevel.exit.x,
      riding: sim.ridingEchoIndex >= 0
    });
  }

  _startChapterAudio() {
    this._audioStartedThisChapter = true;
    echoAudio.resetForChapter(this.chapterManager.echoes);
    musicEngine.setBrightness(this._computeBrightness());
    musicEngine.startChapter({
      loopSeconds: this.parsedLevel.loopSeconds,
      echoCount: this.chapterManager.echoes.length
    });
  }

  _maybeShowFirstMusicTip() {
    if (
      this.parsedLevel.id !== 1 ||
      this.chapterManager.chapterNumber !== 2 ||
      !musicEngine.musicEnabled ||
      audioSynth.muted
    ) {
      return;
    }
    const save = loadSaveData();
    if (save.tips && save.tips.music) return;
    markTipShown('music');
    this.hudEmitter.emit('hud:toast', 'Every echo adds an instrument');
  }

  _openPauseMenu() {
    if (this.transitioning || this.scene.isActive('PauseScene')) return;
    this.accumulator = 0;
    musicEngine.pause();
    this.inputController.resetAll();
    this.scene.pause('GameScene');
    if (this.scene.isActive('HudScene')) {
      this.scene.pause('HudScene');
    }
    this.scene.launch('PauseScene', {
      levelIndex: this.levelIndex,
      onResume: () => {
        this.accumulator = 0;
        const save = loadSaveData();
        musicEngine.setMusicEnabled(save.musicOn);
        audioSynth.setSfxEnabled(save.sfxOn);
        if (save.musicOn && !this.rewinding && !this.chapterManager.isReady && !this.chapterManager.isDying) {
          musicEngine.resumeFromPause();
          if (!musicEngine.sessionGain) {
            this._startChapterAudio();
          }
        }
        if (this.inputController) {
          this.inputController.resetAll();
        }
      },
      onReduceEffects: (val) => {
        if (this.effects) this.effects.setReduceEffects(val);
        if (this.parallax) this.parallax.setReduceEffects(val);
        if (this.rewindFx) this.rewindFx.setReduceEffects(val);
        this._syncPostFX(Boolean(val || loadSaveData().highContrast));
      },
      onHighContrast: (val) => {
        if (this.lighting) this.lighting.setHighContrast(val);
        this._syncPostFX(Boolean(val || loadSaveData().reduceEffects));
      },
      onAudioPrefsChanged: () => {
        this._syncVisuals(0);
      }
    });
  }

  _syncPostFX(disableFx) {
    const cam = this.cameras?.main;
    if (!cam || !cam.postFX) return;
    try {
      cam.postFX.clear();
      if (
        !disableFx &&
        this.game?.renderer?.type === Phaser.WEBGL &&
        this.qualityGovernor?.tier === 2
      ) {
        cam.postFX.addBloom(0xffffff, 0.5, 0.5, 0.45, 1.0, 2);
        cam.postFX.addVignette(0.5, 0.5, 0.92, 0.14);
      }
    } catch {
      // PostFX unavailable on Canvas or unsupported WebGL contexts
    }
  }

  _emitChapterStartEffects(playSound = true) {
    const echoes = this.chapterManager.echoes;
    const spawnList = [];
    const halfW = PHYSICS.playerBox.w / 2;
    const halfH = PHYSICS.playerBox.h / 2;
    for (let i = 0; i < echoes.length; i++) {
      const p0 = echoes[i].poseAt(0);
      spawnList.push({
        x: p0.x + halfW,
        y: p0.y + halfH,
        color: ECHO_COLORS[i % ECHO_COLORS.length]
      });
    }
    this.effects.playChapterStart(spawnList);
    if (playSound) {
      audioSynth.play('chapter_start');
    }
  }

  _syncVisuals(dtSec) {
    const mgr = this.chapterManager;
    const sim = mgr.simulation;

    this.parallax.update(dtSec);
    this.levelRenderer.sync(sim.worldState, sim.padDurationTicks, dtSec);
    this.actorSprites.setHeroVisible(!mgr.isDying && !mgr.isWon && !this.rewinding);
    this.actorSprites.syncHero(sim.hero, sim.tickCount, dtSec);
    this._echoSyncOpts.echoPlatforms = Boolean(this.parsedLevel.echoPlatforms);
    this._echoSyncOpts.ridingEchoIndex = sim.ridingEchoIndex;
    this._echoSyncOpts.landedOnEcho = this._landedOnEchoVisual;
    this._echoSyncOpts.dtSec = dtSec;
    this.actorSprites.syncEchoes(mgr.echoes, sim.tickCount, true, this._echoSyncOpts);
    this._landedOnEchoVisual = false;
    if (this.lighting) {
      this.lighting.update(dtSec, mgr, !mgr.isDying && !mgr.isWon && !this.rewinding);
    }

    if (this.coldOpen.isZoomedPhase() && !this.effects.reduceEffects) {
      this.cameraDirector.followTarget(
        sim.hero.x + PHYSICS.playerBox.w / 2,
        sim.hero.y + PHYSICS.playerBox.h / 2,
        0.14
      );
    }
    this.keyGlyph.update(
      sim.hero.x + PHYSICS.playerBox.w / 2,
      sim.hero.y - 24,
      dtSec
    );

    const snap = this._hudSnapshot;
    snap.chapterNumber = mgr.chapterNumber;
    snap.echoes = mgr.echoes;
    snap.tickCount = sim.tickCount;
    snap.maxLoopTicks = sim.maxLoopTicks;
    snap.padDurationTicks = sim.padDurationTicks;
    snap.atChapterCap = mgr.atChapterCap;
    snap.isReady = mgr.isReady;
    snap.isWon = mgr.isWon;
    snap.chapterRetries = mgr.chapterRetries;
    snap.platePressed = sim.platePressed;
    snap.musicOn = musicEngine.musicEnabled && !audioSynth.muted;

    this.hudEmitter.emit('hud:update', snap);
  }

  _handleLevelWin(res) {
    if (this.transitioning) return;
    this.transitioning = true;

    const sim = this.chapterManager.simulation;
    const cx = sim.hero.x + PHYSICS.playerBox.w / 2;
    const cy = sim.hero.y + PHYSICS.playerBox.h / 2;

    const coWin = this.coldOpen.onLevelCleared(this.parsedLevel.id);
    if (this.parsedLevel.id === 1) {
      markColdOpenDone();
    }

    const medals = evaluateMedals({
      parsedLevel: this.parsedLevel,
      completedRecordings: this.chapterManager.completedRecordings,
      chaptersUsed: res.chaptersUsed,
      deathsInRun: this.chapterManager.totalDeaths,
      retriesInRun: this.chapterManager.totalRetriesOrUndos
    });

    musicEngine.stopForRewind();
    recordLevelClear(this.parsedLevel.id, res.stars, res.chaptersUsed, LEVELS.length, medals);
    audioSynth.play('exit');
    this.effects.playExit(cx, cy);

    this.winDelayTimer = this.time.delayedCall(450, () => {
      if (this.scene.isActive('HudScene')) {
        this.scene.stop('HudScene');
      }
      this.scene.start('ReplayScene', {
        levelIndex: this.levelIndex,
        parsedLevel: this.parsedLevel,
        recordings: this.chapterManager.completedRecordings,
        chapterInputLogs: this.chapterInputLogs.slice(),
        chaptersUsed: res.chaptersUsed,
        stars: res.stars,
        medals,
        coldOpenAutoAdvance: Boolean(coWin && coWin.action === 'auto_directors_cut')
      });
    });
  }

  update(_time, delta) {
    const clampedDelta = Math.min(delta, MAX_DELTA_MS);
    const meta = this.inputController.consumeMetaEdges();
    if (meta.pause) {
      audioSynth.play('ui_click');
      this._openPauseMenu();
      return;
    }
    if (meta.hint) {
      audioSynth.play('ui_click');
      this.hudEmitter.emit('hud:toggleHint');
    }
    if (meta.mute) {
      const nextMuted = !audioSynth.muted;
      audioSynth.setMuted(nextMuted);
      this.registry.set('muted', nextMuted);
      setMutedPreference(nextMuted);
      if (!nextMuted) audioSynth.play('ui_click');
      this.hudEmitter.emit('hud:toast', nextMuted ? 'SOUND: OFF' : 'SOUND: ON');
    }
    if (meta.musicToggle) {
      const nextMusic = !musicEngine.musicEnabled;
      musicEngine.setMusicEnabled(nextMusic);
      this.registry.set('musicOn', nextMusic);
      setMusicEnabledPreference(nextMusic);
      audioSynth.play('ui_click');
      if (
        nextMusic &&
        !this.rewinding &&
        !this.chapterManager.isReady &&
        !this.chapterManager.isDying &&
        !this.transitioning
      ) {
        this._startChapterAudio();
      }
      this.hudEmitter.emit('hud:toast', nextMusic ? 'MUSIC: ON' : 'MUSIC: OFF');
    }

    if (this.transitioning) {
      this.inputController.clearEdges();
      this._syncVisuals(clampedDelta / 1000);
      return;
    }

    const mgr = this.chapterManager;
    const sim = mgr.simulation;

    if (this.inputController.lastInputMode && this.inputController.lastInputMode !== this._lastEmittedInputMode) {
      this._lastEmittedInputMode = this.inputController.lastInputMode;
      this.hudEmitter.emit('hud:inputMode', this._lastEmittedInputMode);
    }

    if (this.rewinding) {
      const skipInput = this.inputController.consumeTickInput();
      const skipped =
        this._rewindTapSkip ||
        skipInput.pressed.jump ||
        skipInput.pressed.commit ||
        skipInput.held.left ||
        skipInput.held.right ||
        skipInput.held.jump;
      this._rewindTapSkip = false;
      const stepDt = skipped ? this.rewindFx.duration + 1 : clampedDelta / 1000;
      const rw = this.rewindFx.update(
        stepDt,
        this.levelRenderer,
        this.actorSprites,
        this._echoSyncOpts
      );
      this.parallax.update(clampedDelta / 1000);

      this._rewindHudPayload.active = !rw.done;
      this._rewindHudPayload.progress = rw.progress;
      this._rewindHudPayload.tick = rw.tick;
      this._rewindHudPayload.maxLoopTicks = sim.maxLoopTicks;
      this._rewindHudPayload.chapterNumber = mgr.chapterNumber;
      this.hudEmitter.emit('hud:rewind', this._rewindHudPayload);

      if (rw.done) {
        this.rewinding = false;
        this._rewindTapSkip = false;
        this.rewindFx.stop();
        this.accumulator = 0;
        this.inputController.clearEdges();
        if (this.effects.reduceEffects) {
          mgr.readyTimer = Math.min(mgr.readyTimer, 6);
        }
        echoAudio.resetForChapter(mgr.echoes);
        this._syncVisuals(0);
        this._emitChapterStartEffects(false);
        const rev = this.coldOpen.onRewindFinished();
        if (rev && rev.action === 'reveal_room') {
          if (!this.effects.reduceEffects) {
            this.cameraDirector.pullBack(900);
          } else {
            this.cameraDirector.reset();
          }
          this.hudEmitter.emit('hud:caption', 'Your past self holds the way open.');
        } else {
          this._maybeShowFirstMusicTip();
        }
      }
      return;
    }

    this.accumulator += clampedDelta;
    let steps = 0;

    while (this.accumulator >= TICK_MS && steps < MAX_CATCHUP_TICKS) {
      const inp = this.inputController.consumeTickInput();
      const prevReady = mgr.isReady;
      const heroX = sim.hero.x + PHYSICS.playerBox.w / 2;
      const heroY = sim.hero.y + PHYSICS.playerBox.h / 2;
      const footY = sim.hero.y + PHYSICS.playerBox.h;
      const prevChapterIdx = mgr.chapterNumber - 1;
      const preUndoRec =
        inp.pressed.undo && mgr.echoes.length > 0 ? mgr.echoes[mgr.echoes.length - 1] : null;

      const res = mgr.tick(inp);
      const ev = sim.lastTickEvents;

      if (res.event === 'ready_done') {
        this._startChapterAudio();
      } else if (!prevReady && res.event === 'tick') {
        this.currentInputLog.push(inp.held.left, inp.held.right, inp.held.jump);
        const simTick = Math.max(0, sim.tickCount - 1);
        echoAudio.onTick(simTick, musicEngine);
        echoAudio.syncRiding(sim, musicEngine);
        if (sim.tickCount % 6 === 0) {
          musicEngine.setBrightness(this._computeBrightness());
        }

        const coPlate = this.coldOpen.onPlateTick(sim.platePressed[0] === 1, mgr.chapterNumber);
        if (coPlate && coPlate.action === 'show_commit_hint') {
          const isTouch = this.inputController.lastInputMode === 'touch';
          this.keyGlyph.show(isTouch ? 'ECHO' : 'ENTER');
          this.hudEmitter.emit(
            'hud:caption',
            isTouch ? 'Tap ECHO to write this chapter' : 'Press ENTER to write this chapter'
          );
        }

        // Idle 4s (240 ticks) escalation: pulse the relevant unpressed plate/pad or exit
        const activeMove = inp.held.left || inp.held.right || inp.held.jump || inp.pressed.jump;
        if (activeMove || sim.platePressed[0] === 1) {
          this.idleTicks = 0;
        } else {
          this.idleTicks++;
          if (this.idleTicks === 240) {
            const p0 = this.parsedLevel.plates[0];
            const pad0 = this.parsedLevel.pads[0];
            if (p0 && sim.platePressed[0] === 0) {
              this.effects.playPlateSparkle(p0.tiles[0].col * 40 + 20, p0.tiles[0].row * 40 + 30);
            } else if (pad0 && sim.padActive[0] === 0) {
              this.effects.playPlateSparkle(pad0.tiles[0].col * 40 + 20, pad0.tiles[0].row * 40 + 30);
            } else {
              this.effects.playPlateSparkle(this.parsedLevel.exit.x + 20, this.parsedLevel.exit.y + 20);
            }
          }
        }

        if (ev.jumped) {
          this.actorSprites.triggerSquash(0.8, 1.25);
          this.effects.playDust(heroX, footY, 4);
          audioSynth.play('jump');
        } else if (sim.bouncedOnEcho) {
          this.actorSprites.triggerSquash(0.76, 1.32);
          this.effects.playEchoLandBurst(heroX, footY, '#ff5edb');
          audioSynth.playEchoLand();
        } else if (sim.landedOnEcho) {
          const rideColor = ECHO_COLORS[sim.ridingEchoIndex % ECHO_COLORS.length];
          const landX = sim.hero.x + PHYSICS.playerBox.w / 2;
          const landY = sim.hero.y + PHYSICS.playerBox.h;
          this._landedOnEchoVisual = true;
          this.actorSprites.triggerSquash(1.18, 0.82);
          this.effects.playEchoLandBurst(landX, landY, rideColor);
          audioSynth.playEchoLand();
        } else if (ev.landed) {
          this.actorSprites.triggerSquash(1.22, 0.78);
          this.effects.playDust(heroX, footY, 6);
          audioSynth.play('land');
        } else if (
          this.prevAnimState === ANIM_STATES.IDLE &&
          sim.hero.animState === ANIM_STATES.RUN &&
          sim.hero.grounded
        ) {
          this.effects.playDust(heroX, footY, 3);
        }

        if (this.parsedLevel.echoPlatforms && sim.ridingEchoIndex >= 0 && sim.tickCount % 6 === 0) {
          const rideColor = ECHO_COLORS[sim.ridingEchoIndex % ECHO_COLORS.length];
          this.effects.playEchoSpark(
            sim.hero.x + PHYSICS.playerBox.w / 2,
            sim.hero.y + PHYSICS.playerBox.h,
            rideColor
          );
        }

        if (ev.platesTurnedOn) {
          audioSynth.play('plate_on');
          for (let i = 0; i < this.parsedLevel.plates.length; i++) {
            if (sim.platePressed[i] === 1) {
              const t = this.parsedLevel.plates[i].tiles[0];
              this.effects.playPlateSparkle(t.col * 40 + 20, t.row * 40 + 30);
            }
          }
        } else if (ev.platesTurnedOff) {
          audioSynth.play('plate_off');
        }

        if (ev.padsFired) {
          audioSynth.play('pad_fire');
          for (let i = 0; i < this.parsedLevel.pads.length; i++) {
            if (sim.padActive[i] === 1) {
              const t = this.parsedLevel.pads[i].tiles[0];
              this.effects.playPlateSparkle(t.col * 40 + 20, t.row * 40 + 30);
            }
          }
        }

        if (ev.doorsOpened) {
          audioSynth.play('door_open');
        } else if (ev.doorsClosed) {
          audioSynth.play('door_close');
        }
      }

      this.prevAnimState = sim.hero.animState;

      if (res.event === 'died') {
        this.currentInputLog.clear();
        musicEngine.stopForRewind();
        audioSynth.play('death');
        this.effects.playDeath(heroX, heroY);
      } else if (res.event === 'committed' || res.event === 'auto_committed') {
        this.keyGlyph.hide();
        this.coldOpen.onCommitStarted();
        this.chapterInputLogs.push(this.currentInputLog.encode());
        this.currentInputLog.clear();
        const spawnX = this.parsedLevel.spawn.x + PHYSICS.playerBox.w / 2;
        const spawnY = this.parsedLevel.spawn.y + PHYSICS.playerBox.h / 2;
        const echoColor = ECHO_COLORS[prevChapterIdx % ECHO_COLORS.length];
        audioSynth.play('commit');
        this.effects.playCommit(heroX, heroY, spawnX, spawnY, echoColor);

        const scrubbedRecording = mgr.echoes[mgr.echoes.length - 1];
        const earlierEchoes = mgr.echoes.slice(0, mgr.echoes.length - 1);
        const rwDur = rewindDurationSeconds(this.effects.reduceEffects);
        musicEngine.stopForRewind();
        audioSynth.playRewind(rwDur);

        this._audioStartedThisChapter = false;
        this.rewinding = true;
        this._rewindTapSkip = false;
        this.actorSprites.setHeroVisible(false);
        this.rewindFx.start({
          earlierEchoes,
          scrubbedRecording,
          chapterColorHex: echoColor,
          durationSec: rwDur,
          isUndo: false
        });
        this.inputController.clearEdges();
        this.accumulator = 0;
        break;
      } else if (res.event === 'undo') {
        if (this.chapterInputLogs.length > 0) {
          this.chapterInputLogs.pop();
        }
        this.currentInputLog.clear();
        this._audioStartedThisChapter = false;
        musicEngine.stopForRewind();
        if (preUndoRec && preUndoRec.length > 1) {
          const echoColor = ECHO_COLORS[mgr.echoes.length % ECHO_COLORS.length];
          audioSynth.playRewind(0.25);
          this.rewinding = true;
          this._rewindTapSkip = false;
          this.actorSprites.setHeroVisible(false);
          this.rewindFx.start({
            earlierEchoes: mgr.echoes,
            scrubbedRecording: preUndoRec,
            chapterColorHex: echoColor,
            durationSec: 0.25,
            isUndo: true
          });
          this.inputController.clearEdges();
          this.accumulator = 0;
          break;
        }
        echoAudio.resetForChapter(mgr.echoes);
        this._emitChapterStartEffects(true);
      } else if (res.event === 'restart_level') {
        this.chapterInputLogs.length = 0;
        this.currentInputLog.clear();
        this._audioStartedThisChapter = false;
        musicEngine.stopForRewind();
        echoAudio.resetForChapter(mgr.echoes);
        this._emitChapterStartEffects(true);
        this.hudEmitter.emit('hud:intro');
      } else if (
        res.event === 'death_respawn' ||
        res.event === 'retry' ||
        res.event === 'cap_timeout_retry'
      ) {
        this.currentInputLog.clear();
        this._audioStartedThisChapter = false;
        musicEngine.stopForRewind();
        echoAudio.resetForChapter(mgr.echoes);
        this._emitChapterStartEffects(true);
      } else if (res.event === 'won') {
        this.currentInputLog.push(inp.held.left, inp.held.right, inp.held.jump);
        this.chapterInputLogs.push(this.currentInputLog.encode());
        this.currentInputLog.clear();
        this._handleLevelWin(res);
        break;
      }

      this.accumulator -= TICK_MS;
      steps++;
    }

    if (this.qualityGovernor && this.qualityGovernor.recordFrame(delta)) {
      const newTier = this.qualityGovernor.tier;
      if (this.lighting) this.lighting.setTier(newTier);
      if (this.parallax && typeof this.parallax.setTier === 'function') {
        this.parallax.setTier(newTier);
      }
      const save = loadSaveData();
      this._syncPostFX(Boolean(save.highContrast || save.reduceEffects));
    }

    if (!this.rewinding) {
      this._syncVisuals(clampedDelta / 1000);
    }
    if (this.diagnostics) {
      this.diagnostics.update(mgr, this.qualityGovernor ? this.qualityGovernor.tier : 2);
    }
  }

  cleanup() {
    musicEngine.stopForRewind();
    this.game.events.off(Phaser.Core.Events.HIDDEN, this._onVisibilityPause);
    this.game.events.off(Phaser.Core.Events.BLUR, this._onVisibilityPause);
    if (typeof document !== 'undefined' && this._onDocumentVisibility) {
      document.removeEventListener('visibilitychange', this._onDocumentVisibility);
      this._onDocumentVisibility = null;
    }
    this.input.off('pointerdown', this._onAnyGesture);
    if (this._onPointerTapRewind) {
      this.input.off('pointerdown', this._onPointerTapRewind);
      this._onPointerTapRewind = null;
    }
    if (this.input.keyboard && this._onAnyGesture) {
      this.input.keyboard.off('keydown', this._onAnyGesture);
    }
    if (this.winDelayTimer) {
      this.winDelayTimer.remove(false);
      this.winDelayTimer = null;
    }
    if (this.scene.isActive('PauseScene')) {
      this.scene.stop('PauseScene');
    }
    if (this.scene.isActive('HudScene')) {
      this.scene.stop('HudScene');
    }
    if (this.hudEmitter) {
      if (this._onHudHome) {
        this.hudEmitter.off('hud:home', this._onHudHome);
        this._onHudHome = null;
      }
      this.hudEmitter.removeAllListeners();
      this.hudEmitter = null;
    }
    if (this.inputController) {
      this.inputController.destroy();
      this.inputController = null;
    }
    if (this.diagnostics) {
      this.diagnostics.destroy();
      this.diagnostics = null;
    }
    if (this.keyGlyph) {
      this.keyGlyph.destroy();
      this.keyGlyph = null;
    }
    if (this.rewindFx) {
      this.rewindFx.destroy();
      this.rewindFx = null;
    }
    if (this.lighting) {
      this.lighting.destroy();
      this.lighting = null;
    }
    if (this.effects) {
      this.effects.destroy();
      this.effects = null;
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
