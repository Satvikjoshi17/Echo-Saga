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
import { LEVELS } from '../core/levels.js';
import { parseLevel } from '../core/LevelParser.js';
import { ChapterManager } from '../core/ChapterManager.js';
import { LevelRenderer } from '../render/LevelRenderer.js';
import { ActorSprites } from '../render/ActorSprites.js';
import { Effects, ParallaxBackground } from '../render/Effects.js';
import { InputController } from '../systems/Input.js';
import { audioSynth } from '../systems/AudioSynth.js';
import { recordLevelClear, setMutedPreference } from '../systems/Storage.js';

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  init(data) {
    this.levelIndex = typeof data?.levelIndex === 'number' ? data.levelIndex : 0;
  }

  create() {
    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);

    const rawLevel = LEVELS[this.levelIndex] || LEVELS[0];
    this.parsedLevel = parseLevel(rawLevel);
    this.chapterManager = new ChapterManager(this.parsedLevel);

    this.parallax = new ParallaxBackground(this);
    this.levelRenderer = new LevelRenderer(this, this.parsedLevel);
    this.actorSprites = new ActorSprites(this);
    this.effects = new Effects(this);
    this.inputController = new InputController(this);

    this.hudEmitter = new Phaser.Events.EventEmitter();
    this.scene.launch('HudScene', {
      parsedLevel: this.parsedLevel,
      maxChapters: this.chapterManager.maxChapters,
      emitter: this.hudEmitter,
      inputController: this.inputController
    });

    this.accumulator = 0;
    this.transitioning = false;
    this.prevAnimState = ANIM_STATES.IDLE;
    this._landedOnEchoVisual = false;
    this._echoSyncOpts = {
      echoPlatforms: Boolean(this.parsedLevel.echoPlatforms),
      ridingEchoIndex: -1,
      landedOnEcho: false,
      dtSec: 0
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
      platePressed: this.chapterManager.simulation.platePressed
    };

    this._onAnyGesture = () => audioSynth.resume();
    this.input.on('pointerdown', this._onAnyGesture);
    if (this.input.keyboard) {
      this.input.keyboard.on('keydown', this._onAnyGesture);
    }

    this._onVisibilityPause = () => {
      this.accumulator = 0;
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
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._onDocumentVisibility);
    }

    this._emitChapterStartEffects(false);
    this._syncVisuals(0);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  _openPauseMenu() {
    if (this.transitioning || this.scene.isActive('PauseScene')) return;
    this.accumulator = 0;
    this.inputController.resetAll();
    this.scene.pause('GameScene');
    if (this.scene.isActive('HudScene')) {
      this.scene.pause('HudScene');
    }
    this.scene.launch('PauseScene', {
      levelIndex: this.levelIndex,
      onResume: () => {
        this.accumulator = 0;
        if (this.inputController) {
          this.inputController.resetAll();
        }
      },
      onReduceEffects: (val) => {
        if (this.effects) this.effects.setReduceEffects(val);
        if (this.parallax) this.parallax.setReduceEffects(val);
      }
    });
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
    this.actorSprites.setHeroVisible(!mgr.isDying && !mgr.isWon);
    this.actorSprites.syncHero(sim.hero, sim.tickCount, dtSec);
    this._echoSyncOpts.echoPlatforms = Boolean(this.parsedLevel.echoPlatforms);
    this._echoSyncOpts.ridingEchoIndex = sim.ridingEchoIndex;
    this._echoSyncOpts.landedOnEcho = this._landedOnEchoVisual;
    this._echoSyncOpts.dtSec = dtSec;
    this.actorSprites.syncEchoes(mgr.echoes, sim.tickCount, true, this._echoSyncOpts);
    this._landedOnEchoVisual = false;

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

    this.hudEmitter.emit('hud:update', snap);
  }

  _handleLevelWin(res) {
    if (this.transitioning) return;
    this.transitioning = true;

    const sim = this.chapterManager.simulation;
    const cx = sim.hero.x + PHYSICS.playerBox.w / 2;
    const cy = sim.hero.y + PHYSICS.playerBox.h / 2;

    recordLevelClear(this.parsedLevel.id, res.stars, res.chaptersUsed, LEVELS.length);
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
        chaptersUsed: res.chaptersUsed,
        stars: res.stars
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

    if (this.transitioning) {
      this.inputController.clearEdges();
      this._syncVisuals(clampedDelta / 1000);
      return;
    }

    this.accumulator += clampedDelta;
    const mgr = this.chapterManager;
    const sim = mgr.simulation;
    let steps = 0;

    while (this.accumulator >= TICK_MS && steps < MAX_CATCHUP_TICKS) {
      const inp = this.inputController.consumeTickInput();
      const prevReady = mgr.isReady;
      const heroX = sim.hero.x + PHYSICS.playerBox.w / 2;
      const heroY = sim.hero.y + PHYSICS.playerBox.h / 2;
      const footY = sim.hero.y + PHYSICS.playerBox.h;
      const prevChapterIdx = mgr.chapterNumber - 1;

      const res = mgr.tick(inp);
      const ev = sim.lastTickEvents;

      if (!prevReady && res.event === 'tick') {
        if (ev.jumped) {
          this.actorSprites.triggerSquash(0.8, 1.25);
          this.effects.playDust(heroX, footY, 4);
          audioSynth.play('jump');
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
        audioSynth.play('death');
        this.effects.playDeath(heroX, heroY);
      } else if (res.event === 'committed' || res.event === 'auto_committed') {
        const spawnX = this.parsedLevel.spawn.x + PHYSICS.playerBox.w / 2;
        const spawnY = this.parsedLevel.spawn.y + PHYSICS.playerBox.h / 2;
        audioSynth.play('commit');
        this.effects.playCommit(
          heroX,
          heroY,
          spawnX,
          spawnY,
          ECHO_COLORS[prevChapterIdx % ECHO_COLORS.length]
        );
        this._emitChapterStartEffects(false);
      } else if (res.event === 'restart_level') {
        this._emitChapterStartEffects(true);
        this.hudEmitter.emit('hud:intro');
      } else if (
        res.event === 'death_respawn' ||
        res.event === 'retry' ||
        res.event === 'undo'
      ) {
        this._emitChapterStartEffects(true);
      } else if (res.event === 'won') {
        this._handleLevelWin(res);
        break;
      }

      this.accumulator -= TICK_MS;
      steps++;
    }

    this._syncVisuals(clampedDelta / 1000);
  }

  cleanup() {
    this.game.events.off(Phaser.Core.Events.HIDDEN, this._onVisibilityPause);
    this.game.events.off(Phaser.Core.Events.BLUR, this._onVisibilityPause);
    if (typeof document !== 'undefined' && this._onDocumentVisibility) {
      document.removeEventListener('visibilitychange', this._onDocumentVisibility);
      this._onDocumentVisibility = null;
    }
    this.input.off('pointerdown', this._onAnyGesture);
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
      this.hudEmitter.removeAllListeners();
      this.hudEmitter = null;
    }
    if (this.inputController) {
      this.inputController.destroy();
      this.inputController = null;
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
