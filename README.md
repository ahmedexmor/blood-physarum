<div align="center">

```text
      .---------.
    .'   o  ~  * '.
   /  ~  (  .  o   \
  |  *   .'   ~  .  |
  |   ~  |  o   *   |
   \   .  '.  ~   /
    '.  *   o  ~ .'
      '---------'
```

# blood-physarum

**A pocket petri dish where 80,000 brainless slime-mold scouts solve mazes, fear salt, and bloom over sugar — compiled from pure [Blood](https://github.com/anomalyco/blood) into `14.5 KB` of zero-import WebAssembly.**

![Blood v0.0.28](https://img.shields.io/badge/Blood-v0.0.28-D97706?style=flat-square)
![Wasm 14.5 KB gzip](https://img.shields.io/badge/Wasm-14.5%20KB%20gzip-22C55E?style=flat-square)
![Imports 0](https://img.shields.io/badge/Wasm%20imports-0-B45309?style=flat-square)
![License Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-CBD5E1?style=flat-square)

### [Play right now in your browser -> `ahmedexmor.github.io/blood-physarum`](https://ahmedexmor.github.io/blood-physarum/)

*No install. No cookies. No JS simulation loop. Just tap the glass.*

</div>

---

## Petri-Dish Field Guide

Every specimen in `blood-physarum` lives inside a tidy `4:3` obsidian dish modeled after *Physarum polycephalum* (Jones, 2010) — the real single-celled organism famous for recreating Tokyo's rail network out of oat flakes.

| Specimen | Tool | Behavior in the Dish |
| :--- | :--- | :--- |
| **The Colony** | *(alive)* | Starts at **12,000** roaming agents and blooms up to **80,000** as it feeds. Agents wander with organic wobble (`±0.13` sensor noise, `±0.07 rad` jitter), bounce off the glass rim cleanly, and never pile into corner beams. |
| **The Dropper (Feed)** | `[1]` | Drops delicate emerald nutrient micro-blobs (`r=5`). Food releases a slow, wall-hugging **scent** field (`decay=0.988`) that lures veins around corridors. Every bite shrinks the blob and spawns **+3 new living agents**. |
| **The Salt Shaker** | `[2]` | Scatters granular crimson salt (`r=5`, solid core). The faint outer gradient makes tendrils flinch away; concentrated salt kills scouts on contact and slowly wears itself down. |
| **The Trowel (Wall)** | `[3]` | Click and drag solid slate stone rectangles across the dish. Walls block movement, pheromone trails, and scent diffusion — forcing veins to rethink the route. |

Also tucked into the dock: a **`0.10×–1.0×` slow-motion Speed slider** (for watching tendrils fork in real time), a **3-palette swatch cycler**, procedural **Web Audio SFX**, and chunky square level tiles.

## The Five Chambers (+ Free Play)

1. **`∞` Sandbox** — Empty loam, scattered nutrients, open-ended experiments.
2. **`1` Labyrinth** — A multi-turn Nakagaki corridor with two dead-end decoys.
3. **`2` Salt Plug** — A stone choke plugged with lethal salt versus a quieter northern detour.
4. **`3` Twin Fork** — A central island and salt guard demanding split veins to reach two sanctuaries.
5. **`4` Gauntlet** — Three chambered sanctuaries shielded by staggered baffles and salt pools.
6. **`5` Spiral Vault** — A coiling stone vault with a tempting, thin salt shortcut straight to the core.

Clearing a chamber requires **actually eating `>= 25%`** of every goal cluster while holding active vein contact — no drive-by false wins.

---

## Under the Microscope

100% of the simulation, diffusion, collision physics, level geometry, win evaluation, and RGBA pixel rendering live in **`861` lines of pure Blood** (`caps: []`, zero `unsafe`, zero Wasm host imports):

```text
package.blood        21 LOC   FFI exports & caps: [] declaration
src/physarum.blood  332 LOC   Chemotaxis agents, organic sensing, normal reflection, +3 bloom
src/fields.blood    292 LOC   Scent/trail/salt diffusion, brush painting, 3-palette RGBA render
src/puzzles.blood   216 LOC   All 6 level layouts & goal-eating win gates
```

The `web/` shell is strictly glass, buttons, audio, and a `putImageData` viewport — zero runtime dependencies, zero `innerHTML`, and zero game rules leaked into JavaScript.

---

## Quickstart

> **Pre-alpha notice:** Built on **Blood `v0.0.28`** (pre-1.0, no backward-compatibility guarantee, unaudited runtime/crypto). Intended for interactive visualization, emergence demos, and WebAssembly exploration — **not for production security-critical deployments.**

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

<details>
<summary><strong>Lab Verification Notes</strong> (2026-12-30, Apple M3 Pro)</summary>

| Metric | Measured Value |
| :--- | :--- |
| Blood toolchain | `0.0.28` (`#43475fb3`), `lld 23.1.8` (`wasm-ld`) |
| `.wasm` raw / gzipped | `48,181 B` (`47.1 KB`) / `14,806 B` (`14.5 KB`) |
| WebAssembly host imports | `0` (`IMPORTS_COUNT=0`, `caps: []`, zero `unsafe`) |
| Feeding & growth | `FEED_GROWTH=10->32`, `MAX_AGENTS=80000`, `GROWTH_OK=true`, `EATEN=120` |
| Salt attrition | `SALT_DEATH=16->0`, `SALT_CONSUMED=true` |
| Maze scent & symmetry | `MAZE_SCENT_FLOW_OK=true (across=0.1381, wall=0)`, `CORNER_AGENTS_PCT=4.8%`, `CENTER_FOOD_AGENTS=45.0%` |
| Anti-auto-win (300 steps) | `PUZZLE_1..5_300STEP: 0% / 0% / 0% / 10% / 0%`, `solved=0`, `NO_300STEP_AUTO_WIN_OK=true` |

</details>

---

## License

Licensed under the [Apache License, Version 2.0](./LICENSE). Copyright 2026 Ahmed El Badaoui.
