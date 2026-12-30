# blood-physarum

**Interactive 100K-agent Physarum slime-mold simulator & puzzle lab compiled from pure [Blood](https://github.com/anomalyco/blood) (`v0.0.28`) to a `7.6 KB` gzipped, zero-import WebAssembly module.**

> **Pre-alpha notice:** Built on **Blood `v0.0.28`** (pre-1.0, no backward-compatibility guarantee, unaudited runtime/crypto). Intended for interactive visualization, emergence demos, and WebAssembly exploration — **not for production security-critical deployments.**

## What's Inside

- **True Good/Bad Chemotaxis:** Diffusing **Feed** attractant (amber/gold), diffusing **Salt** repellent (crimson/ash halo — agents recoil and route around toxic zones), and solid **Wall** barriers.
- **4 Playable Puzzles (Evaluated in Pure Blood Wasm):**
  1. **`Connect`**: Connect 4 oasis food nodes into 1 living transport network.
  2. **`Salt Maze`**: Guide mold around toxic Salt barriers from Start to Goal using Feed breadcrumbs.
  3. **`Shortest Path`**: Guide mold across the short upper bridge over the long lower detour.
  4. **`Steer Clear`**: Use Salt repellents to deflect mold away from a center hazard into 2 safe sanctuaries.
- **Ultra-Minimal UI:** `Feed` · `Salt` · `Wall`, 1 compact `Puzzle ▸` cycle button + live `%` / `SOLVED!` badge, `Reset`, `Palette` (*Amber Gold*, *Vellum Ink*, *Copper Lapis*), `Agents` (`25K`/`50K`/`100K`).

## Verified Measurements (2026-12-30, Apple M3 Pro)

| Metric | Value | Notes |
| --- | --- | --- |
| Blood toolchain | **`0.0.28`** (`#43475fb3`) | `BLOOD_WASM_LD` = Homebrew `lld 23.1.8` (`wasm-ld`) |
| `.wasm` raw size | **`23,259 B`** (`22.7 KB`) | `blood build --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown` |
| `.wasm` gzipped size | **`7,822 B`** (`7.6 KB`) | `gzip -c web/physarum.wasm \| wc -c` |
| WebAssembly host imports | **`0`** (`caps: []`) | Pure linear memory, zero JS simulation logic, zero `unsafe` |
| Test suite (`blood test --engine vm`) | **`1 passed, 0 failed`** | Covers `physarum_init`, `add_food`, `add_salt`, `physarum_step`, `puzzle_progress`, `puzzle_solved` |

## Quickstart

```bash
curl -fsSL https://blood-lang.org/install.sh | sh
brew install lld   # macOS (or `sudo apt-get install -y lld` on Linux)

export PATH="$HOME/.blood/bin:/opt/homebrew/opt/lld/bin:$PATH"
export BLOOD_WASM_LD=/opt/homebrew/opt/lld/bin/wasm-ld

blood check
blood test --engine vm
blood build --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o web/physarum.wasm
node web/verify_wasm.mjs
python3 web/server.py   # http://127.0.0.1:8791
```

## License

Licensed under the [Apache License, Version 2.0](./LICENSE). Copyright 2026 Ahmed El Badaoui.
