import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE, FONT_FAMILY } from '../config.js';
import { generateTextures } from '../render/Textures.js';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  async create() {
    const cx = CANVAS_WIDTH / 2;
    const cy = CANVAS_HEIGHT / 2;

    const loadingText = this.add
      .text(cx, cy, 'LOADING...', {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: PALETTE.cyan
      })
      .setOrigin(0.5);

    try {
      if (typeof document !== 'undefined' && document.fonts && document.fonts.load) {
        await document.fonts.load('48px "Press Start 2P"');
        await document.fonts.ready;
      }
    } catch {
      // Proceed with fallback monospace font if font API fails.
    }

    generateTextures(this);
    loadingText.destroy();
    this.scene.start('TitleScene');
  }
}
