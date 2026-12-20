import Phaser from 'phaser';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  PALETTE,
  ECHO_COLORS,
  FONT_FAMILY
} from '../config.js';
import { audioSynth } from '../systems/AudioSynth.js';
import {
  ChronoRiftSim,
  RIFT_CENTER_X,
  RIFT_CENTER_Y,
  RIFT_MARGIN,
  LOOP_TICKS,
  MAX_SHARDS,
  MAX_GLITCHES,
  MAX_NOVAS,
  NOVA_DURATION_TICKS,
  NOVA_MAX_RADIUS,
  TRAIL_SAMPLES,
  EVENT_SPLIT,
  EVENT_SHARD,
  EVENT_NOVA,
  EVENT_GLITCH_KILL,
  EVENT_HERO_HIT,
  writeSymmetryPoint
} from '../core/ChronoRift.js';

const A_MINOR_SCALE_HZ = [
  220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25,
  587.33, 659.25, 783.99, 880.0
];

function hexToInt(hex) {
  return parseInt(hex.replace('#', ''), 16);
}

const ECHO_COLOR_INTS = ECHO_COLORS.map(hexToInt);
const SYM_LABELS = { 1: '1X SOLO', 2: '2X MIRROR', 4: '4X MANDALA', 8: '8X FRACTAL' };

/**
 * Playable showcase sandbox: CHRONO RIFT.
 * Up to 24 base echoes × 8-fold kaleidoscope symmetry = 192 glowing synchronized ghosts,
 * live constellation laser-web, bullet-time slow-mo, and harmonic supernova shockwaves.
 */
export default class ChronoRiftScene extends Phaser.Scene {
  constructor() {
    super('ChronoRiftScene');
  }

  create() {
    this.cameras.main.setBackgroundColor('#070a22');
    this.sim = new ChronoRiftSim(0xec405a6a);

    this.accum = 0;
    this.renderTime = 0;
    this.slowMo = false;
    this.shakeAmt = 0;
    this.flashAlpha = 0;
    this.flashColor = 0x2de2e6;

    // Pre-allocated scratch buffers (zero GC churn per frame)
    this._pt = { x: 0, y: 0 };
    this._pt2 = { x: 0, y: 0 };
    this._webCount = 0;
    this._webX = new Float32Array(220);
    this._webY = new Float32Array(220);
    this._webC = new Int32Array(220);

    // Background static starfield + subtle grid
    this.bgGfx = this.add.graphics().setDepth(1);
    this._drawStaticStars();

    // Dynamic layers
    this.reactorGfx = this.add.graphics().setDepth(3);
    this.webGfx = this.add.graphics().setDepth(6);
    this.trailGfx = this.add.graphics().setDepth(8);
    this.novaGfx = this.add.graphics().setDepth(11);
    this.actorGfx = this.add.graphics().setDepth(14);
    this.flashRect = this.add
      .rectangle(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_WIDTH, CANVAS_HEIGHT, 0x2de2e6, 0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(24);

    // Reusable soft aura sprite around central reactor
    this.coreGlow = this.add
      .image(RIFT_CENTER_X, RIFT_CENTER_Y, 'light_radial')
      .setScale(2.6)
      .setTint(0x2de2e6)
      .setAlpha(0.18)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(2);

    // Lightweight particle bursts (no external textures; reuse dot_white if available else generate)
    if (!this.textures.exists('rift_spark')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xffffff, 1);
      g.fillRect(0, 0, 4, 4);
      g.generateTexture('rift_spark', 4, 4);
      g.destroy();
    }
    this.sparks = this.add.particles(0, 0, 'rift_spark', {
      lifespan: { min: 220, max: 520 },
      speed: { min: 70, max: 280 },
      scale: { start: 1.4, end: 0 },
      alpha: { start: 0.95, end: 0 },
      blendMode: 'ADD',
      emitting: false
    }).setDepth(16);

    // Pending edge inputs
    this.pendingSplit = false;
    this.pendingNova = false;
    this.pendingSymmetry = false;
    this.pointerActive = false;
    this.pointerX = RIFT_CENTER_X;
    this.pointerY = RIFT_CENTER_Y;

    this._createHud();
    this._bindInputs();
    this._refreshHud();
  }

