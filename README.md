<div align="center">

```text
 ███████╗ ██████╗██╗  ██╗ ██████╗     ███████╗ █████╗  ██████╗  █████╗ 
 ██╔════╝██╔════╝██║  ██║██╔═══██╗    ██╔════╝██╔══██╗██╔════╝ ██╔══██╗
 █████╗  ██║     ███████║██║   ██║    ███████╗███████║██║  ███╗███████║
 ██╔══╝  ██║     ██╔══██║██║   ██║    ╚════██║██╔══██║██║   ██║██╔══██║
 ███████╗╚██████╗██║  ██║╚██████╔╝    ███████║██║  ██║╚██████╔╝██║  ██║
 ╚══════╝ ╚═════╝╚═╝  ╚═╝ ╚═════╝     ╚══════╝╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═╝
```

### *The only game where your mistakes are your teammates.*

A deterministic **2D time-loop puzzle platformer** built with **Phaser 3.90 + Web Audio synthesis**. Record a run, rewind `0.6s` in chromatic light, watch your ghost step onto switches and spawn a musical layer, freeze yourself mid-air as a **Hard-Light platform**, and export your clear as a **Director's Cut clip**, **Saga Card PNG**, or **shareable `?saga=` challenge URL**.

<br />

[![Release](https://img.shields.io/badge/release-v2.0.0_Competition_Edition-2de2e6?style=for-the-badge&labelColor=0b1033)](https://github.com/Satvikjoshi17/Echo-Saga/releases)
[![Phaser 3](https://img.shields.io/badge/Phaser-3.90.0-ff9f1c?style=for-the-badge&labelColor=0b1033)](https://phaser.io/)
[![CI](https://img.shields.io/badge/verify-59_tests_%2B_9%2F9_solver-58d66b?style=for-the-badge&labelColor=0b1033)](#running-testing--verifying-locally)
[![Zero Assets](https://img.shields.io/badge/external_assets-0_files-ff5edb?style=for-the-badge&labelColor=0b1033)](#2-zero-external-assets--adaptive-audio)
[![Hosted on Vercel](https://img.shields.io/badge/hosted_on-Vercel-f4f7ff?style=for-the-badge&labelColor=0b1033)](#deployment)
[![License: MIT](https://img.shields.io/badge/license-MIT-9b7bff?style=for-the-badge&labelColor=0b1033)](LICENSE)

<br />

**`🟦 Ch I` · `🟪 Ch II` · `🟩 Ch III` · `🟧 Ch IV` · `🟨 Ch V` · `⬜ Ch VI` · `🟥 Ch VII`**

[60-Second Judge Tour](#60-second-judge-tour) · [Showcase](#live-in-browser-showcase) · [30-Second Hook](#the-loop-in-30-seconds) · [9-Chapter Campaign](#the-9-chapter-saga) · [Architecture](#architecture-overview) · [Deploy](#deployment)

<br />

<img src="docs/screenshot-title.png" alt="Echo Saga Title Screen with Parallax Night Sky and Looping Echo Demo" width="880" />

</div>

---

## 60-Second Judge Tour

Want to see the full arc without hunting through menus?

1. **Instant Boot (`< 1.5s`, `0` external downloads):** Inline HTML/CSS splash dissolves into a **tap-to-begin** gate (`Headphones recommended`), unlocking Web Audio and pushing the camera into **Level 1 (`First Echo`)**.
2. **First 20 Seconds:** Walk onto the lit plate `a` → press `ENTER` (or tap `ECHO`) → watch the **`0.6s` Time-Rewind Signature** scrub your run backwards with a 7-sprite trail → hear **Layer L1** join the A-minor soundtrack as Echo #1 floods the dark archive with cyan light and opens Door `A`.
3. **Skip Straight to Hard-Light (`Level 7`):** After Level 2 (or anytime via `Esc` → **`TRY HARD-LIGHT (LVL 7)`** / Chronicle Archive), jump over spikes and freeze an echo mid-air to use it as a solid one-way platform.
4. **Director's Cut & Exports:** Every clear plays a **letterboxed slow-motion Director's Cut** highlighting key puzzle beats, awards **Swift** and **Flawless** medals, and lets you download a **1200×630 PNG Saga Card**, record a **`.webm` replay clip**, or copy a deterministic **`?saga=S1-...` Challenge URL**.

---

## Live In-Browser Showcase

*100% procedural pixel art, real-time lightmap illumination, rotating brass gears, and Web Audio synthesis — zero external image or audio files:*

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
      <sub><b>Director's Cut Replay:</b> Every chapter plays back together with trails, slow-mo beats, PNG Saga Cards, WebM Clip capture &amp; Challenge URLs.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshot-levels.png" alt="Chronicle Archive 3x3 grid showing Act I and Act II Hard-Light chapters" />
      <br />
      <sub><b>Two-Act Chronicle Archive:</b> All 9 handcrafted levels unlocked across Act I (<i>Clockwork Archive</i>) &amp; Act II (<i>Hard-Light Vault</i>), tracking stars &amp; medals.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshot-title.png" alt="Echo Saga Animated Title Screen" />
      <br />
      <sub><b>Luminous Dark Visuals:</b> Dynamic <code>MULTIPLY</code> lightmap + <code>ADD</code> halos, act-specific backdrops, and an automatic 90-frame <code>QualityGovernor</code>.</sub>
    </td>
  </tr>
</table>

---

## What Makes Echo Saga Stand Out

| Feature | How It Works Under the Hood |
| :--- | :--- |
| **Zero-Desync Pose Echoes** | Every `1/60s` tick records `[x, y, facing, animState]` into a `Float32Array`. Changing doors in Chapter III **never desyncs** Echo #1. |
| **Luminous Dark Lighting** | Dynamic `MULTIPLY` `RenderTexture` with 16 pooled light stamps (`Hero` warm light, colored `Echo` glows, glowing `Plates`, `Doors`, `Exit`), Act I Clockwork gears / Act II Hard-Light vault backdrops, High Contrast accessibility toggle &amp; auto-scaling `QualityGovernor`. |
| **Time-Rewind Signature** | Pressing `ENTER` scrubs your run backwards (`0.6s`, `0.2s` in Reduce Effects) with a 7-sprite afterimage trail, chromatic cyan/magenta split, scanline sweep &amp; tape-stop synth sweep. |
| **Adaptive Living Soundtrack** | Each echo adds its own A-natural-minor Web Audio layer (`L1–L7`) locked to the loop clock (`96–160 BPM`), brightening the bus lowpass filter as plates/pads lock in. |
| **Act II: Hard-Light Platforms** | In Levels `7–9`, echoes solidify on top with glowing crowns (`level.echoPlatforms`), carrying the hero by their exact `(dx, dy)` delta per tick with anti-crush ceiling protection. |
| **Director's Cut, Medals &amp; Exports** | Deterministic key-moment slow-mo (`DirectorsCut.js`), `Swift` &amp; `Flawless` mastery medals (`Medals.js`), offscreen `1200×630` PNG trophy cards (`SagaCard.js`), `.webm` MediaRecorder capture (`ClipRecorder.js`), and compact base64url RLE Challenge Links (`?saga=S1-...`). |
| **All-Device Precision** | Fixed `60 Hz` accumulator (`MAX_CATCHUP_TICKS = 5`) + thumb-sliding multi-touch controls, safe-area insets, WebGL context recovery &amp; offline-safe storage. |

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
- **Co-operate:** Echoes ignore spikes and closed doors, hold weight plates (`a–d`), trigger rising-edge timed pads (`1–4`), and carry you cleanly in Act II.
- **Safe Failure:** Spikes only restart the *current* chapter after `25` ticks — deaths keep your committed echoes intact (and **Flawless** medals reward zero-death, zero-retry par clears).
- **Challenge Links (`?saga=S1-...`):** Share any clear as a compact RLE URL that deterministically reconstructs and plays your exact run in anyone's browser.

---

## The 9-Chapter Saga

Every `32×18` map (`40 px` tiles) is verified by a headless physics solver against the exact constants (`runSpeed = 260`, `jumpVelocity = -760`, `gravity = 2200`).

| # | Chapter | Act | Par | Loop | Puzzle Concept |
| :---: | :--- | :---: | :---: | :---: | :--- |
| **01** | **First Echo** | I | `2` | `12s` | Cold open onboarding: hold plate `a` as Echo #1, walk through Door `A` in Chapter II |
| **02** | **Weight of Two** | I | `3` | `15s` | Dual-plate lock (`a + b`) split across a spike pit |
| **03** | **Gatekeepers** | I | `3` | `15s` | Sequential nesting: Echo #2 climbs past Door `A` to unlock Door `B` |
| **04** | **The Long Climb** | I | `3` | `20s` | Two-route puzzle: crawl under the stairs vs. climb to the upper ledge |
| **05** | **Borrowed Time** | I | `2` | `12s` | **Timed Pad (`2.0s`):** wait at spawn in Chapter I so Echo #1 opens Door `B` *after* you cross spikes |
| **06** | **Saga's End** | I | `4` | `20s` | Three-tier plate ascent (`a`, `b`, `c`) for the Act I finale |
| **07** | **Leap of Faith** | **II** | `2` | `12s` | **Hard-Light:** freeze an echo mid-air over an uncrossable 6-tile spike chasm |
| **08** | **Sky Elevator** | **II** | `3` | `16s` | Use a jumping echo as a mid-air step or live elevator up to a 5-tile sky vault |
| **09** | **The Grand Bridge** | **II** | `4` | `18s` | **Finale:** unite mid-air Hard-Light bridging, hold plates &amp; timed pad choreography |

---

## How the Engine Works

### 1. Pure Deterministic Core (`0` Browser Globals)
All simulation, trigger evaluation, Hard-Light carry math, Director's Cut analysis, mastery medals, RLE Saga Codes, music theory, and rewind math live under `src/core/` with **zero Phaser imports, zero DOM access, zero `Math.random()`, and zero `Date.now()`**:

```mermaid
flowchart LR
    Input["InputController\n(Keyboard + Thumb-Slide Touch)"] -->|held & 1-tick edges| Sim["Simulation.js\n60 Hz Fixed Accumulator"]
    Input -->|3-bit RLE| Log["InputLog + SagaCode\n(?saga=S1-...)"]
    Sim -->|Float32Array poses| Rec["Recording.js\n(x, y, facing, animState)"]
    Rec -->|Echoes 1..N| Sim
    Sim -->|worldState + poses| Render["Phaser 3 Scenes + Lighting + Backdrop\n(GameScene / HudScene / RewindFx)"]
    Rec -->|Playback + KeyMoments| DC["DirectorsCut.js + SagaCard + ClipRecorder"]
    Sim -.shared evaluator.-> Eval["evaluateWorldTriggersAndDoors()"]
    Playback["Playback.js"] -.shared evaluator.-> Eval
    Rec -->|WeakMap jump/land cues| Audio["MusicEngine + EchoAudio\n(128-Step Web Audio Synth)"]
```

### 2. Zero External Assets & Adaptive Audio
- **Procedural Visuals (`Textures.js`, `Lighting.js`, `Backdrop.js`):** `14×18` pixel sprite matrices scaled 2× crisp pixels, deterministic `(col, row)` cracked/mossy stone variation, radial lightmaps (`MULTIPLY`), rotating Clockwork brass gears, Hard-Light Vault cyan scanlines, and Phaser 3.60+ particle emitters.
- **Living Soundtrack (`MusicEngine.js`, `EchoAudio.js`, `AudioSynth.js`):** Shared compressor bus (`sfxGain + musicGain → compressor → masterGain`) with a 24-voice cap, `MediaStreamAudioDestinationNode` capture hook for `.webm` recording, `128`-step `Am → F → C → G` loops (`96–160 BPM`), pitched/panned echo jump &amp; land cues, and synthesized UI hover/card/sfx cues.

---

## Controls & URL Flags

| Action | Desktop Keyboard | Mobile / Touch |
| :--- | :--- | :--- |
| **Move Left / Right** | `A` / `D` or `←` / `→` | Bottom-left `<` and `>` *(thumb-slide supported)* |
| **Jump** *(variable + coyote + buffer)* | `Space`, `W`, or `↑` | Bottom-right `UP` |
| **Commit Chapter → Echo** | `Enter` *(after `0.25s`)* | Bottom-right `ECHO` |
| **Retry / Undo / Full Reset** | `R` / `Z` / `Shift + R` | Top-right `R` &amp; `Z` icons |
| **Hint / Pause / Fullscreen** | `H` / `Esc` (`P`) | Top-right `?`, `FS`, `II` icons |
| **Mute All / Music Only** | `M` / `N` | Pause Menu toggles *(plus SFX, Reduce FX, High Contrast)* |

**URL Feature / Debug Flags:** `?coldopen=1` (replay cold open), `?unlock=0` (sequential progression mode), `?quality=low|mid|high` (pin lighting tier), `?lighting=0`, `?director=0`, `?saga=S1-...` (load a shared challenge replay).

---

## Architecture Overview

```text
src/
├── config.js               # Physics constants, hitboxes, palette, echo colors, rules
├── config/features.js      # Query-overridable feature flags (unlockAll, coldOpen, lighting, etc.)
├── main.js                 # Phaser 3.90.0 Scale.FIT, WebGL/Canvas fallback & context recovery
├── core/                   # Pure deterministic JS (0 Phaser / DOM / RNG / Clock)
│   ├── levels.js           # 9 handcrafted, reachability-verified 32x18 maps (Act I & II)
│   ├── LevelParser.js      # Grid parser, act/echoPlatforms flags & strict validator
│   ├── Recording.js        # Growable Float32Array [x, y, facing, animState] buffer
│   ├── Simulation.js       # 60 Hz AABB physics, Hard-Light carry, triggers, doors, hazards
│   ├── Playback.js         # Physics-free multi-chapter replay engine
│   ├── ChapterManager.js   # Chapters, echoes, undo, cap, death/retry counters, stars
│   ├── DirectorsCut.js     # Deterministic key-moment detector & cosine slow-motion curve
│   ├── Medals.js           # Swift (speed budget) & Flawless (0 death/retry par) evaluation
│   ├── InputLog.js         # 3-bit input packing & varint RLE codec
│   ├── Headless.js         # Node headless script runner powering solve-all & challenge playback
│   ├── SagaCode.js         # Pure binary + base64url challenge code encoder/decoder
│   ├── EchoEvents.js       # Zero-allocation jump/land cue extraction
│   ├── MusicData.js        # 128-step Am/F/C/G patterns, layer specs, brightness curves
│   └── RewindMath.js       # Cubic-ease rewind duration & frame scrubbing math
├── systems/
│   ├── Input.js            # Keyboard + pointer-ID multi-touch state & hybrid auto-switch
│   ├── AudioSynth.js       # Shared Web Audio graph (compressor + SFX/Music buses + capture node)
│   ├── MusicEngine.js      # 128-step adaptive procedural ensemble scheduler
│   ├── EchoAudio.js        # WeakMap-cached pitched/panned echo jump & land audio
│   ├── ColdOpenDirector.js # First-run cold open beat state machine
│   ├── QualityGovernor.js  # Rolling 90-frame FPS governor (tiers 0/1/2)
│   ├── Diagnostics.js      # Bug-report bundle snapshot & dev telemetry (?dev=1)
│   ├── SagaCard.js         # Offscreen 1200x630 PNG trophy card renderer
│   ├── ClipRecorder.js     # Canvas + Web Audio MediaRecorder (.webm) clip exporter
│   ├── Storage.js          # try/catch localStorage persistence, stars & medals migration
│   └── Share.js            # Clipboard share-card formatter + textarea fallback
├── render/
│   ├── Textures.js         # Procedural pixel matrices, radial lights, brass gears & vault hex
│   ├── LevelRenderer.js    # Baked tilemap + deterministic cracks/moss, plates, pads, doors, exit
│   ├── Lighting.js         # Dynamic MULTIPLY RenderTexture lightmap & 16-slot stamp pool
│   ├── Backdrop.js         # Act I Clockwork Archive gears + Act II Hard-Light Vault scanlines
│   ├── CameraDirector.js   # Smooth zoom push-in, follow & room reveal transitions
│   ├── KeyGlyph.js         # Procedural diegetic key/tap glyph prompts
│   ├── ActorSprites.js     # Hero + pooled echo sprites, t-3/6/9 trails, crowns & badges
│   ├── Effects.js          # Dust/sparkle/burst emitters, flashes & parallax fallback
│   └── RewindFx.js         # Time-rewind scrub sprites, chromatic split & scanline wipe
└── scenes/                 # Boot, Title, HowToPlay, LevelSelect, Game, Hud, Pause, Replay, Ending

scripts/
├── solve-all.mjs           # Headlessly verifies all 9 levels solve at par
└── check-budget.mjs        # Guards js_gzip <= 750 KB & dist_gzip <= 1536 KB
```

---

## Running, Testing & Verifying Locally

**Prerequisites:** Node.js `>= 20` and npm.

```bash
# 1. Install dependencies
npm install

# 2. Run the unit test suite (Node built-in node:test)
npm test

# 3. Verify everything at once (all tests + Vite build + bundle budget + 9-level headless solver)
npm run verify

# 4. Start local dev server
npm run dev

# 5. Preview production build locally
npm run preview
```

---

## Deployment

Echo Saga is **hosted on Vercel** as a zero-backend static Vite bundle (`base: './'` in `vite.config.js`). Every push to `main` runs `npm run verify` on GitHub Actions CI (executing all unit tests, Vite build, bundle size budget verification, and headless solvability of all 9 levels) and auto-deploys on Vercel.

| Platform | Setup | Config |
| :--- | :--- | :---: |
| **Vercel (Live)** | Connected to `main` for auto-deploy, or run `npx vercel --prod` (`npm run build` → `dist`) | [vercel.json](vercel.json) |
| **Netlify (Optional)** | Connect repo or drag-and-drop `dist/` (`npm run build` → `dist`) | [netlify.toml](netlify.toml) |
| **GitHub Actions CI** | Runs automated Node 22 `npm run verify` on pushes &amp; PRs to `main` | [.github/workflows/deploy.yml](.github/workflows/deploy.yml) |

---

## AI-Assisted Development

Echo Saga was built solo for **Build Your Saga** following a strict, deterministic specification-driven workflow:

- **Engineered with AI:** Incremental work-package architecture (`v1.0.0` → `v2.0.0`), pure deterministic physics &amp; Hard-Light carry math, procedural art/lighting/backdrops, 128-step Web Audio synth, Director's Cut slow-mo, Saga Card/Clip exporters, RLE Challenge URLs, and automated `node:test` + SHA-256 golden regression suites.
- **Human-directed &amp; verified:** Core game hook &amp; Act II twist, level reachability choreography, live browser playtesting across desktop/mobile, audio/visual tuning, Vercel deployment, and competition polish.

---

## Licenses

- **Game Code &amp; Procedural Art:** [MIT License](LICENSE)
- **Typography (`Press Start 2P` via `@fontsource/press-start-2p`):** SIL Open Font License 1.1 (`OFL-1.1`)
- **Engine (`Phaser 3`):** MIT License
