import fs from "node:fs";

const bytes = fs.readFileSync("web/physarum.wasm");
const mod = await WebAssembly.compile(bytes);
const imports = WebAssembly.Module.imports(mod);
console.log(`RAW_BYTES=${bytes.byteLength} IMPORTS_COUNT=${imports.length}`);

const inst = await WebAssembly.instantiate(mod, {});
const ex = inst.exports;
if (typeof ex.__wasm_call_ctors === "function") ex.__wasm_call_ctors();

const W = 16, H = 16, PIX = W * H, N = 32;
const pAgents = ex.blood_alloc(N * 4 * 4, 16) >>> 0;
const pTrail = ex.blood_alloc(PIX * 4, 16) >>> 0;
const pScratch = ex.blood_alloc(PIX * 4, 16) >>> 0;
const pSalt = ex.blood_alloc(PIX * 4, 16) >>> 0;
const pFood = ex.blood_alloc(PIX, 16) >>> 0;
const pPixels = ex.blood_alloc(PIX * 4, 16) >>> 0;
const pMeta = ex.blood_alloc(16, 16) >>> 0;

// 1. Test Food consumption + living agent growth
ex.physarum_init(pAgents, N * 4, pTrail, PIX, pSalt, PIX, pFood, PIX, pMeta, 4, W, H, 10, 111);
const beforeFeed = ex.living_agents(pMeta, 4) >>> 0;
ex.add_food(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, 8, 8, 6);
const foodBefore = new Uint8Array(ex.memory.buffer, pFood, PIX)[8 * 16 + 8];
for (let s = 0; s < 6; s++) {
  ex.physarum_step(pAgents, N * 4, pTrail, PIX, pScratch, PIX, pSalt, PIX, pFood, PIX, pPixels, PIX * 4, pMeta, 4, W, H, 0, 100 + s);
}
const afterFeed = ex.living_agents(pMeta, 4) >>> 0;
const eaten = ex.food_eaten(pMeta, 4) >>> 0;

// 2. Test concentrated Salt kills living agents
ex.physarum_init(pAgents, N * 4, pTrail, PIX, pSalt, PIX, pFood, PIX, pMeta, 4, W, H, 16, 222);
const beforeSalt = ex.living_agents(pMeta, 4) >>> 0;
ex.add_salt(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, 8, 8, 12);
for (let s = 0; s < 5; s++) {
  ex.physarum_step(pAgents, N * 4, pTrail, PIX, pScratch, PIX, pSalt, PIX, pFood, PIX, pPixels, PIX * 4, pMeta, 4, W, H, 0, 200 + s);
}
const afterSalt = ex.living_agents(pMeta, 4) >>> 0;

console.log(`FEED_GROWTH=${beforeFeed}->${afterFeed} EATEN=${eaten} FOOD0=${foodBefore} SALT_DEATH=${beforeSalt}->${afterSalt}`);
if (imports.length !== 0 || afterFeed <= beforeFeed || eaten <= 0 || afterSalt >= beforeSalt) {
  process.exit(1);
}
console.log("WASM_VERIFY_OK");