  _drawStaticStars() {
    const g = this.bgGfx;
    let seed = 0x517cc1b7;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    for (let i = 0; i < 110; i++) {
      const x = Math.floor(rand() * CANVAS_WIDTH);
      const y = Math.floor(rand() * CANVAS_HEIGHT);
      const sz = rand() > 0.85 ? 2 : 1;
      const col = rand() > 0.65 ? 0x2de2e6 : rand() > 0.5 ? 0xff5edb : 0xf4f7ff;
      g.fillStyle(col, 0.16 + rand() * 0.42);
      g.fillRect(x, y, sz, sz);
    }

    // Glowing arena frame
    g.lineStyle(2, 0x2de2e6, 0.42);
    g.strokeRect(
      RIFT_MARGIN,
      RIFT_MARGIN,
      CANVAS_WIDTH - RIFT_MARGIN * 2,
      CANVAS_HEIGHT - RIFT_MARGIN * 2
    );
    g.lineStyle(1, 0xff5edb, 0.18);
    g.strokeRect(
      RIFT_MARGIN - 6,
      RIFT_MARGIN - 6,
      CANVAS_WIDTH - (RIFT_MARGIN - 6) * 2,
      CANVAS_HEIGHT - (RIFT_MARGIN - 6) * 2
    );
  }

  _createHud() {
    // Top-left title & live stats
    this.add
      .text(24, 15, 'CHRONO RIFT', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        color: PALETTE.orange
      })
      .setDepth(30);

