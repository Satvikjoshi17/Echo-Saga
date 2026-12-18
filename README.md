<div align="center">

```
 ███████╗ ██████╗██╗  ██╗ ██████╗     ███████╗ █████╗  ██████╗  █████╗ 
 ██╔════╝██╔════╝██║  ██║██╔═══██╗    ██╔════╝██╔══██╗██╔════╝ ██╔══██╗
 █████╗  ██║     ███████║██║   ██║    ███████╗███████║██║  ███╗███████║
 ██╔══╝  ██║     ██╔══██║██║   ██║    ╚════██║██╔══██║██║   ██║██╔══██║
 ███████╗╚██████╗██║  ██║╚██████╔╝    ███████║██║  ██║╚██████╔╝██║  ██║
 ╚══════╝ ╚═════╝╚═╝  ╚═╝ ╚═════╝     ╚══════╝╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═╝
```

### *Every attempt becomes a chapter. Every chapter becomes your ally.*

A deterministic **2D time-loop puzzle platformer** where you don't just retry failed runs — you **freeze them into glowing allies** and co-operate with your own past selves.

[![Release](https://img.shields.io/badge/release-v1.2.0_Living_Saga-2de2e6?style=for-the-badge&labelColor=0b1033)](https://github.com/Satvikjoshi17/Echo-Saga/releases)
[![Phaser 3](https://img.shields.io/badge/Phaser-3.90.0-ff9f1c?style=for-the-badge&labelColor=0b1033)](https://phaser.io/)
[![Tests](https://img.shields.io/badge/node%3Atest-38%2F38_passing-58d66b?style=for-the-badge&labelColor=0b1033)](#running-testing--building-locally)
[![Hosted on Vercel](https://img.shields.io/badge/hosted_on-Vercel-f4f7ff?style=for-the-badge&labelColor=0b1033)](#deployment)
[![Zero Assets](https://img.shields.io/badge/external_assets-0_files_(100%25_procedural)-ff5edb?style=for-the-badge&labelColor=0b1033)](#zero-external-assets--procedural-forge)
[![License: MIT](https://img.shields.io/badge/license-MIT-f4f7ff?style=for-the-badge&labelColor=0b1033)](LICENSE)

**Build Your Saga Hackathon** (AWS SBG Club, IIPS DAVV) · Solo Build  
[How It Plays](#the-loop-in-30-seconds) · [Act I & II Levels](#the-9-chapter-saga) · [Hard-Light Tech](#how-the-echo-engine-works) · [Controls](#controls) · [Architecture](#architecture-overview) · [Deploy](#deployment)

</div>

---

## Why Echo Saga Hits Different

Most puzzle platformers ask you to execute a cleaner jump. **Echo Saga asks you to write a team choreography — starring multiple copies of yourself.**

- **Zero Desync Time Travel:** Echoes record raw `[x, y, facing, animState]` poses at `60 Hz` instead of re-running fragile input streams — when you open a gate in Chapter III, Echo #1 never drifts out of sync.
- **Act II — Hard-Light Echoes (`v1.1.0`):** Starting in Chapter 7, echoes crystallize into **solid one-way platforms** on top. Freeze yourself mid-air over an impossible spike chasm to forge a stepping stone, or ride a past jump as a synchronized sky elevator.
- **100% Procedural Forge:** Zero `.png`, `.wav`, or `.mp3` files anywhere in the repo. Every pixel character frame, cyan-edged stone tile, rotating portal, parallax castle, and all **14 Web Audio synth effects** are generated at runtime in code (~`369 KB` gzipped JS total).
- **The Saga Replay & Wordle-Style Share Card:** Beat a room and watch every chapter play back simultaneously in color-coded ghost trails on a multi-lane timeline, then copy your run:
  ```text
  ECHO SAGA - Level 3 "Gatekeepers"
  ⭐⭐⭐  🟦🟪🟩 (3 chapters, par 3)
  ```

---

## The Loop in 30 Seconds

```text
  CHAPTER I                          PRESS ENTER                       CHAPTER II
 ┌─────────────────────────────┐    ┌───────────────────────────┐    ┌─────────────────────────────┐
 │ P ───► [a]                  │    │  Hero dissolves to Spawn  │    │ E1 (Cyan) ──► holds [a]     │
 │ You walk onto plate 'a'.    ├───►│  Run saved as Echo #1 🟦  ├───►│ Door 'A' slides OPEN!       │
 │ Door 'A' stays shut.        │    │  Room rewinds to tick 0   │    │ You ──► stroll to Exit (E)  │
 └─────────────────────────────┘    └───────────────────────────┘    └─────────────────────────────┘
```

### Act II Twist: Hard-Light Platforms (`Levels 7–9`)

```text
  CHAPTER I (Mid-Air Freeze)                 CHAPTER II (Echo Vault)
 ┌────────────────────────────────────┐     ┌────────────────────────────────────┐
 │            P ──╮                   │     │                 You ──╮            │
 │                ▼  [ENTER mid-air]  │     │                 ▼     ▼            │
 │                🟦 ══════           │ ──► │            ═══ 🟦 ═══              │
 │  P . . . . ^ ^ ^ ^ ^ ^ . . . . E   │     │  P . . . . ^ ^ ^ ^ ^ ^ . . . . E   │
 └────────────────────────────────────┘     └────────────────────────────────────┘
   6-tile chasm is impossible solo!           Bounce off Echo #1's Hard-Light crown!
```

### The Core Rules
1. **Commit (`ENTER`):** Locks your current run as an Echo (`🟦` `🟪` `🟩` `🟧` `🟨` `⬜` `🟥`, up to `min(7, par + 3)` chapters) and rewinds the room to tick `0`.
2. **Co-operate:** Echoes ignore spikes and closed doors, hold weight plates (`a–d`), trigger rising-edge timed pads (`1–4`), and — in Act II — carry you across chasms by their exact per-tick `(dx, dy)` delta.
3. **Fail Safely:** Spikes only reset your *current* chapter after `25` ticks — deaths never wipe your committed echoes and never cost stars.
4. **Master Par:** Clear within `par` chapters for `⭐⭐⭐` (`par + 1` for `⭐⭐`, any clear for `⭐`).

---

## The 9-Chapter Saga

Every level map (`32×18` grid at `40 px` tiles) was mathematically verified against the simulation's exact physics constants (`runSpeed = 260`, `jumpVelocity = -760`, `gravity = 2200`).

| # | Level | Act | Par | Timer | Core Mechanic & Puzzle Twist |
| :---: | :--- | :---: | :---: | :---: | :--- |
| **01** | **First Echo** | I | `2` | `12s` | Hold plate `a` as Echo #1, walk through Door `A` in Chapter II |
| **02** | **Weight of Two** | I | `3` | `15s` | Dual-plate lock (`a + b`) split across a spike pit |
| **03** | **Gatekeepers** | I | `3` | `15s` | Sequential nesting: Echo #2 climbs past Door `A` to unlock Door `B` |
| **04** | **The Long Climb** | I | `3` | `20s` | Two-route puzzle: crawl under the stairs vs. climb to the upper ledge |
| **05** | **Borrowed Time** | I | `2` | `12s` | **Timed Pad (`2.0s`):** wait at spawn in Chapter I so Echo #1 opens Door `B` *after* you cross the spikes |
| **06** | **Saga's End** | I | `4` | `20s` | Three-tier plate ascent (`a`, `b`, `c`) for the Act I finale |
| **07** | **Leap of Faith** | **II** | `2` | `12s` | **Hard-Light:** freeze an echo mid-air over an uncrossable 6-tile spike chasm |
| **08** | **Sky Elevator** | **II** | `3` | `16s` | Use a jumping echo as a mid-air step or live elevator up to a 5-tile sky vault |
| **09** | **The Grand Bridge** | **II** | `4` | `18s` | **Finale:** unite mid-air Hard-Light bridging, hold plates, and timed pad choreography |

> **Save Compatibility:** Existing `v1.0.0` local saves that cleared Level 6 automatically unlock **Level 7** (`Act II`) on load.

---

## How the Echo Engine Works

### 1. Decoupled Pure-JS Core (`0` Browser Globals)
The entire game simulation lives under `src/core/` with **zero Phaser imports, zero DOM access, zero `Math.random()`, and zero `Date.now()`**:

```mermaid
flowchart LR
    Input["InputController\n(Keyboard + Multi-Touch)"] -->|held & 1-tick edges| Sim["Simulation.js\n60 Hz Fixed Accumulator"]
    Sim -->|Float32Array poses| Rec["Recording.js\n(x, y, facing, animState)"]
    Rec -->|Echoes 1..N| Sim
    Sim -->|worldState + poses| Render["Phaser 3 Scenes\n(GameScene / HudScene)"]
    Sim -.shared evaluator.-> Eval["evaluateWorldTriggersAndDoors()"]
    Playback["Playback.js\n(ReplayScene)"] -.shared evaluator.-> Eval
```

### 2. Why Pose Recordings Beat Input Replays
- Each tick (`dt = 1/60s`), `Simulation.step()` appends 4 floats `[x, y, facing, animState]` into a pre-allocated growable `Float32Array`.
- Echoes never re-run collision physics — they simply look up `poseAt(tick)` (holding their final pose once finished).
- Because both `Simulation.js` (live play) and `Playback.js` (Saga Replay) share the exact same `evaluateWorldTriggersAndDoors()` function, **every door, timed pad rising edge, and Hard-Light carry trajectory is bit-for-bit identical across machines and refresh rates**.

### 3. Hard-Light Carry & Anti-Crush Math (`echoPlatforms`)
- Before hero integration each tick, if the hero is standing on echo `i`, Step 3.5 translates the hero by echo `i`'s exact `(dx, dy)` delta and resolves against solid walls/closed doors — detaching cleanly if pushed into a ceiling instead of crushing.
- Downward collision checks `prevBottom <= crossingLimit && hero.y + h >= echo.y` only while `vy >= 0`, keeping upward jumps (`vy < 0`) cleanly one-way pass-through with zero per-tick object allocations.

### 4. Zero External Assets & Procedural Forge
- **Visuals (`Textures.js`, `Effects.js`):** 14×18 hero sprite matrices scaled 2× crisp pixels, auto-highlighted `40 px` stone tiles, animated 3-ring exit portals, 3-layer drifting night sky + castle silhouettes, `32×6` additive Hard-Light platform crowns, and Phaser 3.60+ particle emitters.
- **Web Audio Synth (`AudioSynth.js`):** Real-time oscillator + filtered noise engine synthesizing `jump`, `land`, `plate_on`, `plate_off`, `pad_fire`, `door_open`, `door_close`, `commit`, `chapter_start`, `death`, `exit`, `star`, `ui_click`, and the crystalline `echo_land` (`587.33 Hz → 880 Hz`) chime.

---

## Controls

| Action | Keyboard | Mobile / Touch Overlay |
| :--- | :--- | :--- |
| **Move Left / Right** | `A` / `D` or `←` / `→` | Bottom-left `<` and `>` (`104×104` multi-touch) |
| **Jump** *(variable height + coyote + buffer)* | `Space`, `W`, or `↑` | Bottom-right `UP` |
| **Commit Chapter → Echo** | `Enter` *(after `0.25s` cooldown)* | Bottom-right `ECHO` |
| **Retry Current Chapter** | `R` | Top-right `R` |
| **Undo Last Echo** | `Z` | Top-right `Z` |
| **Restart Full Level** | `Shift + R` | Pause Menu → Restart |
| **Toggle Contextual Hint** | `H` | Auto-shown after 3 retries |
| **Pause / Reduce Effects** | `Esc` or `P` | Top-right `II` |
| **Mute / Unmute Synth Audio** | `M` | Title / Pause Toggle |

---

## Screenshots & Gameplay GIF

> *Before final hackathon submission, replace the paths below with live captures under `docs/`.*

| Title & Attract Demo | Gameplay & Timeline HUD | Saga Replay & Share Card |
| :---: | :---: | :---: |
| `![Title Screen](docs/screenshot-title.png)` | `![Gameplay](docs/screenshot-gameplay.png)` | `![Saga Replay](docs/screenshot-replay.png)` |

<details>
<summary><b>How to capture clean 1280×720 screenshots & GIFs</b></summary>

1. Run `npm run dev` (or open your deployed URL) at `1280×720` in Chrome/Firefox.
2. Capture **Title Screen** (parallax castle + attract echoes), **Level 7** (`Leap of Faith` mid-air Hard-Light freeze), and **Saga Replay** (overlaid trails + timeline lanes).
3. Record a 6–10 second looping GIF of Level 3 or Level 7 with OBS / ScreenToGif / LICEcap and save as `docs/echo-saga-demo.gif`.

</details>

---

## Architecture Overview

```text
src/
├── config.js               # Physics constants, hitboxes, palette, echo colors, rules
├── main.js                 # Phaser 3.90.0 Scale.FIT (1280x720) boot & scene registry
├── core/                   # Pure deterministic JS (0 Phaser / DOM / RNG / Clock)
│   ├── levels.js           # 9 handcrafted, reachability-verified 32x18 maps (Act I & II)
│   ├── LevelParser.js      # Grid parser, act/echoPlatforms flags & strict validator
│   ├── Recording.js        # Growable Float32Array [x, y, facing, animState] buffer
│   ├── Simulation.js       # 60 Hz AABB physics, Hard-Light carry, triggers, doors, hazards
│   ├── Playback.js         # Physics-free multi-chapter replay engine
│   ├── ChapterManager.js   # Chapters, echoes, undo, cap, death respawn, stars
│   ├── EchoEvents.js       # Zero-allocation jump/land cue extraction
│   ├── MusicData.js        # 128-step Am/F/C/G patterns, layer specs, brightness curves
│   └── RewindMath.js       # Cubic-ease rewind duration & frame scrubbing math
├── systems/
│   ├── Input.js            # Keyboard + pointer-ID multi-touch state & single-tick edges
│   ├── AudioSynth.js       # Shared Web Audio graph (compressor + SFX/Music buses)
│   ├── MusicEngine.js      # 128-step adaptive procedural ensemble scheduler
│   ├── EchoAudio.js        # WeakMap-cached pitched/panned echo jump & land audio
│   ├── Storage.js          # try/catch localStorage persistence & preference save
│   └── Share.js            # Clipboard share-card formatter + textarea fallback
├── render/
│   ├── Textures.js         # Procedural pixel matrices, tiles, portals & echo_crown
│   ├── LevelRenderer.js    # Baked tilemap, plates, pads, doors, spikes & exit rings
│   ├── ActorSprites.js     # Hero + pooled echo sprites, t-3/6/9 trails, crowns & badges
│   ├── Effects.js          # 3-layer parallax sky, flashes & Phaser 3.60+ particles
│   └── RewindFx.js         # Time-rewind scrub sprites, chromatic split & scanline wipe
└── scenes/
    ├── BootScene.js        # Validates all 9 levels, loads fonts & generates textures
    ├── TitleScene.js       # Parallax sky, live looping echo demo & ambient music
    ├── HowToPlayScene.js   # 3-panel visual rulebook & controls reference
    ├── LevelSelectScene.js # 3x3 campaign grid with stars, locks & Act II badges
    ├── GameScene.js        # 60 Hz accumulator loop, rewind FX & adaptive audio wiring
    ├── HudScene.js         # Chapter pips, rewind timeline scrub, ♪ counter & touch UI
    ├── PauseScene.js       # Resume, Restart, Level Select, Mute, Music, SFX, Reduce FX
    ├── ReplayScene.js      # Overlaid Saga Replay, ensemble music & Share card
    └── EndingScene.js      # 'THE SAGA IS WRITTEN' 9-level scorecard (max 27 stars)

tests/
├── simulation.test.js      # Determinism, 60 Hz physics, plates, pads, doors, anti-crush
├── levels.test.js          # All 9 level validations, Levels 1-6 solvability bots, storage
├── chapters.test.js        # Commit cooldown, undo, death respawn, cap, share, audio
├── echoPlatforms.test.js   # Hard-Light carry physics, ceiling safety, Level 7-9 bots & migration
├── golden.test.js          # SHA-256 regression guard for Level 1 & Level 7 recordings
├── echoEvents.test.js      # Jump/land edge extraction & sorting tests
├── musicData.test.js       # Tempo, chord harmony (A minor), patterns & brightness tests
└── rewindMath.test.js      # Scrub frame monotonicity, bounds & pure-core import guard
```

---

## Running, Testing & Building Locally

**Prerequisites:** Node.js `>= 20` and npm.

```bash
# 1. Install dependencies
npm install

# 2. Run the full 38-test deterministic suite (Node built-in node:test)
npm test

# 3. Start local dev server
npm run dev

# 4. Build self-contained static bundle into dist/
npm run build

# 5. Preview production build locally
npm run preview
```

---

## Deployment

Echo Saga is **hosted on Vercel** as a zero-backend static Vite build (`base: './'` in `vite.config.js`). Every push to `main` is verified by GitHub Actions CI (`npm ci && npm test && npm run build`) and deployed directly by Vercel.

| Platform | Setup | Config Included |
| :--- | :--- | :---: |
| **Vercel (Primary)** | Connected to GitHub (`main` auto-deploys), or `npx vercel --prod` (`npm run build` → `dist`) | [vercel.json](vercel.json) |
| **Netlify (Optional)** | Connect repo or drag-and-drop `dist/` (`npm run build` → `dist`) | [netlify.toml](netlify.toml) |
| **GitHub Actions CI** | Runs automated test + build verification on pushes/PRs to `main` | [.github/workflows/deploy.yml](.github/workflows/deploy.yml) |

---

## AI-Assisted Development

Echo Saga was created solo for **Build Your Saga** using a strict, specification-driven AI workflow with clear boundaries between generation and verification:

- **AI-assisted:** Incremental step-by-step scaffolding, pure-JS fixed-timestep & Hard-Light platform physics, procedural pixel-art matrices & Web Audio synthesizer, responsive 9-scene Phaser 3 UI, and automated `node:test` bots proving every puzzle level is solvable within par.
- **Human-verified:** Core game design and Act II Hard-Light twist, level reachability constraints and par tuning, visual polish & HUD readability fixes, git workflow governance across `v1.0.0` → `v1.1.0`, and final playtesting.

---

## Licenses

- **Game Code & Procedural Art:** [MIT License](LICENSE)
- **Typography (`Press Start 2P` via `@fontsource/press-start-2p`):** SIL Open Font License 1.1 (`OFL-1.1`)
- **Engine (`Phaser 3`):** MIT License
