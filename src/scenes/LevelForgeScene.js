import Phaser from 'phaser';
import { PALETTE, CANVAS_WIDTH, CANVAS_HEIGHT } from '../config.js';
import { audioSynth } from '../systems/AudioSynth.js';
import {
  createDefaultCustomRows,
  buildCustomLevelObject,
  validateCustomLevel,
  encodeCustomLevel
} from '../core/CustomLevel.js';

const FONT = '"Press Start 2P", monospace';
const GRID_COLS = 32;
const GRID_ROWS = 18;
const CELL = 28; // 32 * 28 = 896, 18 * 28 = 504
const GRID_X = 28;
const GRID_Y = 108;

const TILE_PALETTE = [
  { ch: '#', label: 'WALL', color: 0x2de2e6 },
  { ch: '.', label: 'EMPTY', color: 0x1a224d },
  { ch: '^', label: 'SPIKE', color: 0xff4d6d },
  { ch: 'P', label: 'SPAWN', color: 0xf4f7ff },
  { ch: 'E', label: 'EXIT', color: 0x58d66b },
  { ch: 'a', label: 'PLATE', color: 0x2de2e6 },
  { ch: '1', label: 'PAD', color: 0xff9f1c },
  { ch: 'A', label: 'DOOR', color: 0xff9f1c }
];

export class LevelForgeScene extends Phaser.Scene {
  constructor() {
    super('LevelForgeScene');
  }

  init(data) {
    if (data?.rows && Array.isArray(data.rows) && data.rows.length === GRID_ROWS) {
      this.grid = data.rows.map((r) => r.split(''));
    } else {
      this.grid = createDefaultCustomRows().map((r) => r.split(''));
    }
    this.echoPlatforms = Boolean(data?.echoPlatforms);
    this.echoBounce = Boolean(data?.echoBounce);
    this.selectedTile = '#';
    this.isDrawing = false;
  }

  create() {
    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);

    // Header
    this.add.text(GRID_X, 26, 'LEVEL FORGE', {
      fontFamily: FONT,
      fontSize: '20px',
      color: '#ff9f1c'
    });

    this.add.text(GRID_X, 58, 'CLICK OR DRAG TO PAINT  |  RIGHT-CLICK TO ERASE  |  SHAREABLE VIA URL', {
      fontFamily: FONT,
      fontSize: '9px',
      color: '#9fb3d9'
    });

    this.statusText = this.add.text(GRID_X, CANVAS_HEIGHT - 36, '', {
      fontFamily: FONT,
      fontSize: '9px',
      color: '#2de2e6'
    });

    // Grid background & graphics
    this.add.rectangle(
      GRID_X + (GRID_COLS * CELL) / 2,
      GRID_Y + (GRID_ROWS * CELL) / 2,
      GRID_COLS * CELL + 4,
      GRID_ROWS * CELL + 4,
      0x0b1033
    ).setStrokeStyle(2, 0x2de2e6, 0.7);

