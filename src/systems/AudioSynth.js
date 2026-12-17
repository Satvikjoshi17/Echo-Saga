import { AUDIO } from '../config.js';

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 1046.5];

/**
 * Zero-asset Web Audio API synthesizer for all Echo Saga sound effects.
 */
export class AudioSynth {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.muted = false;
  }

  _ensureContext() {
    if (this.ctx) return true;
    if (typeof window === 'undefined') return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : AUDIO.masterGain;
      this.master.connect(this.ctx.destination);

      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.4);
      this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      // Deterministic pseudo-noise table so buffer creation has zero external state.
      let seed = 0x12345678;
      for (let i = 0; i < length; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        data[i] = (seed / 0xffffffff) * 2 - 1;
      }
      return true;
    } catch {
      this.ctx = null;
      return false;
    }
  }

  resume() {
    if (!this._ensureContext()) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(this.muted ? 0 : AUDIO.masterGain, now);
    }
  }

  _tone(type, startFreq, endFreq, durationSec, gainPeak = 0.25, delaySec = 0, filterFreq = 0) {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + delaySec;
    const t1 = t0 + durationSec;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), t0);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t1);
    }

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.012, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);

    if (filterFreq > 0) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, t0);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t1 + 0.01);
  }

  _noise(durationSec, startFilterHz, endFilterHz, gainPeak = 0.22, delaySec = 0) {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime + delaySec;
    const t1 = t0 + durationSec;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(60, startFilterHz), t0);
    if (endFilterHz !== startFilterHz) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFilterHz), t1);
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    src.start(t0);
    src.stop(t1 + 0.01);
  }

  play(effect, param = 0) {
    if (this.muted) return;
    if (!this._ensureContext()) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    switch (effect) {
      case 'jump':
        this._tone('square', 260, 520, 0.12, 0.18);
        break;
      case 'land':
        this._noise(0.06, 900, 320, 0.2);
        break;
      case 'plate_on':
        this._tone('triangle', 440, 440, 0.07, 0.22, 0);
        this._tone('triangle', 660, 660, 0.1, 0.24, 0.06);
        break;
      case 'plate_off':
        this._tone('triangle', 660, 660, 0.07, 0.18, 0);
        this._tone('triangle', 440, 440, 0.09, 0.18, 0.06);
        break;
      case 'pad_fire':
        this._tone('triangle', 523.25, 523.25, 0.07, 0.22, 0);
        this._tone('triangle', 659.25, 659.25, 0.07, 0.22, 0.05);
        this._tone('triangle', 783.99, 783.99, 0.11, 0.24, 0.1);
        break;
      case 'door_open':
        this._tone('sawtooth', 120, 240, 0.16, 0.2, 0, 900);
        break;
      case 'door_close':
        this._tone('sawtooth', 240, 120, 0.16, 0.18, 0, 900);
        break;
      case 'commit':
        for (let i = 0; i < 4; i++) {
          this._tone('triangle', PENTATONIC[i], PENTATONIC[i], 0.09, 0.24, i * 0.055);
        }
        break;
      case 'chapter_start':
        this._noise(0.24, 2400, 260, 0.22);
        break;
      case 'death':
        this._tone('square', 330, 80, 0.24, 0.22);
        this._noise(0.18, 1400, 240, 0.2, 0.02);
        break;
      case 'exit':
        for (let i = 0; i < 5; i++) {
          this._tone('sine', PENTATONIC[i], PENTATONIC[i], 0.12, 0.26, i * 0.065);
        }
        break;
      case 'star': {
        const freq = 660 * Math.pow(2, param / 12);
        this._tone('sine', freq, freq * 1.03, 0.14, 0.26);
        break;
      }
      case 'ui_click':
        this._tone('sine', 880, 880, 0.05, 0.18);
        break;
      case 'echo_land':
        this._tone('triangle', 587.33, 587.33, 0.06, 0.2, 0);
        this._tone('sine', 587.33, 880, 0.11, 0.18, 0);
        this._tone('sine', 880, 880, 0.07, 0.22, 0.045);
        break;
      default:
        break;
    }
  }

  playEchoLand() {
    this.play('echo_land');
  }
}

export const audioSynth = new AudioSynth();
