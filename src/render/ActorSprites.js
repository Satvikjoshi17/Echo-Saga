import Phaser from 'phaser';
import {
  PHYSICS,
  RULES,
  ANIM_STATES,
  ECHO_COLORS,
  FONT_FAMILY,
  PALETTE
} from '../config.js';

const RUN_FRAMES = ['run_0', 'run_1', 'run_2', 'run_3'];
const TRAIL_OFFSETS = [3, 6, 9];
const TRAIL_ALPHAS = [0.28, 0.18, 0.09];

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

function frameSuffixForPose(animState, tickCount) {
  if (animState === ANIM_STATES.RISE) return 'rise';
  if (animState === ANIM_STATES.FALL) return 'fall';
  if (animState === ANIM_STATES.RUN) {
    return RUN_FRAMES[Math.floor(tickCount / 6) % RUN_FRAMES.length];
  }
  // Idle with subtle periodic blink
  return tickCount % 160 >= 152 ? 'idle_1' : 'idle_0';
}

/**
 * Manages the live hero sprite and pooled echo sprites with trails and number badges.
 */
export class ActorSprites {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.showHero = options.showHero !== false;
    this.heroScaleX = 1;
    this.heroScaleY = 1;

    this.heroSprite = this.scene.add
      .sprite(0, 0, 'hero_idle_0')
      .setOrigin(0.5, 1)
      .setDepth(70)
      .setVisible(this.showHero);

    this._poseScratch = { x: 0, y: 0, facing: 1, animState: 0 };
    this.echoSlots = [];

    for (let i = 0; i < RULES.maxChaptersHardCap; i++) {
      const colorHex = ECHO_COLORS[i % ECHO_COLORS.length];
      const colorInt = hexToInt(colorHex);
      const baseDepth = 50 + i * 2;

      const trails = [];
      for (let t = 0; t < TRAIL_OFFSETS.length; t++) {
        const tr = this.scene.add
          .sprite(0, 0, 'echo_idle_0')
          .setOrigin(0.5, 1)
          .setDepth(baseDepth - 0.5)
          .setTint(colorInt)
          .setAlpha(TRAIL_ALPHAS[t])
          .setBlendMode(Phaser.BlendModes.ADD)
          .setVisible(false);
        trails.push(tr);
      }

      const sprite = this.scene.add
        .sprite(0, 0, 'echo_idle_0')
        .setOrigin(0.5, 1)
        .setDepth(baseDepth)
        .setTint(colorInt)
        .setAlpha(0.6)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false);

      const badge = this.scene.add
        .text(0, 0, String(i + 1), {
          fontFamily: FONT_FAMILY,
          fontSize: '9px',
          color: colorHex,
          stroke: PALETTE.bgDeep,
          strokeThickness: 3
        })
        .setOrigin(0.5, 1)
        .setDepth(baseDepth + 0.5)
        .setVisible(false);

