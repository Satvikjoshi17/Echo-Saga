import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE } from '../config.js';

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

/**
 * Procedural Act-specific backdrop:
 * - Act I (Clockwork Archive): rotating brass gears, cathedral arches, and floating dust motes.
 * - Act II (Hard-Light Vault): drifting cyan glass panes, hex-grid panels, scanning bands, and motes.
 */
export class Backdrop {
  constructor(scene, act = 1, options = {}) {
    this.scene = scene;
    this.act = act === 2 ? 2 : 1;
    this.reduceEffects = Boolean(scene.registry.get('reduceEffects'));
    this.tier = typeof options.tier === 'number' ? options.tier : 2;
    this.timeSec = 0;
    this.gears = [];
    this.panes = [];
    this.motes = [];
    this.staticObjects = [];

    // Shared star/cloud/castle silhouette base at negative depth
    this.stars = scene.add
      .tileSprite(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT, 'bg_stars_layer')
      .setOrigin(0, 0)
      .setDepth(-30)
      .setAlpha(0.75);

    if (this.act === 1) {
      this._buildClockworkArchive();
    } else {
      this._buildHardLightVault();
    }

    this._buildMotes();
    this._applyTierVisibility();
  }

  _buildClockworkArchive() {
    const brass = 0xc98a2b;
    // Cathedral arches in background
    const archGfx = this.scene.add.graphics().setDepth(-26);
    archGfx.lineStyle(2, 0x202b6d, 0.35);
    for (let x = 160; x < CANVAS_WIDTH; x += 320) {
      archGfx.strokeRect(x - 70, 120, 140, 560);
      archGfx.strokeCircle(x, 120, 70);
    }
    this.staticObjects.push(archGfx);

    const gearSpecs = [
      { x: 220, y: 210, key: 'gear_large', scale: 1.5, speedDeg: 3.2, alpha: 0.2 },
      { x: 356, y: 280, key: 'gear_small', scale: 1.2, speedDeg: -5.4, alpha: 0.22 },
      { x: 980, y: 190, key: 'gear_large', scale: 1.7, speedDeg: -2.6, alpha: 0.18 },
      { x: 850, y: 290, key: 'gear_small', scale: 1.1, speedDeg: 4.8, alpha: 0.22 },
      { x: 640, y: 460, key: 'gear_large', scale: 1.35, speedDeg: 2.2, alpha: 0.14 }
    ];

    for (const spec of gearSpecs) {
      const g = this.scene.add
        .image(spec.x, spec.y, spec.key)
        .setTint(brass)
        .setScale(spec.scale)
        .setAlpha(spec.alpha)
        .setDepth(-22);
      this.gears.push({ sprite: g, speedRad: Phaser.Math.DegToRad(spec.speedDeg) });
    }

    this.clouds = this.scene.add
      .tileSprite(0, 80, CANVAS_WIDTH, 260, 'bg_clouds_layer')
      .setOrigin(0, 0)
      .setAlpha(0.28)
      .setDepth(-20);

    this.castle = this.scene.add
      .tileSprite(0, CANVAS_HEIGHT - 280, CANVAS_WIDTH, 240, 'bg_castle_layer')
      .setOrigin(0, 0)
      .setAlpha(0.62)
      .setDepth(-14);
  }

  _buildHardLightVault() {
    const cyan = hexToInt(PALETTE.cyan);
    this.hexOverlay = this.scene.add
      .tileSprite(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT, 'vault_hex')
      .setOrigin(0, 0)
      .setAlpha(0.22)
      .setDepth(-25);
    this.staticObjects.push(this.hexOverlay);

    // Translucent cyan holographic glass panes
    const paneSpecs = [
      { x: 240, y: 220, w: 180, h: 280, speed: 6, alpha: 0.08 },
      { x: 680, y: 310, w: 220, h: 320, speed: -5, alpha: 0.07 },
      { x: 1050, y: 240, w: 160, h: 240, speed: 8, alpha: 0.09 }
    ];
    for (const p of paneSpecs) {
      const rect = this.scene.add
        .rectangle(p.x, p.y, p.w, p.h, cyan, p.alpha)
        .setStrokeStyle(1, cyan, 0.25)
        .setDepth(-20);
      this.panes.push({ rect, speed: p.speed });
    }

    this.scanBand = this.scene.add
      .rectangle(CANVAS_WIDTH / 2, 120, CANVAS_WIDTH, 4, cyan, 0.14)
      .setDepth(-16);
    this.staticObjects.push(this.scanBand);
  }

