/**
 * Pure deterministic simulation core for CHRONO RIFT:
 * Zero-G time-loop swarm & kaleidoscope laser-web arena.
 *
 * Guarantees:
 * - Pure deterministic ES module: no engine, browser, audio, wall-clock, or non-seeded RNG deps.
 * - Fixed 60 Hz deterministic ticks with xorshift32 PRNG.
 * - Pre-allocated typed-array pose recordings for up to MAX_BASE_ECHOES echoes.
 */

export const RIFT_WIDTH = 1280;
export const RIFT_HEIGHT = 720;
export const RIFT_MARGIN = 46;
export const RIFT_CENTER_X = RIFT_WIDTH / 2;
export const RIFT_CENTER_Y = RIFT_HEIGHT / 2;

export const RIFT_DT = 1 / 60;
export const LOOP_TICKS = 240; // 4 seconds per echo fracture cycle
export const MAX_BASE_ECHOES = 24;
export const MAX_SHARDS = 16;
export const MAX_GLITCHES = 18;
export const MAX_NOVAS = 64;
export const MAX_EVENTS = 64;
export const TRAIL_SAMPLES = 16;

export const SYMMETRY_MODES = Object.freeze([1, 2, 4, 8]);

export const SPLIT_COOLDOWN_TICKS = 15;
export const NOVA_COOLDOWN_TICKS = 28;
export const NOVA_DURATION_TICKS = 34;
export const NOVA_MAX_RADIUS = 165;

export const EVENT_NONE = 0;
export const EVENT_SPLIT = 1;
export const EVENT_SHARD = 2;
export const EVENT_NOVA = 3;
export const EVENT_GLITCH_KILL = 4;
export const EVENT_HERO_HIT = 5;

const HERO_ACCEL = 1900;
const HERO_DRAG = 3.2;
const HERO_MAX_SPEED = 490;
const HERO_RADIUS = 12;

/**
 * Deterministic xorshift32 PRNG returning [0, 1).
 */
function nextRand(state) {
  let x = state.rng | 0;
  if (x === 0) x = 0x6d2b79f5;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  state.rng = x >>> 0;
  return state.rng / 4294967296;
}

/**
 * Map a single base coordinate (x, y) into symmetry clone index k in [0..sym-1].
 * Writes directly into out object to avoid allocations.
 */
export function writeSymmetryPoint(x, y, symMode, cloneIdx, out) {
  if (symMode === 1 || cloneIdx === 0) {
    out.x = x;
    out.y = y;
    return out;
  }
  const dx = x - RIFT_CENTER_X;
  const dy = y - RIFT_CENTER_Y;

  if (symMode === 2) {
    // Horizontal mirror
    out.x = RIFT_CENTER_X - dx;
    out.y = y;
    return out;
  }

  if (symMode === 4) {
    // 4-way quadrant mirror
    out.x = cloneIdx === 1 || cloneIdx === 3 ? RIFT_CENTER_X - dx : x;
    out.y = cloneIdx === 2 || cloneIdx === 3 ? RIFT_CENTER_Y - dy : y;
    return out;
  }

  // 8-fold radial kaleidoscope (rotation + mirror pairs)
  const pair = cloneIdx >> 1;
  const angle = pair * (Math.PI / 2);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;
  out.x = RIFT_CENTER_X + ((cloneIdx & 1) === 1 ? -rx : rx);
  out.y = RIFT_CENTER_Y + ry;
  return out;
}

