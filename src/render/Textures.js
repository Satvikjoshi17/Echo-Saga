import { PALETTE, TILE_SIZE } from '../config.js';

const HERO_PALETTE = {
  H: 0x181b38,
  S: 0xffd4a3,
  E: 0x0b1033,
  R: 0xe63946,
  r: 0xa4161a,
  B: 0x2b6cb0,
  b: 0x4ea8de,
  P: 0x1d2766,
  W: 0xf4f7ff
};

const HERO_FRAMES = {
  idle_0: [
    '....HHHHHH....',
    '...HHHHHHHH...',
    '...HHSSSSHH...',
    '...HSEESSSH...',
    '...HSSSSSSH...',
    '....RRRRRR....',
    '..BBRRRRRR....',
    '.BbBRRRRRRR...',
    '.BBBRRRRRRR...',
    '.BBBRrrrrRR...',
    '..BBRRRRRR....',
    '....RRRRRR....',
    '....PPPPPP....',
    '....PP..PP....',
    '....PP..PP....',
    '....PP..PP....',
    '...WWW..WWW...',
    '...WWW..WWW...'
  ],
  idle_1: [
    '....HHHHHH....',
    '...HHHHHHHH...',
    '...HHSSSSHH...',
    '...HSSSSSSH...',
    '...HSSSSSSH...',
    '....RRRRRR....',
    '..BBRRRRRR....',
    '.BbBRRRRRRR...',
    '.BBBRRRRRRR...',
    '.BBBRrrrrRR...',
    '..BBRRRRRR....',
    '....RRRRRR....',
    '....PPPPPP....',
    '....PP..PP....',
    '....PP..PP....',
    '....PP..PP....',
    '...WWW..WWW...',
    '...WWW..WWW...'
  ],
  run_0: [
    '....HHHHHH....',
    '...HHHHHHHH...',
    '...HHSSSSHH...',
    '...HSEESSSH...',
    '...HSSSSSSH...',
    '....RRRRRR....',
    '..BBRRRRRR....',
    '.BbBRRRRRRR...',
    '.BBBRRRRRRR...',
    '.BBBRrrrrRR...',
    '..BBRRRRRR....',
    '....PPPPPP....',
    '...PPP..PPP...',
    '..PPP....PPP..',
    '..PP......PP..',
    '.WWW......WWW.',
    '.WWW......WWW.',
    '..............'
  ],
  run_1: [
    '..............',
    '....HHHHHH....',
    '...HHHHHHHH...',
    '...HHSSSSHH...',
    '...HSEESSSH...',
    '...HSSSSSSH...',
    '....RRRRRR....',
    '..BBRRRRRR....',
    '.BbBRRRRRRR...',
    '.BBBRRRRRRR...',
    '.BBBRrrrrRR...',
    '..BBRRRRRR....',
    '....PPPPPP....',
    '....PP..PP....',
    '....PP.PP.....',
    '....WW.WW.....',
    '....WW.WW.....',
    '..............'
  ],
  run_2: [
    '....HHHHHH....',
    '...HHHHHHHH...',
    '...HHSSSSHH...',
    '...HSEESSSH...',
    '...HSSSSSSH...',
    '....RRRRRR....',
    '..BBRRRRRR....',
    '.BbBRRRRRRR...',
    '.BBBRRRRRRR...',
    '.BBBRrrrrRR...',
    '..BBRRRRRR....',
    '....PPPPPP....',
    '....PP.PPP....',
    '...PP....PP...',
    '..PP......PP..',
    '..WWW....WWW..',
    '..WWW....WWW..',
    '..............'
  ],
  run_3: [
    '..............',
    '....HHHHHH....',
    '...HHHHHHHH...',
    '...HHSSSSHH...',
    '...HSEESSSH...',
    '...HSSSSSSH...',
    '....RRRRRR....',
    '..BBRRRRRR....',
    '.BbBRRRRRRR...',
    '.BBBRRRRRRR...',
    '.BBBRrrrrRR...',
    '..BBRRRRRR....',
    '....PPPPPP....',
    '....PP..PP....',
    '.....PP.PP....',
    '.....WW.WW....',
    '.....WW.WW....',
    '..............'
  ],
  rise: [
    '....HHHHHH....',
    '...HHHHHHHH...',
    '...HHSSSSHH...',
    '...HSEESSSH...',
    '...HSSSSSSH...',
    '....RRRRRR.RR.',
    '..BBRRRRRRRR..',
    '.BbBRRRRRRR...',
    '.BBBRRRRRRR...',
    '.BBBRrrrrRR...',
    '..BBRRRRRR....',
    '....PPPPPP....',
    '...PPP..PPP...',
    '...PP....PPP..',
    '..WWW.....WW..',
    '..WWW.........',
    '..............',
    '..............'
  ],
  fall: [
    '..RRHHHHHH.RR.',
    '..RRHHHHHHHH..',
    '...HHSSSSHH...',
    '...HSEESSSH...',
    '...HSSSSSSH...',
    '....RRRRRR....',
    '..BBRRRRRR....',
    '.BbBRRRRRRR...',
    '.BBBRRRRRRR...',
    '.BBBRrrrrRR...',
    '..BBRRRRRR....',
    '....PPPPPP....',
    '....PP..PP....',
    '...PPP..PPP...',
    '...WW....WW...',
    '...WWW..WWW...',
    '..............',
    '..............'
  ]
};

