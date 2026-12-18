import { PHYSICS } from '../config.js';
import { Playback } from './Playback.js';

export const SLOWMO_SCALE = 0.42;
export const SLOWMO_HALF_WINDOW_TICKS = 10;
export const MAX_DIRECTOR_MOMENTS = 4;
const MIN_MOMENT_SPACING_TICKS = 36;

export function directorsCutActive(features, reduceEffects) {
  return Boolean(features && features.directorsCut !== false && !reduceEffects);
}

export function letterboxBarHeight(active) {
  return active ? 30 : 0;
}

/**
 * Deterministically detects key puzzle moments from a cleared chapter set
 * and builds a smooth cosine slow-motion curve over Playback ticks.
 */
export function analyzeDirectorsCut(parsedLevel, recordings) {
  const playback = new Playback(parsedLevel, recordings);
  const maxTicks = Math.max(1, playback.maxTicks);
  const candidates = [];

  const prevDoors = new Uint8Array(parsedLevel.doorsList.length);
  const prevPads = new Uint8Array(parsedLevel.pads.length);
  const w = PHYSICS.playerBox.w;
  const h = PHYSICS.playerBox.h;
  const lastIdx = recordings.length - 1;
  let wasRiding = false;

  for (let t = 0; t < maxTicks; t++) {
    playback.step();
    const ws = playback.worldState;

    for (let d = 0; d < ws.doorOpen.length; d++) {
      if (ws.doorOpen[d] === 1 && prevDoors[d] === 0) {
        const tiles = parsedLevel.doorsList[d].tiles;
        const mid = tiles[Math.floor(tiles.length / 2)];
        if (mid) {
          candidates.push({
            tick: t,
            type: 'door_open',
            x: mid.col * 40 + 20,
            y: mid.row * 40 + 20,
            priority: 3
          });
        }
      }
      prevDoors[d] = ws.doorOpen[d];
    }

    for (let p = 0; p < ws.padActive.length; p++) {
      if (ws.padActive[p] === 1 && prevPads[p] === 0) {
        const tile = parsedLevel.pads[p].tiles[0];
        if (tile) {
          candidates.push({
            tick: t,
            type: 'pad_fire',
            x: tile.col * 40 + 20,
            y: tile.row * 40 + 28,
            priority: 2
          });
        }
      }
      prevPads[p] = ws.padActive[p];
    }

    if (parsedLevel.echoPlatforms && lastIdx > 0) {
      const heroPose = playback.poses[lastIdx];
      let ridingNow = false;
      for (let i = 0; i < lastIdx; i++) {
        const other = playback.poses[i];
        const horiz = heroPose.x + w > other.x && heroPose.x < other.x + w;
        const vert = Math.abs(heroPose.y + h - other.y) <= 3;
        if (horiz && vert) {
          ridingNow = true;
          break;
        }
      }
      if (ridingNow && !wasRiding) {
        candidates.push({
          tick: t,
          type: 'hard_light',
          x: heroPose.x + w / 2,
          y: heroPose.y + h,
          priority: 4
        });
      }
      wasRiding = ridingNow;
    }
  }

  const exitTick = Math.max(0, maxTicks - 8);
  candidates.push({
    tick: exitTick,
    type: 'exit',
    x: parsedLevel.exit.x + 20,
    y: parsedLevel.exit.y + 20,
    priority: 5
  });

  // Sort by priority desc, then tick asc, and pick up to MAX_DIRECTOR_MOMENTS spaced apart
  candidates.sort((a, b) => (b.priority !== a.priority ? b.priority - a.priority : a.tick - b.tick));
  const selected = [];
  for (let i = 0; i < candidates.length && selected.length < MAX_DIRECTOR_MOMENTS; i++) {
    const cand = candidates[i];
    let tooClose = false;
    for (let j = 0; j < selected.length; j++) {
      if (Math.abs(selected[j].tick - cand.tick) < MIN_MOMENT_SPACING_TICKS) {
        tooClose = true;
        break;
      }
    }
    if (!tooClose) {
      selected.push(cand);
    }
  }
  selected.sort((a, b) => a.tick - b.tick);

  const timeScales = new Float32Array(maxTicks);
  timeScales.fill(1);
  for (let m = 0; m < selected.length; m++) {
    const center = selected[m].tick;
    const lo = Math.max(0, center - SLOWMO_HALF_WINDOW_TICKS);
    const hi = Math.min(maxTicks - 1, center + SLOWMO_HALF_WINDOW_TICKS);
    for (let t = lo; t <= hi; t++) {
      const norm = Math.abs(t - center) / SLOWMO_HALF_WINDOW_TICKS;
      const weight = 0.5 * (1 + Math.cos(Math.PI * norm));
      const scale = 1 - weight * (1 - SLOWMO_SCALE);
      if (scale < timeScales[t]) {
        timeScales[t] = scale;
      }
    }
  }

  return {
    keyMoments: selected,
    maxTicks,
    timeScales,
    timeScaleAt(tick) {
      if (tick < 0 || tick >= maxTicks) return 1;
      return timeScales[tick];
    },
    activeMomentAt(tick) {
      for (let m = 0; m < selected.length; m++) {
        if (Math.abs(selected[m].tick - tick) <= SLOWMO_HALF_WINDOW_TICKS) {
          return selected[m];
        }
      }
      return null;
    }
  };
}
