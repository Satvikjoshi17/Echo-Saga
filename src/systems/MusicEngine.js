import {
  STEPS_PER_LOOP,
  STEPS_PER_BAR,
  stepDuration,
  CHORDS,
  chordIndexForStep,
  midiToHz,
  BASE,
  LAYERS,
  cutoffForBrightness
} from '../core/MusicData.js';
import { audioSynth } from './AudioSynth.js';

const SCHEDULER_INTERVAL_MS = 25;
const LOOKAHEAD_SEC = 0.12;
const MAX_VOICES = 24;
const C_PENTATONIC_WIN = [523.25, 587.33, 659.25, 783.99, 1046.5];

/**
 * Adaptive procedural Web Audio soundtrack where the loop length matches the chapter loop
 * and each echo contributes a musical layer.
 */
export class MusicEngine {
  constructor() {
    this.ctx = null;
    this.musicBusGain = null;
    this.brightnessFilter = null;
    this.sessionGain = null;
    this.layerGains = new Array(LAYERS.length).fill(null);

    this.schedulerId = null;
    this.musicEnabled = true;
    this.paused = false;
    this.activeLayerCount = 0;
    this.loopSeconds = 12;
    this.stepDur = stepDuration(12);
    this.gainScale = 1;
    this.loopPlayback = true;
    this.brightness = 0;
    this.riding = false;

    this.nextStepTime = 0;
    this.stepIndex = 0;
    this.activeVoices = 0;
    this.layerNoteStamp = new Float64Array(LAYERS.length);
  }

  init() {
    const ctx = audioSynth.getContext();
    const outBus = audioSynth.getMusicBus();
    if (!ctx || !outBus) return false;

    if (!this.brightnessFilter) {
      this.ctx = ctx;
      this.brightnessFilter = ctx.createBiquadFilter();
      this.brightnessFilter.type = 'lowpass';
      this.brightnessFilter.frequency.value = cutoffForBrightness(this.brightness);
      this.brightnessFilter.Q.value = 0.7;

      this.musicBusGain = ctx.createGain();
      this.musicBusGain.gain.value = 0;

      this.musicBusGain.connect(this.brightnessFilter);
      this.brightnessFilter.connect(outBus);
    }
    return true;
  }

  _stopSchedulerOnly() {
    if (this.schedulerId !== null) {
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  _retireSessionGain(fadeSec = 0.04) {
    const oldSession = this.sessionGain;
    const oldLayers = this.layerGains.slice();
    this.sessionGain = null;
    for (let i = 0; i < this.layerGains.length; i++) {
      this.layerGains[i] = null;
    }

    if (!oldSession || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      oldSession.gain.cancelScheduledValues(now);
      oldSession.gain.setValueAtTime(oldSession.gain.value, now);
      oldSession.gain.linearRampToValueAtTime(0, now + fadeSec);
    } catch {
      // Ignore gain errors on stopped context.
    }

    setTimeout(() => {
      try {
        for (let i = 0; i < oldLayers.length; i++) {
          if (oldLayers[i]) oldLayers[i].disconnect();
        }
        oldSession.disconnect();
      } catch {
        // Ignore cleanup errors.
      }
    }, Math.ceil((fadeSec + 0.08) * 1000));
  }

  _createFreshSession(layerCount, targetScale = 1, fadeInSec = 0.25) {
    if (!this.init() || !this.ctx || !this.musicBusGain) return false;

    const now = this.ctx.currentTime;
    const session = this.ctx.createGain();
    session.gain.setValueAtTime(1, now);
    session.connect(this.musicBusGain);
    this.sessionGain = session;

    for (let i = 0; i < LAYERS.length; i++) {
      const lg = this.ctx.createGain();
      const target = i < layerCount ? 1 : 0;
      lg.gain.setValueAtTime(0, now);
      if (target > 0) {
        lg.gain.linearRampToValueAtTime(target, now + fadeInSec);
      }
      lg.connect(session);
      this.layerGains[i] = lg;
    }

    this.musicBusGain.gain.cancelScheduledValues(now);
    this.musicBusGain.gain.setValueAtTime(this.musicBusGain.gain.value, now);
    this.musicBusGain.gain.linearRampToValueAtTime(0.65 * targetScale, now + 0.08);
    return true;
  }

  _startLoopRun({ loopSeconds, echoCount, gainScale = 1, fadeInSec = 0.25 }) {
    this.loopSeconds = Math.max(4, Number(loopSeconds) || 12);
    this.stepDur = stepDuration(this.loopSeconds);
    this.activeLayerCount = Math.max(0, Math.min(LAYERS.length, echoCount || 0));
    this.gainScale = gainScale;
    this.paused = false;

    this._stopSchedulerOnly();
    this._retireSessionGain(0.05);

    if (!this.musicEnabled) return;
    if (!this._createFreshSession(this.activeLayerCount, this.gainScale, fadeInSec)) return;

    const ctx = this.ctx;
    this.stepIndex = 0;
    this.nextStepTime = ctx.currentTime + 0.03;

    this.schedulerId = setInterval(() => this._tickScheduler(), SCHEDULER_INTERVAL_MS);
    this._tickScheduler();
  }

  startChapter({ loopSeconds, echoCount = 0 }) {
    this._startLoopRun({ loopSeconds, echoCount, gainScale: 1, fadeInSec: 0.25 });
  }

  startReplayEnsemble({ loopSeconds, layerCount = 1, gainScale = 1 }) {
    this._startLoopRun({ loopSeconds, echoCount: layerCount, gainScale, fadeInSec: 0.18 });
  }

  startTitleAmbient() {
    this.startReplayEnsemble({ loopSeconds: 16, layerCount: 2, gainScale: 0.4 });
  }

  stopForRewind() {
    this._stopSchedulerOnly();
    if (this.ctx && this.musicBusGain) {
      const now = this.ctx.currentTime;
      try {
        this.musicBusGain.gain.cancelScheduledValues(now);
        this.musicBusGain.gain.setValueAtTime(this.musicBusGain.gain.value, now);
        this.musicBusGain.gain.linearRampToValueAtTime(0, now + 0.12);
      } catch {
        // Ignore ramp errors.
      }
    }
    this._retireSessionGain(0.12);
  }

  setLayerLevel(layerIndex, level) {
    const lg = this.layerGains[layerIndex];
    if (!lg || !this.ctx) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, level));
    try {
      lg.gain.cancelScheduledValues(now);
      lg.gain.setValueAtTime(lg.gain.value, now);
      lg.gain.linearRampToValueAtTime(clamped, now + 0.3);
    } catch {
      // Ignore errors if context stopped.
    }
  }

