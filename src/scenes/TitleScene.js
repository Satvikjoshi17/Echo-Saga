import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE, FONT_FAMILY } from '../config.js';

export default class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene');
  }

  create() {
    const cx = CANVAS_WIDTH / 2;
    const cy = CANVAS_HEIGHT / 2;

    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);

    this.add
      .rectangle(cx, cy, CANVAS_WIDTH - 48, CANVAS_HEIGHT - 48)
      .setStrokeStyle(2, 0x2de2e6, 0.35);

    this.add
      .text(cx, cy - 56, 'ECHO SAGA', {
        fontFamily: FONT_FAMILY,
        fontSize: '56px',
        color: PALETTE.orange,
        stroke: PALETTE.white,
        strokeThickness: 4
      })
      .setOrigin(0.5);

    this.add
      .text(cx, cy + 28, 'Every attempt becomes a chapter. Every chapter becomes your ally.', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        color: PALETTE.white,
        align: 'center',
        wordWrap: { width: CANVAS_WIDTH - 160 }
      })
      .setOrigin(0.5);

    this.add
      .text(cx, cy + 120, 'SYSTEM READY', {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: PALETTE.cyan
      })
      .setOrigin(0.5);
  }
}