export class ChronoRiftSim {
  constructor(seed = 0xec405a6a) {
    this.initialSeed = seed >>> 0;

    // Pre-allocated echo recordings: each echo stores LOOP_TICKS * 2 floats (x, y)
    this.echoData = new Float32Array(MAX_BASE_ECHOES * LOOP_TICKS * 2);
    this.echoLengths = new Int32Array(MAX_BASE_ECHOES);
    this.echoColorIdx = new Int32Array(MAX_BASE_ECHOES);

    // Current recording buffer
    this.currData = new Float32Array(LOOP_TICKS * 2);

    // Pre-allocated active echo pose array (base echoes only)
    this.echoPosX = new Float32Array(MAX_BASE_ECHOES);
    this.echoPosY = new Float32Array(MAX_BASE_ECHOES);

    // Hero trail ring buffer
    this.heroTrailX = new Float32Array(TRAIL_SAMPLES);
    this.heroTrailY = new Float32Array(TRAIL_SAMPLES);

    // Shards (golden harmonic collectibles)
    this.shardActive = new Uint8Array(MAX_SHARDS);
    this.shardX = new Float32Array(MAX_SHARDS);
    this.shardY = new Float32Array(MAX_SHARDS);
    this.shardPhase = new Float32Array(MAX_SHARDS);
    this.shardNote = new Int32Array(MAX_SHARDS);

    // Glitches (inward drifting void shards)
    this.glitchActive = new Uint8Array(MAX_GLITCHES);
    this.glitchX = new Float32Array(MAX_GLITCHES);
    this.glitchY = new Float32Array(MAX_GLITCHES);
    this.glitchVx = new Float32Array(MAX_GLITCHES);
    this.glitchVy = new Float32Array(MAX_GLITCHES);
    this.glitchRadius = new Float32Array(MAX_GLITCHES);

    // Shockwave Nova rings
    this.novaActive = new Uint8Array(MAX_NOVAS);
    this.novaX = new Float32Array(MAX_NOVAS);
    this.novaY = new Float32Array(MAX_NOVAS);
    this.novaAge = new Int32Array(MAX_NOVAS);
    this.novaColorIdx = new Int32Array(MAX_NOVAS);

    // Pre-allocated event ring emitted each tick for visuals/audio
    this.eventCount = 0;
    this.eventType = new Int32Array(MAX_EVENTS);
    this.eventX = new Float32Array(MAX_EVENTS);
    this.eventY = new Float32Array(MAX_EVENTS);
    this.eventVal = new Int32Array(MAX_EVENTS);

    // Reusable scratch point (zero per-tick allocations)
    this._pt = { x: 0, y: 0 };

    this.reset({ seedEchoes: true });
  }