      const crown = this.scene.add
        .image(0, 0, 'echo_crown')
        .setOrigin(0.5, 0.5)
        .setDepth(baseDepth + 0.4)
        .setTint(colorInt)
        .setAlpha(0.92)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false);

      this.echoSlots.push({ sprite, trails, badge, crown, colorInt, cushionY: 0 });
    }
  }

  triggerSquash(scaleX, scaleY) {
    this.heroScaleX = scaleX;
    this.heroScaleY = scaleY;
  }

  setHeroVisible(visible) {
    this.showHero = visible;
    this.heroSprite.setVisible(visible);
  }

  syncHero(hero, tickCount, dtSec) {
    if (!this.showHero) return;

    const halfW = PHYSICS.playerBox.w / 2;
    const h = PHYSICS.playerBox.h;
    const suffix = frameSuffixForPose(hero.animState, tickCount);
    const key = `hero_${suffix}`;
    if (this.heroSprite.texture.key !== key) {
      this.heroSprite.setTexture(key);
    }

    // Smoothly relax squash/stretch toward (1, 1)
    const relax = Math.min(1, dtSec * 14);
    this.heroScaleX += (1 - this.heroScaleX) * relax;
    this.heroScaleY += (1 - this.heroScaleY) * relax;

    this.heroSprite.setPosition(hero.x + halfW, hero.y + h);
    this.heroSprite.setFlipX(hero.facing < 0);
    this.heroSprite.setScale(this.heroScaleX, this.heroScaleY);
  }

  syncEchoes(recordings, tickCount, showTrails = true, options) {
    const halfW = PHYSICS.playerBox.w / 2;
    const h = PHYSICS.playerBox.h;
    const count = Math.min(recordings.length, this.echoSlots.length);
    const echoPlatforms = Boolean(options && options.echoPlatforms);
    const ridingEchoIndex =
      options && typeof options.ridingEchoIndex === 'number' ? options.ridingEchoIndex : -1;
    const landedOnEcho = Boolean(options && options.landedOnEcho);
    const dtSec = options && typeof options.dtSec === 'number' ? options.dtSec : 0;
    const whiteInt = hexToInt(PALETTE.white);

    for (let i = 0; i < this.echoSlots.length; i++) {
      const slot = this.echoSlots[i];
      if (i >= count) {
        slot.sprite.setVisible(false);
        slot.badge.setVisible(false);
        slot.crown.setVisible(false);
        slot.cushionY = 0;
        for (let t = 0; t < slot.trails.length; t++) {
          slot.trails[t].setVisible(false);
        }
        continue;
      }

      const rec = recordings[i];
      const pose = rec.poseAt(tickCount, this._poseScratch);
      const suffix = frameSuffixForPose(pose.animState, tickCount);
      const key = `echo_${suffix}`;
      if (slot.sprite.texture.key !== key) {
        slot.sprite.setTexture(key);
      }

      if (landedOnEcho && ridingEchoIndex === i) {
        slot.cushionY = 2.2;
      } else if (slot.cushionY > 0.02) {
        slot.cushionY += (0 - slot.cushionY) * Math.min(1, dtSec * 18);
      } else {
        slot.cushionY = 0;
      }

      const isRidden = echoPlatforms && ridingEchoIndex === i;

      // 1px expanded echo texture sits cleanly centered horizontally and 1px lower vertically
      slot.sprite.setPosition(pose.x + halfW, pose.y + h + 1 + slot.cushionY);
      slot.sprite.setFlipX(pose.facing < 0);
      slot.sprite.setAlpha(isRidden ? 0.78 : 0.6);
      slot.sprite.setVisible(true);

      if (echoPlatforms) {
        slot.crown.setPosition(pose.x + halfW, pose.y + slot.cushionY);
        slot.crown.setTint(isRidden ? whiteInt : slot.colorInt);
        slot.crown.setAlpha(isRidden ? 1 : 0.9);
        slot.crown.setScale(isRidden ? 1.08 : 1, isRidden ? 1.25 : 1);
        slot.crown.setVisible(true);
        slot.badge.setPosition(pose.x + halfW, pose.y - 5 + slot.cushionY);
      } else {
        slot.crown.setVisible(false);
        slot.badge.setPosition(pose.x + halfW, pose.y - 3);
      }
      slot.badge.setVisible(true);

      for (let t = 0; t < TRAIL_OFFSETS.length; t++) {
        const trailSprite = slot.trails[t];
        const sampleTick = tickCount - TRAIL_OFFSETS[t];
        if (!showTrails || sampleTick < 0) {
          trailSprite.setVisible(false);
          continue;
        }
        const tPose = rec.poseAt(sampleTick, this._poseScratch);
        const tKey = `echo_${frameSuffixForPose(tPose.animState, sampleTick)}`;
        if (trailSprite.texture.key !== tKey) {
          trailSprite.setTexture(tKey);
        }
        trailSprite.setPosition(tPose.x + halfW, tPose.y + h + 1);
        trailSprite.setFlipX(tPose.facing < 0);
        trailSprite.setVisible(true);
      }
    }
  }

  destroy() {
    this.heroSprite.destroy();
    for (let i = 0; i < this.echoSlots.length; i++) {
      const slot = this.echoSlots[i];
      slot.sprite.destroy();
      slot.badge.destroy();
      slot.crown.destroy();
      for (let t = 0; t < slot.trails.length; t++) {
        slot.trails[t].destroy();
      }
    }
    this.echoSlots.length = 0;
  }
}