function drawMatrixFrame(scene, key, matrix) {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0, add: false });
  const scale = 2;
  for (let r = 0; r < matrix.length; r++) {
    const row = matrix[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      const color = HERO_PALETTE[ch];
      if (color === undefined) continue;
      g.fillStyle(color, 1);
      g.fillRect(c * scale, r * scale, scale, scale);
    }
  }
  g.generateTexture(key, 14 * scale, 18 * scale);
  g.destroy();
}

function drawEchoMatrixFrame(scene, key, matrix) {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0, add: false });
  const scale = 2;
  const rows = matrix.length;
  const cols = matrix[0].length;
  const isSolid = (r, c) =>
    r >= 0 && r < rows && c >= 0 && c < cols && matrix[r][c] !== '.';

  // 1px lighter outline around silhouette (drawn on 30x38 texture with 1px padding)
  g.fillStyle(0xffffff, 1);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (isSolid(r, c)) continue;
      if (
        isSolid(r - 1, c) ||
        isSolid(r + 1, c) ||
        isSolid(r, c - 1) ||
        isSolid(r, c + 1)
      ) {
        g.fillRect(1 + c * scale, 1 + r * scale, scale, scale);
      }
    }
  }

  // Interior fill (slightly darker than pure white so outline reads 1px lighter when tinted)
  g.fillStyle(0xc8d4ff, 1);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (isSolid(r, c)) {
        g.fillRect(1 + c * scale, 1 + r * scale, scale, scale);
      }
    }
  }

  g.generateTexture(key, 14 * scale + 2, 18 * scale + 2);
  g.destroy();
}

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

