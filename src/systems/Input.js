export class InputController {
  constructor(scene) {
    this.scene = scene;
  }

  sample() {
    return {
      held: { left: false, right: false, jump: false },
      pressed: { jump: false, commit: false, retry: false, undo: false, restartAll: false }
    };
  }

  destroy() {}
}
