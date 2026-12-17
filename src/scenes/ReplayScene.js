import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE, FONT_FAMILY } from '../config.js';

export default class ReplayScene extends Phaser.Scene {
  constructor() {
    super('ReplayScene');
  }

  init(data) {
    this.levelIndex = typeof data?.levelIndex === 'number' ? data.levelIndex : 0;
    this.parsedLevel = data?.parsedLevel || null;
    this.recordings = data?.recordings || [];
    this.chaptersUsed = data?.chaptersUsed || this.recordings.length || 1;
    this.stars = data?.stars || 1;
  }

  create() {
    const cx = CANVAS_WIDTH / 2;
    const cy = CANVAS_HEIGHT / 2;
    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);

    const name = this.parsedLevel ? this.parsedLevel.name : 'Level';
    const par = this.parsedLevel ? this.parsedLevel.par : 2;
    const starsStr = '★'.repeat(this.stars) + '☆'.repeat(3 - this.stars);

    this.add
      .text(cx, cy - 80, 'CHAPTER SUMMARY', {
        fontFamily: FONT_FAMILY,
        fontSize: '26px',
        color: PALETTE.orange
      })
      .setOrigin(0.5);

    this.add
      .text(cx, cy - 20, `${name} - ${this.chaptersUsed} chapters (par ${par})`, {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        color: PALETTE.white
      })
      .setOrigin(0.5);

    this.add
      .text(cx, cy + 32, starsStr, {
        fontFamily: FONT_FAMILY,
        fontSize: '32px',
        color: PALETTE.orange
      })
      .setOrigin(0.5);

    const replayBtn = this.add
      .text(cx, cy + 120, '[ PLAY AGAIN ]', {
        fontFamily: FONT_FAMILY,
        fontSize: '16px',
        color: PALETTE.cyan,
        backgroundColor: PALETTE.bgMid,
        padding: { x: 16, y: 10 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    replayBtn.on('pointerdown', () => {
      this.scene.start('GameScene', { levelIndex: this.levelIndex });
    });
  }
}