export function generateTextures(scene) {
  for (const [name, matrix] of Object.entries(HERO_FRAMES)) {
    drawMatrixFrame(scene, `hero_${name}`, matrix);
    drawEchoMatrixFrame(scene, `echo_${name}`, matrix);
  }

  const white = hexToInt(PALETTE.white);
  const cyan = hexToInt(PALETTE.cyan);
  const orange = hexToInt(PALETTE.orange);
  const grass = hexToInt(PALETTE.grassTop);
  const bgMid = hexToInt(PALETTE.bgMid);
  const bgDeep = hexToInt(PALETTE.bgDeep);

  if (!scene.textures.exists('pixel_4')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(white, 1);
    g.fillRect(0, 0, 4, 4);
    g.generateTexture('pixel_4', 4, 4);
    g.destroy();
  }

  if (!scene.textures.exists('pixel_2')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(white, 1);
    g.fillRect(0, 0, 2, 2);
    g.generateTexture('pixel_2', 2, 2);
    g.destroy();
  }

  if (!scene.textures.exists('ring_32')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.lineStyle(2, white, 1);
    g.strokeCircle(16, 16, 14);
    g.generateTexture('ring_32', 32, 32);
    g.destroy();
  }

  if (!scene.textures.exists('echo_crown')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    // Angled cyan end-brackets (tinted with echo color at runtime)
    g.fillStyle(0xb8fcff, 0.95);
    g.fillRect(0, 2, 2, 4);
    g.fillRect(2, 1, 2, 3);
    g.fillRect(30, 2, 2, 4);
    g.fillRect(28, 1, 2, 3);
    // Horizontal hard-light bridge + bright white energy core
    g.fillStyle(0xd8feff, 0.95);
    g.fillRect(4, 1, 24, 4);
    g.fillStyle(0xffffff, 1);
    g.fillRect(5, 2, 22, 2);
    g.fillRect(4, 1, 24, 1);
    g.generateTexture('echo_crown', 32, 6);
    g.destroy();
  }

  if (!scene.textures.exists('spawn_ring')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.lineStyle(2, cyan, 0.45);
    g.strokeEllipse(20, 35, 28, 8);
    g.lineStyle(1, white, 0.25);
    g.strokeEllipse(20, 35, 18, 4);
    g.generateTexture('spawn_ring', TILE_SIZE, TILE_SIZE);
    g.destroy();
  }

  if (!scene.textures.exists('spike_tile')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    // Glow base
    g.fillStyle(orange, 0.28);
    g.fillRect(6, 34, 28, 6);
    // Two orange-white spikes within hitbox x=6..34, y=20..40
    g.fillStyle(orange, 1);
    g.fillTriangle(6, 40, 13, 20, 20, 40);
    g.fillTriangle(20, 40, 27, 20, 34, 40);
    g.fillStyle(white, 1);
    g.fillTriangle(10, 40, 13, 22, 16, 40);
    g.fillTriangle(24, 40, 27, 22, 30, 40);
    g.generateTexture('spike_tile', TILE_SIZE, TILE_SIZE);
    g.destroy();
  }

  if (!scene.textures.exists('plate_off')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(bgMid, 1);
    g.fillRect(4, 32, 32, 8);
    g.lineStyle(2, orange, 0.9);
    g.strokeRect(4, 32, 32, 8);
    g.fillStyle(orange, 0.85);
    g.fillRect(8, 29, 24, 3);
    g.generateTexture('plate_off', TILE_SIZE, TILE_SIZE);
    g.destroy();
  }

  if (!scene.textures.exists('plate_on')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(cyan, 0.25);
    g.fillRect(2, 24, 36, 16);
    g.fillStyle(grass, 1);
    g.fillRect(4, 34, 32, 6);
    g.lineStyle(2, white, 0.95);
    g.strokeRect(4, 34, 32, 6);
    g.generateTexture('plate_on', TILE_SIZE, TILE_SIZE);
    g.destroy();
  }

  if (!scene.textures.exists('pad_off')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(bgMid, 1);
    g.fillPoints(
      [
        { x: 4, y: 36 },
        { x: 10, y: 28 },
        { x: 30, y: 28 },
        { x: 36, y: 36 },
        { x: 30, y: 40 },
        { x: 10, y: 40 }
      ],
      true
    );
    g.lineStyle(2, cyan, 0.9);
    g.strokePoints(
      [
        { x: 4, y: 36 },
        { x: 10, y: 28 },
        { x: 30, y: 28 },
        { x: 36, y: 36 },
        { x: 30, y: 40 },
        { x: 10, y: 40 }
      ],
      true
    );
    g.fillStyle(orange, 1);
    g.fillRect(19, 30, 2, 5);
    g.fillRect(19, 34, 5, 2);
    g.generateTexture('pad_off', TILE_SIZE, TILE_SIZE);
    g.destroy();
  }

  if (!scene.textures.exists('pad_on')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(orange, 0.3);
    g.fillRect(2, 24, 36, 16);
    g.fillStyle(orange, 1);
    g.fillPoints(
      [
        { x: 4, y: 37 },
        { x: 10, y: 30 },
        { x: 30, y: 30 },
        { x: 36, y: 37 },
        { x: 30, y: 40 },
        { x: 10, y: 40 }
      ],
      true
    );
    g.lineStyle(2, white, 1);
    g.strokePoints(
      [
        { x: 4, y: 37 },
        { x: 10, y: 30 },
        { x: 30, y: 30 },
        { x: 36, y: 37 },
        { x: 30, y: 40 },
        { x: 10, y: 40 }
      ],
      true
    );
    g.generateTexture('pad_on', TILE_SIZE, TILE_SIZE);
    g.destroy();
  }

  if (!scene.textures.exists('door_closed_tile')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    // Dark recessed force-field chamber
    g.fillStyle(0x070a22, 0.96);
    g.fillRect(6, 0, 28, TILE_SIZE);
    // Warm amber energy field glow + vertical energy laser strings
    g.fillStyle(orange, 0.28);
    g.fillRect(10, 0, 20, TILE_SIZE);
    g.fillStyle(orange, 0.95);
    g.fillRect(12, 0, 3, TILE_SIZE);
    g.fillRect(18.5, 0, 3, TILE_SIZE);
    g.fillRect(25, 0, 3, TILE_SIZE);
    // Bright incandescent plasma cores inside energy bars
    g.fillStyle(white, 0.85);
    g.fillRect(13, 0, 1, TILE_SIZE);
    g.fillRect(19.5, 0, 1, TILE_SIZE);
    g.fillRect(26, 0, 1, TILE_SIZE);
    // Horizontal containment cross-locks & armored side rails
    g.fillStyle(bgMid, 1);
    g.fillRect(4, 0, 5, TILE_SIZE);
    g.fillRect(31, 0, 5, TILE_SIZE);
    g.fillRect(8, 18, 24, 4);
    g.fillStyle(0xc98a2b, 1);
    g.fillRect(4, 2, 3, 4);
    g.fillRect(33, 2, 3, 4);
    g.fillRect(4, TILE_SIZE - 6, 3, 4);
    g.fillRect(33, TILE_SIZE - 6, 3, 4);
    g.lineStyle(1.5, orange, 0.95);
    g.strokeRect(5, 0, 30, TILE_SIZE);
    g.generateTexture('door_closed_tile', TILE_SIZE, TILE_SIZE);
    g.destroy();
  }

  if (!scene.textures.exists('door_open_tile')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    // Sleek cyan portal archway rails + delicate energy shimmer dots
    g.fillStyle(cyan, 0.08);
    g.fillRect(9, 0, 22, TILE_SIZE);
    g.fillStyle(cyan, 0.35);
    g.fillRect(10, 8, 4, 1);
    g.fillRect(26, 8, 4, 1);
    g.fillRect(10, 20, 4, 1);
    g.fillRect(26, 20, 4, 1);
    g.fillRect(10, 32, 4, 1);
    g.fillRect(26, 32, 4, 1);
    g.fillStyle(bgMid, 0.95);
    g.fillRect(4, 0, 4, TILE_SIZE);
    g.fillRect(32, 0, 4, TILE_SIZE);
    g.fillStyle(cyan, 0.9);
    g.fillRect(8, 0, 2, TILE_SIZE);
    g.fillRect(30, 0, 2, TILE_SIZE);
    g.fillStyle(white, 0.85);
    g.fillRect(5, 3, 2, 2);
    g.fillRect(33, 3, 2, 2);
    g.fillRect(5, TILE_SIZE - 5, 2, 2);
    g.fillRect(33, TILE_SIZE - 5, 2, 2);
    g.generateTexture('door_open_tile', TILE_SIZE, TILE_SIZE);
    g.destroy();
  }

  const ringDefs = [
    { key: 'exit_ring_0', color: cyan, r: 17, gap: 0.7 },
    { key: 'exit_ring_1', color: white, r: 12, gap: 0.9 },
    { key: 'exit_ring_2', color: orange, r: 7, gap: 1.1 }
  ];
  for (const def of ringDefs) {
    if (scene.textures.exists(def.key)) continue;
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.lineStyle(3, def.color, 0.95);
    g.beginPath();
    g.arc(20, 20, def.r, 0, Math.PI * 2 - def.gap, false);
    g.strokePath();
    g.generateTexture(def.key, TILE_SIZE, TILE_SIZE);
    g.destroy();
  }

  // Parallax Layer 1: Stars (1280x720)
  if (!scene.textures.exists('bg_stars_layer')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    let seed = 0x51a7f00d;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };
    const starColors = [white, cyan, orange];
    for (let i = 0; i < 110; i++) {
      const sx = Math.floor(nextRand() * 640) * 2;
      const sy = Math.floor(nextRand() * 320) * 2;
      const sz = nextRand() > 0.85 ? 4 : 2;
      const col = starColors[i % 7 === 0 ? 1 : i % 13 === 0 ? 2 : 0];
      const alpha = 0.25 + nextRand() * 0.65;
      g.fillStyle(col, alpha);
      g.fillRect(sx, sy, sz, sz);
    }
    g.generateTexture('bg_stars_layer', 1280, 720);
    g.destroy();
  }

  // Parallax Layer 2: Drifting pixel clouds (1280x260)
  if (!scene.textures.exists('bg_clouds_layer')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    const cloudSpecs = [
      { x: 60, y: 70, w: 120 },
      { x: 320, y: 120, w: 160 },
      { x: 620, y: 55, w: 140 },
      { x: 920, y: 105, w: 180 },
      { x: 1140, y: 65, w: 100 }
    ];
    for (const c of cloudSpecs) {
      g.fillStyle(bgMid, 0.72);
      g.fillRect(c.x, c.y + 12, c.w, 20);
      g.fillRect(c.x + 16, c.y, c.w - 32, 16);
      g.fillRect(c.x + 32, c.y - 10, c.w - 64, 12);
      g.fillStyle(cyan, 0.14);
      g.fillRect(c.x + 16, c.y, c.w - 32, 2);
    }
    g.generateTexture('bg_clouds_layer', 1280, 260);
    g.destroy();
  }

  // Parallax Layer 3: Distant mountain and castle silhouette (1280x240)
  if (!scene.textures.exists('bg_castle_layer')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    const sil = 0x101642;
    const trim = 0x202b6d;
    g.fillStyle(sil, 0.92);

    // Mountain ridge
    for (let x = 0; x < 1280; x += 160) {
      g.fillTriangle(x, 240, x + 80, 125 + ((x / 160) % 2) * 28, x + 180, 240);
    }

    // Castle towers (repeating every 640px for seamless tileSprite wrap)
    for (const ox of [240, 880]) {
      // Keep & walls
      g.fillStyle(sil, 1);
      g.fillRect(ox, 110, 140, 130);
      g.fillRect(ox - 28, 86, 36, 154);
      g.fillRect(ox + 132, 86, 36, 154);
      g.fillRect(ox + 46, 62, 48, 178);
      // Battlements
      for (let bx = ox - 28; bx < ox + 168; bx += 12) {
        g.fillRect(bx, 78, 8, 8);
      }
      g.fillRect(ox + 46, 54, 10, 8);
      g.fillRect(ox + 65, 54, 10, 8);
      g.fillRect(ox + 84, 54, 10, 8);
      // Subtle cyan/orange distant windows
      g.fillStyle(trim, 1);
      g.fillRect(ox, 110, 140, 3);
      g.fillStyle(orange, 0.45);
      g.fillRect(ox + 66, 86, 8, 14);
      g.fillStyle(cyan, 0.35);
      g.fillRect(ox - 14, 108, 6, 10);
      g.fillRect(ox + 148, 108, 6, 10);
    }
    g.generateTexture('bg_castle_layer', 1280, 240);
    g.destroy();
  }

  // Soft 256x256 radial light sprite for Lighting.js MULTIPLY/ADD pools
  if (!scene.textures.exists('light_radial')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    const steps = 28;
    for (let i = steps; i >= 1; i--) {
      const frac = i / steps;
      const r = Math.round(128 * frac);
      const alpha = Math.pow(1 - frac, 1.8) * 0.22;
      g.fillStyle(0xffffff, alpha);
      g.fillCircle(128, 128, r);
    }
    g.fillStyle(0xffffff, 0.35);
    g.fillCircle(128, 128, 18);
    g.generateTexture('light_radial', 256, 256);
    g.destroy();
  }

  // Clockwork Archive gears (Act I backdrop)
  const makeGear = (key, size, teeth, innerR, outerR) => {
    if (scene.textures.exists(key)) return;
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    const c = size / 2;
    g.lineStyle(4, 0xffffff, 0.9);
    g.strokeCircle(c, c, outerR - 6);
    g.strokeCircle(c, c, innerR);
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const x1 = c + Math.cos(a) * (outerR - 7);
      const y1 = c + Math.sin(a) * (outerR - 7);
      const x2 = c + Math.cos(a) * outerR;
      const y2 = c + Math.sin(a) * outerR;
      g.lineStyle(5, 0xffffff, 0.95);
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.strokePath();
    }
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * Math.PI * 2;
      g.lineStyle(3, 0xffffff, 0.75);
      g.beginPath();
      g.moveTo(c + Math.cos(a) * innerR, c + Math.sin(a) * innerR);
      g.lineTo(c + Math.cos(a) * (outerR - 8), c + Math.sin(a) * (outerR - 8));
      g.strokePath();
    }
    g.generateTexture(key, size, size);
    g.destroy();
  };
  makeGear('gear_large', 128, 12, 18, 60);
  makeGear('gear_small', 80, 8, 12, 36);

  // Hard-Light Vault hex grid tile (Act II backdrop)
  if (!scene.textures.exists('vault_hex')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.lineStyle(1, cyan, 0.55);
    g.strokeRect(4, 4, 88, 88);
    g.strokeRect(20, 20, 56, 56);
    g.fillStyle(cyan, 0.45);
    g.fillRect(46, 2, 4, 4);
    g.fillRect(2, 46, 4, 4);
    g.generateTexture('vault_hex', 96, 96);
    g.destroy();
  }
}
