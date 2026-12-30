# blood-physarum

**Interactive 100K-agent Physarum slime-mold puzzle game compiled from pure [Blood](https://github.com/anomalyco/blood) (`v0.0.28`) to a `7.8 KB` gzipped, zero-import WebAssembly module.**

> **Pre-alpha notice:** Built on **Blood `v0.0.28`** (pre-1.0, no backward-compatibility guarantee, unaudited runtime/crypto). Intended for interactive visualization, emergence demos, and WebAssembly exploration — **not for production security-critical deployments.**

## What's Inside

- **4-Way High-Contrast Stimulus Colors:** Luminous **Amber-Gold** mold tendrils, **Emerald Green** `Feed` attractant (`#4ADE80`), **Hazard Crimson** `Salt` repellent (`#EF4444`), and **Light Warm Stone** `Wall` barriers (`#CBD5E1`).
- **Semi-Random Multi-Cluster Starts:** Every run/reset uses a fresh dynamic seed (`Date.now() ^ Math.random()`) so mold tendrils emerge organically from jittered clusters.
- **Custom Live Canvas Cursor:** OS cursor hidden over canvas; live green `+` drop ring for `Feed`, crimson `×` hazard ring for `Salt`, stone square for `Wall`.
- **Gamified Big-UI Puzzle Lab (4 Pure-Blood Puzzles):**
  - Top HUD (`SANDBOX` / `LEVEL 1/4..4/4`), visual progress bar, `DROPS` counter, live `TIME`, hotkeys `[1] FEED` `[2] SALT` `[3] WALL` `[R] RESET` `[N] NEXT`, and **`LEVEL COMPLETE! ★★★`** victory overlay.

## Verified Measurements (2026-12-30, Apple M3 Pro)

| Metric | Value | Notes |
| --- | --- | --- |
| Blood toolchain | **`0.0.28`** (`#43475fb3`) | `BLOOD_WASM_LD` = Homebrew `lld 23.1.8` (`wasm-ld`) |
| `.wasm` raw size | **`24,059 B`** (`23.5 KB`) | `blood build --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown` |
| `.wasm` gzipped size | **`8,021 B`** (`7.8 KB`) | `gzip -c web/physarum.wasm \| wc -c` |
| WebAssembly host imports | **`0`** (`caps: []`) | Pure linear memory, zero JS simulation logic, zero `unsafe` |
| Seeded spawn check | **`SEEDS_DIFFER=true`** | Verified via `node web/verify_wasm.mjs` (`FEED_RGB=74,222,128`, `SALT_RGB=239,68,68`) |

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
