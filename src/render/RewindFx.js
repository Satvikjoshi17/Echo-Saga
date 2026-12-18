import Phaser from 'phaser';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  PHYSICS,
  ANIM_STATES,
  PALETTE
} from '../config.js';
import { rewindFrameIndex } from '../core/RewindMath.js';
import { Playback } from '../core/Playback.js';

const RUN_FRAMES = ['run_0', 'run_1', 'run_2', 'run_3'];
const TRAIL_COUNT = 7; // 1 front sprite + 6 afterimages
const TRAIL_ALPHAS = [0.9, 0.5, 0.42, 0.34, 0.26, 0.18, 0.1];

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

function frameSuffixForPose(animState, tickCount) {
  if (animState === ANIM_STATES.RISE) return 'rise';
  if (animState === ANIM_STATES.FALL) return 'fall';
  if (animState === ANIM_STATES.RUN) {
    return RUN_FRAMES[Math.floor(tickCount / 6) % RUN_FRAMES.length];
  }
  return tickCount % 160 >= 152 ? 'idle_1' : 'idle_0';
}

/**
 * Pure presentation-layer Time-Rewind Signature transition between chapters.
 * Scrubs the recorded chapter backwards with pooled afterimages, chromatic split,
 * scanline wipe, Hard-Light crown continuity, and read-only Playback world sync.
 */
export class RewindFx {
  constructor(scene, parsedLevel) {
    this.scene = scene;
    this.parsedLevel = parsedLevel;
    this.reduceEffects = Boolean(scene.registry.get('reduceEffects'));

    this.active = false;
    this.isUndo = false;
    this.duration = 0.6;
    this.elapsed = 0;
    this.scrubbedRecording = null;
    this.earlierEchoes = [];
    this.playback = null;
    this.lastSeekTick = -1;
    this._poseScratch = { x: 0, y: 0, facing: 1, animState: 0 };

    // Reusable pool of 7 sprites (0 = front, 1..6 = afterimage trail)
    this.trailPool = [];
    for (let i = 0; i < TRAIL_COUNT; i++) {
      const sp = scene.add
        .sprite(0, 0, 'echo_idle_0')
        .setOrigin(0.5, 1)
        .setDepth(74 - i * 0.05)
        .setAlpha(TRAIL_ALPHAS[i])
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false);
      this.trailPool.push(sp);
    }

