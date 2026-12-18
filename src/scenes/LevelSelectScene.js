import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE, FONT_FAMILY } from '../config.js';
import { FEATURES } from '../config/features.js';
import { LEVELS } from '../core/levels.js';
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

  create() {
    const cx = CANVAS_WIDTH / 2;
    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);
    this.parallax = FEATURES.backdrops
      ? new Backdrop(this, 1, { tier: 2 })
      : new ParallaxBackground(this);

    this.saveData = loadSaveData();
    this.selectedIdx = Math.min(LEVELS.length - 1, Math.max(0, this.saveData.unlocked - 1));

    this.add
      .rectangle(cx, 46, 520, 42, hexToInt(PALETTE.bgDeep), 0.88)
      .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.4)
      .setDepth(10);

    this.add
      .text(cx, 46, 'CHRONICLE ARCHIVE', {
        fontFamily: FONT_FAMILY,
        fontSize: '22px',
        color: PALETTE.orange,
        stroke: PALETTE.white,
        strokeThickness: 3
      })
      .setOrigin(0.5)
      .setDepth(12);

    this.add
      .text(cx - 526, 86, 'ACT I — CLOCKWORK ARCHIVE', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.orange
      })
      .setOrigin(0, 0.5)
      .setDepth(12);
    this.add
      .rectangle(cx + 128, 86, 796, 1.5, hexToInt(PALETTE.orange), 0.35)
      .setDepth(11);

    this.add
      .text(cx - 526, 398, 'ACT II — HARD-LIGHT VAULT', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.cyan
      })
      .setOrigin(0, 0.5)
      .setDepth(12);
    this.add
      .rectangle(cx + 132, 398, 788, 1.5, hexToInt(PALETTE.cyan), 0.5)
      .setDepth(11);

    this.cards = [];
    const cols = 3;
    const cardW = 340;
    const cardH = 114;
    const gapX = 36;
    const startX = cx - (cardW + gapX);

    LEVELS.forEach((lvl, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (cardW + gapX);
      const y = row < 2 ? 158 + row * (cardH + 18) : 472;

      const unlocked = FEATURES.unlockAll || lvl.id <= this.saveData.unlocked;
      const isAct2 = Boolean(lvl.echoPlatforms || lvl.act === 2);
      const stars = Number(this.saveData.stars[lvl.id] || 0);
      const bestChap = this.saveData.bestChapters[lvl.id];

      const cardFill = isAct2 ? 0x18235e : hexToInt(PALETTE.bgMid);
      const strokeAlpha = unlocked ? (isAct2 ? 0.92 : 0.7) : isAct2 ? 0.4 : 0.25;
      const bg = this.add
        .rectangle(x, y, cardW, cardH, cardFill, unlocked ? 0.96 : 0.72)
        .setStrokeStyle(2, hexToInt(PALETTE.cyan), strokeAlpha)
        .setDepth(10);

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

      const idLabel = String(lvl.id).padStart(2, '0');
      this.add
        .text(x - cardW / 2 + 14, y - cardH / 2 + 12, idLabel, {
          fontFamily: FONT_FAMILY,
          fontSize: '16px',
          color: unlocked ? PALETTE.cyan : '#5c6499'
        })
        .setOrigin(0, 0)
        .setDepth(12);

      this.add
        .text(x + cardW / 2 - 14, y - cardH / 2 + 16, `PAR ${lvl.par}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          color: unlocked ? PALETTE.white : '#5c6499'
        })
        .setOrigin(1, 0)
        .setDepth(12);

      if (isAct2) {
        this.add
          .rectangle(x, y - cardH / 2 + 20, 112, 18, hexToInt(PALETTE.bgDeep), 0.95)
          .setStrokeStyle(1, hexToInt(PALETTE.cyan), unlocked ? 0.9 : 0.42)
          .setDepth(11);
        this.add
          .text(x, y - cardH / 2 + 20, 'HARD-LIGHT', {
            fontFamily: FONT_FAMILY,
            fontSize: '8px',
            color: unlocked ? PALETTE.cyan : '#6e8ea8'
          })
          .setOrigin(0.5)
          .setDepth(12);
      }

      this.add
        .text(x, y - 10, lvl.name.toUpperCase(), {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          color: unlocked ? PALETTE.white : '#6e76a8',
          align: 'center',
          wordWrap: { width: cardW - 28 }
        })
        .setOrigin(0.5)
        .setDepth(12);

      if (unlocked) {
        const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
        this.add
          .text(x, y + 20, starStr, {
            fontFamily: FONT_FAMILY,
            fontSize: '18px',
            color: stars > 0 ? PALETTE.orange : '#50598a'
          })
          .setOrigin(0.5)
          .setDepth(12);

        const lvlMedals = this.saveData.medals?.[lvl.id];
        const medalTag =
          lvlMedals?.swift && lvlMedals?.flawless
            ? ' • SWIFT+FLAWLESS'
            : lvlMedals?.swift
              ? ' • SWIFT'
              : lvlMedals?.flawless
                ? ' • FLAWLESS'
                : '';
        const bestLabel =
          typeof bestChap === 'number'
            ? `BEST: ${bestChap} CH${medalTag}`
            : lvl.chapterTitle.toUpperCase();
        this.add
          .text(x, y + 46, bestLabel, {
            fontFamily: FONT_FAMILY,
            fontSize: '8px',
            color: lvlMedals?.flawless ? PALETTE.grassTop : PALETTE.cyan
          })
          .setOrigin(0.5)
          .setDepth(12);
      } else {
        // Drawn pixel lock icon
        const lockGfx = this.add.graphics().setDepth(12);
        lockGfx.lineStyle(2.5, 0x7c84b8, 1);
        lockGfx.strokeRect(x - 9, y + 12, 18, 14);
        lockGfx.beginPath();
        lockGfx.arc(x, y + 12, 6, Math.PI, 0, false);
        lockGfx.strokePath();

        this.add
          .text(x, y + 44, 'LOCKED', {
            fontFamily: FONT_FAMILY,
            fontSize: '10px',
            color: '#7c84b8'
          })
          .setOrigin(0.5)
          .setDepth(12);
      }

      this.cards.push({ bg, unlocked, idx, isAct2 });
    });

    // Back button (index LEVELS.length in keyboard nav)
    const backBtn = this.add
      .rectangle(cx, CANVAS_HEIGHT - 84, 240, 44, hexToInt(PALETTE.bgMid), 0.96)
      .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.7)
      .setDepth(10)
      .setInteractive({ useHandCursor: true });
    const backTxt = this.add
      .text(cx, CANVAS_HEIGHT - 84, 'HOME', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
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
      .rectangle(cx, CANVAS_HEIGHT - 24, 620, 24, hexToInt(PALETTE.bgDeep), 0.85)
      .setDepth(10);
    this.add
      .text(cx, CANVAS_HEIGHT - 24, 'ARROWS: NAVIGATE   ENTER/SPACE: PLAY   ESC: HOME', {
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
        audioSynth.play('ui_click');
        this._refreshSelection();
      } else if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
        this.selectedIdx = (this.selectedIdx + LEVELS.length) % (LEVELS.length + 1);
        audioSynth.play('ui_click');
        this._refreshSelection();
      } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
        if (this.selectedIdx < LEVELS.length) {
          this.selectedIdx = this.selectedIdx + 3 < LEVELS.length ? this.selectedIdx + 3 : LEVELS.length;
        } else {
          this.selectedIdx = 0;
        }
        audioSynth.play('ui_click');
        this._refreshSelection();
      } else if (k === 'ArrowUp' || k === 'w' || k === 'W') {
        if (this.selectedIdx === LEVELS.length) {
          this.selectedIdx = Math.max(0, LEVELS.length - 2);
        } else if (this.selectedIdx >= 3) {
          this.selectedIdx -= 3;
        } else {
          this.selectedIdx = LEVELS.length;
        }
        audioSynth.play('ui_click');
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
      const stroke = active ? PALETTE.orange : PALETTE.cyan;
      const alpha = active ? 1 : card.unlocked ? (card.isAct2 ? 0.92 : 0.65) : card.isAct2 ? 0.4 : 0.25;
      card.bg.setStrokeStyle(active ? 3 : 2, hexToInt(stroke), alpha);
    }
    const backActive = this.selectedIdx === LEVELS.length;
    this.backItem.box.setStrokeStyle(2, hexToInt(backActive ? PALETTE.orange : PALETTE.cyan), 1);
    this.backItem.txt.setColor(backActive ? PALETTE.orange : PALETTE.white);
  }
}
