import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE, ECHO_COLORS, PHYSICS } from '../config.js';

const AMBIENT_ACT_I = 0x2a3260;
const AMBIENT_ACT_II = 0x1f3a4d;
const HERO_LIGHT_HEX = 0xffd9a0;
const EXIT_LIGHT_HEX = 0xfff1c9;
const MAX_LIGHT_SLOTS = 16;
const MAX_GLOW_SLOTS = 10;

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

/**
 * Luminous Dark dynamic lightmap (RenderTexture with MULTIPLY blend + additive emissive halos).
 * Uses a pre-allocated pool of 16 light stamps with zero per-frame object allocations.
 */
export class Lighting {
  constructor(scene, parsedLevel, options = {}) {
    this.scene = scene;
    this.level = parsedLevel;
    this.tier = typeof options.tier === 'number' ? options.tier : 2;
    this.enabled = options.enabled !== false;
    this.highContrast = Boolean(options.highContrast);
    this.ambientColor = parsedLevel.act === 2 ? AMBIENT_ACT_II : AMBIENT_ACT_I;
    this.fadeAlpha = this.enabled && !this.highContrast && this.tier > 0 ? 1 : 0;
    this.timeSec = 0;

    this.rt = null;
    this.rtScale = 1;
    this.stamps = [];
    this.glows = [];

    for (let i = 0; i < MAX_LIGHT_SLOTS; i++) {
      const stamp = scene.add
        .image(0, 0, 'light_radial')
        .setOrigin(0.5, 0.5)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false);
      this.stamps.push(stamp);
    }