    // Chromatic split without shaders (+3px magenta / -3px cyan)
    this.splitLeft = scene.add
      .sprite(0, 0, 'echo_idle_0')
      .setOrigin(0.5, 1)
      .setDepth(74.2)
      .setTint(hexToInt(PALETTE.cyan))
      .setAlpha(0.45)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);

    this.splitRight = scene.add
      .sprite(0, 0, 'echo_idle_0')
      .setOrigin(0.5, 1)
      .setDepth(74.2)
      .setTint(0xff5edb)
      .setAlpha(0.45)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);

    // Hard-Light crown under the scrubbing hero's feet when echoPlatforms is active
    this.crownSprite = scene.add
      .image(0, 0, 'echo_crown')
      .setOrigin(0.5, 0.5)
      .setDepth(74.5)
      .setAlpha(0.95)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);

    // Reusable Graphics object for the scanline wipe
    this.scanGfx = scene.add.graphics().setDepth(92).setVisible(false);
  }

  setReduceEffects(val) {
    this.reduceEffects = Boolean(val);
  }

  start({ earlierEchoes = [], scrubbedRecording, chapterColorHex, durationSec = 0.6, isUndo = false }) {
    this.earlierEchoes = earlierEchoes.slice();
    this.scrubbedRecording = scrubbedRecording;
    this.duration = Math.max(0.05, durationSec);
    this.elapsed = 0;
    this.active = true;
    this.isUndo = Boolean(isUndo);
    this.lastSeekTick = -1;

    const colorInt = hexToInt(chapterColorHex || PALETTE.cyan);
    for (let i = 0; i < this.trailPool.length; i++) {
      this.trailPool[i].setTint(colorInt);
    }
    this.crownSprite.setTint(colorInt);

    // Read-only Playback instance for re-evaluating plates/pads/doors during scrub
    const playbackRecordings = this.earlierEchoes.slice();
    if (this.scrubbedRecording) {
      playbackRecordings.push(this.scrubbedRecording);
    }
    this.playback = new Playback(this.parsedLevel, playbackRecordings);
  }

  update(dtSec, levelRenderer, actorSprites, echoSyncOpts) {
    if (!this.active || !this.scrubbedRecording) {
      return { done: true, progress: 1, tick: 0 };
    }

    this.elapsed += Math.max(0, dtSec);
    const p = Math.min(1, this.elapsed / this.duration);
    const len = this.scrubbedRecording.length;
    const idx = rewindFrameIndex(len, p);

    if (this.playback && this.lastSeekTick !== idx) {
      this.playback.seek(idx);
      this.lastSeekTick = idx;
    }

    if (levelRenderer && this.playback) {
      levelRenderer.sync(this.playback.worldState, this.playback.padDurationTicks, dtSec);
    }
    if (actorSprites) {
      if (echoSyncOpts) {
        echoSyncOpts.ridingEchoIndex = -1;
        echoSyncOpts.landedOnEcho = false;
        echoSyncOpts.dtSec = dtSec;
      }
      actorSprites.syncEchoes(this.earlierEchoes, idx, true, echoSyncOpts);
    }

    const halfW = PHYSICS.playerBox.w / 2;
    const h = PHYSICS.playerBox.h;
    const frontPose = this.scrubbedRecording.poseAt(idx, this._poseScratch);
    const frontKey = `echo_${frameSuffixForPose(frontPose.animState, idx)}`;
    const frontX = frontPose.x + halfW;
    const frontY = frontPose.y + h + 1;

    const front = this.trailPool[0];
    if (front.texture.key !== frontKey) {
      front.setTexture(frontKey);
    }
    front.setPosition(frontX, frontY);
    front.setFlipX(frontPose.facing < 0);
    front.setAlpha(TRAIL_ALPHAS[0]);
    front.setVisible(true);

    if (!this.reduceEffects) {
      if (this.splitLeft.texture.key !== frontKey) this.splitLeft.setTexture(frontKey);
      if (this.splitRight.texture.key !== frontKey) this.splitRight.setTexture(frontKey);
      this.splitLeft.setPosition(frontX - 3, frontY).setFlipX(frontPose.facing < 0).setVisible(true);
      this.splitRight.setPosition(frontX + 3, frontY).setFlipX(frontPose.facing < 0).setVisible(true);
    } else {
      this.splitLeft.setVisible(false);
      this.splitRight.setVisible(false);
    }

    if (this.parsedLevel.echoPlatforms) {
      this.crownSprite.setPosition(frontX, frontPose.y + h).setVisible(true);
    } else {
      this.crownSprite.setVisible(false);
    }

    const stride = Math.max(1, Math.floor(len / 36));
    for (let j = 1; j < TRAIL_COUNT; j++) {
      const sampleTick = Math.min(Math.max(0, len - 1), idx + j * stride);
      const sp = this.trailPool[j];
      const pose = this.scrubbedRecording.poseAt(sampleTick, this._poseScratch);
      const key = `echo_${frameSuffixForPose(pose.animState, sampleTick)}`;
      if (sp.texture.key !== key) {
        sp.setTexture(key);
      }
      sp.setPosition(pose.x + halfW, pose.y + h + 1);
      sp.setFlipX(pose.facing < 0);
      sp.setAlpha(TRAIL_ALPHAS[j]);
      sp.setVisible(len > 1);
    }

    // Scanline wipe sweeps top -> bottom once across the transition
    const g = this.scanGfx;
    g.clear();
    const bandY = p * CANVAS_HEIGHT - 12;
    const cyanInt = hexToInt(PALETTE.cyan);
    g.fillStyle(cyanInt, 0.15);
    g.fillRect(0, bandY, CANVAS_WIDTH, 24);
    g.fillStyle(cyanInt, 0.35);
    g.fillRect(0, bandY - 6, CANVAS_WIDTH, 1);
    g.fillStyle(hexToInt(PALETTE.white), 0.25);
    g.fillRect(0, bandY - 14, CANVAS_WIDTH, 1);
    g.fillStyle(cyanInt, 0.15);
    g.fillRect(0, bandY - 24, CANVAS_WIDTH, 1);
    g.setVisible(true);

    return { done: p >= 1, progress: p, tick: idx };
  }

  stop() {
    this.active = false;
    this.playback = null;
    this.scrubbedRecording = null;
    for (let i = 0; i < this.trailPool.length; i++) {
      this.trailPool[i].setVisible(false);
    }
    this.splitLeft.setVisible(false);
    this.splitRight.setVisible(false);
    this.crownSprite.setVisible(false);
    this.scanGfx.clear().setVisible(false);
  }

  destroy() {
    this.stop();
    for (let i = 0; i < this.trailPool.length; i++) {
      this.trailPool[i].destroy();
    }
    this.trailPool.length = 0;
    this.splitLeft.destroy();
    this.splitRight.destroy();
    this.crownSprite.destroy();
    this.scanGfx.destroy();
  }
}
