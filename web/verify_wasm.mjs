import fs from "node:fs";

const bytes = fs.readFileSync("web/physarum.wasm");
const mod = await WebAssembly.compile(bytes);
const imports = WebAssembly.Module.imports(mod);
console.log(`RAW_BYTES=${bytes.byteLength} IMPORTS_COUNT=${imports.length}`);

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

// Verify distinct seeds produce different semi-random initial states
ex.physarum_init(pAgents, N * 4, pTrail, PIX, pSalt, PIX, pFood, PIX, W, H, 111);
const s1 = Array.from(new Float32Array(ex.memory.buffer, pAgents, 4)).map((v) => v.toFixed(3));
ex.physarum_init(pAgents, N * 4, pTrail, PIX, pSalt, PIX, pFood, PIX, W, H, 99999);
const s2 = Array.from(new Float32Array(ex.memory.buffer, pAgents, 4)).map((v) => v.toFixed(3));
const seedsDiffer = s1.join(",") !== s2.join(",");

ex.add_food(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, 4, 4, 1);
ex.add_salt(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, 12, 12, 1);
ex.physarum_step(pAgents, N * 4, pTrail, PIX, pScratch, PIX, pSalt, PIX, pFood, PIX, pPixels, PIX * 4, W, H, 0, 99);
const saltVal = new Float32Array(ex.memory.buffer, pSalt, PIX)[12 * 16 + 12];
const px = new Uint8Array(ex.memory.buffer, pPixels, PIX * 4);
const feedR = px[(4 * 16 + 4) * 4], feedG = px[(4 * 16 + 4) * 4 + 1], feedB = px[(4 * 16 + 4) * 4 + 2];
const saltR = px[(12 * 16 + 12) * 4], saltG = px[(12 * 16 + 12) * 4 + 1], saltB = px[(12 * 16 + 12) * 4 + 2];
console.log(`SEEDS_DIFFER=${seedsDiffer} FEED_RGB=${feedR},${feedG},${feedB} SALT_RGB=${saltR},${saltG},${saltB} SALT=${saltVal.toFixed(3)}`);
if (imports.length !== 0 || !seedsDiffer || !(feedG > feedR) || !(saltR > saltG) || saltVal <= 0.5) {
  process.exit(1);
}
console.log("WASM_VERIFY_OK");
