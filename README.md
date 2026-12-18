<div align="center">

```text
 ███████╗ ██████╗██╗  ██╗ ██████╗     ███████╗ █████╗  ██████╗  █████╗ 
 ██╔════╝██╔════╝██║  ██║██╔═══██╗    ██╔════╝██╔══██╗██╔════╝ ██╔══██╗
 █████╗  ██║     ███████║██║   ██║    ███████╗███████║██║  ███╗███████║
 ██╔══╝  ██║     ██╔══██║██║   ██║    ╚════██║██╔══██║██║   ██║██╔══██║
 ███████╗╚██████╗██║  ██║╚██████╔╝    ███████║██║  ██║╚██████╔╝██║  ██║
 ╚══════╝ ╚═════╝╚═╝  ╚═╝ ╚═════╝     ╚══════╝╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═╝
```

### *Every attempt becomes a chapter. Every chapter becomes your ally.*

A deterministic **2D time-loop puzzle platformer** where you don't just retry failed runs — you **freeze them into glowing allies**, **ride your past self across impossible chasms**, and **compose a multi-instrument soundtrack just by playing**.

<br />

[![Release](https://img.shields.io/badge/release-v1.2.0_Living_Saga-2de2e6?style=for-the-badge&labelColor=0b1033)](https://github.com/Satvikjoshi17/Echo-Saga/releases)
[![Phaser 3](https://img.shields.io/badge/Phaser-3.90.0-ff9f1c?style=for-the-badge&labelColor=0b1033)](https://phaser.io/)
[![CI](https://img.shields.io/badge/node%3Atest-38%2F38_passing-58d66b?style=for-the-badge&labelColor=0b1033)](#running-testing--building-locally)
[![Zero Assets](https://img.shields.io/badge/assets-0_external_files-ff5edb?style=for-the-badge&labelColor=0b1033)](#4-zero-external-assets--procedural-forge)
[![Hosted on Vercel](https://img.shields.io/badge/hosted_on-Vercel-f4f7ff?style=for-the-badge&labelColor=0b1033)](#deployment)
[![License: MIT](https://img.shields.io/badge/license-MIT-9b7bff?style=for-the-badge&labelColor=0b1033)](LICENSE)

<br />

**`🟦 Ch I` · `🟪 Ch II` · `🟩 Ch III` · `🟧 Ch IV` · `🟨 Ch V` · `⬜ Ch VI` · `🟥 Ch VII`**

[Live Showcase](#live-in-browser-showcase) · [30-Second Hook](#the-loop-in-30-seconds) · [Living Saga Tech](#what-makes-echo-saga-unforgettable) · [9-Chapter Campaign](#the-9-chapter-saga) · [Architecture](#architecture-overview) · [Deploy](#deployment)

<br />

<img src="docs/screenshot-title.png" alt="Echo Saga Title Screen with Parallax Night Sky and Looping Echo Demo" width="880" />

</div>

---

## Live In-Browser Showcase

*Captured directly from the live `1280×720` WebGL/Canvas build — 100% procedural pixel art, zero external image or audio files:*

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshot-gameplay.png" alt="Level 1 Chapter II Gameplay with Cyan Echo holding plate and Door A open" />
      <br />
      <sub><b>Co-Op With Yourself:</b> Cyan Echo #1 holds weight plate <code>a</code>, keeping Door <code>A</code> open on the timeline bar while Chapter II escapes.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshot-replay.png" alt="Saga Replay showing Chapter Summary, 3 Stars, Overlaid Echoes and Timeline Lanes" />
      <br />
      <sub><b>The Saga Replay:</b> Every chapter plays back together with trails, pulsing music note icons, timeline lanes &amp; a shareable card.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshot-levels.png" alt="Level Select 3x3 grid showing Act I and Act II Hard-Light chapters" />
      <br />
      <sub><b>Two-Act Campaign:</b> 9 handcrafted chapters across Act I and Act II (<i>Hard-Light</i>), with star ratings &amp; best chapter counts.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshot-title.png" alt="Echo Saga Animated Title Screen" />
      <br />
      <sub><b>Neon-Night Aesthetic:</b> 3-layer parallax stars, clouds &amp; castle silhouette with an attract-mode echo choreography demo.</sub>
    </td>
  </tr>
</table>

---

## What Makes Echo Saga Unforgettable

| Feature | How It Feels When You Play |
| :--- | :--- |
| **Zero-Desync Pose Echoes** | Every `1/60s` tick records `[x, y, facing, animState]` into a `Float32Array`. Opening new doors in Chapter III **never desyncs** Echo #1. |
| **Time-Rewind Signature** | Press `ENTER` and watch your run scrub backwards (`0.6s`) with a 7-sprite afterimage trail, chromatic split &amp; tape-stop sweep before resetting. |
| **Adaptive Living Soundtrack** | Each chapter adds its own A-minor Web Audio instrument (`L1–L7`), synced to the exact chapter timer, brightening via lowpass filter as gates unlock. |
| **Act II: Hard-Light Echoes** | In Levels `7–9`, echoes solidify on top with glowing crowns — freeze yourself mid-air over spike chasms or ride past jumps as sky elevators. |
| **All-Device Precision** | Fixed `60 Hz` accumulator on desktop + thumb-sliding multi-touch D-pad (`pointermove` between `<` / `>`), safe-area padding &amp; fullscreen toggle on mobile. |

---

## The Loop in 30 Seconds

```text
  CHAPTER I                          PRESS ENTER                       CHAPTER II
 ┌─────────────────────────────┐    ┌───────────────────────────┐    ┌─────────────────────────────┐
 │ P ───► [a]                  │    │  ◄◄ TIME REWIND (0.6s)    │    │ E1 (Cyan) ──► holds [a]     │
 │ You walk onto plate 'a'.    ├───►│  Run locks as Echo #1 🟦  ├───►│ Door 'A' slides OPEN!       │
 │ Door 'A' stays shut.        │    │  Layer L1 joins the song  │    │ You ──► stroll to Exit (E)  │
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

### Core Rules
- **Commit (`ENTER` / `ECHO`):** Freezes your current run as an Echo (up to `min(7, par + 3)` chapters) and rewinds to tick `0`.
- **Co-operate:** Echoes ignore spikes and closed doors, hold weight plates (`a–d`), trigger rising-edge timed pads (`1–4`), and carry you by their exact `(dx, dy)` delta in Act II.
- **Safe Failure:** Hitting spikes only restarts the *current* chapter after `25` ticks — deaths never erase your committed echoes or cost stars.
- **Share Your Saga:** Beat a room to watch the overlaid replay and copy your run card:
  ```text
  ECHO SAGA - Level 3 "Gatekeepers"
  ⭐⭐⭐  🟦🟪🟩 (3 chapters, par 3)
  ```

---

## The 9-Chapter Saga

Every `32×18` map (`40 px` tiles) was verified against the exact physics constants (`runSpeed = 260`, `jumpVelocity = -760`, `gravity = 2200`).

| # | Chapter | Act | Par | Loop | Puzzle Concept |
| :---: | :--- | :---: | :---: | :---: | :--- |
| **01** | **First Echo** | I | `2` | `12s` | Hold plate `a` as Echo #1, walk through Door `A` in Chapter II |
| **02** | **Weight of Two** | I | `3` | `15s` | Dual-plate lock (`a + b`) split across a spike pit |
| **03** | **Gatekeepers** | I | `3` | `15s` | Sequential nesting: Echo #2 climbs past Door `A` to unlock Door `B` |
| **04** | **The Long Climb** | I | `3` | `20s` | Two-route puzzle: crawl under the stairs vs. climb to the upper ledge |
| **05** | **Borrowed Time** | I | `2` | `12s` | **Timed Pad (`2.0s`):** wait at spawn in Chapter I so Echo #1 opens Door `B` *after* you cross spikes |
| **06** | **Saga's End** | I | `4` | `20s` | Three-tier plate ascent (`a`, `b`, `c`) for the Act I finale |
| **07** | **Leap of Faith** | **II** | `2` | `12s` | **Hard-Light:** freeze an echo mid-air over an uncrossable 6-tile spike chasm |
| **08** | **Sky Elevator** | **II** | `3` | `16s` | Use a jumping echo as a mid-air step or live elevator up to a 5-tile sky vault |
| **09** | **The Grand Bridge** | **II** | `4` | `18s` | **Finale:** unite mid-air Hard-Light bridging, hold plates &amp; timed pad choreography |

> **Save Migration:** Existing `v1.0.0` local saves (`echoSaga.v1`) that cleared Level 6 automatically unlock **Level 7** (`Act II`).

---

## How the Engine Works

### 1. Pure Deterministic Core (`0` Browser Globals)
All simulation, trigger, Hard-Light carry, music theory, event extraction, and rewind math live under `src/core/` with **zero Phaser imports, zero DOM access, zero `Math.random()`, and zero `Date.now()`**:

```mermaid
flowchart LR
    Input["InputController\n(Keyboard + Thumb-Slide Touch)"] -->|held & 1-tick edges| Sim["Simulation.js\n60 Hz Fixed Accumulator"]
    Sim -->|Float32Array poses| Rec["Recording.js\n(x, y, facing, animState)"]
    Rec -->|Echoes 1..N| Sim
    Sim -->|worldState + poses| Render["Phaser 3 Scenes\n(GameScene / HudScene / RewindFx)"]
    Sim -.shared evaluator.-> Eval["evaluateWorldTriggersAndDoors()"]
    Playback["Playback.js\n(Replay & Rewind)"] -.shared evaluator.-> Eval
    Rec -->|WeakMap jump/land cues| Audio["MusicEngine + EchoAudio\n(128-Step Web Audio Synth)"]
```

### 2. Zero External Assets & Adaptive Audio
- **Procedural Visuals (`Textures.js`, `Effects.js`):** `14×18` pixel sprite matrices scaled 2× crisp pixels, cyan-rimmed stone tiles, rotating 3-ring portals, 3-layer drifting night sky, `32×6` additive Hard-Light crowns, and Phaser 3.60+ particle emitters.
- **Living Soundtrack (`MusicEngine.js`, `EchoAudio.js`, `AudioSynth.js`):** Shared compressor bus (`sfxGain + musicGain → compressor → masterGain`) with a 24-voice cap, `128`-step `Am → F → C → G` loops locked to each level's exact BPM (`96–160 BPM`), pitched/panned echo jump &amp; land cues, and **14 synthesized SFX** (`echo_land`, rewind tape-stop, stingers).

---

## Controls

| Action | Desktop Keyboard | Mobile / Touch |
| :--- | :--- | :--- |
| **Move Left / Right** | `A` / `D` or `←` / `→` | Bottom-left `<` and `>` *(thumb-slide supported)* |
| **Jump** *(variable + coyote + buffer)* | `Space`, `W`, or `↑` | Bottom-right `UP` |
| **Commit Chapter → Echo** | `Enter` *(after `0.25s`)* | Bottom-right `ECHO` |
| **Retry / Undo / Full Reset** | `R` / `Z` / `Shift + R` | Top-right `R` &amp; `Z` icons |
| **Hint / Pause / Fullscreen** | `H` / `Esc` (`P`) | Top-right `?`, `FS`, `II` icons |
| **Mute All / Music Only** | `M` / `N` | Pause Menu toggles |

---

## Architecture Overview

```text
src/
├── config.js               # Physics constants, hitboxes, palette, echo colors, rules
├── main.js                 # Phaser 3.90.0 Scale.FIT (1280x720) & visualViewport resize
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
│   ├── Input.js            # Keyboard + pointer-ID multi-touch state & hybrid auto-switch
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
    ├── HudScene.js         # Chapter pips, rewind timeline, ♪ counter & thumb-slide touch UI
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

Echo Saga is **hosted on Vercel** as a zero-backend static Vite bundle (`base: './'` in `vite.config.js`). Every push to `main` is verified by GitHub Actions CI (`npm ci && npm test && npm run build`) and auto-deployed by Vercel.

| Platform | Setup | Config |
| :--- | :--- | :---: |
| **Vercel (Live)** | Connected to `main` for auto-deploy, or run `npx vercel --prod` (`npm run build` → `dist`) | [vercel.json](vercel.json) |
| **Netlify (Optional)** | Connect repo or drag-and-drop `dist/` (`npm run build` → `dist`) | [netlify.toml](netlify.toml) |
| **GitHub Actions CI** | Runs automated Node 22 test + Vite build verification on pushes/PRs to `main` | [.github/workflows/deploy.yml](.github/workflows/deploy.yml) |

---

## AI-Assisted Development

Echo Saga was built solo for **Build Your Saga** following a strict, specification-driven AI workflow:

- **AI-assisted:** Incremental step-by-step scaffolding (`v1.0.0` → `v1.2.0`), pure-JS fixed-timestep &amp; Hard-Light platform physics, procedural pixel matrices, Web Audio synthesizer &amp; adaptive soundtrack engine, responsive multi-touch UI, and automated `node:test` bots + SHA-256 golden regression tests.
- **Human-verified:** Core concept &amp; Act II Hard-Light twist, level reachability tuning, Chrome live playtesting &amp; audio/visual polish, Vercel deployment, and final hackathon presentation.

---

## Licenses

- **Game Code &amp; Procedural Art:** [MIT License](LICENSE)
- **Typography (`Press Start 2P` via `@fontsource/press-start-2p`):** SIL Open Font License 1.1 (`OFL-1.1`)
- **Engine (`Phaser 3`):** MIT License
