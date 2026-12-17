export class AudioSynth {
  constructor() {
    this.muted = false;
  }

  resume() {}
  setMuted(muted) {
    this.muted = Boolean(muted);
  }
  play() {}
}

export const audioSynth = new AudioSynth();
