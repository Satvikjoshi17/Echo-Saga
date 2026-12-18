import { AUDIO } from '../config.js';

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 1046.5];

/**
 * Zero-asset Web Audio API synthesizer for all Echo Saga sound effects
 * plus shared audio routing graph (sfxGain + musicGain -> compressor -> masterGain -> destination).
 */
export class AudioSynth {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.captureNode = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.sfxEnabled = true;
    this._hiddenSuspended = false;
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

      if (typeof this.ctx.createDynamicsCompressor === 'function') {
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 24;
        this.compressor.ratio.value = 4;
        this.compressor.attack.value = 0.003;
        this.compressor.release.value = 0.25;
        this.compressor.connect(this.master);
      } else {
        this.compressor = this.master;
      }

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 1 : 0;
      this.sfxGain.connect(this.compressor);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 1;
      this.musicGain.connect(this.compressor);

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
      this.master = null;
      this.compressor = null;
      this.sfxGain = null;
      this.musicGain = null;
      return false;
    }
  }

  getContext() {
    this._ensureContext();
    return this.ctx;
  }

  getSfxBus() {
    this._ensureContext();
    return this.sfxGain;
  }

  getMusicBus() {
    this._ensureContext();
    return this.musicGain;
  }

  getNoiseBuffer() {
    this._ensureContext();
    return this.noiseBuffer;
  }

  getCaptureNode() {
    if (!this._ensureContext()) return null;
    if (
      !this.captureNode &&
      this.ctx &&
      this.master &&
      typeof this.ctx.createMediaStreamDestination === 'function'
    ) {
      try {
        this.captureNode = this.ctx.createMediaStreamDestination();
        this.master.connect(this.captureNode);
      } catch {
        this.captureNode = null;
      }
    }
    return this.captureNode;
  }

  resume() {
    if (!this._ensureContext()) return;
    this._hiddenSuspended = false;
    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
  }

  suspendOnHidden() {
    if (!this.ctx || typeof this.ctx.suspend !== 'function') return;
    if (this.ctx.state === 'running') {
      this._hiddenSuspended = true;
      this.ctx.suspend().catch(() => {});
    }
  }

  resumeOnVisible() {
    if (!this.ctx || typeof this.ctx.resume !== 'function') return;
    if (this._hiddenSuspended || this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      this._hiddenSuspended = false;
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

  setSfxEnabled(enabled) {
    this.sfxEnabled = Boolean(enabled);
    if (this.ctx && this.sfxGain) {
      const now = this.ctx.currentTime;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setValueAtTime(this.sfxEnabled ? 1 : 0, now);
    }
  }

  _tone(type, startFreq, endFreq, durationSec, gainPeak = 0.25, delaySec = 0, filterFreq = 0) {
    if (!this.ctx || !this.sfxGain) return;
    const t0 = this.ctx.currentTime + delaySec;
    const t1 = t0 + durationSec;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    let filter = null;

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), t0);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t1);
    }

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.012, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);

    if (filterFreq > 0) {
      filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, t0);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(this.sfxGain);
    osc.onended = () => {
      try {
        osc.disconnect();
        if (filter) filter.disconnect();
        gain.disconnect();
      } catch {
        // Ignore cleanup errors on already-stopped contexts.
      }
    };
    osc.start(t0);
    osc.stop(t1 + 0.01);
  }

  _noise(durationSec, startFilterHz, endFilterHz, gainPeak = 0.22, delaySec = 0) {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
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
    gain.connect(this.sfxGain);

    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // Ignore cleanup errors.
      }
    };
    src.start(t0);
    src.stop(t1 + 0.01);
  }

  playRewind(durationSeconds = 0.6) {
    if (this.muted || !this.sfxEnabled) return;
    if (!this._ensureContext() || !this.ctx || !this.sfxGain) return;
    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }

    const dur = Math.max(0.1, durationSeconds);
    const t0 = this.ctx.currentTime;
    const t1 = t0 + dur;

    // Band-passed noise sweep rising from 300 -> 3000 Hz
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const bandpass = this.ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.Q.value = 1.6;
      bandpass.frequency.setValueAtTime(300, t0);
      bandpass.frequency.exponentialRampToValueAtTime(3000, t1);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, t0);
      nGain.gain.linearRampToValueAtTime(0.06, t0 + Math.min(0.03, dur * 0.2));
      nGain.gain.exponentialRampToValueAtTime(0.0001, t1);

      src.connect(bandpass);
      bandpass.connect(nGain);
      nGain.connect(this.sfxGain);
      src.onended = () => {
        try {
          src.disconnect();
          bandpass.disconnect();
          nGain.disconnect();
        } catch {
          // Ignore cleanup errors.
        }
      };
      src.start(t0);
      src.stop(t1 + 0.01);
    }

    // Sawtooth tape-stop sweep from 400 -> 60 Hz
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(400, t0);
    osc.frequency.exponentialRampToValueAtTime(60, t1);

    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(1400, t0);
    lowpass.frequency.exponentialRampToValueAtTime(320, t1);

    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(0.0001, t0);
    oGain.gain.linearRampToValueAtTime(0.06, t0 + Math.min(0.025, dur * 0.2));
    oGain.gain.exponentialRampToValueAtTime(0.0001, t1);

    osc.connect(lowpass);
    lowpass.connect(oGain);
    oGain.connect(this.sfxGain);
    osc.onended = () => {
      try {
        osc.disconnect();
        lowpass.disconnect();
        oGain.disconnect();
      } catch {
        // Ignore cleanup errors.
      }
    };
    osc.start(t0);
    osc.stop(t1 + 0.01);
  }

  play(effect, param = 0) {
    if (this.muted || !this.sfxEnabled) return;
    if (!this._ensureContext()) return;
    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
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
      case 'ui_hover':
        this._tone('sine', 660, 720, 0.03, 0.06);
        break;
      case 'card_tock':
        this._tone('triangle', 180, 140, 0.045, 0.14);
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

  playHover() {
    this.play('ui_hover');
  }

  playCardTock() {
    if (this.ctx && this.ctx.state === 'running') {
      this.play('card_tock');
    }
  }

  playEchoLand() {
    this.play('echo_land');
  }
}

export const audioSynth = new AudioSynth();
