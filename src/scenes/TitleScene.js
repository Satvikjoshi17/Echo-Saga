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
      .text(cx, cy - 80, 'ECHO SAGA', {
        fontFamily: FONT_FAMILY,
        fontSize: '56px',
        color: PALETTE.orange,
        stroke: PALETTE.white,
        strokeThickness: 4
      })
      .setOrigin(0.5);

    this.add
      .text(cx, cy + 4, 'Every attempt becomes a chapter. Every chapter becomes your ally.', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        color: PALETTE.white,
        align: 'center',
        wordWrap: { width: CANVAS_WIDTH - 160 }
      })
      .setOrigin(0.5);

    const playBtn = this.add
      .text(cx, cy + 104, '[ PLAY LEVEL 1 ]', {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: PALETTE.cyan,
        backgroundColor: PALETTE.bgMid,
        padding: { x: 20, y: 12 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    const startGame = () => {
      this.scene.start('GameScene', { levelIndex: 0 });
    };

    playBtn.on('pointerover', () => playBtn.setColor(PALETTE.orange));
    playBtn.on('pointerout', () => playBtn.setColor(PALETTE.cyan));
    playBtn.on('pointerdown', startGame);

    this._onKeyDown = (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        startGame();
      }
    };
    this.input.keyboard.on('keydown', this._onKeyDown);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.input.keyboard && this._onKeyDown) {
        this.input.keyboard.off('keydown', this._onKeyDown);
      }
    });
  }
}