  reset({ seedEchoes = true } = {}) {
    this.rng = this.initialSeed || 1;
    this.tickCount = 0;
    this.loopTick = 0;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.bestCombo = 0;
    this.echoCount = 0;
    this.writeSlot = 0;
    this.symmetryIdx = 2; // Start directly on 4x Mandala for instant wow!
    this.symmetry = SYMMETRY_MODES[this.symmetryIdx];
    this.splitCooldown = 0;
    this.novaCooldown = 0;
    this.hitFlashTicks = 0;
    this.beatPulse = 0;
    this.shardSpawnTimer = 18;
    this.glitchSpawnTimer = 85;
    this.kills = 0;
    this.shardsCollected = 0;

    this.heroX = RIFT_CENTER_X;
    this.heroY = RIFT_CENTER_Y + 135;
    this.heroVx = 175;
    this.heroVy = -60;
    this.trailHead = 0;
    for (let i = 0; i < TRAIL_SAMPLES; i++) {
      this.heroTrailX[i] = this.heroX;
      this.heroTrailY[i] = this.heroY;
    }

    this.echoLengths.fill(0);
    this.shardActive.fill(0);
    this.glitchActive.fill(0);
    this.novaActive.fill(0);
    this.eventCount = 0;

    if (seedEchoes) {
      this._seedAttractEchoes();
    }

    // Spawn 5 initial shards immediately in a graceful ring
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      this._spawnShardAt(
        RIFT_CENTER_X + Math.cos(a) * 235,
        RIFT_CENTER_Y + Math.sin(a) * 165,
        i
      );
    }
    this._updateEchoPoses();
  }

  _seedAttractEchoes() {
    // Echo 0: smooth Lissajous ribbon
    const slot0 = 0;
    for (let t = 0; t < LOOP_TICKS; t++) {
      const p = (t / LOOP_TICKS) * Math.PI * 2;
      this.echoData[(slot0 * LOOP_TICKS + t) * 2] = RIFT_CENTER_X + Math.cos(p) * 285;
      this.echoData[(slot0 * LOOP_TICKS + t) * 2 + 1] = RIFT_CENTER_Y + Math.sin(p * 2) * 155;
    }
    this.echoLengths[slot0] = LOOP_TICKS;
    this.echoColorIdx[slot0] = 0;

    // Echo 1: counter-rotating inner clover orbit
    const slot1 = 1;
    for (let t = 0; t < LOOP_TICKS; t++) {
      const p = (t / LOOP_TICKS) * Math.PI * 2;
      const r = 135 + Math.cos(p * 3) * 65;
      this.echoData[(slot1 * LOOP_TICKS + t) * 2] = RIFT_CENTER_X + Math.cos(-p) * r * 1.35;
      this.echoData[(slot1 * LOOP_TICKS + t) * 2 + 1] = RIFT_CENTER_Y + Math.sin(-p) * r;
    }
    this.echoLengths[slot1] = LOOP_TICKS;
    this.echoColorIdx[slot1] = 1;

    this.echoCount = 2;
    this.writeSlot = 2;
  }

  _emit(type, x, y, val = 0) {
    if (this.eventCount >= MAX_EVENTS) return;
    const i = this.eventCount++;
    this.eventType[i] = type;
    this.eventX[i] = x;
    this.eventY[i] = y;
    this.eventVal[i] = val;
  }

  setSymmetryIndex(idx) {
    const safe = ((idx % SYMMETRY_MODES.length) + SYMMETRY_MODES.length) % SYMMETRY_MODES.length;
    this.symmetryIdx = safe;
    this.symmetry = SYMMETRY_MODES[safe];
    return this.symmetry;
  }

  cycleSymmetry() {
    return this.setSymmetryIndex(this.symmetryIdx + 1);
  }

  clearEchoes() {
    this.echoCount = 0;
    this.writeSlot = 0;
    this.echoLengths.fill(0);
    this.loopTick = 0;
  }

  totalVisibleEchoes() {
    return this.echoCount * this.symmetry;
  }

  _spawnShardAt(x, y, note) {
    for (let i = 0; i < MAX_SHARDS; i++) {
      if (!this.shardActive[i]) {
        this.shardActive[i] = 1;
        this.shardX[i] = Math.max(RIFT_MARGIN + 30, Math.min(RIFT_WIDTH - RIFT_MARGIN - 30, x));
        this.shardY[i] = Math.max(RIFT_MARGIN + 44, Math.min(RIFT_HEIGHT - RIFT_MARGIN - 44, y));
        this.shardPhase[i] = note * 0.9;
        this.shardNote[i] = note % 7;
        return true;
      }
    }
    return false;
  }

  _spawnRandomShard() {
    const angle = nextRand(this) * Math.PI * 2;
    const rx = 120 + nextRand(this) * 340;
    const ry = 80 + nextRand(this) * 195;
    const note = Math.floor(nextRand(this) * 7);
    this._spawnShardAt(
      RIFT_CENTER_X + Math.cos(angle) * rx,
      RIFT_CENTER_Y + Math.sin(angle) * ry,
      note
    );
  }

  _spawnGlitch() {
    for (let i = 0; i < MAX_GLITCHES; i++) {
      if (!this.glitchActive[i]) {
        const edge = Math.floor(nextRand(this) * 4);
        let x = RIFT_MARGIN;
        let y = RIFT_MARGIN;
        if (edge === 0) {
          x = RIFT_MARGIN + nextRand(this) * (RIFT_WIDTH - RIFT_MARGIN * 2);
          y = RIFT_MARGIN + 8;
        } else if (edge === 1) {
          x = RIFT_MARGIN + nextRand(this) * (RIFT_WIDTH - RIFT_MARGIN * 2);
          y = RIFT_HEIGHT - RIFT_MARGIN - 8;
        } else if (edge === 2) {
          x = RIFT_MARGIN + 8;
          y = RIFT_MARGIN + nextRand(this) * (RIFT_HEIGHT - RIFT_MARGIN * 2);
        } else {
          x = RIFT_WIDTH - RIFT_MARGIN - 8;
          y = RIFT_MARGIN + nextRand(this) * (RIFT_HEIGHT - RIFT_MARGIN * 2);
        }
        const tx = RIFT_CENTER_X + (nextRand(this) - 0.5) * 260;
        const ty = RIFT_CENTER_Y + (nextRand(this) - 0.5) * 160;
        const dx = tx - x;
        const dy = ty - y;
        const len = Math.hypot(dx, dy) || 1;
        const spd = 72 + nextRand(this) * 58 + Math.min(80, this.echoCount * 3);

        this.glitchActive[i] = 1;
        this.glitchX[i] = x;
        this.glitchY[i] = y;
        this.glitchVx[i] = (dx / len) * spd;
        this.glitchVy[i] = (dy / len) * spd;
        this.glitchRadius[i] = 11 + nextRand(this) * 5;
        return true;
      }
    }
    return false;
  }

  _spawnNova(x, y, colorIdx) {
    for (let i = 0; i < MAX_NOVAS; i++) {
      if (!this.novaActive[i]) {
        this.novaActive[i] = 1;
        this.novaX[i] = x;
        this.novaY[i] = y;
        this.novaAge[i] = 0;
        this.novaColorIdx[i] = colorIdx;
        return true;
      }
    }
    return false;
  }

  commitSplit() {
    if (this.loopTick < SPLIT_COOLDOWN_TICKS || this.splitCooldown > 0) return false;
    const slot = this.writeSlot;
    const len = Math.min(LOOP_TICKS, this.loopTick);
    const baseOffset = slot * LOOP_TICKS * 2;
    for (let i = 0; i < len * 2; i++) {
      this.echoData[baseOffset + i] = this.currData[i];
    }
    this.echoLengths[slot] = len;
    this.echoColorIdx[slot] = slot % 7;

    this.writeSlot = (this.writeSlot + 1) % MAX_BASE_ECHOES;
    if (this.echoCount < MAX_BASE_ECHOES) {
      this.echoCount++;
    }
    this.loopTick = 0;
    this.splitCooldown = SPLIT_COOLDOWN_TICKS;
    this.beatPulse = 1;
    this._emit(EVENT_SPLIT, this.heroX, this.heroY, this.echoCount);
    return true;
  }

  triggerNova() {
    if (this.novaCooldown > 0) return false;
    this.novaCooldown = NOVA_COOLDOWN_TICKS;
    this.beatPulse = 1;

    // Fire hero nova + clone novas
    const pt = this._pt;
    for (let k = 0; k < this.symmetry; k++) {
      writeSymmetryPoint(this.heroX, this.heroY, this.symmetry, k, pt);
      this._spawnNova(pt.x, pt.y, 6);
    }

    // Fire synchronized nova from every active echo (capped by MAX_NOVAS)
    for (let i = 0; i < this.echoCount; i++) {
      const ex = this.echoPosX[i];
      const ey = this.echoPosY[i];
      const colorIdx = this.echoColorIdx[i];
      for (let k = 0; k < this.symmetry; k++) {
        writeSymmetryPoint(ex, ey, this.symmetry, k, pt);
        this._spawnNova(pt.x, pt.y, colorIdx);
      }
    }

    this._emit(EVENT_NOVA, this.heroX, this.heroY, this.totalVisibleEchoes());
    return true;
  }

  _updateEchoPoses() {
    for (let i = 0; i < this.echoCount; i++) {
      const len = this.echoLengths[i];
      if (len <= 0) continue;
      // Seamless ping-pong/loop wrap across recorded length
      const t = this.tickCount % len;
      const idx = (i * LOOP_TICKS + t) * 2;
      this.echoPosX[i] = this.echoData[idx];
      this.echoPosY[i] = this.echoData[idx + 1];
    }
  }

  _awardShard(shardIdx, collectorX, collectorY) {
    this.shardActive[shardIdx] = 0;
    this.shardsCollected++;
    this.combo++;
    this.comboTimer = 180; // 3 seconds to keep combo alive
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;
    const pts = 100 * Math.min(50, this.combo) * this.symmetry;
    this.score += pts;
    this._emit(EVENT_SHARD, collectorX, collectorY, this.shardNote[shardIdx]);
  }

  /**
   * Advance the simulation by exactly one deterministic 60 Hz tick.
   * input: { ax: -1..1, ay: -1..1, split?: bool, nova?: bool, cycleSymmetry?: bool }
   */
  tick(input = {}) {
    this.eventCount = 0;
    this.tickCount++;

    if (this.splitCooldown > 0) this.splitCooldown--;
    if (this.novaCooldown > 0) this.novaCooldown--;
    if (this.hitFlashTicks > 0) this.hitFlashTicks--;
    if (this.beatPulse > 0) this.beatPulse = Math.max(0, this.beatPulse - 0.06);
    if (this.comboTimer > 0) {
      this.comboTimer--;
      if (this.comboTimer === 0) this.combo = 0;
    }

    if (input.cycleSymmetry) {
      this.cycleSymmetry();
    }

    // Hero zero-G drift physics
    const ax = Number.isFinite(input.ax) ? Math.max(-1, Math.min(1, input.ax)) : 0;
    const ay = Number.isFinite(input.ay) ? Math.max(-1, Math.min(1, input.ay)) : 0;
    const mag = Math.hypot(ax, ay);
    const nx = mag > 1 ? ax / mag : ax;
    const ny = mag > 1 ? ay / mag : ay;

    this.heroVx += nx * HERO_ACCEL * RIFT_DT;
    this.heroVy += ny * HERO_ACCEL * RIFT_DT;

    const dragFactor = Math.max(0, 1 - HERO_DRAG * RIFT_DT);
    this.heroVx *= dragFactor;
    this.heroVy *= dragFactor;

    const spd = Math.hypot(this.heroVx, this.heroVy);
    if (spd > HERO_MAX_SPEED) {
      const s = HERO_MAX_SPEED / spd;
      this.heroVx *= s;
      this.heroVy *= s;
    }

    this.heroX += this.heroVx * RIFT_DT;
    this.heroY += this.heroVy * RIFT_DT;

    // Elastic plasma wall bounce
    if (this.heroX < RIFT_MARGIN + HERO_RADIUS) {
      this.heroX = RIFT_MARGIN + HERO_RADIUS;
      this.heroVx = Math.abs(this.heroVx) * 0.85;
    } else if (this.heroX > RIFT_WIDTH - RIFT_MARGIN - HERO_RADIUS) {
      this.heroX = RIFT_WIDTH - RIFT_MARGIN - HERO_RADIUS;
      this.heroVx = -Math.abs(this.heroVx) * 0.85;
    }

    if (this.heroY < RIFT_MARGIN + HERO_RADIUS) {
      this.heroY = RIFT_MARGIN + HERO_RADIUS;
      this.heroVy = Math.abs(this.heroVy) * 0.85;
    } else if (this.heroY > RIFT_HEIGHT - RIFT_MARGIN - HERO_RADIUS) {
      this.heroY = RIFT_HEIGHT - RIFT_MARGIN - HERO_RADIUS;
      this.heroVy = -Math.abs(this.heroVy) * 0.85;
    }

    // Store trail sample
    this.trailHead = (this.trailHead + 1) % TRAIL_SAMPLES;
    this.heroTrailX[this.trailHead] = this.heroX;
    this.heroTrailY[this.trailHead] = this.heroY;

    // Record current frame into active chapter buffer
    if (this.loopTick < LOOP_TICKS) {
      this.currData[this.loopTick * 2] = this.heroX;
      this.currData[this.loopTick * 2 + 1] = this.heroY;
      this.loopTick++;
    }

    // Manual or auto fracture at end of LOOP_TICKS
    if (input.split || this.loopTick >= LOOP_TICKS) {
      this.commitSplit();
    }

    // Update all base echo positions
    this._updateEchoPoses();

    // Nova trigger
    if (input.nova) {
      this.triggerNova();
    }

    // Expand active novas & check collisions against shards and glitches
    for (let n = 0; n < MAX_NOVAS; n++) {
      if (!this.novaActive[n]) continue;
      this.novaAge[n]++;
      if (this.novaAge[n] >= NOVA_DURATION_TICKS) {
        this.novaActive[n] = 0;
        continue;
      }
      const p = this.novaAge[n] / NOVA_DURATION_TICKS;
      const eased = 1 - (1 - p) * (1 - p);
      const radius = 16 + eased * NOVA_MAX_RADIUS;
      const nxPos = this.novaX[n];
      const nyPos = this.novaY[n];

      // Nova shatters glitches
      for (let g = 0; g < MAX_GLITCHES; g++) {
        if (!this.glitchActive[g]) continue;
        const d = Math.hypot(this.glitchX[g] - nxPos, this.glitchY[g] - nyPos);
        if (d <= radius + this.glitchRadius[g]) {
          this.glitchActive[g] = 0;
          this.kills++;
          this.combo++;
          this.comboTimer = 180;
          if (this.combo > this.bestCombo) this.bestCombo = this.combo;
          this.score += 150 * Math.min(50, this.combo);
          this._emit(EVENT_GLITCH_KILL, this.glitchX[g], this.glitchY[g], this.combo);
        }
      }

      // Nova scoops shards in passing
      for (let s = 0; s < MAX_SHARDS; s++) {
        if (!this.shardActive[s]) continue;
        const d = Math.hypot(this.shardX[s] - nxPos, this.shardY[s] - nyPos);
        if (d <= radius + 12) {
          this._awardShard(s, this.shardX[s], this.shardY[s]);
        }
      }
    }

    // Shard spawning & collection by hero AND all mirrored echoes
    this.shardSpawnTimer--;
    if (this.shardSpawnTimer <= 0) {
      this._spawnRandomShard();
      this.shardSpawnTimer = 46;
    }

    const pt = this._pt;
    for (let s = 0; s < MAX_SHARDS; s++) {
      if (!this.shardActive[s]) continue;
      this.shardPhase[s] += 0.08;
      const sx = this.shardX[s];
      const sy = this.shardY[s];

      // Check hero + hero symmetry clones
      let collected = false;
      for (let k = 0; k < this.symmetry; k++) {
        writeSymmetryPoint(this.heroX, this.heroY, this.symmetry, k, pt);
        if (Math.hypot(pt.x - sx, pt.y - sy) <= 28) {
          this._awardShard(s, sx, sy);
          collected = true;
          break;
        }
      }
      if (collected) continue;

      // Check echoes + mirrored echo clones (your past selves feed the symphony!)
      for (let i = 0; i < this.echoCount && !collected; i++) {
        const ex = this.echoPosX[i];
        const ey = this.echoPosY[i];
        for (let k = 0; k < this.symmetry; k++) {
          writeSymmetryPoint(ex, ey, this.symmetry, k, pt);
          if (Math.hypot(pt.x - sx, pt.y - sy) <= 24) {
            this._awardShard(s, sx, sy);
            collected = true;
            break;
          }
        }
      }
    }

    // Glitch spawning & drift
    this.glitchSpawnTimer--;
    if (this.glitchSpawnTimer <= 0) {
      this._spawnGlitch();
      this.glitchSpawnTimer = Math.max(36, 95 - this.echoCount * 2);
    }

    for (let g = 0; g < MAX_GLITCHES; g++) {
      if (!this.glitchActive[g]) continue;
      this.glitchX[g] += this.glitchVx[g] * RIFT_DT;
      this.glitchY[g] += this.glitchVy[g] * RIFT_DT;

      // Bounce gently around reactor core or despawn far outside
      if (
        this.glitchX[g] < RIFT_MARGIN - 20 ||
        this.glitchX[g] > RIFT_WIDTH - RIFT_MARGIN + 20 ||
        this.glitchY[g] < RIFT_MARGIN - 20 ||
        this.glitchY[g] > RIFT_HEIGHT - RIFT_MARGIN + 20
      ) {
        this.glitchActive[g] = 0;
        continue;
      }

      // Hero collision (non-fatal! just flashes, knocks back, and resets combo — pure arcade flow)
      if (
        this.hitFlashTicks === 0 &&
        Math.hypot(this.glitchX[g] - this.heroX, this.glitchY[g] - this.heroY) <=
          HERO_RADIUS + this.glitchRadius[g]
      ) {
        this.glitchActive[g] = 0;
        this.hitFlashTicks = 28;
        this.combo = 0;
        this.comboTimer = 0;
        this._emit(EVENT_HERO_HIT, this.heroX, this.heroY, 0);
      }
    }

    // Gentle beat pulse every half-second
    if (this.tickCount % 30 === 0) {
      this.beatPulse = Math.max(this.beatPulse, 0.45);
    }
  }
}
