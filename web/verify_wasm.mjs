import fs from "node:fs";

const bytes = fs.readFileSync("web/physarum.wasm");
const mod = await WebAssembly.compile(bytes);
const imports = WebAssembly.Module.imports(mod);
const exportsList = WebAssembly.Module.exports(mod).map((e) => `${e.name}:${e.kind}`);

console.log(`RAW_BYTES=${bytes.byteLength}`);
console.log(`IMPORTS_COUNT=${imports.length}`);
console.log(`EXPORTS=${JSON.stringify(exportsList)}`);

const inst = await WebAssembly.instantiate(mod, {});
const ex = inst.exports;
if (typeof ex.__wasm_call_ctors === "function") ex.__wasm_call_ctors();

const W = 16, H = 16, PIX = W * H, N = 16;
const pAgents = ex.blood_alloc(N * 4 * 4, 16) >>> 0;
const pTrail = ex.blood_alloc(PIX * 4, 16) >>> 0;
const pScratch = ex.blood_alloc(PIX * 4, 16) >>> 0;
const pSalt = ex.blood_alloc(PIX * 4, 16) >>> 0;
const pFood = ex.blood_alloc(PIX, 16) >>> 0;
const pPixels = ex.blood_alloc(PIX * 4, 16) >>> 0;

const count = ex.physarum_init(pAgents, N * 4, pTrail, PIX, pSalt, PIX, pFood, PIX, W, H, 42);
ex.add_food(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, 4, 4, 1);
ex.add_salt(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, 12, 12, 1);
ex.physarum_step(pAgents, N * 4, pTrail, PIX, pScratch, PIX, pSalt, PIX, pFood, PIX, pPixels, PIX * 4, W, H, 0, 99);
const alpha = new Uint8Array(ex.memory.buffer, pPixels, PIX * 4)[3];
const saltVal = new Float32Array(ex.memory.buffer, pSalt, PIX)[12 * 16 + 12];
const pct = ex.puzzle_progress(pTrail, PIX, W, H, 1) >>> 0;
const solved0 = ex.puzzle_solved(pTrail, PIX, W, H, 0) >>> 0;
ex.reset_sim(pAgents, N * 4, pTrail, PIX, pSalt, PIX, pFood, PIX, W, H, 77);
const saltAfterReset = new Float32Array(ex.memory.buffer, pSalt, PIX)[12 * 16 + 12];

console.log(`SMOKE_AGENTS=${count} ALPHA=${alpha} SALT=${saltVal.toFixed(3)} RESET_SALT=${saltAfterReset} PCT=${pct} SOLVED0=${solved0}`);
if (imports.length !== 0 || count !== N || alpha !== 255 || saltVal <= 0.5 || saltAfterReset !== 0 || solved0 !== 0) {
  process.exit(1);
}
console.log("WASM_VERIFY_OK");