    for (let i = 0; i < MAX_GLOW_SLOTS; i++) {
      const glow = scene.add
        .image(0, 0, 'light_radial')
        .setOrigin(0.5, 0.5)
        .setDepth(79)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false);
      this.glows.push(glow);
    }

    this._rebuildRenderTexture();
  }

  _rebuildRenderTexture() {
    if (this.rt) {
      this.rt.destroy();
      this.rt = null;
    }
    if (this.tier <= 0) return;

    this.rtScale = this.tier === 2 ? 1 : 0.5;
    const w = Math.round(CANVAS_WIDTH * this.rtScale);
    const h = Math.round(CANVAS_HEIGHT * this.rtScale);

    this.rt = this.scene.add
      .renderTexture(0, 0, w, h)
      .setOrigin(0, 0)
      .setDepth(88)
      .setScale(1 / this.rtScale)
      .setBlendMode(Phaser.BlendModes.MULTIPLY);

    if (this.rt.texture && Phaser.Textures?.FilterMode) {
      this.rt.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
  }

  setTier(tier) {
    const clamped = Math.max(0, Math.min(2, tier));
    if (this.tier === clamped) return;
    this.tier = clamped;
    this._rebuildRenderTexture();
  }

  setHighContrast(val) {
    this.highContrast = Boolean(val);
  }

  setEnabled(val) {
    this.enabled = Boolean(val);
  }

  update(dtSec, mgr, _heroVisible = true) {
    const sim = mgr.simulation;
    this._renderFrame(dtSec, {
      showHero: !mgr.isDying && !mgr.isWon,
      heroX: sim.hero.x,
      heroY: sim.hero.y,
      ridingEchoIndex: sim.ridingEchoIndex,
      echoes: mgr.echoes,
      echoPoses: sim.echoPoses,
      tickCount: sim.tickCount,
      platePressed: sim.platePressed,
      doorOpen: sim.doorOpen
    });
  }

  updatePlayback(dtSec, playback, recordings) {
    const ws = playback.worldState;
    this._renderFrame(dtSec, {
      showHero: false,
      heroX: 0,
      heroY: 0,
      ridingEchoIndex: -1,
      echoes: recordings,
      echoPoses: playback.poses,
      tickCount: playback.tickCount,
      platePressed: ws.platePressed,
      doorOpen: ws.doorOpen
    });
  }

  _renderFrame(dtSec, frame) {
    this.timeSec += dtSec;
    const wantMap = this.enabled && !this.highContrast && this.tier > 0 && this.rt !== null;
    const targetAlpha = wantMap ? 1 : 0;
    const fadeStep = dtSec > 0 ? Math.min(1, dtSec / 0.3) : 1;
    this.fadeAlpha += (targetAlpha - this.fadeAlpha) * fadeStep;

    const halfW = PHYSICS.playerBox.w / 2;
    const halfH = PHYSICS.playerBox.h / 2;

    // 1. Update additive emissive halos (active at all tiers)
    let gIdx = 0;
    const addGlow = (x, y, radius, colorInt, alpha) => {
      if (gIdx >= MAX_GLOW_SLOTS) return;
      const g = this.glows[gIdx++];
      g.setPosition(x, y);
      g.setTint(colorInt);
      g.setScale(radius / 128);
      g.setAlpha(alpha);
      g.setVisible(true);
    };

    const exitPulse = 1 + 0.1 * Math.sin(this.timeSec * 2.6);
    addGlow(this.level.exit.x + 20, this.level.exit.y + 20, 74 * exitPulse, EXIT_LIGHT_HEX, 0.22);

    if (frame.showHero) {
      addGlow(frame.heroX + halfW, frame.heroY + halfH, 58, HERO_LIGHT_HEX, 0.16);
      if (this.level.echoPlatforms && frame.ridingEchoIndex >= 0) {
        const echoCol = hexToInt(ECHO_COLORS[frame.ridingEchoIndex % ECHO_COLORS.length]);
        addGlow(frame.heroX + halfW, frame.heroY + PHYSICS.playerBox.h, 46, echoCol, 0.32);
      }
    }

    for (let i = 0; i < this.level.plates.length && gIdx < MAX_GLOW_SLOTS; i++) {
      if (frame.platePressed[i] === 1) {
        const t = this.level.plates[i].tiles[0];
        addGlow(t.col * 40 + 20, t.row * 40 + 30, 52, hexToInt(PALETTE.cyan), 0.22);
      }
    }

    for (let i = gIdx; i < MAX_GLOW_SLOTS; i++) {
      this.glows[i].setVisible(false);
    }

    // 2. Render dynamic MULTIPLY lightmap
    if (!this.rt) return;
    if (this.fadeAlpha <= 0.02) {
      this.rt.setVisible(false);
      return;
    }

    this.rt.setVisible(true);
    this.rt.setAlpha(this.fadeAlpha);
    this.rt.fill(this.ambientColor, 1);

    let lIdx = 0;
    const stampLight = (x, y, radius, colorInt, intensity) => {
      if (lIdx >= MAX_LIGHT_SLOTS) return;
      const st = this.stamps[lIdx++];
      st.setTint(colorInt);
      st.setAlpha(intensity);
      st.setScale((radius * this.rtScale) / 128);
      this.rt.batchDraw(st, x * this.rtScale, y * this.rtScale);
    };

    this.rt.beginDraw();

    if (frame.showHero) {
      stampLight(frame.heroX + halfW, frame.heroY + halfH, 220, HERO_LIGHT_HEX, 0.95);
    }

    stampLight(
      this.level.exit.x + 20,
      this.level.exit.y + 20,
      180 * exitPulse,
      EXIT_LIGHT_HEX,
      0.88
    );

    for (let i = 0; i < frame.echoes.length; i++) {
      const rec = frame.echoes[i];
      const pose = frame.echoPoses[i];
      if (!pose) continue;
      const moving = frame.tickCount < rec.length;
      const colInt = hexToInt(ECHO_COLORS[i % ECHO_COLORS.length]);
      stampLight(pose.x + halfW, pose.y + halfH, 200, colInt, moving ? 0.9 : 0.6);
    }

    for (let i = 0; i < this.level.plates.length; i++) {
      if (frame.platePressed[i] === 1) {
        const t = this.level.plates[i].tiles[0];
        stampLight(t.col * 40 + 20, t.row * 40 + 30, 110, hexToInt(PALETTE.cyan), 0.75);
      }
    }

    for (let d = 0; d < this.level.doorsList.length; d++) {
      if (frame.doorOpen[d] === 1) {
        const tiles = this.level.doorsList[d].tiles;
        const midTile = tiles[Math.floor(tiles.length / 2)];
        if (midTile) {
          stampLight(midTile.col * 40 + 20, midTile.row * 40 + 20, 120, hexToInt(PALETTE.cyan), 0.7);
        }
      }
    }

    this.rt.endDraw();
  }

  destroy() {
    if (this.rt) {
      this.rt.destroy();
      this.rt = null;
    }
    for (let i = 0; i < this.stamps.length; i++) {
      this.stamps[i].destroy();
    }
    this.stamps.length = 0;
    for (let i = 0; i < this.glows.length; i++) {
      this.glows[i].destroy();
    }
    this.glows.length = 0;
  }
}
