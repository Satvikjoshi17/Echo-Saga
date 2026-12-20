import '@fontsource/press-start-2p';
import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PALETTE } from './config.js';
import { FEATURES } from './config/features.js';
import { audioSynth } from './systems/AudioSynth.js';
import BootScene from './scenes/BootScene.js';
import TitleScene from './scenes/TitleScene.js';
import HowToPlayScene from './scenes/HowToPlayScene.js';
import LevelSelectScene from './scenes/LevelSelectScene.js';
import GameScene from './scenes/GameScene.js';
import HudScene from './scenes/HudScene.js';
import PauseScene from './scenes/PauseScene.js';
import ReplayScene from './scenes/ReplayScene.js';
import EndingScene from './scenes/EndingScene.js';
import { LevelForgeScene } from './scenes/LevelForgeScene.js';
import ChronoRiftScene from './scenes/ChronoRiftScene.js';

function detectRendererType() {
  if (typeof document === 'undefined') return Phaser.CANVAS;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    return gl ? Phaser.AUTO : Phaser.CANVAS;
  } catch {
    return Phaser.CANVAS;
  }
}

if (FEATURES.muteOverride) {
  audioSynth.setMuted(true);
}

const config = {
  type: detectRendererType(),
  parent: 'game',
  width: CANVAS_WIDTH,
  height: CANVAS_HEIGHT,
  backgroundColor: PALETTE.bgDeep,
  transparent: false,
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  disableContextMenu: true,
  input: {
    activePointers: 6,
    touch: {
      capture: true
    }
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT
  },
  scene: [
    BootScene,
    TitleScene,
    HowToPlayScene,
    LevelSelectScene,
    GameScene,
    HudScene,
    PauseScene,
    ReplayScene,
    EndingScene,
    LevelForgeScene,
    ChronoRiftScene
  ]
};

let game = null;
try {
  game = new Phaser.Game(config);
} catch (err) {
  console.warn('WebGL Phaser boot failed, retrying Canvas renderer:', err);
  try {
    game = new Phaser.Game({ ...config, type: Phaser.CANVAS });
  } catch (fatalErr) {
    console.error('Fatal Phaser initialization error:', fatalErr);
    if (typeof window !== 'undefined' && typeof window.__showFatalError === 'function') {
      window.__showFatalError(fatalErr?.message || 'Unable to initialize graphics context.');
    }
  }
}

if (typeof window !== 'undefined' && game) {
  let settleTimer = null;
  const syncViewportBounds = () => {
    const stage = document.getElementById('stage');
    if (stage && window.visualViewport) {
      const vv = window.visualViewport;
      stage.style.width = `${Math.round(vv.width)}px`;
      stage.style.height = `${Math.round(vv.height)}px`;
      stage.style.left = `${Math.round(vv.offsetLeft)}px`;
      stage.style.top = `${Math.round(vv.offsetTop)}px`;
    }
    if (game && game.scale) {
      game.scale.refresh();
    }
  };
  const refreshScale = () => {
    syncViewportBounds();
    if (settleTimer) clearTimeout(settleTimer);
    settleTimer = setTimeout(syncViewportBounds, 150);
  };
  syncViewportBounds();
  window.addEventListener('resize', refreshScale);
  window.addEventListener('orientationchange', refreshScale);
  document.addEventListener('fullscreenchange', refreshScale);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', refreshScale);
    window.visualViewport.addEventListener('scroll', refreshScale);
  }

  game.events.once(Phaser.Core.Events.READY, () => {
    const canvas = game.canvas;
    if (!canvas) return;
    canvas.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      console.warn('WebGL context lost — awaiting restore.');
    });
    canvas.addEventListener('webglcontextrestored', () => {
      if (game && game.scale) {
        game.scale.refresh();
      }
    });
  });
}

export default game;