    this.gridGfx = this.add.graphics();
    this.tileLabels = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      const rowLabels = [];
      for (let c = 0; c < GRID_COLS; c++) {
        const txt = this.add.text(
          GRID_X + c * CELL + CELL / 2,
          GRID_Y + r * CELL + CELL / 2,
          '',
          { fontFamily: FONT, fontSize: '9px', color: '#f4f7ff' }
        ).setOrigin(0.5);
        rowLabels.push(txt);
      }
      this.tileLabels.push(rowLabels);
    }

    this.redrawGrid();

    // Right sidebar controls
    const sideX = GRID_X + GRID_COLS * CELL + 28;
    const sideW = CANVAS_WIDTH - sideX - 24;

    this.add.text(sideX, GRID_Y, 'TILES', {
      fontFamily: FONT,
      fontSize: '11px',
      color: '#f4f7ff'
    });

    this.paletteButtons = [];
    TILE_PALETTE.forEach((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = sideX + col * (sideW / 2 + 4);
      const by = GRID_Y + 28 + row * 44;
      const bw = sideW / 2 - 6;
      const bh = 36;

      const bg = this.add.rectangle(bx + bw / 2, by + bh / 2, bw, bh, 0x141b4d)
        .setStrokeStyle(2, item.color, 0.8)
        .setInteractive({ useHandCursor: true });

      const label = this.add.text(bx + bw / 2, by + bh / 2, `${item.ch} ${item.label}`, {
        fontFamily: FONT,
        fontSize: '8px',
        color: '#f4f7ff'
      }).setOrigin(0.5);

      bg.on('pointerdown', () => {
        audioSynth.play('ui_click');
        this.selectedTile = item.ch;
        this.refreshPaletteHighlight();
      });

      this.paletteButtons.push({ ch: item.ch, bg, label, color: item.color });
    });
    this.refreshPaletteHighlight();

    // Mechanics toggles
    const togY = GRID_Y + 218;
    this.hlToggle = this.makeToggle(sideX, togY, sideW, 'HARD-LIGHT', this.echoPlatforms, (val) => {
      this.echoPlatforms = val;
    });
    this.bounceToggle = this.makeToggle(sideX, togY + 42, sideW, 'ECHO BOUNCE', this.echoBounce, (val) => {
      this.echoBounce = val;
    });

    // Action buttons
    const actY = togY + 98;
    this.makeActionButton(sideX, actY, sideW, 'PLAYTEST', 0x58d66b, () => this.onPlaytest());
    this.makeActionButton(sideX, actY + 46, sideW, 'SHARE URL', 0x2de2e6, () => this.onShareUrl());
    this.makeActionButton(sideX, actY + 92, sideW, 'CLEAR', 0xff9f1c, () => this.onClear());
    this.makeActionButton(sideX, actY + 138, sideW, 'HOME', 0xff4d6d, () => {
      audioSynth.play('ui_click');
      this.scene.start('TitleScene');
    });

    // Pointer painting
    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', (pointer) => {
      this.isDrawing = true;
      this.paintAt(pointer);
    });
    this.input.on('pointermove', (pointer) => {
      if (this.isDrawing && pointer.isDown) {
        this.paintAt(pointer);
      }
    });
    this.input.on('pointerup', () => {
      this.isDrawing = false;
    });

    this.input.keyboard?.on('keydown-ESC', () => {
      audioSynth.play('ui_click');
      this.scene.start('TitleScene');
    });
  }

  makeToggle(x, y, w, text, initial, onChange) {
    let state = initial;
    const bg = this.add.rectangle(x + w / 2, y + 17, w, 34, 0x141b4d)
      .setStrokeStyle(2, state ? 0x58d66b : 0x2c3675)
      .setInteractive({ useHandCursor: true });
    const txt = this.add.text(x + w / 2, y + 17, `${text}: ${state ? 'ON' : 'OFF'}`, {
      fontFamily: FONT,
      fontSize: '8px',
      color: state ? '#58d66b' : '#9fb3d9'
    }).setOrigin(0.5);

    bg.on('pointerdown', () => {
      audioSynth.play('ui_click');
      state = !state;
      bg.setStrokeStyle(2, state ? 0x58d66b : 0x2c3675);
      txt.setText(`${text}: ${state ? 'ON' : 'OFF'}`);
      txt.setColor(state ? '#58d66b' : '#9fb3d9');
      onChange(state);
    });
    return { bg, txt };
  }

  makeActionButton(x, y, w, text, color, onClick) {
    const bg = this.add.rectangle(x + w / 2, y + 18, w, 36, 0x1d2766)
      .setStrokeStyle(2, color, 0.9)
      .setInteractive({ useHandCursor: true });
    const txt = this.add.text(x + w / 2, y + 18, text, {
      fontFamily: FONT,
      fontSize: '10px',
      color: '#f4f7ff'
    }).setOrigin(0.5);

    bg.on('pointerover', () => bg.setFillStyle(0x283585));
    bg.on('pointerout', () => bg.setFillStyle(0x1d2766));
    bg.on('pointerdown', onClick);
  }

  refreshPaletteHighlight() {
    for (const btn of this.paletteButtons) {
      const active = btn.ch === this.selectedTile;
      btn.bg.setFillStyle(active ? 0x283585 : 0x141b4d);
      btn.bg.setStrokeStyle(active ? 3 : 1.5, btn.color, active ? 1 : 0.6);
    }
  }

  paintAt(pointer) {
    const col = Math.floor((pointer.x - GRID_X) / CELL);
    const row = Math.floor((pointer.y - GRID_Y) / CELL);
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return;

    // Keep outer border solid so player cannot fall out of bounds unexpectedly
    if (row === 0 || row === GRID_ROWS - 1 || col === 0 || col === GRID_COLS - 1) return;

    const ch = pointer.rightButtonDown() ? '.' : this.selectedTile;
    if (this.grid[row][col] === ch) return;

    // Enforce unique Spawn (P) and Exit (E)
    if (ch === 'P' || ch === 'E') {
      for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          if (this.grid[r][c] === ch) this.grid[r][c] = '.';
        }
      }
    }

    this.grid[row][col] = ch;
    this.redrawGrid();
  }

  redrawGrid() {
    const g = this.gridGfx;
    g.clear();

    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const ch = this.grid[r][c];
        const x = GRID_X + c * CELL;
        const y = GRID_Y + r * CELL;

        let fill = 0x10163b;
        let label = '';
        if (ch === '#') fill = 0x1d2766;
        else if (ch === '^') { fill = 0x4d1428; label = '^'; }
        else if (ch === 'P') { fill = 0x263578; label = 'P'; }
        else if (ch === 'E') { fill = 0x194d2f; label = 'E'; }
        else if (ch === 'a') { fill = 0x124759; label = 'a'; }
        else if (ch === '1') { fill = 0x593912; label = '1'; }
        else if (ch === 'A') { fill = 0x663d14; label = 'A'; }

        g.fillStyle(fill, 1);
        g.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);

        if (ch === '#') {
          g.lineStyle(1, 0x2de2e6, 0.55);
          g.strokeRect(x + 1, y + 1, CELL - 2, CELL - 2);
        }

        this.tileLabels[r][c].setText(label);
      }
    }
  }

  buildCurrentLevel() {
    const rows = this.grid.map((r) => r.join(''));
    const levelObj = buildCustomLevelObject({
      rows,
      name: 'Custom Forge',
      par: 3,
      loopSeconds: 16,
      padSeconds: 2.0,
      echoPlatforms: this.echoPlatforms,
      echoBounce: this.echoBounce
    });
    return { levelObj, check: validateCustomLevel(levelObj) };
  }

  onPlaytest() {
    audioSynth.play('ui_click');
    const { levelObj, check } = this.buildCurrentLevel();
    if (!check.ok) {
      this.setStatus(`INVALID LEVEL: ${check.error}`, '#ff4d6d');
      return;
    }
    this.scene.start('GameScene', { customLevel: levelObj });
  }

  onShareUrl() {
    audioSynth.play('ui_click');
    const { levelObj, check } = this.buildCurrentLevel();
    if (!check.ok) {
      this.setStatus(`INVALID LEVEL: ${check.error}`, '#ff4d6d');
      return;
    }
    const code = encodeCustomLevel(levelObj);
    const url = `${window.location.origin}${window.location.pathname}?custom=${code}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    this.setStatus('SHARE URL COPIED TO CLIPBOARD!', '#58d66b');
  }

  onClear() {
    audioSynth.play('ui_click');
    this.grid = createDefaultCustomRows().map((r) => r.split(''));
    this.redrawGrid();
    this.setStatus('GRID RESET TO DEFAULT', '#ff9f1c');
  }

  setStatus(msg, color = '#2de2e6') {
    this.statusText.setText(msg);
    this.statusText.setColor(color);
  }
}
