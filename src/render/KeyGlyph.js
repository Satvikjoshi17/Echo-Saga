import { PALETTE, FONT_FAMILY } from '../config.js';

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

/**
 * Procedural keycap glyph (ENTER / ECHO) floating above the hero during cold-open hints.
 */
export class KeyGlyph {
  constructor(scene) {
    this.scene = scene;
    this.visible = false;
    this.pulseTime = 0;

    this.container = scene.add.container(0, 0).setDepth(90).setVisible(false);
    this.shadow = scene.add
      .rectangle(0, 3, 72, 24, hexToInt(PALETTE.bgDeep), 0.9)
      .setStrokeStyle(1, hexToInt(PALETTE.orange), 0.5);
    this.cap = scene.add
      .rectangle(0, 0, 72, 24, hexToInt(PALETTE.stone), 0.96)
      .setStrokeStyle(2, hexToInt(PALETTE.orange), 1);
    this.label = scene.add
      .text(0, 0, 'ENTER', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.white
      })
      .setOrigin(0.5);

    this.container.add([this.shadow, this.cap, this.label]);
  }

  show(text = 'ENTER') {
    this.label.setText(text);
    const w = Math.max(66, this.label.width + 20);
    this.shadow.width = w;
    this.cap.width = w;
    this.visible = true;
    this.container.setVisible(true);
  }

  hide() {
    this.visible = false;
    this.container.setVisible(false);
  }

  update(x, y, dtSec) {
    if (!this.visible) return;
    this.pulseTime += dtSec * 5;
    const bob = Math.sin(this.pulseTime) * 3;
    const scale = 1 + Math.sin(this.pulseTime * 1.3) * 0.06;
    this.container.setPosition(x, y + bob);
    this.container.setScale(scale);
  }

  destroy() {
    this.container.destroy();
  }
}
