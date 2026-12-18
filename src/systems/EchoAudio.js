import { EVENT_JUMP, EVENT_LAND, extractEvents } from '../core/EchoEvents.js';
import { LAYERS, midiToHz } from '../core/MusicData.js';
import { audioSynth } from './AudioSynth.js';

const ECHO_JUMP_MIDI = [57, 60, 62, 64, 67, 69, 72];
const MAX_ECHO_SLOTS = 8;

/**
 * Replays pre-extracted jump and land audio cues for active echoes with zero per-tick allocations.
 */
export class EchoAudio {
  constructor() {
    this.cache = new WeakMap();
    this.echoes = [];
    this.eventsList = new Array(MAX_ECHO_SLOTS).fill(null);
    this.ptrs = new Int32Array(MAX_ECHO_SLOTS);
    this.fadedOut = new Uint8Array(MAX_ECHO_SLOTS);
    this.prevRiding = false;
  }

  resetForChapter(echoes = []) {
    this.echoes = echoes;
    this.ptrs.fill(0);
    this.fadedOut.fill(0);
    this.prevRiding = false;

    const count = Math.min(echoes.length, MAX_ECHO_SLOTS);
    for (let i = 0; i < count; i++) {
      const rec = echoes[i];
      let cached = this.cache.get(rec);
      if (!cached) {
        cached = extractEvents(rec.data, rec.length);
        this.cache.set(rec, cached);
      }
      this.eventsList[i] = cached;
    }
    for (let i = count; i < MAX_ECHO_SLOTS; i++) {
      this.eventsList[i] = null;
    }
  }

  onTick(tick, musicEngine = null) {
    const count = Math.min(this.echoes.length, MAX_ECHO_SLOTS);
    for (let i = 0; i < count; i++) {
      const rec = this.echoes[i];
      const ev = this.eventsList[i];
      if (ev) {
        let ptr = this.ptrs[i];
        while (ptr < ev.length && ev[ptr] < tick) {
          ptr += 2;
        }
        while (ptr < ev.length && ev[ptr] === tick) {
          const type = ev[ptr + 1];
          if (type === EVENT_JUMP) {
            this._playEchoJump(i, count);
          } else if (type === EVENT_LAND) {
            this._playEchoLand(i);
          }
          ptr += 2;
        }
        this.ptrs[i] = ptr;
      }

      if (tick === rec.length && this.fadedOut[i] === 0) {
        this.fadedOut[i] = 1;
        if (musicEngine) {
          musicEngine.setLayerLevel(i, 0.35);
        }
      }
    }
  }

  syncRiding(sim, musicEngine) {
    const riding = sim.ridingEchoIndex >= 0;
    if (riding !== this.prevRiding) {
      this.prevRiding = riding;
      if (musicEngine) {
        musicEngine.setRiding(riding);
      }
    }
  }

  _playEchoJump(echoIndex, totalEchoes) {
    if (audioSynth.muted || !audioSynth.sfxEnabled) return;
    const ctx = audioSynth.getContext();
    const sfxBus = audioSynth.getSfxBus();
    if (!ctx || !sfxBus || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const dur = 0.11;
    const freq = midiToHz(ECHO_JUMP_MIDI[echoIndex % ECHO_JUMP_MIDI.length]);
    const gainPeak = totalEchoes >= 5 ? 0.07 : 0.12;
    const pan = LAYERS[echoIndex % LAYERS.length].pan;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(env);
    let panner = null;
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, now);
      env.connect(panner);
      panner.connect(sfxBus);
    } else {
      env.connect(sfxBus);
    }

    osc.onended = () => {
      try {
        osc.disconnect();
        env.disconnect();
        if (panner) panner.disconnect();
      } catch {
        // Ignore cleanup errors.
      }
    };

    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  _playEchoLand(echoIndex) {
    if (audioSynth.muted || !audioSynth.sfxEnabled) return;
    const ctx = audioSynth.getContext();
    const sfxBus = audioSynth.getSfxBus();
    const noiseBuffer = audioSynth.getNoiseBuffer();
    if (!ctx || !sfxBus || !noiseBuffer || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const dur = 0.05;
    const pan = LAYERS[echoIndex % LAYERS.length].pan;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.05, now + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(env);

    let panner = null;
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, now);
      env.connect(panner);
      panner.connect(sfxBus);
    } else {
      env.connect(sfxBus);
    }

    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        env.disconnect();
        if (panner) panner.disconnect();
      } catch {
        // Ignore cleanup errors.
      }
    };

    src.start(now);
    src.stop(now + dur + 0.01);
  }
}

export const echoAudio = new EchoAudio();
