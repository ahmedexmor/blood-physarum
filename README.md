# blood-physarum

**Interactive 100K-agent Physarum slime-mold transport-network simulator compiled from pure [Blood](https://github.com/anomalyco/blood) (`v0.0.28`) to a `5.3 KB` gzipped, zero-import WebAssembly module.**

> **Pre-alpha notice:** Built on **Blood `v0.0.28`** (pre-1.0, no backward-compatibility guarantee, unaudited runtime/crypto). Intended for interactive visualization, emergence demos, and WebAssembly exploration — **not for production security-critical deployments.**

## Verified Measurements (2026-12-30, Apple M3 Pro)

| Metric | Value | Notes |
| --- | --- | --- |
| Blood toolchain | **`0.0.28`** (`#43475fb3`) | `BLOOD_WASM_LD` = Homebrew `lld 23.1.8` (`wasm-ld`) |
| `.wasm` raw size | **`14,017 B`** (`13.7 KB`) | `blood build --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown` |
| `.wasm` gzipped size | **`5,421 B`** (`5.3 KB`) | `gzip -c web/physarum.wasm \| wc -c` |
| WebAssembly host imports | **`0`** (`caps: []`) | Pure linear-memory simulation, zero JS simulation logic, zero `unsafe` |
| Test suite (`blood test --engine vm`) | **`1 passed, 0 failed`** | Verified `physarum_init`, `physarum_paint`, `physarum_step` |
| Curated palettes (zero neon teal) | **3** | *Obsidian & Amber Gold*, *Archival Ink on Vellum*, *Copper & Lapis* |
| Interactive presets | **4** | *Morocco Caravan* (Tangier–Rabat–Casa–Fes–Marrakech–Agadir–Oujda), *Tokyo Metro*, *Ring*, *Free Draw* |

## Quickstart

```bash
# Install Blood v0.0.28 + lld (wasm-ld)
curl -fsSL https://blood-lang.org/install.sh | sh
brew install lld   # macOS (or `sudo apt-get install -y lld` on Linux)

export PATH="$HOME/.blood/bin:/opt/homebrew/opt/lld/bin:$PATH"
export BLOOD_WASM_LD=/opt/homebrew/opt/lld/bin/wasm-ld

# Check, test, and compile zero-import Wasm
blood check
blood test --engine vm
blood build --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o web/physarum.wasm

# Launch local interactive Canvas demo on http://127.0.0.1:8791
python3 web/server.py
```

## License

Licensed under the [Apache License, Version 2.0](./LICENSE). Copyright 2026 Ahmed El Badaoui.
