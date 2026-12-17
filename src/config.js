export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export const TILE_SIZE = 40;
export const GRID_COLS = 32;
export const GRID_ROWS = 18;

export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;
export const TICK_MS = 1000 / TICK_RATE;
export const MAX_CATCHUP_TICKS = 5;
export const MAX_DELTA_MS = 100;

export const PHYSICS = Object.freeze({
  playerBox: Object.freeze({
    w: 28,
    h: 36,
    spawnOffsetX: 6
  }),
  runSpeed: 260,
  accelGround: 3000,
  accelAir: 2000,
  frictionGround: 3600,
  frictionAir: 800,
  gravity: 2200,
  maxFallSpeed: 900,
  jumpVelocity: -760,
  jumpCutGravityMultiplier: 2.5,
  coyoteTicks: 6,
  jumpBufferTicks: 6
});

export const HITBOXES = Object.freeze({
  spike: Object.freeze({ offsetX: 6, offsetY: 20, w: 28, h: 20 }),
  plateAndPad: Object.freeze({ offsetX: 4, offsetY: 28, w: 32, h: 12 }),
  exit: Object.freeze({ offsetX: 0, offsetY: 0, w: 40, h: 40 })
});

export const RULES = Object.freeze({
  commitCooldownTicks: 15,
  deathRestartTicks: 25,
  readyFreezeTicks: 20,
  maxChapterCapOffset: 3,
  maxChaptersHardCap: 7
});

export const ANIM_STATES = Object.freeze({
  IDLE: 0,
  RUN: 1,
  RISE: 2,
  FALL: 3
});

export const PALETTE = Object.freeze({
  bgDeep: '#0b1033',
  bgMid: '#141b4d',
  stone: '#1d2766',
  stoneEdge: '#2de2e6',
  grassTop: '#58d66b',
  orange: '#ff9f1c',
  cyan: '#2de2e6',
  white: '#f4f7ff',
  danger: '#ff4d6d',
  doorClosed: '#ff9f1c',
  doorOpen: '#2de2e6'
});

export const ECHO_COLORS = Object.freeze([
  '#2de2e6',
  '#ff5edb',
  '#b8ff5e',
  '#ffb627',
  '#9b7bff',
  '#ff7a59',
  '#e6e6e6'
]);

export const ECHO_SQUARE_EMOJIS = Object.freeze([
  '🟦',
  '🟪',
  '🟩',
  '🟧',
  '🟨',
  '⬜',
  '🟥'
]);

export const AUDIO = Object.freeze({
  masterGain: 0.5
});

export const STORAGE_KEY = 'echoSaga.v1';
export const FONT_FAMILY = '"Press Start 2P", monospace';
