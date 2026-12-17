# ECHO SAGA

> **Every attempt becomes a chapter. Every chapter becomes your ally.**

A deterministic 2D time-loop puzzle platformer built with **Phaser 3** and **Vite** for the **Build Your Saga Hackathon** (AWS SBG Club, IIPS DAVV).

Repository: [https://github.com/Satvikjoshi17/Echo-Saga](https://github.com/Satvikjoshi17/Echo-Saga)

---

## Screenshots & Gameplay GIF

> _Replace the placeholders below with captures from your live build before final submission._

| Title & Attract Demo | Gameplay & Timeline HUD | Saga Replay & Summary |
| --- | --- | --- |
| `![Title Screen](docs/screenshot-title.png)` | `![Level 3 Gameplay](docs/screenshot-gameplay.png)` | `![Saga Replay](docs/screenshot-replay.png)` |

### How to Capture Screenshots & GIFs
1. Run `npm run dev` (or open your deployed live URL) at `1280x720` in Chrome/Firefox.
2. Capture a PNG of the **Title Screen** (showing the parallax night sky and looping hero/echo demo), **Level 3** mid-chapter (showing echoes holding plates and open doors), and the **Saga Replay** screen.
3. For a short looping GIF (6–10 seconds), record Level 1 or Level 3 with OBS Studio, ScreenToGif, or LICEcap and save it under `docs/echo-saga-demo.gif`.

---

## How to Play

1. **Explore & Record:** When a level starts at **Chapter I**, every move you make is recorded.
2. **Commit Your Chapter:** Press **ENTER** (or wait for the chapter loop timer) to end the chapter. Your recorded run becomes a glowing **Echo** (`#1`, `#2`, ...) and the room resets to tick `0`.
3. **Co-operate With Yourself:** Your past echoes replay simultaneously alongside your new chapter. Echoes are non-solid and ignore spikes/doors, **but they do hold weight plates and trigger timed pads**.
4. **Reach the Exit:** Open the gates using your echoes and reach the swirling portal (`E`) in as few chapters as possible to earn up to **3 stars** (`<= par` chapters).
5. **Watch Your Saga Replay:** Clearing a level replays every chapter overlaid in color on a shared timeline, with a one-click **SHARE** card.

---

## Controls

### Desktop (Keyboard)
| Action | Keys |
| --- | --- |
| Move | `Left` / `Right` Arrows or `A` / `D` |
| Jump (variable height) | `Space`, `Up` Arrow, or `W` |
| Commit Chapter -> Echo | `Enter` (enabled after 15 ticks / 0.25s) |
| Retry Current Chapter | `R` |
| Undo Last Echo | `Z` |
| Restart Full Level | `Shift + R` |
| Toggle Level Hint | `H` |
| Pause Menu | `Esc` or `P` |
| Mute / Unmute Audio | `M` |

### Mobile / Touch
- **Bottom-left:** Large (`104x104`) translucent `<` and `>` movement buttons.
- **Bottom-right:** Large (`104x104`) `ECHO` (commit) and `UP` (jump) buttons with multi-touch support so you can move and jump simultaneously.
- **Top-right:** Quick `R` (retry), `Z` (undo), and `II` (pause) icon buttons.

---

## How the Echo Mechanic Works

- **Pose Recordings, Not Input Replays:** Every tick (`1/60 s`), `Simulation.js` records the hero's exact `[x, y, facing, animState]` pose into a growable `Float32Array` (`Recording.js`). Echoes simply play back `poseAt(tick)` (clamping to their final frame after ending), making them **100% immune to physics desync** when later chapters open doors or change trigger timing.
- **Fixed-Timestep Determinism:** `GameScene.js` uses a fixed `16.667 ms` (`60 Hz`) accumulator capped at `100 ms` delta and `5` catch-up ticks per rendered frame. Input edges are consumed once per tick, ensuring identical runs on every refresh rate and device.
- **Shared Trigger/Door Evaluator:** Both `Simulation.js` and `Playback.js` (used by `ReplayScene.js`) call the exact same `evaluateWorldTriggersAndDoors()` function, including rising-edge timed pads and door anti-crush protection.
- **Zero External Assets:** All hero/echo pixel-art sprites, tilesets, doors, plates, pads, spikes, portals, and 3-layer parallax skies are generated procedurally in `Textures.js` / `LevelRenderer.js`. All 13 sound effects are synthesized in real time via the Web Audio API in `AudioSynth.js`.

---

## Architecture Overview

```
src/
├── config.js               # Physics constants, hitboxes, palette, echo colors, rules
├── main.js                 # Phaser 3.90.0 Scale.FIT (1280x720) config & resize hooks
├── core/                   # Pure JavaScript (0 Phaser/DOM/Math.random/Date.now)
│   ├── levels.js           # 6 handcrafted, solver-verified 32x18 level definitions
│   ├── LevelParser.js      # Grid parser & structural validator
│   ├── Recording.js        # Growable Float32Array pose buffer
│   ├── Simulation.js       # 60 Hz deterministic AABB physics, triggers, doors, hazards
│   ├── Playback.js         # Physics-free multi-chapter replay evaluator
│   └── ChapterManager.js   # Chapters, echoes, undo, cap (min(7, par+3)), star scoring
├── systems/
│   ├── Input.js            # Keyboard + multi-touch pointer-ID state & edges
│   ├── AudioSynth.js       # Web Audio API sound effect synthesizer
│   ├── Storage.js          # try/catch localStorage wrapper ('echoSaga.v1')
│   └── Share.js            # Clipboard share-card builder + textarea fallback
├── render/
│   ├── Textures.js         # Procedural pixel-art matrices & UI/world textures
│   ├── LevelRenderer.js    # Baked tilemap with cyan/grass edges & animated doors
│   ├── ActorSprites.js     # Pooled hero/echo sprites, trails (t-3/6/9), badges
│   └── Effects.js          # 3-layer parallax night sky & Phaser 3.60+ particles
└── scenes/
    ├── BootScene.js        # Validates levels, loads save/fonts, generates textures
    ├── TitleScene.js       # Parallax sky, looping hero+echoes demo, menu
    ├── HowToPlayScene.js   # 3 illustrated panels + full controls reference
    ├── LevelSelectScene.js # 6-level grid with stars, best chapters, locks
    ├── GameScene.js        # Fixed-step simulation loop & audio/FX orchestration
    ├── HudScene.js         # Chapter pips, timeline bar, contextual hints, touch UI
    ├── PauseScene.js       # Resume, Restart, Level Select, Mute, Reduce Effects
    ├── ReplayScene.js      # Overlaid Saga Replay + chapter lanes + Share card
    └── EndingScene.js      # 'THE SAGA IS WRITTEN' scorecard & totals
tests/
├── levels.test.js          # Validation, solvability bots for all 6 levels, storage tests
├── simulation.test.js      # Determinism, physics, plates, pads, doors, anti-crush
└── chapters.test.js        # Cooldown, undo, death respawn, cap, share, audio tests
```

---

## Running, Testing & Building Locally

**Prerequisites:** Node.js `>= 20` and npm.

```bash
# 1. Install dependencies
npm install

# 2. Run unit & solvability tests (Node built-in node:test)
npm test

# 3. Start local dev server
npm run dev

# 4. Build static production site into dist/
npm run build

# 5. Preview production build locally
npm run preview
```

---

## Deployment

`vite.config.js` sets `base: './'`, so `npm run build` outputs a self-contained static bundle in `dist/` with no runtime network dependencies.

### Vercel
1. Import `https://github.com/Satvikjoshi17/Echo-Saga` in Vercel (or run `npx vercel --prod`).
2. Framework preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist` (`vercel.json` is preconfigured).

### Netlify
1. Connect the GitHub repository in Netlify (or drag-and-drop `dist/`).
2. Build Command: `npm run build`, Publish Directory: `dist` (`netlify.toml` is preconfigured).

### GitHub Pages
1. In your GitHub repo settings, go to **Settings -> Pages -> Build and deployment** and set **Source** to **GitHub Actions**.
2. Push to `main`: `.github/workflows/deploy.yml` automatically runs `npm test`, builds `dist/`, and deploys to GitHub Pages.

---

## AI-Assisted Development

Echo Saga was built solo with AI coding assistance following a strict specification-driven workflow:
- **AI-assisted:** Project scaffolding, pure-JS fixed-timestep physics and simulation core, procedural pixel-art matrices, Web Audio API synthesizer, Phaser 3 scene architecture, responsive touch controls, and automated `node:test` suites (including scripted bots solving all 6 levels).
- **Human-verified:** Game concept, verified level maps and physics reachability constraints, visual direction, playtesting, and final hackathon presentation.

---

## Licenses

- **Code & Original Art:** [MIT License](LICENSE)
- **Font (`Press Start 2P` via `@fontsource/press-start-2p`):** SIL Open Font License 1.1 (OFL-1.1)
- **Engine (`Phaser 3`):** MIT License
