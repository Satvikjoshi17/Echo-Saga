import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE, FONT_FAMILY } from '../config.js';
import { LEVELS } from '../core/levels.js';
import { countMedals } from '../core/Medals.js';
import { loadSaveData, setMutedPreference } from '../systems/Storage.js';
import { buildEndingShareText, copyToClipboard } from '../systems/Share.js';
import { audioSynth } from '../systems/AudioSynth.js';
import { ParallaxBackground } from '../render/Effects.js';

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

export default class EndingScene extends Phaser.Scene {
  constructor() {
    super('EndingScene');
  }

  create() {
    const cx = CANVAS_WIDTH / 2;
    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);
    this.parallax = new ParallaxBackground(this);

    const save = loadSaveData();
    let totalStars = 0;
    let totalChapters = 0;
    let totalPar = 0;

    for (const lvl of LEVELS) {
      totalStars += Number(save.stars[lvl.id] || 0);
      totalChapters += Number(save.bestChapters[lvl.id] || lvl.par);
      totalPar += lvl.par;
    }

    this.add
      .rectangle(cx, CANVAS_HEIGHT / 2, CANVAS_WIDTH - 64, CANVAS_HEIGHT - 64)
      .setStrokeStyle(2, hexToInt(PALETTE.orange), 0.7)
      .setDepth(10);

    this.add
      .rectangle(cx, 134, 880, 146, hexToInt(PALETTE.bgDeep), 0.85)
      .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.35)
      .setDepth(10);

    this.add
      .text(cx, 92, 'THE SAGA IS WRITTEN', {
        fontFamily: FONT_FAMILY,
        fontSize: '36px',
        color: PALETTE.orange,
        stroke: PALETTE.white,
        strokeThickness: 4
      })
      .setOrigin(0.5)
      .setDepth(12);

    this.add
      .text(cx, 142, 'Every echo remembered. Every gate unsealed.', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: PALETTE.cyan
      })
      .setOrigin(0.5)
      .setDepth(12);

    const totalMedals = countMedals(save.medals);
    this.add
      .text(
        cx,
        184,
        `STARS: ${totalStars}/${LEVELS.length * 3}   CHAPTERS: ${totalChapters} (PAR ${totalPar})   MEDALS: ${totalMedals}/${LEVELS.length * 2}`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          color: PALETTE.white
        }
      )
      .setOrigin(0.5)
      .setDepth(12);

    // Compact per-level scorecard (fits all 9 Act I + Act II chapters cleanly)
    const cardY = 374;
    this.add
      .rectangle(cx, cardY, 860, 278, hexToInt(PALETTE.bgMid), 0.95)
      .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.65)
      .setDepth(10);

    LEVELS.forEach((lvl, i) => {
      const y = cardY - 108 + i * 27;
      const st = Number(save.stars[lvl.id] || 0);
      const ch = save.bestChapters[lvl.id] ?? '-';
      const starsStr = '★'.repeat(st) + '☆'.repeat(3 - st);

      this.add
        .text(cx - 390, y, `${lvl.id}. ${lvl.name.toUpperCase()}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          color: lvl.echoPlatforms ? PALETTE.cyan : PALETTE.white
        })
        .setOrigin(0, 0.5)
        .setDepth(12);

      if (lvl.echoPlatforms) {
        this.add
          .text(cx + 8, y, 'HARD-LIGHT', {
            fontFamily: FONT_FAMILY,
            fontSize: '8px',
            color: PALETTE.cyan
          })
          .setOrigin(0.5, 0.5)
          .setDepth(12);
      }

      this.add
        .text(cx + 185, y, `${ch} CH (PAR ${lvl.par})`, {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          color: PALETTE.cyan
        })
        .setOrigin(0.5, 0.5)
        .setDepth(12);

      const m = save.medals?.[lvl.id];
      if (m && (m.swift || m.flawless)) {
        const mTxt = m.swift && m.flawless ? 'S+F' : m.swift ? 'S' : 'F';
        this.add
          .text(cx + 286, y, mTxt, {
            fontFamily: FONT_FAMILY,
            fontSize: '9px',
            color: PALETTE.grassTop
          })
          .setOrigin(0.5, 0.5)
          .setDepth(12);
      }

      this.add
        .text(cx + 390, y, starsStr, {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          color: st > 0 ? PALETTE.orange : '#50598a'
        })
        .setOrigin(1, 0.5)
        .setDepth(12);
    });

    const btnDefs = [
      {
        label: 'SHARE SAGA',
        action: async () => {
          const text = buildEndingShareText({
            totalStars,
            maxStars: LEVELS.length * 3,
            totalChapters,
            totalPar
          });
          const ok = await copyToClipboard(text);
          if (this.statusText && this.statusText.scene) {
            this.statusText.setText(ok ? 'COPIED TO CLIPBOARD!' : 'COPY FAILED');
          }
        }
      },
      {
        label: 'LEVELS',
        action: () => this.scene.start('LevelSelectScene')
      },
      {
        label: 'HOME',
        action: () => this.scene.start('TitleScene', { showMenu: true })
      }
    ];

    this.selectedIdx = 0;
    this.buttons = [];
    const btnY = 564;
    const spacing = 240;
    const startX = cx - spacing;

    btnDefs.forEach((def, idx) => {
      const bx = startX + idx * spacing;
      const box = this.add
        .rectangle(bx, btnY, 200, 44, hexToInt(PALETTE.bgMid), 0.96)
        .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.75)
        .setDepth(10)
        .setInteractive({ useHandCursor: true });

      const txt = this.add
        .text(bx, btnY, def.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          color: PALETTE.white
        })
        .setOrigin(0.5)
        .setDepth(12);

      box.on('pointerover', () => {
        this.selectedIdx = idx;
        this._refreshButtons();
      });
      box.on('pointerdown', () => {
        audioSynth.resume();
        audioSynth.play('ui_click');
        def.action();
      });

      this.buttons.push({ box, txt, def });
    });

    this.statusText = this.add
      .text(cx, 620, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: PALETTE.grassTop
      })
      .setOrigin(0.5)
      .setDepth(12);

    this._refreshButtons();

    this._onKeyDown = (event) => {
      const k = event.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
        this.selectedIdx = (this.selectedIdx + this.buttons.length - 1) % this.buttons.length;
        audioSynth.play('ui_click');
        this._refreshButtons();
      } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
        this.selectedIdx = (this.selectedIdx + 1) % this.buttons.length;
        audioSynth.play('ui_click');
        this._refreshButtons();
      } else if (k === 'Enter' || k === ' ') {
        audioSynth.play('ui_click');
        this.buttons[this.selectedIdx].def.action();
      } else if (k === 'm' || k === 'M') {
        const nextMuted = !audioSynth.muted;
        audioSynth.setMuted(nextMuted);
        this.registry.set('muted', nextMuted);
        setMutedPreference(nextMuted);
        if (!nextMuted) audioSynth.play('ui_click');
      } else if (k === 'Escape') {
        audioSynth.play('ui_click');
        this.scene.start('TitleScene');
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

  _refreshButtons() {
    for (let i = 0; i < this.buttons.length; i++) {
      const b = this.buttons[i];
      const active = i === this.selectedIdx;
      b.box.setStrokeStyle(2, hexToInt(active ? PALETTE.orange : PALETTE.cyan), 1);
      b.box.setFillStyle(hexToInt(active ? PALETTE.stone : PALETTE.bgMid), 0.95);
      b.txt.setColor(active ? PALETTE.orange : PALETTE.white);
    }
  }
}
