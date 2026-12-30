# blood-physarum

**Interactive 100K-agent living Physarum slime-mold puzzle game compiled from pure [Blood](https://github.com/anomalyco/blood) (`v0.0.28`) to an `8.7 KB` gzipped, zero-import WebAssembly module.**

> **Pre-alpha notice:** Built on **Blood `v0.0.28`** (pre-1.0, no backward-compatibility guarantee, unaudited runtime/crypto). Intended for interactive visualization, emergence demos, and WebAssembly exploration — **not for production security-critical deployments.**

## What's Inside

- **Living Colony Dynamics (Pure Blood Wasm):**
  - **Feed (`#4ADE80`):** Agents eat nutrient biomass (`food` shrinks visually!) and **spawn new living mold** up to `100K` agents.
  - **Salt (`#EF4444`):** Outer faint gradient triggers sharp chemotaxis recoil; concentrated Salt **kills living agents** and slowly neutralizes.
  - **Wall (`#CBD5E1`):** Solid barrier blocking movement & diffusion.
  - **Extinction & Growth HUD:** Live **`MOLD`**, **`EATEN`**, **`DROPS`**, **`TIME`**, green/crimson delta flash, and **`COLONY EXTINCT`** retry overlay.
- **Gamified Big-UI Puzzle Lab:** Custom live canvas cursor (`+` / `×` / `□`), semi-random 3-cluster seeded starts, hotkeys `[1] FEED` `[2] SALT` `[3] WALL` `[R] RESET` `[N] NEXT`, 4 playable puzzles, and **`LEVEL COMPLETE! ★★★`** overlay.

## Verified Measurements (2026-12-30, Apple M3 Pro)

| Metric | Value | Notes |
| --- | --- | --- |
| Blood toolchain | **`0.0.28`** (`#43475fb3`) | `BLOOD_WASM_LD` = Homebrew `lld 23.1.8` (`wasm-ld`) |
| `.wasm` raw size | **`26,762 B`** (`26.1 KB`) | `blood build --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown` |
| `.wasm` gzipped size | **`8,889 B`** (`8.7 KB`) | `gzip -c web/physarum.wasm \| wc -c` |
| WebAssembly host imports | **`0`** (`caps: []`) | Pure linear memory, zero JS simulation logic, zero `unsafe` |
| Colony dynamics check | **`FEED_GROWTH=10->32` · `SALT_DEATH=16->0`** | Verified via `node web/verify_wasm.mjs` (`EATEN=121`, `WASM_VERIFY_OK`) |

## Quickstart

```bash
export PATH="$HOME/.blood/bin:/opt/homebrew/opt/lld/bin:$PATH"
export BLOOD_WASM_LD=/opt/homebrew/opt/lld/bin/wasm-ld

blood check && blood test --engine vm
blood build --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o web/physarum.wasm
node web/verify_wasm.mjs
python3 web/server.py   # http://127.0.0.1:8791
```

## License

Licensed under the [Apache License, Version 2.0](./LICENSE). Copyright 2026 Ahmed El Badaoui.
