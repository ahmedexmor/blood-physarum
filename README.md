# blood-physarum

**Live demo:** [https://ahmedexmor.github.io/blood-physarum/](https://ahmedexmor.github.io/blood-physarum/)

**Interactive Physarum slime-mold puzzle game compiled from pure [Blood](https://github.com/anomalyco/blood) (`v0.0.28`) to a `14.5 KB` gzipped, zero-import WebAssembly module.**

> **Pre-alpha notice:** Built on **Blood `v0.0.28`** (pre-1.0, no backward-compatibility guarantee, unaudited runtime/crypto). Intended for interactive visualization, emergence demos, and WebAssembly exploration — **not for production security-critical deployments.**

## What's Inside

- **100% Pure Blood Simulation & Level Geometry (`src/*.blood`, zero `unsafe`, `caps: []`):**
  - **`src/physarum.blood` (332L):** Jones (2010) chemotaxis agents, organic stochastic sensing (`±0.13` noise, `±0.07 rad` wander), true per-axis wall/border reflection (zero hardcoded corner beams), living biomass growth (`12,000` start → **`80,000` max**, `+3` agents spawned per feeding bite), and Salt mortality.
  - **`src/fields.blood` (292L):** Diffusing nutrient **`scent`** field flowing around stone walls (`decay=0.988`), diffusing **`trail`** pheromone field (`4px` non-stick rim), diffusing **`salt`** repellent/attrition field, brush painting (`add_food`, `add_salt`, `add_wall`, `add_wall_rect`), and 3-palette RGBA framebuffer rendering.
  - **`src/puzzles.blood` (216L):** All **6** level layouts (`∞` Sandbox + **5** multi-chamber puzzles: `Labyrinth`, `Salt Plug`, `Twin Fork`, `Gauntlet`, `Spiral Vault`) and goal-eating win evaluation (`>= 25%` consumed + sustained vein contact).
- **Compact `4:3` Mobile-Game Icon-First UI (`web/`):**
  - Zero runtime dependencies, zero `innerHTML`, zero simulation logic in JavaScript.
  - Big chunky square level tiles (`∞` / `1`–`5`), inline-SVG tool dock (`[1]` Feed micro-blob, `[2]` granular Salt shaker, `[3]` draggable Wall rect), `0.10–1.0×` slow-motion Speed slider, animated tool cursors, procedural Web Audio SFX, Palette cycler, and **`CLEAR!`** / **`EMPTY`** overlays.

## Verified Measurements (2026-12-30, Apple M3 Pro)

| Metric | Value | Notes |
| --- | --- | --- |
| Blood toolchain | **`0.0.28`** (`#43475fb3`) | `BLOOD_WASM_LD` = Homebrew `lld 23.1.8` (`wasm-ld`) |
| `.wasm` raw size | **`48,181 B`** (`47.1 KB`) | `blood build --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown` |
| `.wasm` gzipped size | **`14,806 B`** (`14.5 KB`) | `gzip -c web/physarum.wasm \| wc -c` |
| WebAssembly host imports | **`0`** (`caps: []`) | Pure linear memory, zero JS simulation logic, zero `unsafe` |
| Colony dynamics check | **`FEED_GROWTH=10->32` · `MAX_AGENTS=80000` · `EATEN=120`** | Verified via `node web/verify_wasm.mjs` (`SALT_DEATH=16->0`, `SALT_CONSUMED=true`) |
| Chemotaxis & maze checks | **`MAZE_SCENT_FLOW_OK=true` · `CORNER_AGENTS_PCT=4.8%`** | `CENTER_FOOD_AGENTS=45.0%`, `NO_CORNER_TRAP_OK=true`, `PUZZLE_1..5_300STEP: 0/0/0/10/0% solved=0` |

## Quickstart

```bash
# macOS (Homebrew lld):
export PATH="$HOME/.blood/bin:/opt/homebrew/opt/lld/bin:$PATH"
export BLOOD_WASM_LD=/opt/homebrew/opt/lld/bin/wasm-ld
# Linux (apt install clang lld):
# export BLOOD_WASM_LD="$(command -v wasm-ld)"

blood check && blood test --engine vm
blood build --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o web/physarum.wasm
node web/verify_wasm.mjs
python3 web/server.py   # http://127.0.0.1:8791
```

## License

Licensed under the [Apache License, Version 2.0](./LICENSE). Copyright 2026 Ahmed El Badaoui.
