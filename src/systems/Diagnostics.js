import { PALETTE, FONT_FAMILY } from '../config.js';
import { musicEngine } from './MusicEngine.js';

export function isDevMode() {
  if (typeof window === 'undefined' || !window.location) return false;
  return new URLSearchParams(window.location.search).get('dev') === '1';
}

export function downloadSolutionJson({ levelId, name, par, chaptersRle }) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || !URL?.createObjectURL) {
    return false;
  }
  const payload = JSON.stringify(
    {
      levelId,
      name,
      par,
      chaptersRle: chaptersRle.map((u8) => Array.from(u8))
    },
    null,
    2
  );
  const blob = new Blob([payload + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `level-${levelId}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/**
 * Dev-only diagnostics overlay and F9 solution exporter enabled strictly when ?dev=1.
 */
export class Diagnostics {
  constructor(scene, getExportData) {
    this.scene = scene;
    this.getExportData = getExportData;
    this.enabled = isDevMode();
    this.text = null;
    this._onKeyDown = null;

    if (!this.enabled) return;

    this.text = scene.add
      .text(12, 46, 'DEV', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.grassTop,
        backgroundColor: '#0b1033cc',
        padding: { x: 6, y: 4 }
      })
      .setDepth(300);

    if (scene.input?.keyboard) {
      this._onKeyDown = (ev) => {
        if (ev.key === 'F9') {
          ev.preventDefault();
          const data = this.getExportData();
          if (data) downloadSolutionJson(data);
        }
      };
      scene.input.keyboard.on('keydown', this._onKeyDown);
    }
  }

  update(mgr, qualityTier = 2) {
    if (!this.enabled || !this.text) return;
    const fps = Math.round(this.scene.game?.loop?.actualFps || 0);
    const voices = musicEngine.activeVoices || 0;
    this.text.setText(
      `DEV FPS:${fps} TIER:${qualityTier} VOICES:${voices} CH:${mgr.chapterNumber} T:${mgr.simulation.tickCount} (F9:SAVE)`
    );
  }

  destroy() {
    if (this.scene?.input?.keyboard && this._onKeyDown) {
      this.scene.input.keyboard.off('keydown', this._onKeyDown);
      this._onKeyDown = null;
    }
    if (this.text) {
      this.text.destroy();
      this.text = null;
    }
  }
}
