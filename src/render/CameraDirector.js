import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../config.js';

/**
 * Directed camera controller for cold-open push-in, reveal pull-back, and Replay focus.
 * Pure presentation layer; clamps strictly to world bounds.
 */
export class CameraDirector {
  constructor(scene, worldW = CANVAS_WIDTH, worldH = CANVAS_HEIGHT) {
    this.scene = scene;
    this.cam = scene.cameras.main;
    this.worldW = worldW;
    this.worldH = worldH;
    this.zooming = false;
    this.cam.setBounds(0, 0, worldW, worldH);
  }

  _clampCenter(x, y, zoom) {
    const halfViewW = this.worldW / (2 * zoom);
    const halfViewH = this.worldH / (2 * zoom);
    const cx = Math.max(halfViewW, Math.min(this.worldW - halfViewW, x));
    const cy = Math.max(halfViewH, Math.min(this.worldH - halfViewH, y));
    return { cx, cy };
  }

  pushIn(targetX, targetY, zoom = 1.6, durationMs = 0) {
    this.zooming = false;
    this.scene.tweens.killTweensOf(this.cam);
    if (durationMs <= 0) {
      this.cam.setZoom(zoom);
      const { cx, cy } = this._clampCenter(targetX, targetY, zoom);
      this.cam.centerOn(cx, cy);
      return;
    }
    this.zooming = true;
    const { cx, cy } = this._clampCenter(targetX, targetY, zoom);
    this.scene.tweens.add({
      targets: this.cam,
      zoom,
      scrollX: cx - this.worldW / 2,
      scrollY: cy - this.worldH / 2,
      duration: durationMs,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        this.zooming = false;
      }
    });
  }

  followTarget(targetX, targetY, lerp = 0.14) {
    if (this.zooming || this.cam.zoom <= 1.01) return;
    const { cx, cy } = this._clampCenter(targetX, targetY, this.cam.zoom);
    const targetScrollX = cx - this.worldW / 2;
    const targetScrollY = cy - this.worldH / 2;
    this.cam.scrollX += (targetScrollX - this.cam.scrollX) * lerp;
    this.cam.scrollY += (targetScrollY - this.cam.scrollY) * lerp;
  }

  pullBack(durationMs = 900) {
    this.zooming = true;
    this.scene.tweens.killTweensOf(this.cam);
    this.scene.tweens.add({
      targets: this.cam,
      zoom: 1,
      scrollX: 0,
      scrollY: 0,
      duration: durationMs,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        this.zooming = false;
        this.cam.setZoom(1);
        this.cam.centerOn(this.worldW / 2, this.worldH / 2);
      }
    });
  }

  focus(targetX, targetY, zoom = 1.35, durationMs = 240) {
    this.zooming = true;
    this.scene.tweens.killTweensOf(this.cam);
    const { cx, cy } = this._clampCenter(targetX, targetY, zoom);
    this.scene.tweens.add({
      targets: this.cam,
      zoom,
      scrollX: cx - this.worldW / 2,
      scrollY: cy - this.worldH / 2,
      duration: durationMs,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this.zooming = false;
      }
    });
  }

  reset() {
    this.zooming = false;
    this.scene.tweens.killTweensOf(this.cam);
    this.cam.setZoom(1);
    this.cam.centerOn(this.worldW / 2, this.worldH / 2);
  }
}
