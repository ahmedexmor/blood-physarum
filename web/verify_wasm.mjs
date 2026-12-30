import fs from "node:fs";

const bytes = fs.readFileSync("web/physarum.wasm");
const mod = await WebAssembly.compile(bytes);
const imports = WebAssembly.Module.imports(mod);
const exportsList = WebAssembly.Module.exports(mod).map((e) => `${e.name}:${e.kind}`);

console.log(`RAW_BYTES=${bytes.byteLength}`);
console.log(`IMPORTS_COUNT=${imports.length}`);
console.log(`IMPORTS=${JSON.stringify(imports)}`);
console.log(`EXPORTS=${JSON.stringify(exportsList)}`);

const inst = await WebAssembly.instantiate(mod, {});
const ex = inst.exports;
if (typeof ex.__wasm_call_ctors === "function") ex.__wasm_call_ctors();

// Smoke-run real init -> paint -> step in Wasm linear memory (16x16, 16 agents)
const W = 16, H = 16, PIX = W * H, N = 16;
const pAgents = ex.blood_alloc(N * 4 * 4, 16) >>> 0;
const pTrail = ex.blood_alloc(PIX * 4, 16) >>> 0;
const pScratch = ex.blood_alloc(PIX * 4, 16) >>> 0;
const pFood = ex.blood_alloc(PIX, 16) >>> 0;
const pPixels = ex.blood_alloc(PIX * 4, 16) >>> 0;
if (!pAgents || !pTrail || !pScratch || !pFood || !pPixels) {
  throw new Error("blood_alloc returned 0");
}
const count = ex.physarum_init(pAgents, N * 4, pTrail, PIX, pFood, PIX, W, H, 42);
ex.physarum_paint(pFood, PIX, pTrail, PIX, W, H, 8, 8, 2, 1);
ex.physarum_step(pAgents, N * 4, pTrail, PIX, pScratch, PIX, pFood, PIX, pPixels, PIX * 4, W, H, 0, 99);
const alpha = new Uint8Array(ex.memory.buffer, pPixels, PIX * 4)[3];
console.log(`SMOKE_AGENTS=${count} SMOKE_ALPHA=${alpha}`);
if (imports.length !== 0 || count !== N || alpha !== 255) {
  process.exit(1);
}
console.log("WASM_VERIFY_OK");
