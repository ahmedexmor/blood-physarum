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

// 2. Test concentrated Salt kills living agents AND is visibly consumed on death
ex.physarum_init(pAgents, N * 4, pTrail, PIX, pSalt, PIX, pFood, PIX, pMeta, 4, W, H, 16, 222);
const beforeSalt = ex.living_agents(pMeta, 4) >>> 0;
ex.add_salt(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, 8, 8, 12);
const foodView0 = new Uint8Array(ex.memory.buffer, pFood, PIX);
let saltSumBefore = 0;
for (let i = 0; i < PIX; i++) { if (foodView0[i] >= 201) saltSumBefore += (foodView0[i] - 200); }
// Place all 16 agents inside the concentrated Salt patch to test real attrition
const agSalt = new Float32Array(ex.memory.buffer, pAgents, N * 4);
for (let i = 0; i < 16; i++) {
  agSalt[i * 4] = 8.0; agSalt[i * 4 + 1] = 8.0; agSalt[i * 4 + 2] = 0.0; agSalt[i * 4 + 3] = 1.0;
}
for (let s = 0; s < 5; s++) {
  ex.physarum_step(pAgents, N * 4, pTrail, PIX, pScratch, PIX, pSalt, PIX, pFood, PIX, pPixels, PIX * 4, pMeta, 4, W, H, 0, 200 + s);
}
const afterSalt = ex.living_agents(pMeta, 4) >>> 0;
const foodView1 = new Uint8Array(ex.memory.buffer, pFood, PIX);
let saltSumAfter = 0;
for (let i = 0; i < PIX; i++) { if (foodView1[i] >= 201) saltSumAfter += (foodView1[i] - 200); }
const saltConsumed = saltSumAfter < saltSumBefore;

console.log(`FEED_GROWTH=${beforeFeed}->${afterFeed} EATEN=${eaten} FOOD0=${foodBefore} SALT_DEATH=${beforeSalt}->${afterSalt}`);
// 3. Verify strict reflecting box boundaries (zero wrap-around)
ex.physarum_init(pAgents, N * 4, pTrail, PIX, pSalt, PIX, pFood, PIX, pMeta, 4, W, H, 16, 333);
const agView = new Float32Array(ex.memory.buffer, pAgents, N * 4);
agView[0] = 0.0; agView[1] = 8.0; agView[2] = Math.PI; agView[3] = 1.0;
ex.physarum_step(pAgents, N * 4, pTrail, PIX, pScratch, PIX, pSalt, PIX, pFood, PIX, pPixels, PIX * 4, pMeta, 4, W, H, 0, 301);
const bx = new Float32Array(ex.memory.buffer, pAgents, 4)[0];
const by = new Float32Array(ex.memory.buffer, pAgents, 4)[1];
const inBounds = bx >= 1.0 && bx <= W - 2.0 && by >= 1.0 && by <= H - 2.0;
console.log(`BOUNDS_OK=${inBounds} BX=${bx.toFixed(2)} BY=${by.toFixed(2)}`);
// 4. Verify add_wall_rect fills normalized clamped stone wall rect & clears trail/food/salt
ex.add_wall_rect(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, 10, 10, 4, 4);
const wallCenter = new Uint8Array(ex.memory.buffer, pFood, PIX)[7 * 16 + 7];
const wallTrail = new Float32Array(ex.memory.buffer, pTrail, PIX)[7 * 16 + 7];
console.log(`WALL_RECT=${wallCenter} WALL_TRAIL=${wallTrail} SALT_CONSUMED=${saltConsumed} (${saltSumBefore}->${saltSumAfter})`);
if (imports.length !== 0 || afterFeed <= beforeFeed || eaten <= 0 || afterSalt >= beforeSalt || !saltConsumed || !inBounds || wallCenter !== 200 || wallTrail !== 0) {
  process.exit(1);
}
console.log("WASM_VERIFY_OK");