  _buildMotes() {
    // Deterministic PRNG local to visual dust motes (never touches Simulation)
    let seed = 0x51a7b3c9;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    const moteColor = this.act === 2 ? hexToInt(PALETTE.cyan) : 0xffd9a0;
    for (let i = 0; i < 40; i++) {
      const sp = this.scene.add
        .image(rand() * CANVAS_WIDTH, rand() * CANVAS_HEIGHT, 'pixel_2')
        .setTint(moteColor)
        .setAlpha(0.25 + rand() * 0.45)
        .setScale(0.9 + rand() * 0.9)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(-8);
      this.motes.push({
        sprite: sp,
        vx: (rand() - 0.5) * 14,
        vy: -5 - rand() * 12,
        phase: rand() * Math.PI * 2
      });
    }
  }

  _applyTierVisibility() {
    const moteLimit = this.tier === 2 ? 40 : this.tier === 1 ? 20 : 0;
    for (let i = 0; i < this.motes.length; i++) {
      this.motes[i].sprite.setVisible(i < moteLimit);
    }
  }

  setTier(tier) {
    this.tier = Math.max(0, Math.min(2, tier));
    this._applyTierVisibility();
  }

  setReduceEffects(value) {
    this.reduceEffects = Boolean(value);
  }

  update(dtSec) {
    if (this.reduceEffects) return;
    this.timeSec += dtSec;

    this.stars.tilePositionX += dtSec * 1.4;
    if (this.clouds) this.clouds.tilePositionX += dtSec * 7;
    if (this.castle) this.castle.tilePositionX += dtSec * 2.5;
    if (this.hexOverlay) {
      this.hexOverlay.tilePositionX += dtSec * 4;
      this.hexOverlay.tilePositionY -= dtSec * 2;
    }

    for (let i = 0; i < this.gears.length; i++) {
      this.gears[i].sprite.rotation += this.gears[i].speedRad * dtSec;
    }
    for (let i = 0; i < this.panes.length; i++) {
      const p = this.panes[i];
      p.rect.x += p.speed * dtSec;
      if (p.rect.x > CANVAS_WIDTH + 140) p.rect.x = -140;
      if (p.rect.x < -140) p.rect.x = CANVAS_WIDTH + 140;
    }
    if (this.scanBand) {
      this.scanBand.y = (this.scanBand.y + dtSec * 42) % CANVAS_HEIGHT;
    }

    const moteLimit = this.tier === 2 ? 40 : this.tier === 1 ? 20 : 0;
    for (let i = 0; i < moteLimit; i++) {
      const m = this.motes[i];
      m.sprite.x += m.vx * dtSec;
      m.sprite.y += m.vy * dtSec;
      m.sprite.alpha = 0.25 + 0.25 * Math.sin(this.timeSec * 2 + m.phase);
      if (m.sprite.y < -8) m.sprite.y = CANVAS_HEIGHT + 8;
      if (m.sprite.x < -8) m.sprite.x = CANVAS_WIDTH + 8;
      if (m.sprite.x > CANVAS_WIDTH + 8) m.sprite.x = -8;
    }
  }

  destroy() {
    this.stars.destroy();
    if (this.clouds) this.clouds.destroy();
    if (this.castle) this.castle.destroy();
    for (const g of this.gears) g.sprite.destroy();
    for (const p of this.panes) p.rect.destroy();
    for (const m of this.motes) m.sprite.destroy();
    for (const s of this.staticObjects) s.destroy();
    this.gears.length = 0;
    this.panes.length = 0;
    this.motes.length = 0;
    this.staticObjects.length = 0;
  }
}