  setBrightness(b) {
    this.brightness = Math.max(0, Math.min(1, b));
    if (!this.brightnessFilter || !this.ctx) return;
    const cutoff = cutoffForBrightness(this.brightness);
    try {
      this.brightnessFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.15);
    } catch {
      // Ignore errors.
    }
  }

  setRiding(bool) {
    this.riding = Boolean(bool);
  }

  setMusicEnabled(bool) {
    const next = Boolean(bool);
    if (this.musicEnabled === next) return;
    this.musicEnabled = next;
    if (!this.musicEnabled) {
      this.stopForRewind();
    }
  }

  pause() {
    this.paused = true;
    this._stopSchedulerOnly();
  }

  resumeFromPause() {
    if (!this.paused) return;
    this.paused = false;
    if (!this.musicEnabled || !this.ctx || !this.sessionGain) return;
    this.nextStepTime = this.ctx.currentTime + 0.03;
    this._stopSchedulerOnly();
    this.schedulerId = setInterval(() => this._tickScheduler(), SCHEDULER_INTERVAL_MS);
  }

  playStinger(kind) {
    if (audioSynth.muted || !audioSynth.sfxEnabled) return;
    const ctx = audioSynth.getContext();
    const sfxBus = audioSynth.getSfxBus();
    if (!ctx || !sfxBus) return;
    audioSynth.resume();

    const now = ctx.currentTime;
    if (kind === 'win') {
      for (let i = 0; i < C_PENTATONIC_WIN.length; i++) {
        this._tone({
          dest: sfxBus,
          wave: 'sine',
          freq: C_PENTATONIC_WIN[i],
          start: now + i * 0.095,
          duration: 0.14,
          gain: 0.18,
          attack: 0.008,
          decay: 0.12,
          pan: (i - 2) * 0.2,
          filterHz: 0,
          bypassBudget: true
        });
      }
    } else if (kind === 'unlock') {
      this._tone({
        dest: sfxBus,
        wave: 'triangle',
        freq: 523.25,
        start: now,
        duration: 0.12,
        gain: 0.18,
        attack: 0.006,
        decay: 0.1,
        pan: -0.15,
        filterHz: 0,
        bypassBudget: true
      });
      this._tone({
        dest: sfxBus,
        wave: 'sine',
        freq: 783.99,
        start: now + 0.09,
        duration: 0.2,
        gain: 0.2,
        attack: 0.008,
        decay: 0.18,
        pan: 0.15,
        filterHz: 0,
        bypassBudget: true
      });
    }
  }

  _tickScheduler() {
    if (!this.musicEnabled || this.paused || !this.ctx || !this.sessionGain) return;
    if (this.ctx.state !== 'running') return;

    const horizon = this.ctx.currentTime + LOOKAHEAD_SEC;
    // Cap catch-up steps if the main thread stalled cleanly without bursting notes.
    if (this.nextStepTime < this.ctx.currentTime - 0.1) {
      this.nextStepTime = this.ctx.currentTime + 0.02;
    }

    let scheduled = 0;
    while (this.nextStepTime < horizon && scheduled < 8) {
      this._scheduleStep(this.stepIndex, this.nextStepTime);
      this.nextStepTime += this.stepDur;
      this.stepIndex = (this.stepIndex + 1) % STEPS_PER_LOOP;
      scheduled++;
    }
  }

  _scheduleStep(step, t) {
    const stepDur = this.stepDur;
    const beatDur = stepDur * 4;
    const chordIdx = chordIndexForStep(step);
    const chord = CHORDS[chordIdx];

    // 1. Base Clock + Bass + Pad (highest priority)
    if (step % 4 === 0) {
      this._clockTick(t);
      if (step % STEPS_PER_BAR === 0) {
        this._tone({
          dest: this.sessionGain,
          wave: 'sine',
          freq: BASE.clock.tockFreq,
          start: t,
          duration: BASE.clock.tockDuration,
          gain: BASE.clock.tockGain,
          attack: 0.003,
          decay: BASE.clock.tockDuration * 0.85,
          pan: 0,
          filterHz: 0
        });
      }
    }

    if (step % 8 === 0) {
      const bassHz = midiToHz(chord[0] + BASE.bass.octave);
      this._tone({
        dest: this.sessionGain,
        wave: BASE.bass.wave,
        freq: bassHz,
        start: t,
        duration: BASE.bass.beats * beatDur,
        gain: BASE.bass.gain,
        attack: 0.008,
        decay: Math.max(0.08, BASE.bass.beats * beatDur * 0.85),
        pan: 0,
        filterHz: BASE.bass.filterHz
      });
    }

    if (step % 32 === 0) {
      const padDur = stepDur * 32;
      for (let n = 0; n < chord.length; n++) {
        const hz = midiToHz(chord[n]);
        for (let d = 0; d < BASE.pad.detuneCents.length; d++) {
          this._tone({
            dest: this.sessionGain,
            wave: BASE.pad.wave,
            freq: hz,
            start: t,
            duration: padDur,
            gain: BASE.pad.gain,
            attack: Math.min(BASE.pad.attack, padDur * 0.35),
            decay: Math.min(BASE.pad.release, padDur * 0.35),
            pan: n === 0 ? -0.15 : n === 2 ? 0.15 : 0,
            filterHz: 0,
            detuneCents: BASE.pad.detuneCents[d],
            sustainLevel: true
          });
        }
      }
    }

    // 2. Echo Layers 1..N (lower index = higher priority; higher layers skipped first if voice budget full)
    const barStep = step % STEPS_PER_BAR;
    for (let k = 0; k < this.activeLayerCount; k++) {
      const layer = LAYERS[k];
      const dest = this.layerGains[k];
      if (!dest) continue;

      if (layer.sustainChord && step % 32 !== 0) {
        continue;
      }

      const token = layer.pattern[barStep];
      if (token === -1) continue;

      this.layerNoteStamp[k] = t;

      if (layer.wave === 'fm_bell') {
        const midi = chord[token] + layer.octave;
        this._fmBell({
          dest,
          freq: midiToHz(midi),
          start: t,
          duration: layer.decay,
          gain: layer.gain,
          pan: layer.pan,
          fmRatio: layer.fmRatio || 2,
          fmDepthRatio: layer.fmDepthRatio || 2,
          fmDecay: layer.fmDecay || 0.3
        });
      } else if (layer.wave === 'choir') {
        const chordDur = stepDur * 32;
        for (let n = 0; n < chord.length; n++) {
          const hz = midiToHz(chord[n] + layer.octave);
          const detunes = layer.detuneCents || [-8, 0, 8];
          for (let d = 0; d < detunes.length; d++) {
            this._tone({
              dest,
              wave: 'sawtooth',
              freq: hz,
              start: t,
              duration: chordDur,
              gain: layer.gain,
              attack: Math.min(layer.attack, chordDur * 0.3),
              decay: Math.min(layer.decay, chordDur * 0.3),
              pan: layer.pan,
              filterHz: layer.filterHz,
              detuneCents: detunes[d],
              sustainLevel: true
            });
          }
        }
      } else if (token === 3) {
        for (let n = 0; n < chord.length; n++) {
          const midi = chord[n] + layer.octave;
          this._tone({
            dest,
            wave: layer.wave,
            freq: midiToHz(midi),
            start: t,
            duration: layer.decay,
            gain: layer.gain,
            attack: layer.attack,
            decay: layer.decay,
            pan: layer.pan,
            filterHz: layer.filterHz
          });
        }
      } else {
        const noteIdx = layer.rootOnly ? 0 : token;
        const midi = chord[noteIdx] + layer.octave;
        this._tone({
          dest,
          wave: layer.wave,
          freq: midiToHz(midi),
          start: t,
          duration: layer.decay,
          gain: layer.gain,
          attack: layer.attack,
          decay: layer.decay,
          pan: layer.pan,
          filterHz: layer.filterHz
        });
      }
    }
  }

  _clockTick(t) {
    if (!this.ctx || !this.sessionGain) return;
    const noiseBuffer = audioSynth.getNoiseBuffer();
    if (!noiseBuffer) return;

    const src = this.ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(BASE.clock.tickFilterHz, t);

    const env = this.ctx.createGain();
    const dur = BASE.clock.tickDuration;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(BASE.clock.tickGain, t + 0.001);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(hp);
    hp.connect(env);
    env.connect(this.sessionGain);
    src.onended = () => {
      try {
        src.disconnect();
        hp.disconnect();
        env.disconnect();
      } catch {
        // Ignore cleanup errors.
      }
    };
    src.start(t);
    src.stop(t + dur + 0.005);
  }

  _tone({
    dest,
    wave,
    freq,
    start,
    duration,
    gain,
    attack = 0.005,
    decay = 0.15,
    pan = 0,
    filterHz = 0,
    detuneCents = 0,
    sustainLevel = false,
    bypassBudget = false
  }) {
    if (!this.ctx || !dest) return;
    if (!bypassBudget && this.activeVoices >= MAX_VOICES) return;

    this.activeVoices++;
    const osc = this.ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(20, freq), start);
    if (detuneCents !== 0) {
      osc.detune.setValueAtTime(detuneCents, start);
    }

    const env = this.ctx.createGain();
    const end = start + Math.max(0.02, duration);
    const atkEnd = Math.min(end - 0.005, start + Math.max(0.002, attack));

    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(gain, atkEnd);
    if (sustainLevel) {
      const relStart = Math.max(atkEnd, end - Math.max(0.02, decay));
      env.gain.setValueAtTime(gain, relStart);
      env.gain.exponentialRampToValueAtTime(0.0001, end);
    } else {
      env.gain.exponentialRampToValueAtTime(0.0001, end);
    }

    let tail = osc;
    let filter = null;
    if (filterHz > 0) {
      filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterHz, start);
      tail.connect(filter);
      tail = filter;
    }

    tail.connect(env);

    let panner = null;
    if (pan !== 0 && typeof this.ctx.createStereoPanner === 'function') {
      panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, start);
      env.connect(panner);
      panner.connect(dest);
    } else {
      env.connect(dest);
    }

    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      try {
        osc.disconnect();
        if (filter) filter.disconnect();
        env.disconnect();
        if (panner) panner.disconnect();
      } catch {
        // Ignore cleanup errors.
      }
    };

    osc.start(start);
    osc.stop(end + 0.01);
  }

  _fmBell({ dest, freq, start, duration, gain, pan, fmRatio, fmDepthRatio, fmDecay }) {
    if (!this.ctx || !dest) return;
    if (this.activeVoices + 2 > MAX_VOICES) return;

    this.activeVoices += 2;
    const end = start + Math.max(0.05, duration);

    const carrier = this.ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(Math.max(20, freq), start);

    const mod = this.ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(Math.max(20, freq * fmRatio), start);

    const modGain = this.ctx.createGain();
    modGain.gain.setValueAtTime(Math.max(1, freq * fmDepthRatio), start);
    modGain.gain.exponentialRampToValueAtTime(0.01, start + Math.max(0.03, fmDecay));

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(gain, start + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(env);

    let panner = null;
    if (pan !== 0 && typeof this.ctx.createStereoPanner === 'function') {
      panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, start);
      env.connect(panner);
      panner.connect(dest);
    } else {
      env.connect(dest);
    }

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      this.activeVoices = Math.max(0, this.activeVoices - 2);
      try {
        mod.disconnect();
        modGain.disconnect();
        carrier.disconnect();
        env.disconnect();
        if (panner) panner.disconnect();
      } catch {
        // Ignore cleanup errors.
      }
    };
    carrier.onended = cleanup;

    mod.start(start);
    carrier.start(start);
    mod.stop(end + 0.01);
    carrier.stop(end + 0.01);
  }

  dispose() {
    this._stopSchedulerOnly();
    this._retireSessionGain(0.02);
    if (this.musicBusGain) {
      try {
        this.musicBusGain.disconnect();
        this.brightnessFilter.disconnect();
      } catch {
        // Ignore cleanup errors.
      }
      this.musicBusGain = null;
      this.brightnessFilter = null;
    }
    this.ctx = null;
  }
}

export const musicEngine = new MusicEngine();
