import {
  TILE_SIZE,
  GRID_COLS,
  GRID_ROWS,
  PHYSICS,
  HITBOXES
} from '../config.js';

const PLATE_CHARS = new Set(['a', 'b', 'c', 'd']);
const PAD_CHARS = new Set(['1', '2', '3', '4']);
const DOOR_CHARS = new Set(['A', 'B', 'C', 'D']);

/**
 * Parse and validate a level definition into deterministic grids and entity tables.
 */
export function parseLevel(levelData) {
  if (!levelData || typeof levelData !== 'object') {
    throw new Error('Level data must be an object.');
  }
  const { id, name, rows, doors = {}, padSeconds = 0, loopSeconds, par } = levelData;
  const label = `Level ${id ?? '?'} (${name ?? 'unnamed'})`;

  if (!Array.isArray(rows) || rows.length !== GRID_ROWS) {
    throw new Error(`${label}: expected ${GRID_ROWS} rows, got ${Array.isArray(rows) ? rows.length : typeof rows}.`);
  }
  if (typeof loopSeconds !== 'number' || loopSeconds <= 0) {
    throw new Error(`${label}: loopSeconds must be > 0.`);
  }
  if (typeof par !== 'number' || par < 1) {
    throw new Error(`${label}: par must be >= 1.`);
  }

  const solidGrid = new Uint8Array(GRID_COLS * GRID_ROWS);
  const doorGrid = new Int8Array(GRID_COLS * GRID_ROWS);
  doorGrid.fill(-1);

  const spikes = [];
  const plateMap = new Map();
  const padMap = new Map();
  const doorTileMap = new Map();

  let spawn = null;
  let exit = null;

  for (let row = 0; row < GRID_ROWS; row++) {
    const line = rows[row];
    if (typeof line !== 'string' || line.length !== GRID_COLS) {
      throw new Error(
        `${label}: row ${row} must be a string of length ${GRID_COLS}, got ${typeof line === 'string' ? line.length : typeof line}.`
      );
    }

    for (let col = 0; col < GRID_COLS; col++) {
      const ch = line[col];
      const idx = row * GRID_COLS + col;

      if (ch === '#') {
        solidGrid[idx] = 1;
      } else if (ch === '.') {
        // empty
      } else if (ch === 'P') {
        if (spawn !== null) {
          throw new Error(`${label}: multiple spawn tiles ('P') found.`);
        }
        spawn = {
          col,
          row,
          x: col * TILE_SIZE + PHYSICS.playerBox.spawnOffsetX,
          y: (row + 1) * TILE_SIZE - PHYSICS.playerBox.h
        };
      } else if (ch === 'E') {
        if (exit !== null) {
          throw new Error(`${label}: multiple exit tiles ('E') found.`);
        }
        exit = {
          col,
          row,
          x: col * TILE_SIZE + HITBOXES.exit.offsetX,
          y: row * TILE_SIZE + HITBOXES.exit.offsetY,
          w: HITBOXES.exit.w,
          h: HITBOXES.exit.h
        };
      } else if (ch === '^') {
        spikes.push({
          col,
          row,
          x: col * TILE_SIZE + HITBOXES.spike.offsetX,
          y: row * TILE_SIZE + HITBOXES.spike.offsetY,
          w: HITBOXES.spike.w,
          h: HITBOXES.spike.h
        });
      } else if (PLATE_CHARS.has(ch)) {
        if (!plateMap.has(ch)) {
          plateMap.set(ch, { id: ch, tiles: [], zones: [] });
        }
        const entry = plateMap.get(ch);
        entry.tiles.push({ col, row });
        entry.zones.push({
          col,
          row,
          x: col * TILE_SIZE + HITBOXES.plateAndPad.offsetX,
          y: row * TILE_SIZE + HITBOXES.plateAndPad.offsetY,
          w: HITBOXES.plateAndPad.w,
          h: HITBOXES.plateAndPad.h
        });
      } else if (PAD_CHARS.has(ch)) {
        if (!padMap.has(ch)) {
          padMap.set(ch, { id: ch, tiles: [], zones: [] });
        }
        const entry = padMap.get(ch);
        entry.tiles.push({ col, row });
        entry.zones.push({
          col,
          row,
          x: col * TILE_SIZE + HITBOXES.plateAndPad.offsetX,
          y: row * TILE_SIZE + HITBOXES.plateAndPad.offsetY,
          w: HITBOXES.plateAndPad.w,
          h: HITBOXES.plateAndPad.h
        });
      } else if (DOOR_CHARS.has(ch)) {
        if (!doorTileMap.has(ch)) {
          doorTileMap.set(ch, []);
        }
        doorTileMap.get(ch).push({
          col,
          row,
          x: col * TILE_SIZE,
          y: row * TILE_SIZE,
          w: TILE_SIZE,
          h: TILE_SIZE
        });
      } else {
        throw new Error(`${label}: unknown tile '${ch}' at (${col}, ${row}).`);
      }
    }
  }

  if (spawn === null) {
    throw new Error(`${label}: missing spawn tile ('P').`);
  }
  if (exit === null) {
    throw new Error(`${label}: missing exit tile ('E').`);
  }

  if (padMap.size > 0 && !(padSeconds > 0)) {
    throw new Error(`${label}: level has timed pads so padSeconds must be > 0.`);
  }

  const plates = Array.from(plateMap.values()).sort((a, b) => a.id.localeCompare(b.id));
  const pads = Array.from(padMap.values()).sort((a, b) => a.id.localeCompare(b.id));

  const plateIndexById = new Map();
  plates.forEach((p, i) => plateIndexById.set(p.id, i));

  const padIndexById = new Map();
  pads.forEach((p, i) => padIndexById.set(p.id, i));

  const doorLetters = Array.from(doorTileMap.keys()).sort((a, b) => a.localeCompare(b));
  const doorsList = [];
  const doorIndexByLetter = new Map();

  for (const letter of doorLetters) {
    const spec = doors[letter];
    if (!spec || !Array.isArray(spec.requires) || spec.requires.length === 0) {
      throw new Error(`${label}: door '${letter}' is missing a non-empty requires list.`);
    }
    const triggerRefs = [];
    for (const req of spec.requires) {
      if (plateIndexById.has(req)) {
        triggerRefs.push({ type: 'plate', id: req, index: plateIndexById.get(req) });
      } else if (padIndexById.has(req)) {
        triggerRefs.push({ type: 'pad', id: req, index: padIndexById.get(req) });
      } else {
        throw new Error(`${label}: door '${letter}' requires missing trigger '${req}'.`);
      }
    }
    const doorIndex = doorsList.length;
    doorIndexByLetter.set(letter, doorIndex);
    const tiles = doorTileMap.get(letter);
    for (const tile of tiles) {
      doorGrid[tile.row * GRID_COLS + tile.col] = doorIndex;
    }
    doorsList.push({
      letter,
      logic: spec.logic || 'all',
      inverted: Boolean(spec.inverted),
      requires: [...spec.requires],
      triggerRefs,
      tiles
    });
  }

  for (const letter of Object.keys(doors)) {
    if (!doorIndexByLetter.has(letter)) {
      throw new Error(`${label}: doors config references '${letter}' which has no tiles in rows.`);
    }
  }

  return {
    raw: levelData,
    id,
    act: levelData.act || 1,
    echoPlatforms: Boolean(levelData.echoPlatforms),
    echoBounce: Boolean(levelData.echoBounce),
    name,
    chapterTitle: levelData.chapterTitle || '',
    par,
    loopSeconds,
    padSeconds,
    intro: levelData.intro || '',
    hint: levelData.hint || '',
    rows,
    solidGrid,
    doorGrid,
    spawn,
    exit,
    spikes,
    plates,
    pads,
    plateIndexById,
    padIndexById,
    doorsList,
    doorIndexByLetter
  };
}

export function validateAllLevels(levels) {
  return levels.map((lvl) => parseLevel(lvl));
}
