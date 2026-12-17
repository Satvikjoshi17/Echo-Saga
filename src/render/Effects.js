import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE } from '../config.js';

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

/**
 * 3-layer fixed-camera parallax night sky (twinkling stars, drifting clouds, distant castle).
 */
export class ParallaxBackground {
  constructor(scene) {
    this.scene = scene;
    this.reduceEffects = Boolean(scene.registry.get('reduceEffects'));
    this.twinkleTime = 0;

    this.stars = scene.add
      .tileSprite(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT, 'bg_stars_layer')
      .setOrigin(0, 0)
      .setDepth(-30);

    this.clouds = scene.add
      .tileSprite(0, 68, CANVAS_WIDTH, 260, 'bg_clouds_layer')
      .setOrigin(0, 0)
      .setAlpha(0.45)
      .setDepth(-20);

    this.castle = scene.add
      .tileSprite(0, CANVAS_HEIGHT - 280, CANVAS_WIDTH, 240, 'bg_castle_layer')
      .setOrigin(0, 0)
      .setAlpha(0.78)
      .setDepth(-10);
  }

  setReduceEffects(value) {
    this.reduceEffects = Boolean(value);
    if (this.reduceEffects) {
      this.stars.setAlpha(0.85);
    }
  }

  update(dtSec) {
    if (this.reduceEffects) return;
    this.twinkleTime += dtSec;
    this.stars.tilePositionX += dtSec * 1.5;
    this.stars.setAlpha(0.82 + 0.16 * Math.sin(this.twinkleTime * 2.1));
    this.clouds.tilePositionX += dtSec * 9;
    this.castle.tilePositionX += dtSec * 3;
  }

  destroy() {
    this.stars.destroy();
    this.clouds.destroy();
    this.castle.destroy();
  }
}

/**
 * Handles procedural particles, screen flashes, camera shakes, wipes, and zoom effects.
 */
