import fs from "node:fs";

const bytes = fs.readFileSync("web/physarum.wasm");
const mod = await WebAssembly.compile(bytes);
const imports = WebAssembly.Module.imports(mod);
console.log(`RAW_BYTES=${bytes.byteLength} IMPORTS_COUNT=${imports.length}`);

const inst = await WebAssembly.instantiate(mod, {});
const ex = inst.exports;
if (typeof ex.__wasm_call_ctors === "function") ex.__wasm_call_ctors();

const W = 16, H = 16, PIX = W * H, N = 32, META = 6;
const pAgents = ex.blood_alloc(N * 4 * 4, 16) >>> 0;
const pTrail = ex.blood_alloc(PIX * 4, 16) >>> 0;
const pScratch = ex.blood_alloc(PIX * 4, 16) >>> 0;
const pSalt = ex.blood_alloc(PIX * 4, 16) >>> 0;
const pFood = ex.blood_alloc(PIX, 16) >>> 0;
const pPixels = ex.blood_alloc(PIX * 4, 16) >>> 0;
const pMeta = ex.blood_alloc(META * 4, 16) >>> 0;

// 1. Feed consumption + growth
ex.physarum_init(pAgents, N * 4, pTrail, PIX, pSalt, PIX, pFood, PIX, pMeta, META, W, H, 10, 111, 8, 8, 0);
const beforeFeed = ex.living_agents(pMeta, META) >>> 0;
ex.add_food(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, 8, 8, 6);
for (let s = 0; s < 6; s++) ex.physarum_step(pAgents, N * 4, pTrail, PIX, pScratch, PIX, pSalt, PIX, pFood, PIX, pPixels, PIX * 4, pMeta, META, W, H, 0, 100 + s);
const afterFeed = ex.living_agents(pMeta, META) >>> 0;
const eaten = ex.food_eaten(pMeta, META) >>> 0;

// 2. Salt mortality + attrition
ex.physarum_init(pAgents, N * 4, pTrail, PIX, pSalt, PIX, pFood, PIX, pMeta, META, W, H, 16, 222, 8, 8, 0);
const beforeSalt = ex.living_agents(pMeta, META) >>> 0;
ex.add_salt(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, 8, 8, 12);
const fv0 = new Uint8Array(ex.memory.buffer, pFood, PIX);
let s0 = 0; for (let i = 0; i < PIX; i++) if (fv0[i] >= 201) s0 += fv0[i] - 200;
const ag = new Float32Array(ex.memory.buffer, pAgents, N * 4);
for (let i = 0; i < 16; i++) { ag[i * 4] = 8; ag[i * 4 + 1] = 8; ag[i * 4 + 2] = 0; ag[i * 4 + 3] = 1; }
for (let s = 0; s < 5; s++) ex.physarum_step(pAgents, N * 4, pTrail, PIX, pScratch, PIX, pSalt, PIX, pFood, PIX, pPixels, PIX * 4, pMeta, META, W, H, 0, 200 + s);
const afterSalt = ex.living_agents(pMeta, META) >>> 0;
const fv1 = new Uint8Array(ex.memory.buffer, pFood, PIX);
let s1 = 0; for (let i = 0; i < PIX; i++) if (fv1[i] >= 201) s1 += fv1[i] - 200;
const saltConsumed = s1 < s0;

// 3. Anti-instant-win test on REAL 512x384 dish for ALL 4 puzzles (90 steps, 0 user input)
const DW = 512, DH = 384, DPIX = DW * DH, DN = 1200;
const dA = ex.blood_alloc(DN * 4 * 4, 16) >>> 0;
const dT = ex.blood_alloc(DPIX * 4, 16) >>> 0;
const dS = ex.blood_alloc(DPIX * 4, 16) >>> 0;
const dSa = ex.blood_alloc(DPIX * 4, 16) >>> 0;
const dF = ex.blood_alloc(DPIX, 16) >>> 0;
const dP = ex.blood_alloc(DPIX * 4, 16) >>> 0;
const dM = ex.blood_alloc(META * 4, 16) >>> 0;
const nests = { 1: [64, 68], 2: [66, 192], 3: [66, 192], 4: [256, 336] };
let noInstantWin = true;
for (let pid = 1; pid <= 4; pid++) {
  const [nx, ny] = nests[pid];
  ex.reset_sim(dA, DN * 4, dT, DPIX, dSa, DPIX, dF, DPIX, dM, META, DW, DH, DN, 500 + pid, nx, ny, 14);
  for (let s = 0; s < 90; s++) {
    ex.physarum_step(dA, DN * 4, dT, DPIX, dS, DPIX, dSa, DPIX, dF, DPIX, dP, DPIX * 4, dM, META, DW, DH, 0, 1000 + s);
  }
  const prog = ex.puzzle_progress(dT, DPIX, DW, DH, pid) >>> 0;
  const solved = ex.puzzle_solved(dT, DPIX, dM, META, DW, DH, pid) >>> 0;
  console.log(`PUZZLE_${pid}_90STEP: prog=${prog}% solved=${solved}`);
  if (solved !== 0 || prog >= 80) noInstantWin = false;
}

console.log(`FEED_GROWTH=${beforeFeed}->${afterFeed} EATEN=${eaten} SALT_DEATH=${beforeSalt}->${afterSalt} SALT_CONSUMED=${saltConsumed} NO_INSTANT_WIN_OK=${noInstantWin}`);
if (imports.length !== 0 || afterFeed <= beforeFeed || eaten <= 0 || afterSalt >= beforeSalt || !saltConsumed || !noInstantWin) {
  process.exit(1);
}
console.log("WASM_VERIFY_OK");
