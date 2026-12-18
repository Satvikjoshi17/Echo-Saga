import Phaser from 'phaser';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  TILE_SIZE,
  GRID_COLS,
  GRID_ROWS,
  PALETTE,
  FONT_FAMILY
} from '../config.js';

let tilemapCounter = 0;

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

/**
 * Renders the baked static tilemap plus interactive plates, pads, doors, spikes, spawn, and exit.
 */
export class LevelRenderer {
  constructor(scene, parsedLevel) {
    this.scene = scene;
    this.level = parsedLevel;
    this.objects = [];
    this.tilemapTextureKey = `tilemap_lvl_${parsedLevel.id}_${++tilemapCounter}`;

    this._bakeTilemap();
    this._createEntities();
  }

  _isSolidChar(col, row) {
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) {
      return true;
    }
    return this.level.solidGrid[row * GRID_COLS + col] === 1;
  }

  _bakeTilemap() {
    if (this.scene.textures.exists(this.tilemapTextureKey)) {
      this.scene.textures.remove(this.tilemapTextureKey);
    }

    const g = this.scene.make.graphics({ x: 0, y: 0, add: false });
    const stone = hexToInt(PALETTE.stone);
    const bgMid = hexToInt(PALETTE.bgMid);
    const cyan = hexToInt(PALETTE.stoneEdge);
    const grass = hexToInt(PALETTE.grassTop);

    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        if (!this._isSolidChar(col, row)) continue;
        const x = col * TILE_SIZE;
        const y = row * TILE_SIZE;

        g.fillStyle(stone, 1);
        g.fillRect(x, y, TILE_SIZE, TILE_SIZE);

        // Subtle stone brick seam
        g.fillStyle(bgMid, 0.55);
        g.fillRect(x + 2, y + 18, TILE_SIZE - 4, 2);
        const offset = row % 2 === 0 ? 12 : 26;
        g.fillRect(x + offset, y + 2, 2, 16);

        // Deterministic (col, row) tile variation: cracks, moss & lit rivets
        const tileHash = ((col * 73856093) ^ (row * 19349663)) >>> 0;
        if (tileHash % 5 === 0) {
          g.fillStyle(0x0b1033, 0.45);
          g.fillRect(x + 8 + (tileHash % 14), y + 8, 6, 2);
          g.fillRect(x + 12 + (tileHash % 14), y + 10, 2, 5);
        } else if (tileHash % 7 === 0) {
          g.fillStyle(0xc98a2b, 0.42);
          g.fillRect(x + 6, y + 6, 3, 3);
          g.fillRect(x + TILE_SIZE - 9, y + TILE_SIZE - 9, 3, 3);
        } else if (tileHash % 11 === 0) {
          g.fillStyle(grass, 0.25);
          g.fillRect(x + 10, y + 22, 8, 2);
        }

        const openUp = row > 0 && !this._isSolidChar(col, row - 1);
        const openDown = row < GRID_ROWS - 1 && !this._isSolidChar(col, row + 1);
        const openLeft = col > 0 && !this._isSolidChar(col - 1, row);
        const openRight = col < GRID_COLS - 1 && !this._isSolidChar(col + 1, row);

        if (openDown) {
          g.fillStyle(cyan, 0.85);
          g.fillRect(x, y + TILE_SIZE - 2, TILE_SIZE, 2);
        }
        if (openLeft) {
          g.fillStyle(cyan, 0.85);
          g.fillRect(x, y, 2, TILE_SIZE);
        }
        if (openRight) {
          g.fillStyle(cyan, 0.85);
          g.fillRect(x + TILE_SIZE - 2, y, 2, TILE_SIZE);
        }
        if (openUp) {
          g.fillStyle(grass, 1);
          g.fillRect(x, y, TILE_SIZE, 4);
          g.fillStyle(cyan, 0.5);
          g.fillRect(x, y + 4, TILE_SIZE, 1);
        }
      }
    }

    g.generateTexture(this.tilemapTextureKey, CANVAS_WIDTH, CANVAS_HEIGHT);
    g.destroy();

    const mapImg = this.scene.add.image(0, 0, this.tilemapTextureKey).setOrigin(0, 0);
    mapImg.setDepth(10);
    this.objects.push(mapImg);
  }

  _createEntities() {
    const { spawn, exit, spikes, plates, pads, doorsList } = this.level;

    // Spawn ring
    const spawnImg = this.scene.add
      .image(spawn.col * TILE_SIZE, spawn.row * TILE_SIZE, 'spawn_ring')
      .setOrigin(0, 0)
      .setDepth(15);
    this.objects.push(spawnImg);

    // Plates
    this.plateSprites = [];
    this.platePulseTime = 0;
    for (let i = 0; i < plates.length; i++) {
      const sprites = [];
      for (const tile of plates[i].tiles) {
        const glowRect = this.scene.add
          .rectangle(tile.col * TILE_SIZE + 20, tile.row * TILE_SIZE + 34, 34, 12, hexToInt(PALETTE.cyan), 0)
          .setDepth(19);
        this.objects.push(glowRect);

        const spr = this.scene.add
          .image(tile.col * TILE_SIZE, tile.row * TILE_SIZE, 'plate_off')
          .setOrigin(0, 0)
          .setDepth(20);
        sprites.push({ spr, glowRect });
        this.objects.push(spr);

        if (plates.length > 1) {
          const lbl = this.scene.add
            .text(tile.col * TILE_SIZE + 20, tile.row * TILE_SIZE + 18, plates[i].id.toUpperCase(), {
              fontFamily: FONT_FAMILY,
              fontSize: '9px',
              color: PALETTE.white
            })
            .setOrigin(0.5)
            .setAlpha(0.75)
            .setDepth(21);
          this.objects.push(lbl);
        }
      }
      this.plateSprites.push(sprites);
    }

    // Pads
    this.padSprites = [];
    for (let i = 0; i < pads.length; i++) {
      const sprites = [];
      for (const tile of pads[i].tiles) {
        const spr = this.scene.add
          .image(tile.col * TILE_SIZE, tile.row * TILE_SIZE, 'pad_off')
          .setOrigin(0, 0)
          .setDepth(20);
        sprites.push(spr);
        this.objects.push(spr);
      }
      this.padSprites.push(sprites);
    }

    // Doors (open cyan frame behind + animated closed hazard bar + pad countdown bar)
    this.doorViews = [];
    for (let d = 0; d < doorsList.length; d++) {
      const door = doorsList[d];
      const closedSprites = [];
      const openSprites = [];
      let minY = Infinity;
      let maxY = -Infinity;
      let centerX = 0;

      for (const tile of door.tiles) {
        const openFrame = this.scene.add
          .image(tile.x, tile.y, 'door_open_tile')
          .setOrigin(0, 0)
          .setDepth(30);
        this.objects.push(openFrame);
        openSprites.push(openFrame);

        const closedTile = this.scene.add
          .image(tile.x + TILE_SIZE / 2, tile.y, 'door_closed_tile')
          .setOrigin(0.5, 0)
          .setDepth(31);
        this.objects.push(closedTile);
        closedSprites.push(closedTile);

        if (tile.y < minY) minY = tile.y;
        if (tile.y + tile.h > maxY) maxY = tile.y + tile.h;
        centerX = tile.x + TILE_SIZE / 2;
      }

      const padRef = door.triggerRefs.find((r) => r.type === 'pad') || null;
      const isTimedDoor = padRef !== null;
      const capStroke = isTimedDoor ? 0xff9f1c : hexToInt(PALETTE.cyan);

      // Metallic top lintel & bottom threshold caps on door pillars
      const topCap = this.scene.add
        .rectangle(centerX, minY + 2, 36, 5, hexToInt(PALETTE.stone), 1)
        .setStrokeStyle(1.5, capStroke, 0.9)
        .setDepth(32);
      const botCap = this.scene.add
        .rectangle(centerX, maxY - 2, 36, 5, hexToInt(PALETTE.stone), 1)
        .setStrokeStyle(1.5, capStroke, 0.9)
        .setDepth(32);
      this.objects.push(topCap, botCap);

      // Central keystone diamond sigil with gate ID (only when locked or pulsed open)
      const midY = (minY + maxY) / 2;
      const runeBg = this.scene.add
        .rectangle(centerX, midY, 18, 18, hexToInt(PALETTE.bgDeep), 0.96)
        .setStrokeStyle(1.5, isTimedDoor ? 0xff9f1c : hexToInt(PALETTE.cyan), 0.95)
        .setAngle(45)
        .setDepth(32);
      const runeTxt = this.scene.add
        .text(centerX, midY, String(door.id || 'A').toUpperCase(), {
          fontFamily: FONT_FAMILY,
          fontSize: '9px',
          color: isTimedDoor ? PALETTE.orange : PALETTE.cyan
        })
        .setOrigin(0.5)
        .setDepth(33);
      this.objects.push(runeBg, runeTxt);

      let timerBg = null;
      let timerFill = null;
      if (padRef !== null) {
        timerBg = this.scene.add
          .rectangle(centerX, minY - 10, 32, 6, 0x0b1033, 0.9)
          .setStrokeStyle(1, 0x2de2e6, 0.8)
          .setDepth(32)
          .setVisible(false);
        timerFill = this.scene.add
          .rectangle(centerX - 15, minY - 10, 30, 4, 0xff9f1c, 1)
          .setOrigin(0, 0.5)
          .setDepth(33)
          .setVisible(false);
        this.objects.push(timerBg, timerFill);
      }

      this.doorViews.push({
        closedSprites,
        openSprites,
        runeBg,
        runeTxt,
        slideProgress: 0, // 0 = closed, 1 = open
        padRef,
        timerBg,
        timerFill
      });
    }

    // Spikes
    for (const spike of spikes) {
      const spr = this.scene.add
        .image(spike.col * TILE_SIZE, spike.row * TILE_SIZE, 'spike_tile')
        .setOrigin(0, 0)
        .setDepth(35);
      this.objects.push(spr);
    }

    // Exit portal (soft radial beacon + 3 rotating concentric rings + core spark)
    const ex = exit.x + TILE_SIZE / 2;
    const ey = exit.y + TILE_SIZE / 2;
    const aura = this.scene.add
      .image(ex, ey, 'light_radial')
      .setScale(0.45)
      .setTint(hexToInt(PALETTE.cyan))
      .setAlpha(0.32)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(38);
    const glow = this.scene.add
      .circle(ex, ey, 20, hexToInt(PALETTE.cyan), 0.18)
      .setDepth(39);
    const ring0 = this.scene.add.image(ex, ey, 'exit_ring_0').setDepth(40);
    const ring1 = this.scene.add.image(ex, ey, 'exit_ring_1').setDepth(41);
    const ring2 = this.scene.add.image(ex, ey, 'exit_ring_2').setDepth(42);
    this.exitRings = [ring0, ring1, ring2];
    this.exitGlow = glow;
    this.exitAura = aura;
    this.objects.push(aura, glow, ring0, ring1, ring2);
  }

  sync(worldState, padDurationTicks, dtSec) {
    const { platePressed, padActive, padTimers, doorOpen } = worldState;
    this.platePulseTime += dtSec * 6;
    const pulseAlpha = 0.22 + 0.14 * Math.sin(this.platePulseTime);

    for (let i = 0; i < this.plateSprites.length; i++) {
      const pressed = platePressed[i] === 1;
      const key = pressed ? 'plate_on' : 'plate_off';
      const list = this.plateSprites[i];
      for (let j = 0; j < list.length; j++) {
        const entry = list[j];
        if (entry.spr.texture.key !== key) {
          entry.spr.setTexture(key);
        }
        entry.glowRect.setFillStyle(hexToInt(PALETTE.cyan), pressed ? pulseAlpha : 0);
      }
    }

    for (let i = 0; i < this.padSprites.length; i++) {
      const key = padActive[i] === 1 ? 'pad_on' : 'pad_off';
      const list = this.padSprites[i];
      for (let j = 0; j < list.length; j++) {
        if (list[j].texture.key !== key) {
          list[j].setTexture(key);
        }
      }
    }

    const slideRate = dtSec * 14;
    for (let d = 0; d < this.doorViews.length; d++) {
      const view = this.doorViews[d];
      const target = doorOpen[d] === 1 ? 1 : 0;
      if (view.slideProgress < target) {
        view.slideProgress = Math.min(1, view.slideProgress + slideRate);
      } else if (view.slideProgress > target) {
        view.slideProgress = Math.max(0, view.slideProgress - slideRate);
      }

      const scaleY = Math.max(0, 1 - view.slideProgress);
      const visible = scaleY > 0.02;
      const openAlpha = 0.45 + 0.45 * view.slideProgress + 0.08 * Math.sin(this.platePulseTime * 0.8 + d);
      if (view.runeBg && view.runeTxt) {
        const runeAlpha = visible ? 0.95 : 0.28;
        view.runeBg.setAlpha(runeAlpha).setScale(visible ? 1 : 0.78);
        view.runeTxt.setAlpha(runeAlpha);
      }
      for (let t = 0; t < view.closedSprites.length; t++) {
        const spr = view.closedSprites[t];
        spr.setVisible(visible);
        spr.setScale(1, scaleY);
        if (view.openSprites && view.openSprites[t]) {
          view.openSprites[t].setAlpha(openAlpha);
        }
      }

      if (view.padRef !== null && padDurationTicks > 0) {
        const rem = padTimers[view.padRef.index];
        const show = rem > 0;
        view.timerBg.setVisible(show);
        view.timerFill.setVisible(show);
        if (show) {
          view.timerFill.width = Math.max(1, 30 * (rem / padDurationTicks));
        }
      }
    }

    this.exitRings[0].rotation += dtSec * 1.4;
    this.exitRings[1].rotation -= dtSec * 2.1;
    this.exitRings[2].rotation += dtSec * 3.0;
    const pulse = Math.sin(this.exitRings[0].rotation * 2);
    this.exitGlow.setScale(1 + 0.08 * pulse);
    if (this.exitAura) {
      this.exitAura.setScale(0.45 + 0.05 * pulse);
      this.exitAura.setAlpha(0.28 + 0.08 * pulse);
    }
  }

  destroy() {
    for (let i = 0; i < this.objects.length; i++) {
      this.objects[i].destroy();
    }
    this.objects.length = 0;
    if (this.scene && this.scene.textures && this.scene.textures.exists(this.tilemapTextureKey)) {
      this.scene.textures.remove(this.tilemapTextureKey);
    }
  }
}