export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.reduceEffects = Boolean(scene.registry.get('reduceEffects'));
    this.activeObjects = new Set();
  }

  setReduceEffects(value) {
    this.reduceEffects = Boolean(value);
  }

  _track(obj, delayMs) {
    this.activeObjects.add(obj);
    const timer = this.scene.time.delayedCall(delayMs, () => {
      this.activeObjects.delete(obj);
      if (obj && obj.scene) {
        obj.destroy();
      }
    });
    return timer;
  }

  playDust(x, y, count = 5) {
    if (this.reduceEffects) return;
    const emitter = this.scene.add.particles(x, y, 'pixel_4', {
      speed: { min: 18, max: 65 },
      angle: { min: 195, max: 345 },
      scale: { start: 1, end: 0 },
      alpha: { start: 0.75, end: 0 },
      lifespan: 260,
      tint: hexToInt(PALETTE.white),
      emitting: false
    });
    emitter.setDepth(75);
    emitter.explode(count);
    this._track(emitter, 320);
  }

  playPlateSparkle(x, y) {
    if (this.reduceEffects) return;
    const emitter = this.scene.add.particles(x, y, 'pixel_2', {
      speed: { min: 25, max: 90 },
      angle: { min: 210, max: 330 },
      scale: { start: 1.4, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: 340,
      tint: [hexToInt(PALETTE.cyan), hexToInt(PALETTE.grassTop), hexToInt(PALETTE.white)],
      emitting: false
    });
    emitter.setDepth(75);
    emitter.explode(10);
    this._track(emitter, 380);
  }

  playEchoLandBurst(x, y, colorHex) {
    if (this.reduceEffects) return;
    const echoCol = hexToInt(colorHex || PALETTE.cyan);
    const emitter = this.scene.add.particles(x, y, 'pixel_4', {
      speed: { min: 45, max: 145 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.25, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: 300,
      tint: [echoCol, hexToInt(PALETTE.cyan), hexToInt(PALETTE.white)],
      emitting: false
    });
    emitter.setDepth(76);
    emitter.explode(9);
    this._track(emitter, 350);
  }

  playEchoSpark(x, y, colorHex) {
    if (this.reduceEffects) return;
    const echoCol = hexToInt(colorHex || PALETTE.cyan);
    const emitter = this.scene.add.particles(x, y, 'pixel_2', {
      speed: { min: 15, max: 52 },
      angle: { min: 170, max: 370 },
      scale: { start: 1.1, end: 0 },
      alpha: { start: 0.9, end: 0 },
      lifespan: 210,
      tint: [echoCol, hexToInt(PALETTE.white)],
      emitting: false
    });
    emitter.setDepth(75);
    emitter.explode(2);
    this._track(emitter, 250);
  }

  playDeath(x, y) {
    const emitter = this.scene.add.particles(x, y, 'pixel_4', {
      speed: { min: 60, max: 220 },
      angle: { min: 0, max: 360 },
      gravityY: 420,
      scale: { start: 1.5, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: 420,
      tint: [hexToInt(PALETTE.danger), hexToInt(PALETTE.orange), hexToInt(PALETTE.white)],
      emitting: false
    });
    emitter.setDepth(85);
    emitter.explode(20);
    this._track(emitter, 480);

    if (!this.reduceEffects) {
      this.scene.cameras.main.flash(220, 255, 77, 109, false);
      this.scene.cameras.main.shake(150, 0.008);
    }
  }

  playCommit(fromX, fromY, toX, toY, colorHex) {
    const color = hexToInt(colorHex);

    const burst = this.scene.add.particles(fromX, fromY, 'pixel_4', {
      speed: { min: 30, max: 130 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.3, end: 0 },
      alpha: { start: 0.9, end: 0 },
      lifespan: 280,
      tint: color,
      emitting: false
    });
    burst.setDepth(80);
    burst.explode(14);
    this._track(burst, 340);

    if (!this.reduceEffects) {
      const orb = this.scene.add.circle(fromX, fromY, 9, color, 0.85).setDepth(82);
      this.activeObjects.add(orb);
      this.scene.tweens.add({
        targets: orb,
        x: toX,
        y: toY,
        scale: 0.4,
        alpha: 0.15,
        duration: 240,
        ease: 'Cubic.easeInOut',
        onComplete: () => {
          this.activeObjects.delete(orb);
          if (orb.scene) orb.destroy();
        }
      });
    }
  }

  playChapterStart(echoSpawnList = []) {
    for (let i = 0; i < echoSpawnList.length; i++) {
      const item = echoSpawnList[i];
      const ripple = this.scene.add
        .image(item.x, item.y, 'ring_32')
        .setTint(hexToInt(item.color))
        .setAlpha(0.85)
        .setScale(0.4)
        .setDepth(78);
      this.activeObjects.add(ripple);
      this.scene.tweens.add({
        targets: ripple,
        scale: 1.7,
        alpha: 0,
        duration: 320,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          this.activeObjects.delete(ripple);
          if (ripple.scene) ripple.destroy();
        }
      });
    }

    if (!this.reduceEffects) {
      const wipe = this.scene.add
        .rectangle(0, 0, CANVAS_WIDTH, 18, hexToInt(PALETTE.cyan), 0.28)
        .setOrigin(0, 0)
        .setDepth(95);
      this.activeObjects.add(wipe);
      this.scene.tweens.add({
        targets: wipe,
        y: CANVAS_HEIGHT,
        alpha: 0.05,
        duration: 260,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          this.activeObjects.delete(wipe);
          if (wipe.scene) wipe.destroy();
        }
      });
    }
  }

  playExit(x, y) {
    const beam = this.scene.add
      .rectangle(x, y, 28, CANVAS_HEIGHT, hexToInt(PALETTE.cyan), 0.32)
      .setOrigin(0.5, 0.5)
      .setDepth(84);
    this.activeObjects.add(beam);
    this.scene.tweens.add({
      targets: beam,
      scaleX: 2.2,
      alpha: 0,
      duration: 420,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        this.activeObjects.delete(beam);
        if (beam.scene) beam.destroy();
      }
    });

    const emitter = this.scene.add.particles(x, y, 'pixel_4', {
      speed: { min: 45, max: 190 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.4, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: 420,
      tint: [hexToInt(PALETTE.cyan), hexToInt(PALETTE.orange), hexToInt(PALETTE.white)],
      emitting: false
    });
    emitter.setDepth(85);
    emitter.explode(26);
    this._track(emitter, 480);

    if (!this.reduceEffects) {
      this.scene.cameras.main.zoomTo(1.05, 400, 'Sine.easeOut');
    }
  }

  destroy() {
    for (const obj of this.activeObjects) {
      if (obj && obj.scene) {
        obj.destroy();
      }
    }
    this.activeObjects.clear();
  }
}
