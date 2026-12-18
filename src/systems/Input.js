import Phaser from 'phaser';

/**
 * Collects keyboard and multi-touch input into per-tick held flags and single-consumption edges.
 */
export class InputController {
  constructor(scene) {
    this.scene = scene;
    this.kb = scene.input.keyboard;

    this._pending = {
      jump: false,
      commit: false,
      retry: false,
      undo: false,
      restartAll: false,
      pause: false,
      mute: false,
      musicToggle: false,
      hint: false
    };

    this._tickInput = {
      held: { left: false, right: false, jump: false },
      pressed: { jump: false, commit: false, retry: false, undo: false, restartAll: false }
    };

    this._touchHeld = { left: false, right: false, jump: false };
    this._touchPointers = new Map();
    this.lastInputMode = null;

    if (this.kb) {
      this.kb.addCapture([
        Phaser.Input.Keyboard.KeyCodes.UP,
        Phaser.Input.Keyboard.KeyCodes.DOWN,
        Phaser.Input.Keyboard.KeyCodes.LEFT,
        Phaser.Input.Keyboard.KeyCodes.RIGHT,
        Phaser.Input.Keyboard.KeyCodes.SPACE
      ]);

      this.keys = this.kb.addKeys({
        left: Phaser.Input.Keyboard.KeyCodes.LEFT,
        right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
        up: Phaser.Input.Keyboard.KeyCodes.UP,
        a: Phaser.Input.Keyboard.KeyCodes.A,
        d: Phaser.Input.Keyboard.KeyCodes.D,
        w: Phaser.Input.Keyboard.KeyCodes.W,
        space: Phaser.Input.Keyboard.KeyCodes.SPACE,
        enter: Phaser.Input.Keyboard.KeyCodes.ENTER,
        r: Phaser.Input.Keyboard.KeyCodes.R,
        z: Phaser.Input.Keyboard.KeyCodes.Z,
        esc: Phaser.Input.Keyboard.KeyCodes.ESC,
        p: Phaser.Input.Keyboard.KeyCodes.P,
        m: Phaser.Input.Keyboard.KeyCodes.M,
        n: Phaser.Input.Keyboard.KeyCodes.N,
        h: Phaser.Input.Keyboard.KeyCodes.H,
        shift: Phaser.Input.Keyboard.KeyCodes.SHIFT
      });

      this._onKeyDown = (event) => {
        if (event.repeat) return;
        const code = event.keyCode;
        const KC = Phaser.Input.Keyboard.KeyCodes;
        if (code === KC.SPACE || code === KC.UP || code === KC.W) {
          this._pending.jump = true;
          this.lastInputMode = 'keyboard';
        } else if (code === KC.ENTER) {
          this._pending.commit = true;
          this.lastInputMode = 'keyboard';
        } else if (code === KC.LEFT || code === KC.RIGHT || code === KC.A || code === KC.D) {
          this.lastInputMode = 'keyboard';
        } else if (code === KC.R) {
          this.lastInputMode = 'keyboard';
          if (event.shiftKey) {
            this._pending.restartAll = true;
          } else {
            this._pending.retry = true;
          }
        } else if (code === KC.Z) {
          this._pending.undo = true;
          this.lastInputMode = 'keyboard';
        } else if (code === KC.ESC || code === KC.P) {
          this._pending.pause = true;
        } else if (code === KC.M) {
          this._pending.mute = true;
        } else if (code === KC.N) {
          this._pending.musicToggle = true;
        } else if (code === KC.H) {
          this._pending.hint = true;
        }
      };

      this.kb.on('keydown', this._onKeyDown);
    } else {
      this.keys = null;
      this._onKeyDown = null;
    }
  }

  _recomputeTouchHeld() {
    let left = false;
    let right = false;
    let jump = false;
    for (const action of this._touchPointers.values()) {
      if (action === 'left') left = true;
      else if (action === 'right') right = true;
      else if (action === 'jump') jump = true;
    }
    if (jump && !this._touchHeld.jump) {
      this._pending.jump = true;
    }
    this._touchHeld.left = left;
    this._touchHeld.right = right;
    this._touchHeld.jump = jump;
  }

  setTouchPointer(pointerId, action) {
    if (action === 'left' || action === 'right' || action === 'jump') {
      this.lastInputMode = 'touch';
      if (this._touchPointers.get(pointerId) === action) return;
      this._touchPointers.set(pointerId, action);
      this._recomputeTouchHeld();
    }
  }

  releaseTouchPointer(pointerId) {
    if (this._touchPointers.delete(pointerId)) {
      this._recomputeTouchHeld();
    }
  }

  releaseAllTouch() {
    this._touchPointers.clear();
    this._touchHeld.left = false;
    this._touchHeld.right = false;
    this._touchHeld.jump = false;
  }

  resetAll() {
    this.clearEdges();
    this.releaseAllTouch();
    if (this.kb && this.kb.resetKeys) {
      this.kb.resetKeys();
    }
  }

  triggerAction(action) {
    if (action in this._pending) {
      this.lastInputMode = 'touch';
      this._pending[action] = true;
    }
  }

  clearEdges() {
    this._pending.jump = false;
    this._pending.commit = false;
    this._pending.retry = false;
    this._pending.undo = false;
    this._pending.restartAll = false;
    this._pending.pause = false;
    this._pending.mute = false;
    this._pending.musicToggle = false;
    this._pending.hint = false;
  }

  consumeTickInput() {
    const k = this.keys;
    const held = this._tickInput.held;
    const pressed = this._tickInput.pressed;

    held.left = Boolean((k && (k.left.isDown || k.a.isDown)) || this._touchHeld.left);
    held.right = Boolean((k && (k.right.isDown || k.d.isDown)) || this._touchHeld.right);
    held.jump = Boolean((k && (k.space.isDown || k.up.isDown || k.w.isDown)) || this._touchHeld.jump);

    pressed.jump = this._pending.jump;
    pressed.commit = this._pending.commit;
    pressed.retry = this._pending.retry;
    pressed.undo = this._pending.undo;
    pressed.restartAll = this._pending.restartAll;

    this._pending.jump = false;
    this._pending.commit = false;
    this._pending.retry = false;
    this._pending.undo = false;
    this._pending.restartAll = false;

    return this._tickInput;
  }

  consumeMetaEdges() {
    const out = {
      pause: this._pending.pause,
      mute: this._pending.mute,
      musicToggle: this._pending.musicToggle,
      hint: this._pending.hint
    };
    this._pending.pause = false;
    this._pending.mute = false;
    this._pending.musicToggle = false;
    this._pending.hint = false;
    return out;
  }

  destroy() {
    this.releaseAllTouch();
    if (this.kb && this._onKeyDown) {
      this.kb.off('keydown', this._onKeyDown);
      this._onKeyDown = null;
    }
  }
}
