import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE, ECHO_COLORS, FONT_FAMILY } from '../config.js';
import { audioSynth } from '../systems/AudioSynth.js';
import { setMutedPreference } from '../systems/Storage.js';
import { ParallaxBackground } from '../render/Effects.js';

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

export default class HowToPlayScene extends Phaser.Scene {
  constructor() {
    super('HowToPlayScene');
  }

  create() {
    const cx = CANVAS_WIDTH / 2;
    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);
    this.parallax = new ParallaxBackground(this);

    this.add
      .rectangle(cx, 54, 420, 52, hexToInt(PALETTE.bgDeep), 0.88)
      .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.4)
      .setDepth(10);

    this.add
      .text(cx, 54, 'HOW TO PLAY', {
        fontFamily: FONT_FAMILY,
        fontSize: '28px',
        color: PALETTE.orange,
        stroke: PALETTE.white,
        strokeThickness: 3
      })
      .setOrigin(0.5)
      .setDepth(12);

    const panels = [
      {
        title: '1. RUN TO A PLATE',
        desc: 'Every move you make is recorded as a Chapter.',
        draw: (px, py) => {
          this.add.rectangle(px, py + 28, 220, 12, hexToInt(PALETTE.stone)).setDepth(12);
          this.add.image(px + 20, py + 4, 'plate_on').setOrigin(0.5, 0.5).setDepth(13);
          this.add.image(px + 20, py - 8, 'hero_run_0').setOrigin(0.5, 0.5).setDepth(14);
          this.add.image(px + 85, py - 10, 'door_closed_tile').setOrigin(0.5, 0.5).setDepth(13);
        }
      },
      {
        title: '2. PRESS ENTER',
        desc: 'Commit your run. You reset, and your Echo replays!',
        draw: (px, py) => {
          this.add.rectangle(px, py + 28, 220, 12, hexToInt(PALETTE.stone)).setDepth(12);
          this.add.image(px + 20, py + 4, 'plate_on').setOrigin(0.5, 0.5).setDepth(13);
          this.add
            .image(px + 20, py - 8, 'echo_idle_0')
            .setOrigin(0.5, 0.5)
            .setTint(hexToInt(ECHO_COLORS[0]))
            .setAlpha(0.75)
            .setDepth(14);
          this.add
            .text(px - 60, py - 24, 'ENTER', {
              fontFamily: FONT_FAMILY,
              fontSize: '11px',
              color: PALETTE.orange
            })
            .setOrigin(0.5)
            .setDepth(14);
        }
      },
      {
        title: '3. REACH THE EXIT',
        desc: 'Your Echo holds plates & pads while you escape!',
        draw: (px, py) => {
          this.add.rectangle(px, py + 28, 220, 12, hexToInt(PALETTE.stone)).setDepth(12);
          this.add.image(px - 60, py + 4, 'plate_on').setOrigin(0.5, 0.5).setDepth(13);
          this.add
            .image(px - 60, py - 8, 'echo_idle_0')
            .setOrigin(0.5, 0.5)
            .setTint(hexToInt(ECHO_COLORS[0]))
            .setAlpha(0.75)
            .setDepth(14);
          this.add.image(px + 10, py - 10, 'door_open_tile').setOrigin(0.5, 0.5).setDepth(13);
          this.add.image(px + 50, py - 8, 'hero_run_2').setOrigin(0.5, 0.5).setDepth(14);
          this.add.image(px + 92, py - 8, 'exit_ring_0').setOrigin(0.5, 0.5).setDepth(13);
        }
      }
    ];

    const panelW = 360;
    const panelH = 230;
    const gap = 36;
    const startX = cx - (panelW + gap);
    const panelY = 225;

    panels.forEach((p, idx) => {
      const px = startX + idx * (panelW + gap);
      this.add
        .rectangle(px, panelY, panelW, panelH, hexToInt(PALETTE.bgMid), 0.96)
        .setStrokeStyle(2, hexToInt(PALETTE.cyan), 0.75)
        .setDepth(10);
      this.add
        .text(px, panelY - 84, p.title, {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          color: PALETTE.cyan
        })
        .setOrigin(0.5)
        .setDepth(12);

      p.draw(px, panelY - 6);

      this.add
        .text(px, panelY + 76, p.desc, {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          color: PALETTE.white,
          align: 'center',
          wordWrap: { width: panelW - 32 }
        })
        .setOrigin(0.5)
        .setDepth(12);
    });

    // Controls box
    this.add
      .rectangle(cx, 480, 1152, 200, hexToInt(PALETTE.bgMid), 0.95)
      .setStrokeStyle(2, hexToInt(PALETTE.orange), 0.7)
      .setDepth(10);

    this.add
      .text(cx, 404, 'CONTROLS', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        color: PALETTE.orange
      })
      .setOrigin(0.5)
      .setDepth(12);

    const leftControls = [
      'A / D or LEFT / RIGHT : Move',
      'SPACE / W / UP        : Jump (hold for higher)',
      'ENTER                 : Commit Chapter -> Echo',
      'R                     : Retry Current Chapter',
      'SHIFT + R             : Restart Full Level'
    ].join('\n');

    const rightControls = [
      'Z       : Undo Last Echo',
      'H / ?   : Toggle Level Hint',
      'ESC / P : Pause Menu',
      'M / N   : Mute All / Music Only',
      'TOUCH   : < > Move, UP Jump, ECHO Commit'
    ].join('\n');

    this.add
      .text(104, 434, leftControls, {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.white,
        lineSpacing: 14
      })
      .setOrigin(0, 0)
      .setDepth(12);

    this.add
      .text(684, 434, rightControls, {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.white,
        lineSpacing: 14
      })
      .setOrigin(0, 0)
      .setDepth(12);

    const backBtn = this.add
      .rectangle(cx, CANVAS_HEIGHT - 64, 280, 46, hexToInt(PALETTE.stone), 0.96)
      .setStrokeStyle(2, hexToInt(PALETTE.orange), 1)
      .setDepth(10)
      .setInteractive({ useHandCursor: true });

    const backTxt = this.add
      .text(cx, CANVAS_HEIGHT - 64, 'BACK TO TITLE', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        color: PALETTE.orange
      })
      .setOrigin(0.5)
      .setDepth(12);

    const goBack = () => {
      audioSynth.resume();
      audioSynth.play('ui_click');
      this.scene.start('TitleScene', { showMenu: true });
    };

    backBtn.on('pointerdown', goBack);
    backBtn.on('pointerover', () => backTxt.setColor(PALETTE.white));
    backBtn.on('pointerout', () => backTxt.setColor(PALETTE.orange));

    this._onKeyDown = (event) => {
      if (event.key === 'm' || event.key === 'M') {
        const nextMuted = !audioSynth.muted;
        audioSynth.setMuted(nextMuted);
        this.registry.set('muted', nextMuted);
        setMutedPreference(nextMuted);
        if (!nextMuted) audioSynth.play('ui_click');
      } else if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') {
        goBack();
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
}
