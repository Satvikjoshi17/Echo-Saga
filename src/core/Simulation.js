import {
  TILE_SIZE,
  GRID_COLS,
  GRID_ROWS,
  TICK_RATE,
  DT,
  PHYSICS,
  RULES,
  ANIM_STATES
} from '../config.js';
import { Recording } from './Recording.js';

export function aabbIntersects(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

/**
 * Shared deterministic trigger and door evaluator used by both Simulation and Playback.
 */
export function evaluateWorldTriggersAndDoors(
  level,
  actorBoxes,
  actorCount,
  crushHeroBox,
  worldState,
  padDurationTicks
) {
  const { plates, pads, doorsList } = level;
  const {
    platePressed,
    padTimers,
    padPrevCounts,
    padActive,
    doorOpen,
    doorLogicallyOpen
  } = worldState;

  for (let i = 0; i < plates.length; i++) {
    const zones = plates[i].zones;
    let pressed = 0;
    for (let z = 0; z < zones.length && !pressed; z++) {
      const zone = zones[z];
      for (let a = 0; a < actorCount; a++) {
        if (aabbIntersects(actorBoxes[a], zone)) {
          pressed = 1;
          break;
        }
      }
    }
    platePressed[i] = pressed;
  }

  for (let i = 0; i < pads.length; i++) {
    const zones = pads[i].zones;
    let count = 0;
    for (let a = 0; a < actorCount; a++) {
      const box = actorBoxes[a];
      for (let z = 0; z < zones.length; z++) {
        if (aabbIntersects(box, zones[z])) {
          count++;
          break;
        }
      }
    }
    if (padPrevCounts[i] === 0 && count > 0) {
      padTimers[i] = padDurationTicks;
    } else if (padTimers[i] > 0) {
      padTimers[i] -= 1;
    }
    padActive[i] = padTimers[i] > 0 ? 1 : 0;
    padPrevCounts[i] = count;
  }

  for (let d = 0; d < doorsList.length; d++) {
    const door = doorsList[d];
    const refs = door.triggerRefs;
    let logicallyOpen = 1;

    if (door.logic === 'any') {
      logicallyOpen = 0;
      for (let r = 0; r < refs.length; r++) {
        const ref = refs[r];
        const satisfied =
          ref.type === 'plate' ? platePressed[ref.index] === 1 : padActive[ref.index] === 1;
        if (satisfied) {
          logicallyOpen = 1;
          break;
        }
      }
    } else {
      for (let r = 0; r < refs.length; r++) {
        const ref = refs[r];
        const satisfied =
          ref.type === 'plate' ? platePressed[ref.index] === 1 : padActive[ref.index] === 1;
        if (!satisfied) {
          logicallyOpen = 0;
          break;
        }
      }
    }

    if (door.inverted) {
      logicallyOpen = logicallyOpen === 1 ? 0 : 1;
    }

    doorLogicallyOpen[d] = logicallyOpen;

    let open = logicallyOpen;
    if (!open && crushHeroBox !== null) {
      const tiles = door.tiles;
      for (let t = 0; t < tiles.length; t++) {
        if (aabbIntersects(crushHeroBox, tiles[t])) {
          open = 1;
          break;
        }
      }
    }
    doorOpen[d] = open;
  }
}

export function createWorldTriggerState(level) {
  return {
    platePressed: new Uint8Array(level.plates.length),
    padTimers: new Int32Array(level.pads.length),
    padPrevCounts: new Int32Array(level.pads.length),
    padActive: new Uint8Array(level.pads.length),
    doorOpen: new Uint8Array(level.doorsList.length),
    doorLogicallyOpen: new Uint8Array(level.doorsList.length)
  };
}

export class Simulation {
  constructor(parsedLevel) {
    this.level = parsedLevel;
    this.maxLoopTicks = Math.round(parsedLevel.loopSeconds * TICK_RATE);
    this.padDurationTicks = Math.round(parsedLevel.padSeconds * TICK_RATE);

    this.worldState = createWorldTriggerState(parsedLevel);
    this.platePressed = this.worldState.platePressed;
    this.padTimers = this.worldState.padTimers;
    this.padPrevCounts = this.worldState.padPrevCounts;
    this.padActive = this.worldState.padActive;
    this.doorOpen = this.worldState.doorOpen;
    this.doorLogicallyOpen = this.worldState.doorLogicallyOpen;

    this.hero = {
      x: parsedLevel.spawn.x,
      y: parsedLevel.spawn.y,
      w: PHYSICS.playerBox.w,
      h: PHYSICS.playerBox.h,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      animState: ANIM_STATES.IDLE
    };

    this.echoes = [];
    this.echoPoses = [];
    this.echoPrevX = new Float32Array(8);
    this.echoPrevY = new Float32Array(8);
    this.ridingEchoIndex = -1;
    this.landedOnEcho = false;
    this.carriedByEcho = false;
    this.actorBoxes = [
      { x: this.hero.x, y: this.hero.y, w: PHYSICS.playerBox.w, h: PHYSICS.playerBox.h }
    ];
    this.actorCount = 1;

    this.recording = new Recording(Math.max(256, this.maxLoopTicks + 16));
    this.tickCount = 0;
    this.status = 'running';
    this.lastTickEvents = {
      jumped: false,
      landed: false,
      landedOnEcho: false,
      carriedByEcho: false,
      platesTurnedOn: false,
      platesTurnedOff: false,
      padsFired: false,
      doorsOpened: false,
      doorsClosed: false
    };

    this._prevPlatePressed = new Uint8Array(parsedLevel.plates.length);
    this._prevPadTimers = new Int32Array(parsedLevel.pads.length);
    this._prevDoorOpen = new Uint8Array(parsedLevel.doorsList.length);

    this.reset([]);
  }

  reset(echoes = []) {
    this.echoes = echoes;
    this.tickCount = 0;
    this.status = 'running';
    this.ridingEchoIndex = -1;
    this.landedOnEcho = false;
    this.carriedByEcho = false;
    this.recording.clear();

    this.platePressed.fill(0);
    this.padTimers.fill(0);
    this.padPrevCounts.fill(0);
    this.padActive.fill(0);
    this.doorOpen.fill(0);
    this.doorLogicallyOpen.fill(0);

    const { spawn } = this.level;
    this.hero.x = spawn.x;
    this.hero.y = spawn.y;
    this.hero.vx = 0;
    this.hero.vy = 0;
    this.hero.facing = 1;
    this.hero.grounded = this._checkGroundedAt(spawn.x, spawn.y);
    this.hero.coyoteTimer = this.hero.grounded ? PHYSICS.coyoteTicks : 0;
    this.hero.jumpBufferTimer = 0;
    this.hero.animState = ANIM_STATES.IDLE;

    this.actorBoxes[0].x = this.hero.x;
    this.actorBoxes[0].y = this.hero.y;

    while (this.echoPoses.length < echoes.length) {
      this.echoPoses.push({ x: 0, y: 0, facing: 1, animState: 0 });
      this.actorBoxes.push({ x: 0, y: 0, w: PHYSICS.playerBox.w, h: PHYSICS.playerBox.h });
    }
    if (this.echoPrevX.length < echoes.length) {
      const cap = echoes.length;
      this.echoPrevX = new Float32Array(cap);
      this.echoPrevY = new Float32Array(cap);
    }
    this.actorCount = 1 + echoes.length;

    for (let i = 0; i < echoes.length; i++) {
      const pose = echoes[i].poseAt(0, this.echoPoses[i]);
      this.actorBoxes[1 + i].x = pose.x;
      this.actorBoxes[1 + i].y = pose.y;
      this.echoPrevX[i] = pose.x;
      this.echoPrevY[i] = pose.y;
    }

    evaluateWorldTriggersAndDoors(
      this.level,
      this.actorBoxes,
      this.actorCount,
      this.actorBoxes[0],
      this.worldState,
      this.padDurationTicks
    );

    this._snapshotPrevWorldFlags();
    this._clearTickEvents();
  }

  _clearTickEvents() {
    const ev = this.lastTickEvents;
    ev.jumped = false;
    ev.landed = false;
    ev.landedOnEcho = false;
    ev.bouncedOnEcho = false;
    ev.carriedByEcho = false;
    ev.platesTurnedOn = false;
    ev.platesTurnedOff = false;
    ev.padsFired = false;
    ev.doorsOpened = false;
    ev.doorsClosed = false;
    this.landedOnEcho = false;
    this.bouncedOnEcho = false;
    this.carriedByEcho = false;
  }

  _snapshotPrevWorldFlags() {
    this._prevPlatePressed.set(this.platePressed);
    this._prevPadTimers.set(this.padTimers);
    this._prevDoorOpen.set(this.doorOpen);
  }

  _isTileSolid(col, row) {
    if (col < 0 || col >= GRID_COLS || row < 0) {
      return true;
    }
    if (row >= GRID_ROWS) {
      return false;
    }
    const idx = row * GRID_COLS + col;
    if (this.level.solidGrid[idx] === 1) {
      return true;
    }
    const doorIdx = this.level.doorGrid[idx];
    if (doorIdx >= 0 && this.doorOpen[doorIdx] === 0) {
      return true;
    }
    return false;
  }

  _checkGroundedAt(x, y) {
    const bottom = y + this.hero.h;
    if (bottom % TILE_SIZE !== 0) {
      return false;
    }
    const row = bottom / TILE_SIZE;
    const minCol = Math.floor(x / TILE_SIZE);
    const maxCol = Math.ceil((x + this.hero.w) / TILE_SIZE) - 1;
    for (let col = minCol; col <= maxCol; col++) {
      if (this._isTileSolid(col, row)) {
        return true;
      }
    }
    return false;
  }

  _overlapsSolidTile(x, y, w, h) {
    const minCol = Math.floor(x / TILE_SIZE);
    const maxCol = Math.ceil((x + w) / TILE_SIZE) - 1;
    const minRow = Math.floor(y / TILE_SIZE);
    const maxRow = Math.ceil((y + h) / TILE_SIZE) - 1;
    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        if (this._isTileSolid(col, row)) {
          return true;
        }
      }
    }
    return false;
  }

  _carryHeroOnEcho() {
    const idx = this.ridingEchoIndex;
    if (!this.level.echoPlatforms || idx < 0 || idx >= this.echoes.length) {
      return;
    }

    const hero = this.hero;
    const w = hero.w;
    const h = hero.h;
    const pose = this.echoPoses[idx];
    const dx = pose.x - this.echoPrevX[idx];
    const dy = pose.y - this.echoPrevY[idx];

    if (dx !== 0) {
      hero.x += dx;
      const minCol = Math.floor(hero.x / TILE_SIZE);
      const maxCol = Math.ceil((hero.x + w) / TILE_SIZE) - 1;
      const minRow = Math.floor(hero.y / TILE_SIZE);
      const maxRow = Math.ceil((hero.y + h) / TILE_SIZE) - 1;

      if (dx > 0) {
        let hitCol = GRID_COLS + 1;
        for (let row = minRow; row <= maxRow; row++) {
          for (let col = minCol; col <= maxCol; col++) {
            if (this._isTileSolid(col, row) && col < hitCol) {
              hitCol = col;
              break;
            }
          }
        }
        if (hitCol <= maxCol) {
          hero.x = hitCol * TILE_SIZE - w;
        }
      } else {
        let hitCol = -2;
        for (let row = minRow; row <= maxRow; row++) {
          for (let col = maxCol; col >= minCol; col--) {
            if (this._isTileSolid(col, row) && col > hitCol) {
              hitCol = col;
              break;
            }
          }
        }
        if (hitCol >= minCol) {
          hero.x = (hitCol + 1) * TILE_SIZE;
        }
      }
    }

    let crushedAtCeiling = false;
    if (dy !== 0) {
      hero.y += dy;
      const minCol = Math.floor(hero.x / TILE_SIZE);
      const maxCol = Math.ceil((hero.x + w) / TILE_SIZE) - 1;
      const minRow = Math.floor(hero.y / TILE_SIZE);
      const maxRow = Math.ceil((hero.y + h) / TILE_SIZE) - 1;

      if (dy > 0) {
        let hitRow = GRID_ROWS + 1;
        for (let row = minRow; row <= maxRow; row++) {
          for (let col = minCol; col <= maxCol; col++) {
            if (this._isTileSolid(col, row)) {
              hitRow = row;
              break;
            }
          }
          if (hitRow <= maxRow) break;
        }
        if (hitRow <= maxRow) {
          hero.y = hitRow * TILE_SIZE - h;
        }
      } else {
        let hitRow = -2;
        for (let row = maxRow; row >= minRow; row--) {
          for (let col = minCol; col <= maxCol; col++) {
            if (this._isTileSolid(col, row)) {
              hitRow = row;
              break;
            }
          }
          if (hitRow >= minRow) break;
        }
        if (hitRow >= minRow) {
          hero.y = (hitRow + 1) * TILE_SIZE;
          crushedAtCeiling = true;
        }
      }
    }

    const stillHoriz = hero.x + w > pose.x && hero.x < pose.x + w;
    const stillVert = Math.abs(hero.y + h - pose.y) <= 2;

    if (crushedAtCeiling || !stillHoriz || !stillVert) {
      this.ridingEchoIndex = -1;
      return;
    }

    if (dx !== 0 || dy !== 0) {
      this.carriedByEcho = true;
      this.lastTickEvents.carriedByEcho = true;
    }
    hero.grounded = true;
  }

  _updateHeroPhysics(heldLeft, heldRight, heldJump, pressedJump) {
    const hero = this.hero;
    const w = hero.w;
    const h = hero.h;
    const carriedIdx = this.ridingEchoIndex;
    const wasRiding = carriedIdx >= 0;
    const prevBottom = hero.y + h;

    const dir = (heldRight ? 1 : 0) - (heldLeft ? 1 : 0);
    if (dir !== 0) {
      hero.facing = dir;
      const accel = hero.grounded ? PHYSICS.accelGround : PHYSICS.accelAir;
      const targetVx = dir * PHYSICS.runSpeed;
      if (hero.vx < targetVx) {
        hero.vx = Math.min(targetVx, hero.vx + accel * DT);
      } else if (hero.vx > targetVx) {
        hero.vx = Math.max(targetVx, hero.vx - accel * DT);
      }
    } else {
      const friction = hero.grounded ? PHYSICS.frictionGround : PHYSICS.frictionAir;
      if (hero.vx > 0) {
        hero.vx = Math.max(0, hero.vx - friction * DT);
      } else if (hero.vx < 0) {
        hero.vx = Math.min(0, hero.vx + friction * DT);
      }
    }

    if (pressedJump) {
      hero.jumpBufferTimer = PHYSICS.jumpBufferTicks;
    }

    if (hero.jumpBufferTimer > 0 && (hero.grounded || hero.coyoteTimer > 0)) {
      hero.vy = PHYSICS.jumpVelocity;
      hero.grounded = false;
      hero.coyoteTimer = 0;
      hero.jumpBufferTimer = 0;
      this.ridingEchoIndex = -1;
      this.lastTickEvents.jumped = true;
    }

    const gravMult = hero.vy < 0 && !heldJump ? PHYSICS.jumpCutGravityMultiplier : 1;
    hero.vy = Math.min(PHYSICS.maxFallSpeed, hero.vy + PHYSICS.gravity * gravMult * DT);

    // Resolve X axis
    hero.x += hero.vx * DT;
    if (hero.vx !== 0) {
      const minCol = Math.floor(hero.x / TILE_SIZE);
      const maxCol = Math.ceil((hero.x + w) / TILE_SIZE) - 1;
      const minRow = Math.floor(hero.y / TILE_SIZE);
      const maxRow = Math.ceil((hero.y + h) / TILE_SIZE) - 1;

      if (hero.vx > 0) {
        let hitCol = GRID_COLS + 1;
        for (let row = minRow; row <= maxRow; row++) {
          for (let col = minCol; col <= maxCol; col++) {
            if (this._isTileSolid(col, row) && col < hitCol) {
              hitCol = col;
              break;
            }
          }
        }
        if (hitCol <= maxCol) {
          hero.x = hitCol * TILE_SIZE - w;
          hero.vx = 0;
        }
      } else {
        let hitCol = -2;
        for (let row = minRow; row <= maxRow; row++) {
          for (let col = maxCol; col >= minCol; col--) {
            if (this._isTileSolid(col, row) && col > hitCol) {
              hitCol = col;
              break;
            }
          }
        }
        if (hitCol >= minCol) {
          hero.x = (hitCol + 1) * TILE_SIZE;
          hero.vx = 0;
        }
      }
    }

    // Resolve Y axis
    const wasGrounded = hero.grounded;
    hero.grounded = false;
    hero.y += hero.vy * DT;

    const minCol = Math.floor(hero.x / TILE_SIZE);
    const maxCol = Math.ceil((hero.x + w) / TILE_SIZE) - 1;
    const minRow = Math.floor(hero.y / TILE_SIZE);
    const maxRow = Math.ceil((hero.y + h) / TILE_SIZE) - 1;
    let solidFloorHit = false;

    if (hero.vy > 0) {
      let hitRow = GRID_ROWS + 1;
      for (let row = minRow; row <= maxRow; row++) {
        for (let col = minCol; col <= maxCol; col++) {
          if (this._isTileSolid(col, row)) {
            hitRow = row;
            break;
          }
        }
        if (hitRow <= maxRow) break;
      }
      if (hitRow <= maxRow) {
        hero.y = hitRow * TILE_SIZE - h;
        hero.vy = 0;
        hero.grounded = true;
        solidFloorHit = true;
      }
    } else if (hero.vy < 0) {
      let hitRow = -2;
      for (let row = maxRow; row >= minRow; row--) {
        for (let col = minCol; col <= maxCol; col++) {
          if (this._isTileSolid(col, row)) {
            hitRow = row;
            break;
          }
        }
        if (hitRow >= minRow) break;
      }
      if (hitRow >= minRow) {
        hero.y = (hitRow + 1) * TILE_SIZE;
        hero.vy = 0;
      }
    }

    let nextRiding = -1;
    if (this.level.echoPlatforms && hero.vy >= 0 && !this.lastTickEvents.jumped) {
      let bestY = Infinity;
      for (let i = 0; i < this.echoes.length; i++) {
        const e = this.echoPoses[i];
        if (!(hero.x + w > e.x && hero.x < e.x + w)) {
          continue;
        }
        const crossingLimit = i === carriedIdx ? Math.max(this.echoPrevY[i], e.y) + 6 : this.echoPrevY[i] + 6;
        if (!(prevBottom <= crossingLimit && hero.y + h >= e.y)) {
          continue;
        }
        if (solidFloorHit && hero.y + h < e.y) {
          continue;
        }
        if (this._overlapsSolidTile(hero.x, e.y - h, w, h)) {
          continue;
        }
        if (e.y < bestY) {
          bestY = e.y;
          nextRiding = i;
        }
      }

      if (nextRiding >= 0) {
        hero.y = bestY - h;
        if (this.level.echoBounce && heldJump) {
          hero.vy = -940;
          hero.grounded = false;
          nextRiding = -1;
          this.bouncedOnEcho = true;
          this.lastTickEvents.bouncedOnEcho = true;
        } else {
          hero.vy = 0;
          hero.grounded = true;
        }
      }
    }

    this.ridingEchoIndex = nextRiding;
    const landedOnEchoNow = !wasRiding && nextRiding >= 0;
    this.landedOnEcho = landedOnEchoNow;
    this.lastTickEvents.landedOnEcho = landedOnEchoNow;

    if (hero.grounded) {
      hero.coyoteTimer = PHYSICS.coyoteTicks;
    } else if (hero.coyoteTimer > 0) {
      hero.coyoteTimer--;
    }

    if (hero.jumpBufferTimer > 0) {
      hero.jumpBufferTimer--;
    }

    if (!wasGrounded && hero.grounded) {
      this.lastTickEvents.landed = true;
    }

    if (!hero.grounded) {
      hero.animState = hero.vy < 0 ? ANIM_STATES.RISE : ANIM_STATES.FALL;
    } else if (Math.abs(hero.vx) > 1) {
      hero.animState = ANIM_STATES.RUN;
    } else {
      hero.animState = ANIM_STATES.IDLE;
    }
  }

  step(input) {
    if (this.status !== 'running') {
      return this.status;
    }

    this._clearTickEvents();
    this._snapshotPrevWorldFlags();

    const heldLeft = Boolean(input?.held?.left);
    const heldRight = Boolean(input?.held?.right);
    const heldJump = Boolean(input?.held?.jump);
    const pressedJump = Boolean(input?.pressed?.jump);
    const pressedCommit = Boolean(input?.pressed?.commit);

    if (pressedCommit && this.tickCount >= RULES.commitCooldownTicks) {
      this.status = 'committed';
      return this.status;
    }

    for (let i = 0; i < this.echoes.length; i++) {
      this.echoPrevX[i] = this.echoPoses[i].x;
      this.echoPrevY[i] = this.echoPoses[i].y;
      const pose = this.echoes[i].poseAt(this.tickCount, this.echoPoses[i]);
      this.actorBoxes[1 + i].x = pose.x;
      this.actorBoxes[1 + i].y = pose.y;
    }

    this._carryHeroOnEcho();
    this._updateHeroPhysics(heldLeft, heldRight, heldJump, pressedJump);

    this.recording.push(
      this.hero.x,
      this.hero.y,
      this.hero.facing,
      this.hero.animState
    );

    this.actorBoxes[0].x = this.hero.x;
    this.actorBoxes[0].y = this.hero.y;

    evaluateWorldTriggersAndDoors(
      this.level,
      this.actorBoxes,
      this.actorCount,
      this.actorBoxes[0],
      this.worldState,
      this.padDurationTicks
    );

    for (let i = 0; i < this.platePressed.length; i++) {
      if (this.platePressed[i] === 1 && this._prevPlatePressed[i] === 0) {
        this.lastTickEvents.platesTurnedOn = true;
      } else if (this.platePressed[i] === 0 && this._prevPlatePressed[i] === 1) {
        this.lastTickEvents.platesTurnedOff = true;
      }
    }
    for (let i = 0; i < this.padTimers.length; i++) {
      if (this.padTimers[i] === this.padDurationTicks && this.padDurationTicks > 0 && this._prevPadTimers[i] !== this.padDurationTicks) {
        this.lastTickEvents.padsFired = true;
      }
    }
    for (let i = 0; i < this.doorOpen.length; i++) {
      if (this.doorOpen[i] === 1 && this._prevDoorOpen[i] === 0) {
        this.lastTickEvents.doorsOpened = true;
      } else if (this.doorOpen[i] === 0 && this._prevDoorOpen[i] === 1) {
        this.lastTickEvents.doorsClosed = true;
      }
    }

    const heroBox = this.actorBoxes[0];
    if (this.hero.y > GRID_ROWS * TILE_SIZE) {
      this.status = 'dead';
      return this.status;
    }
    const spikes = this.level.spikes;
    for (let i = 0; i < spikes.length; i++) {
      if (aabbIntersects(heroBox, spikes[i])) {
        this.status = 'dead';
        return this.status;
      }
    }

    if (aabbIntersects(heroBox, this.level.exit)) {
      this.status = 'won';
      return this.status;
    }

    this.tickCount++;
    if (this.tickCount >= this.maxLoopTicks) {
      this.status = 'auto_commit';
      return this.status;
    }

    return this.status;
  }
}