    this.scoreText = this.add
      .text(210, 17, 'SCORE 0', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: PALETTE.white
      })
      .setDepth(30);

    this.comboText = this.add
      .text(390, 17, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: '#b8ff5e'
      })
      .setDepth(30);

    this.echoText = this.add
      .text(24, CANVAS_HEIGHT - 28, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.cyan
      })
      .setDepth(30);

    this.slowBadge = this.add
      .text(RIFT_CENTER_X, 62, 'TIME DILATION 0.25X', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: '#2de2e6'
      })
      .setOrigin(0.5)
      .setVisible(false)
      .setDepth(30);

    // Top-right clickable pills
    const pills = [
      { label: '4X MANDALA', x: 760, w: 128, col: 0xff5edb, onClick: () => { this.pendingSymmetry = true; } },
      { label: 'NOVA', x: 874, w: 74, col: 0xb8ff5e, onClick: () => { this.pendingNova = true; } },
      { label: 'SPLIT', x: 960, w: 78, col: 0x2de2e6, onClick: () => { this.pendingSplit = true; } },
      { label: 'CLEAR', x: 1050, w: 78, col: 0xff9f1c, onClick: () => this._clearEchoes() },
      { label: 'HOME', x: 1140, w: 76, col: 0xff4d6d, onClick: () => this._goHome() }
    ];

    this.symPillText = null;
    pills.forEach((p, idx) => {
      const box = this.add
        .rectangle(p.x, 22, p.w, 26, 0x10163b, 0.92)
        .setStrokeStyle(1.5, p.col, 0.9)
        .setDepth(30)
        .setInteractive({ useHandCursor: true });
      const txt = this.add
        .text(p.x, 22, p.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '8px',
          color: PALETTE.white
        })
        .setOrigin(0.5)
        .setDepth(31);
      if (idx === 0) this.symPillText = txt;

      box.on('pointerover', () => {
        audioSynth.playHover();
        box.setFillStyle(0x212c6b, 0.98);
      });
      box.on('pointerout', () => box.setFillStyle(0x10163b, 0.92));
      box.on('pointerdown', (pointer, lx, ly, event) => {
        event?.stopPropagation?.();
        audioSynth.resume();
        audioSynth.play('ui_click');
        p.onClick();
      });
    });

    // Bottom loop progress bar
    this.loopBarBg = this.add
      .rectangle(RIFT_CENTER_X, CANVAS_HEIGHT - 22, 340, 8, 0x10163b, 0.95)
      .setStrokeStyle(1, 0x2de2e6, 0.7)
      .setDepth(30);
    this.loopBarFill = this.add
      .rectangle(RIFT_CENTER_X - 168, CANVAS_HEIGHT - 22, 4, 6, 0x2de2e6, 1)
      .setOrigin(0, 0.5)
      .setDepth(31);

    this.add
      .text(
        CANVAS_WIDTH - 24,
        CANVAS_HEIGHT - 28,
        'WASD/DRAG: FLY  SPACE: NOVA  ENTER: SPLIT  V: MIRROR  SHIFT: SLOW',
        {
          fontFamily: FONT_FAMILY,
          fontSize: '7px',
          color: '#9fb3d9'
        }
      )
      .setOrigin(1, 0)
      .setDepth(30);
  }

  _bindInputs() {
    this.keys = this.input.keyboard.addKeys({
      left: Phaser.Input.Keyboard.KeyCodes.LEFT,
      right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
      up: Phaser.Input.Keyboard.KeyCodes.UP,
      down: Phaser.Input.Keyboard.KeyCodes.DOWN,
      a: Phaser.Input.Keyboard.KeyCodes.A,
      d: Phaser.Input.Keyboard.KeyCodes.D,
      w: Phaser.Input.Keyboard.KeyCodes.W,
      s: Phaser.Input.Keyboard.KeyCodes.S,
      shift: Phaser.Input.Keyboard.KeyCodes.SHIFT
    });

    this._onKeyDown = (event) => {
      audioSynth.resume();
      const k = event.key;
      if (k === ' ' || k === 'e' || k === 'E') {
        event.preventDefault?.();
        this.pendingNova = true;
      } else if (k === 'Enter') {
        event.preventDefault?.();
        this.pendingSplit = true;
      } else if (k === 'v' || k === 'V') {
        this.pendingSymmetry = true;
      } else if (k === 'c' || k === 'C') {
        this._clearEchoes();
      } else if (k === 'r' || k === 'R') {
        audioSynth.play('chapter_start');
        this.sim.reset({ seedEchoes: true });
      } else if (k === 'm' || k === 'M') {
        audioSynth.setMuted(!audioSynth.muted);
      } else if (k === 'Escape') {
        this._goHome();
      }
    };
    this.input.keyboard.on('keydown', this._onKeyDown);

    this._onPointerDown = (pointer) => {
      audioSynth.resume();
      if (pointer.y > 42 && pointer.y < CANVAS_HEIGHT - 40) {
        this.pointerActive = true;
        this.pointerX = pointer.x;
        this.pointerY = pointer.y;
      }
    };
    this._onPointerMove = (pointer) => {
      if (this.pointerActive) {
        this.pointerX = pointer.x;
        this.pointerY = pointer.y;
      }
    };
    this._onPointerUp = () => {
      this.pointerActive = false;
    };

    this.input.on('pointerdown', this._onPointerDown);
    this.input.on('pointermove', this._onPointerMove);
    this.input.on('pointerup', this._onPointerUp);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown', this._onKeyDown);
      this.input.off('pointerdown', this._onPointerDown);
      this.input.off('pointermove', this._onPointerMove);
      this.input.off('pointerup', this._onPointerUp);
    });
  }

  _clearEchoes() {
    this.sim.clearEchoes();
    this.flashColor = 0xff9f1c;
    this.flashAlpha = 0.25;
    audioSynth.play('door_close');
  }

  _goHome() {
    audioSynth.play('ui_click');
    this.scene.start('TitleScene', { menu: true });
  }

  _playChime(noteIdx, panX, gainScale = 1) {
    if (audioSynth.muted || !audioSynth.sfxEnabled) return;
    const ctx = audioSynth.getContext();
    const bus = audioSynth.getSfxBus();
    if (!ctx || !bus || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const baseFreq = A_MINOR_SCALE_HZ[(noteIdx + Math.min(4, Math.floor(this.sim.combo / 5))) % A_MINOR_SCALE_HZ.length];
    const freq = this.slowMo ? baseFreq * 0.667 : baseFreq;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.01, now + 0.22);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11 * gainScale, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

    let dest = bus;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.85, Math.min(0.85, (panX - RIFT_CENTER_X) / (CANVAS_WIDTH / 2)));
      panner.connect(bus);
      dest = panner;
      osc.onended = () => {
        try {
          osc.disconnect();
          g.disconnect();
          panner.disconnect();
        } catch {
          // ignore
        }
      };
    } else {
      osc.onended = () => {
        try {
          osc.disconnect();
          g.disconnect();
        } catch {
          // ignore
        }
      };
    }

    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  _playNovaChord() {
    if (audioSynth.muted || !audioSynth.sfxEnabled) return;
    const ctx = audioSynth.getContext();
    const bus = audioSynth.getSfxBus();
    if (!ctx || !bus || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const chord = [220, 261.63, 329.63, 440];
    chord.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'sine';
      const targetF = this.slowMo ? f * 0.6 : f;
      osc.frequency.setValueAtTime(targetF * 0.92, now);
      osc.frequency.exponentialRampToValueAtTime(targetF * 1.18, now + 0.28);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

      osc.connect(g);
      g.connect(bus);
      osc.onended = () => {
        try {
          osc.disconnect();
          g.disconnect();
        } catch {
          // ignore
        }
      };
      osc.start(now);
      osc.stop(now + 0.45);
    });
  }

  _processEvents() {
    const sim = this.sim;
    for (let i = 0; i < sim.eventCount; i++) {
      const type = sim.eventType[i];
      const ex = sim.eventX[i];
      const ey = sim.eventY[i];
      const val = sim.eventVal[i];

      if (type === EVENT_SPLIT) {
        audioSynth.play('commit');
        this.flashColor = ECHO_COLOR_INTS[(sim.echoCount - 1 + 7) % 7];
        this.flashAlpha = 0.2;
        this.sparks.emitParticleAt(ex, ey, 16);
      } else if (type === EVENT_SHARD) {
        this._playChime(val, ex, 1.0);
        this.sparks.emitParticleAt(ex, ey, 10);
      } else if (type === EVENT_NOVA) {
        this._playNovaChord();
        this.shakeAmt = Math.min(10, 4 + Math.min(6, val * 0.08));
        this.flashColor = 0x2de2e6;
        this.flashAlpha = 0.24;
      } else if (type === EVENT_GLITCH_KILL) {
        this._playChime(val + 3, ex, 0.7);
        this.sparks.emitParticleAt(ex, ey, 14);
      } else if (type === EVENT_HERO_HIT) {
        audioSynth.play('death');
        this.shakeAmt = 8;
        this.flashColor = 0xff4d6d;
        this.flashAlpha = 0.34;
      }
    }
  }

  _refreshHud() {
    const sim = this.sim;
    this.scoreText.setText(`SCORE ${sim.score.toLocaleString()}`);
    if (sim.combo >= 2) {
      this.comboText.setText(`COMBO X${sim.combo}`);
      this.comboText.setColor(sim.combo >= 15 ? '#ff5edb' : sim.combo >= 6 ? '#ff9f1c' : '#b8ff5e');
    } else {
      this.comboText.setText('');
    }
    this.echoText.setText(
      `ECHOES ${sim.echoCount} X ${sim.symmetry} = ${sim.totalVisibleEchoes()} LIVE`
    );
    if (this.symPillText) {
      this.symPillText.setText(SYM_LABELS[sim.symmetry] || `${sim.symmetry}X`);
    }
    const p = sim.loopTick / LOOP_TICKS;
    this.loopBarFill.width = Math.max(4, Math.round(336 * p));
    this.loopBarFill.setFillStyle(this.slowMo ? 0xff5edb : 0x2de2e6, 1);
    this.slowBadge.setVisible(this.slowMo);
  }

  update(_time, deltaMs) {
    const dt = Math.min(0.05, deltaMs / 1000);
    this.renderTime += dt;
    this.slowMo = Boolean(this.keys?.shift?.isDown);

    const timeScale = this.slowMo ? 0.25 : 1.0;
    this.accum += dt * timeScale;

    let steps = 0;
    while (this.accum >= 1 / 60 && steps < 4) {
      this.accum -= 1 / 60;
      steps++;

      let ax = (this.keys.right.isDown || this.keys.d.isDown ? 1 : 0) -
               (this.keys.left.isDown || this.keys.a.isDown ? 1 : 0);
      let ay = (this.keys.down.isDown || this.keys.s.isDown ? 1 : 0) -
               (this.keys.up.isDown || this.keys.w.isDown ? 1 : 0);

      if (this.pointerActive && ax === 0 && ay === 0) {
        const dx = this.pointerX - this.sim.heroX;
        const dy = this.pointerY - this.sim.heroY;
        const dist = Math.hypot(dx, dy);
        if (dist > 8) {
          ax = dx / Math.min(dist, 42);
          ay = dy / Math.min(dist, 42);
        }
      }

      this.sim.tick({
        ax,
        ay,
        split: this.pendingSplit,
        nova: this.pendingNova,
        cycleSymmetry: this.pendingSymmetry
      });
      this.pendingSplit = false;
      this.pendingNova = false;
      this.pendingSymmetry = false;
      this._processEvents();
    }

    // Decay screen effects
    this.shakeAmt *= Math.max(0, 1 - dt * 11);
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.4);
    this.flashRect.setFillStyle(this.flashColor, this.flashAlpha);
    if (this.shakeAmt > 0.2) {
      this.cameras.main.setScroll(
        Math.sin(this.renderTime * 90) * this.shakeAmt,
        Math.cos(this.renderTime * 107) * this.shakeAmt
      );
    } else {
      this.cameras.main.setScroll(0, 0);
    }

    this._renderArena();
    this._refreshHud();
  }

  _renderArena() {
    const sim = this.sim;
    const t = this.renderTime;
    const pulse = sim.beatPulse;
    const pt = this._pt;
    const pt2 = this._pt2;

    // 1. Reactor core & polar symmetry guides
    const rg = this.reactorGfx;
    rg.clear();

    const symLines = sim.symmetry === 1 ? 0 : sim.symmetry === 2 ? 1 : sim.symmetry === 4 ? 2 : 4;
    if (symLines > 0) {
      rg.lineStyle(1, this.slowMo ? 0xff5edb : 0x2de2e6, 0.14);
      for (let i = 0; i < symLines; i++) {
        const ang = (i * Math.PI) / symLines;
        const dx = Math.cos(ang) * 700;
        const dy = Math.sin(ang) * 700;
        rg.lineBetween(RIFT_CENTER_X - dx, RIFT_CENTER_Y - dy, RIFT_CENTER_X + dx, RIFT_CENTER_Y + dy);
      }
    }

    // Rotating concentric clockwork rings
    for (let r = 0; r < 3; r++) {
      const radius = 92 + r * 92 + pulse * (6 + r * 4);
      const col = r === 1 ? 0xff5edb : 0x2de2e6;
      rg.lineStyle(r === 0 ? 2 : 1, col, 0.16 + pulse * 0.14);
      const segs = 12 + r * 6;
      const rot = t * (r % 2 === 0 ? 0.35 : -0.24) * (this.slowMo ? 0.3 : 1);
      for (let s = 0; s < segs; s++) {
        const a0 = rot + (s / segs) * Math.PI * 2;
        const a1 = a0 + (Math.PI * 2) / segs * 0.56;
        rg.beginPath();
        rg.arc(RIFT_CENTER_X, RIFT_CENTER_Y, radius, a0, a1);
        rg.strokePath();
      }
    }

    this.coreGlow
      .setTint(this.slowMo ? 0xff5edb : pulse > 0.5 ? 0xff9f1c : 0x2de2e6)
      .setScale(2.3 + pulse * 0.8 + Math.sin(t * 2.5) * 0.15)
      .setAlpha(0.14 + pulse * 0.14);

    // 2. Collect visible echo positions for Constellation Laser-Web + Trail ribbons
    const tg = this.trailGfx;
    const wg = this.webGfx;
    tg.clear();
    wg.clear();
    this._webCount = 0;

    // Hero ribbon trail (with symmetry clones!)
    for (let k = 0; k < sim.symmetry; k++) {
      tg.lineStyle(k === 0 ? 3 : 2, 0xffd9a0, k === 0 ? 0.62 : 0.32);
      tg.beginPath();
      for (let s = 0; s < TRAIL_SAMPLES; s++) {
        const idx = (sim.trailHead - s + TRAIL_SAMPLES) % TRAIL_SAMPLES;
        writeSymmetryPoint(sim.heroTrailX[idx], sim.heroTrailY[idx], sim.symmetry, k, pt);
        if (s === 0) tg.moveTo(pt.x, pt.y);
        else tg.lineTo(pt.x, pt.y);
      }
      tg.strokePath();
    }

    // Echoes: ribbon trail + current orb
    const sampleStep = sim.echoCount > 12 ? 3 : 2;
    const trailSpan = sim.symmetry >= 8 ? 10 : 18;
    const ag = this.actorGfx;
    ag.clear();

    for (let i = 0; i < sim.echoCount; i++) {
      const len = sim.echoLengths[i];
      if (len <= 0) continue;
      const color = ECHO_COLOR_INTS[sim.echoColorIdx[i] % ECHO_COLOR_INTS.length];
      const baseOff = i * LOOP_TICKS;
      const headT = sim.tickCount % len;

      for (let k = 0; k < sim.symmetry; k++) {
        // Draw short luminous ribbon behind each echo clone
        tg.lineStyle(1.8, color, sim.symmetry >= 8 ? 0.28 : 0.42);
        tg.beginPath();
        for (let s = 0; s <= trailSpan; s += sampleStep) {
          const tt = (headT - s + len) % len;
          const ox = sim.echoData[(baseOff + tt) * 2];
          const oy = sim.echoData[(baseOff + tt) * 2 + 1];
          writeSymmetryPoint(ox, oy, sim.symmetry, k, pt);
          if (s === 0) tg.moveTo(pt.x, pt.y);
          else tg.lineTo(pt.x, pt.y);
        }
        tg.strokePath();

        writeSymmetryPoint(sim.echoPosX[i], sim.echoPosY[i], sim.symmetry, k, pt);

        // Echo glowing node
        ag.fillStyle(color, 0.25);
        ag.fillCircle(pt.x, pt.y, 11);
        ag.fillStyle(color, 0.9);
        ag.fillCircle(pt.x, pt.y, 5);
        ag.fillStyle(0xffffff, 0.9);
        ag.fillCircle(pt.x, pt.y, 2);

        if (this._webCount < 220) {
          const wi = this._webCount++;
          this._webX[wi] = pt.x;
          this._webY[wi] = pt.y;
          this._webC[wi] = color;
        }
      }
    }

    // Constellation Laser-Web: connect nearby visible echo nodes
    const webCount = this._webCount;
    const maxDistSq = 135 * 135;
    // Stride gracefully so 192 echoes stay locked at 60 FPS
    const maxLinksPerNode = webCount > 80 ? 2 : 4;
    for (let i = 0; i < webCount; i++) {
      let links = 0;
      const x1 = this._webX[i];
      const y1 = this._webY[i];
      const c1 = this._webC[i];
      for (let j = i + 1; j < webCount && links < maxLinksPerNode; j++) {
        const dx = this._webX[j] - x1;
        const dy = this._webY[j] - y1;
        const dSq = dx * dx + dy * dy;
        if (dSq > 144 && dSq < maxDistSq) {
          const a = (1 - dSq / maxDistSq) * 0.42;
          wg.lineStyle(1, c1, a);
          wg.lineBetween(x1, y1, this._webX[j], this._webY[j]);
          links++;
        }
      }
    }

    // 3. Synchronized Supernova shockwaves
    const ng = this.novaGfx;
    ng.clear();
    for (let n = 0; n < MAX_NOVAS; n++) {
      if (!sim.novaActive[n]) continue;
      const p = sim.novaAge[n] / NOVA_DURATION_TICKS;
      const eased = 1 - (1 - p) * (1 - p);
      const radius = 16 + eased * NOVA_MAX_RADIUS;
      const col = ECHO_COLOR_INTS[sim.novaColorIdx[n] % ECHO_COLOR_INTS.length];
      ng.lineStyle(4 * (1 - p) + 1, col, (1 - p) * 0.85);
      ng.strokeCircle(sim.novaX[n], sim.novaY[n], radius);
    }

    // 4. Shards (pulsing golden diamonds)
    for (let s = 0; s < MAX_SHARDS; s++) {
      if (!sim.shardActive[s]) continue;
      const sx = sim.shardX[s];
      const sy = sim.shardY[s] + Math.sin(sim.shardPhase[s]) * 4;
      const r = 8 + Math.sin(sim.shardPhase[s] * 1.5) * 2;
      ag.fillStyle(0xffb627, 0.25);
      ag.fillCircle(sx, sy, r + 7);
      ag.fillStyle(0xff9f1c, 1);
      ag.fillTriangle(sx, sy - r, sx + r * 0.78, sy, sx, sy + r);
      ag.fillTriangle(sx, sy - r, sx - r * 0.78, sy, sx, sy + r);
      ag.fillStyle(0xffffff, 0.9);
      ag.fillCircle(sx, sy, 2.5);
    }

    // 5. Glitches (spinning danger diamonds)
    for (let g = 0; g < MAX_GLITCHES; g++) {
      if (!sim.glitchActive[g]) continue;
      const gx = sim.glitchX[g];
      const gy = sim.glitchY[g];
      const gr = sim.glitchRadius[g];
      const ang = t * 5 + g;
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      ag.lineStyle(2, 0xff4d6d, 0.95);
      ag.beginPath();
      ag.moveTo(gx + c * gr, gy + sn * gr);
      ag.lineTo(gx - sn * gr, gy + c * gr);
      ag.lineTo(gx - c * gr, gy - sn * gr);
      ag.lineTo(gx + sn * gr, gy - c * gr);
      ag.closePath();
      ag.strokePath();
      ag.fillStyle(0xff4d6d, 0.3);
      ag.fillCircle(gx, gy, gr * 0.55);
    }

    // 6. Hero & symmetry clones
    const heroCol = sim.hitFlashTicks > 0 ? 0xff4d6d : 0xfff1c9;
    for (let k = 0; k < sim.symmetry; k++) {
      writeSymmetryPoint(sim.heroX, sim.heroY, sim.symmetry, k, pt2);
      const main = k === 0;
      ag.fillStyle(heroCol, main ? 0.32 : 0.16);
      ag.fillCircle(pt2.x, pt2.y, main ? 20 : 12);
      ag.fillStyle(main ? 0xff5e5b : 0xffd9a0, main ? 1 : 0.7);
      ag.fillCircle(pt2.x, pt2.y, main ? 9 : 5.5);
      ag.lineStyle(2, 0xffffff, main ? 0.95 : 0.6);
      ag.strokeCircle(pt2.x, pt2.y, main ? 9 : 5.5);
    }
  }
}
