import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE, FONT_FAMILY } from '../config.js';
import { FEATURES } from '../config/features.js';
import { LEVELS } from '../core/levels.js';
import { countMedals } from '../core/Medals.js';
import { loadSaveData, setMutedPreference } from '../systems/Storage.js';
import { audioSynth } from '../systems/AudioSynth.js';
import { ParallaxBackground } from '../render/Effects.js';
import { Backdrop } from '../render/Backdrop.js';

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

export default class LevelSelectScene extends Phaser.Scene {
  constructor() {
    super('LevelSelectScene');
  }

  _drawMiniBlueprint(cx, cy, lvl, unlocked, isAct2) {
    const mapW = 96;
    const mapH = 54;
    const left = cx - mapW / 2;
    const top = cy - mapH / 2;

    const g = this.add.graphics().setDepth(12);
    g.fillStyle(0x070a22, 0.94);
    g.fillRect(left, top, mapW, mapH);
    g.lineStyle(1, hexToInt(isAct2 ? PALETTE.cyan : PALETTE.orange), unlocked ? 0.55 : 0.2);
    g.strokeRect(left, top, mapW, mapH);

    const rows = lvl.rows || [];
    const cellW = mapW / 32;
    const cellH = mapH / 18;
    const wallColor = isAct2 ? 0x264b75 : 0x2a3775;

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        const rx = left + c * cellW;
        const ry = top + r * cellH;
        if (ch === '#') {
          g.fillStyle(wallColor, unlocked ? 0.92 : 0.45);
          g.fillRect(rx, ry, Math.ceil(cellW), Math.ceil(cellH));
        } else if (ch === '^') {
          g.fillStyle(hexToInt(PALETTE.danger), unlocked ? 0.95 : 0.4);
          g.fillRect(rx, ry + cellH * 0.4, Math.ceil(cellW), Math.ceil(cellH * 0.6));
        } else if (ch >= 'A' && ch <= 'D') {
          g.fillStyle(hexToInt(PALETTE.orange), unlocked ? 0.9 : 0.35);
          g.fillRect(rx + cellW * 0.25, ry, Math.max(1.5, cellW * 0.5), Math.ceil(cellH));
        } else if (ch === 'E') {
          g.fillStyle(hexToInt(PALETTE.cyan), 1);
          g.fillRect(rx - 0.5, ry - 0.5, Math.ceil(cellW + 1), Math.ceil(cellH + 1));
        } else if (ch === 'P') {
          g.fillStyle(hexToInt(PALETTE.white), 0.9);
          g.fillRect(rx, ry, Math.ceil(cellW), Math.ceil(cellH));
        }
      }
    }
  }

  create() {
    const cx = CANVAS_WIDTH / 2;
    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);
    this.parallax = FEATURES.backdrops
      ? new Backdrop(this, 1, { tier: 2 })
      : new ParallaxBackground(this);

    this.saveData = loadSaveData();
    this.selectedIdx = Math.min(LEVELS.length - 1, Math.max(0, this.saveData.unlocked - 1));

    // Compute progress totals for archive header
    let totalStars = 0;
    for (const lvl of LEVELS) {
      totalStars += Number(this.saveData.stars[lvl.id] || 0);
    }
    const totalMedals = countMedals(this.saveData.medals);

    // Header banner
    this.add
      .rectangle(cx, 44, 1112, 46, hexToInt(PALETTE.bgDeep), 0.9)
      .setStrokeStyle(1.5, hexToInt(PALETTE.cyan), 0.48)
      .setDepth(10);
    this.add
      .text(108, 44, 'CHRONICLE ARCHIVE', {
        fontFamily: FONT_FAMILY,
        fontSize: '20px',
        color: PALETTE.orange,
        stroke: PALETTE.white,
        strokeThickness: 2
      })
      .setOrigin(0, 0.5)
      .setDepth(12);
    this.add
      .text(
        1172,
        44,
        `★ ${totalStars}/${LEVELS.length * 3}   ◆ ${totalMedals}/${LEVELS.length * 2} MEDALS`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          color: PALETTE.cyan
        }
      )
      .setOrigin(1, 0.5)
      .setDepth(12);

    // Act I-IV Legend strip aligned cleanly with 5x3 grid (52..1228)
    this.add
      .text(52, 84, 'ACT I: CLOCKWORK (1-6)  •  ACT II: HARD-LIGHT (7-9)  •  ACT III: BOUNCE (10-12)  •  ACT IV: PHASE (13-15)', {
        fontFamily: FONT_FAMILY,
        fontSize: '8px',
        color: PALETTE.white
      })
      .setOrigin(0, 0.5)
      .setAlpha(0.85)
      .setDepth(12);

    this.cards = [];
    const cols = 5;
    const cardW = 224;
    const cardH = 126;
    const gapX = 14;
    const gapY = 20;
    const totalW = cols * cardW + (cols - 1) * gapX;
    const startX = cx - totalW / 2 + cardW / 2;

    LEVELS.forEach((lvl, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (cardW + gapX);
      const y = 172 + row * (cardH + gapY);

      const unlocked = FEATURES.unlockAll || lvl.id <= this.saveData.unlocked;
      const isAct4 = Boolean(lvl.act === 4);
      const isAct3 = !isAct4 && Boolean(lvl.echoBounce || lvl.act === 3);
      const isAct2 = !isAct4 && !isAct3 && Boolean(lvl.echoPlatforms || lvl.act === 2);
      const stars = Number(this.saveData.stars[lvl.id] || 0);
      const bestChap = this.saveData.bestChapters[lvl.id];

      const accentHex = isAct4 ? '#9b7bff' : isAct3 ? '#ff5edb' : isAct2 ? PALETTE.cyan : PALETTE.orange;
      const cardFill = isAct4 ? 0x19133d : isAct3 ? 0x1e1142 : isAct2 ? 0x101c48 : hexToInt(PALETTE.bgMid);
      const strokeAlpha = unlocked ? (isAct4 || isAct3 || isAct2 ? 0.9 : 0.65) : 0.28;

      const bg = this.add
        .rectangle(x, y, cardW, cardH, cardFill, unlocked ? 0.95 : 0.72)
        .setStrokeStyle(2, hexToInt(accentHex), strokeAlpha)
        .setDepth(10);

      // Left architectural accent strip
      const pillar = this.add
        .rectangle(x - cardW / 2 + 2.5, y, 5, cardH, hexToInt(accentHex), unlocked ? 0.92 : 0.35)
        .setDepth(11);

      if (unlocked) {
        bg.setInteractive({ useHandCursor: true });
        bg.on('pointerover', () => {
          if (this.selectedIdx !== idx) {
            this.selectedIdx = idx;
            audioSynth.playHover();
            this._refreshSelection();
          }
        });
        bg.on('pointerdown', () => {
          audioSynth.resume();
          audioSynth.play('ui_click');
          this.scene.start('GameScene', { levelIndex: idx });
        });
      }

      const textLeft = x - cardW / 2 + 16;
      const idStr = `CH ${String(lvl.id).padStart(2, '0')}`;
      this.add
        .text(textLeft, y - cardH / 2 + 16, `${idStr}  •  PAR ${lvl.par}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '8px',
          color: unlocked ? accentHex : '#5c6499'
        })
        .setOrigin(0, 0.5)
        .setDepth(12);

      // Top-right badge for Act II / Act III / Act IV
      if (isAct4 || isAct3 || isAct2) {
        const badgeLabel = isAct4 ? 'PHASE' : isAct3 ? 'BOUNCE' : 'HARD-LIGHT';
        this.add
          .rectangle(x + cardW / 2 - 46, y - cardH / 2 + 16, 76, 15, hexToInt(PALETTE.bgDeep), 0.95)
          .setStrokeStyle(1, hexToInt(accentHex), unlocked ? 0.9 : 0.4)
          .setDepth(11);
        this.add
          .text(x + cardW / 2 - 46, y - cardH / 2 + 16, badgeLabel, {
            fontFamily: FONT_FAMILY,
            fontSize: '7px',
            color: unlocked ? accentHex : '#6e8ea8'
          })
          .setOrigin(0.5)
          .setDepth(12);
      }

      // Level Name (left column)
      this.add
        .text(textLeft, y - 16, lvl.name.toUpperCase(), {
          fontFamily: FONT_FAMILY,
          fontSize: '9px',
          color: unlocked ? PALETTE.white : '#6e76a8',
          wordWrap: { width: 110 }
        })
        .setOrigin(0, 0.5)
        .setDepth(12);

      // Mini Blueprint preview on the right side of every card
      this._drawMiniBlueprint(x + cardW / 2 - 52, y + 14, lvl, unlocked, isAct2 || isAct3 || isAct4);

      if (unlocked) {
        const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
        this.add
          .text(textLeft, y + 15, starStr, {
            fontFamily: FONT_FAMILY,
            fontSize: '16px',
            color: stars > 0 ? PALETTE.orange : '#444c7a'
          })
          .setOrigin(0, 0.5)
          .setDepth(12);

        const lvlMedals = this.saveData.medals?.[lvl.id];
        const medalTag =
          lvlMedals?.swift && lvlMedals?.flawless
            ? ' • S+F'
            : lvlMedals?.swift
              ? ' • SWIFT'
              : lvlMedals?.flawless
                ? ' • FLAWLESS'
                : '';
        const bestLabel =
          typeof bestChap === 'number' ? `BEST ${bestChap} CH${medalTag}` : 'UNPLAYED';
        this.add
          .text(textLeft, y + 43, bestLabel, {
            fontFamily: FONT_FAMILY,
            fontSize: '8px',
            color: lvlMedals?.flawless ? PALETTE.grassTop : PALETTE.cyan
          })
          .setOrigin(0, 0.5)
          .setDepth(12);
      } else {
        const lockGfx = this.add.graphics().setDepth(12);
        lockGfx.lineStyle(2, 0x7c84b8, 1);
        lockGfx.strokeRect(textLeft + 2, y + 12, 14, 12);
        lockGfx.beginPath();
        lockGfx.arc(textLeft + 9, y + 12, 5, Math.PI, 0, false);
        lockGfx.strokePath();

        this.add
          .text(textLeft + 24, y + 18, 'LOCKED', {
            fontFamily: FONT_FAMILY,
            fontSize: '9px',
            color: '#7c84b8'
          })
          .setOrigin(0, 0.5)
          .setDepth(12);
      }

      this.cards.push({ bg, pillar, unlocked, idx, isAct2, accentHex });
    });

    // Home button (index LEVELS.length in keyboard nav)
    const backBtn = this.add
      .rectangle(cx, CANVAS_HEIGHT - 96, 240, 44, hexToInt(PALETTE.bgMid), 0.96)
      .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.75)
      .setDepth(10)
      .setInteractive({ useHandCursor: true });
    const backTxt = this.add
      .text(cx, CANVAS_HEIGHT - 96, 'HOME', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: PALETTE.white
      })
      .setOrigin(0.5)
      .setDepth(12);

    backBtn.on('pointerover', () => {
      if (this.selectedIdx !== LEVELS.length) {
        this.selectedIdx = LEVELS.length;
        audioSynth.playHover();
        this._refreshSelection();
      }
    });
    backBtn.on('pointerdown', () => {
      audioSynth.play('ui_click');
      this.scene.start('TitleScene', { showMenu: true });
    });
    this.backItem = { box: backBtn, txt: backTxt };

    this.add
      .rectangle(cx, CANVAS_HEIGHT - 28, 660, 26, hexToInt(PALETTE.bgDeep), 0.88)
      .setDepth(10);
    this.add
      .text(cx, CANVAS_HEIGHT - 28, 'ARROWS: NAVIGATE   ENTER/SPACE: PLAY   ESC: HOME', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.cyan
      })
      .setOrigin(0.5)
      .setDepth(12);

    this._refreshSelection();

    this._onKeyDown = (event) => {
      audioSynth.resume();
      const k = event.key;
      if (k === 'Escape' || k === 'Backspace') {
        audioSynth.play('ui_click');
        this.scene.start('TitleScene', { showMenu: true });
        return;
      }
      if (k === 'ArrowRight' || k === 'd' || k === 'D') {
        this.selectedIdx = (this.selectedIdx + 1) % (LEVELS.length + 1);
        audioSynth.playHover();
        this._refreshSelection();
      } else if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
        this.selectedIdx = (this.selectedIdx + LEVELS.length) % (LEVELS.length + 1);
        audioSynth.playHover();
        this._refreshSelection();
      } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
        if (this.selectedIdx < LEVELS.length) {
          this.selectedIdx = this.selectedIdx + 5 < LEVELS.length ? this.selectedIdx + 5 : LEVELS.length;
        } else {
          this.selectedIdx = 0;
        }
        audioSynth.playHover();
        this._refreshSelection();
      } else if (k === 'ArrowUp' || k === 'w' || k === 'W') {
        if (this.selectedIdx === LEVELS.length) {
          this.selectedIdx = Math.max(0, LEVELS.length - 3);
        } else if (this.selectedIdx >= 5) {
          this.selectedIdx -= 5;
        } else {
          this.selectedIdx = LEVELS.length;
        }
        audioSynth.playHover();
        this._refreshSelection();
      } else if (k === 'm' || k === 'M') {
        const nextMuted = !audioSynth.muted;
        audioSynth.setMuted(nextMuted);
        this.registry.set('muted', nextMuted);
        setMutedPreference(nextMuted);
        if (!nextMuted) audioSynth.play('ui_click');
      } else if (k === 'Enter' || k === ' ') {
        if (this.selectedIdx === LEVELS.length) {
          audioSynth.play('ui_click');
          this.scene.start('TitleScene', { showMenu: true });
        } else {
          const card = this.cards[this.selectedIdx];
          if (card && card.unlocked) {
            audioSynth.play('ui_click');
            this.scene.start('GameScene', { levelIndex: card.idx });
          }
        }
      }
    };

    this.input.keyboard.on('keydown', this._onKeyDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.input.keyboard && this._onKeyDown) {
        this.input.keyboard.off('keydown', this._onKeyDown);
      }
      if (this.parallax) {
        this.parallax.destroy();
        this.parallax = null;
      }
    });
  }

  update(_time, delta) {
    if (this.parallax) {
      this.parallax.update(Math.min(delta, 100) / 1000);
    }
  }

  _refreshSelection() {
    for (let i = 0; i < this.cards.length; i++) {
      const card = this.cards[i];
      const active = i === this.selectedIdx;
      const stroke = active ? PALETTE.white : card.accentHex;
      const alpha = active ? 1 : card.unlocked ? (card.isAct2 ? 0.85 : 0.58) : 0.25;
      card.bg.setStrokeStyle(active ? 3 : 1.5, hexToInt(stroke), alpha);
      card.bg.setFillStyle(
        active ? (card.isAct2 ? 0x1a2d6b : 0x1d2766) : card.isAct2 ? 0x101c48 : hexToInt(PALETTE.bgMid),
        card.unlocked ? 0.96 : 0.72
      );
      card.pillar.setFillStyle(hexToInt(active ? PALETTE.orange : card.accentHex), active ? 1 : 0.85);
    }
    const backActive = this.selectedIdx === LEVELS.length;
    this.backItem.box.setStrokeStyle(2, hexToInt(backActive ? PALETTE.orange : PALETTE.cyan), 1);
    this.backItem.txt.setColor(backActive ? PALETTE.orange : PALETTE.white);
  }
}
