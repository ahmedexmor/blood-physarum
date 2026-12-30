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
const pScent = ex.blood_alloc(PIX * 4, 16) >>> 0;
const pSalt = ex.blood_alloc(PIX * 4, 16) >>> 0;
const pFood = ex.blood_alloc(PIX, 16) >>> 0;
const pPixels = ex.blood_alloc(PIX * 4, 16) >>> 0;
const pMeta = ex.blood_alloc(META * 4, 16) >>> 0;

// 1. Feed consumption + visible >= 2x growth + max_agents() cap check
const capLimit = ex.max_agents() >>> 0;
ex.physarum_init(pAgents, N * 4, pTrail, PIX, pScent, PIX, pSalt, PIX, pFood, PIX, pMeta, META, W, H, 10, 111, 8, 8, 0);
const beforeFeed = ex.living_agents(pMeta, META) >>> 0;
ex.add_food(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, 8, 8, 4);
for (let s = 0; s < 6; s++) ex.physarum_step(pAgents, N * 4, pTrail, PIX, pScratch, PIX, pScent, PIX, pSalt, PIX, pFood, PIX, pPixels, PIX * 4, pMeta, META, W, H, 0, 100 + s);
const afterFeed = ex.living_agents(pMeta, META) >>> 0;
const eaten = ex.food_eaten(pMeta, META) >>> 0;
const growthOk = capLimit === 80000 && afterFeed >= beforeFeed * 2 && afterFeed <= N;

// 2. Salt mortality + attrition
ex.physarum_init(pAgents, N * 4, pTrail, PIX, pScent, PIX, pSalt, PIX, pFood, PIX, pMeta, META, W, H, 16, 222, 8, 8, 0);
const beforeSalt = ex.living_agents(pMeta, META) >>> 0;
ex.add_salt(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, 8, 8, 12);
const fv0 = new Uint8Array(ex.memory.buffer, pFood, PIX);
let s0 = 0; for (let i = 0; i < PIX; i++) if (fv0[i] >= 201) s0 += fv0[i] - 200;
const ag = new Float32Array(ex.memory.buffer, pAgents, N * 4);
for (let i = 0; i < 16; i++) { ag[i * 4] = 8; ag[i * 4 + 1] = 8; ag[i * 4 + 2] = 0; ag[i * 4 + 3] = 1; }
for (let s = 0; s < 5; s++) ex.physarum_step(pAgents, N * 4, pTrail, PIX, pScratch, PIX, pScent, PIX, pSalt, PIX, pFood, PIX, pPixels, PIX * 4, pMeta, META, W, H, 0, 200 + s);
const afterSalt = ex.living_agents(pMeta, META) >>> 0;
const fv1 = new Uint8Array(ex.memory.buffer, pFood, PIX);
let s1 = 0; for (let i = 0; i < PIX; i++) if (fv1[i] >= 201) s1 += fv1[i] - 200;
const saltConsumed = s1 < s0;

// 3. Real 64x64 Physics Tests: scent flows around a wall + no corner pileup + food convergence
const TW = 64, TH = 64, TPIX = TW * TH, TN = 400;
const tA = ex.blood_alloc(TN * 4 * 4, 16) >>> 0;
const tT = ex.blood_alloc(TPIX * 4, 16) >>> 0;
const tSc = ex.blood_alloc(TPIX * 4, 16) >>> 0;
const tS = ex.blood_alloc(TPIX * 4, 16) >>> 0;
const tSa = ex.blood_alloc(TPIX * 4, 16) >>> 0;
const tF = ex.blood_alloc(TPIX, 16) >>> 0;
const tP = ex.blood_alloc(TPIX * 4, 16) >>> 0;
const tM = ex.blood_alloc(META * 4, 16) >>> 0;
ex.reset_sim(tA, TN * 4, tT, TPIX, tS, TPIX, tSa, TPIX, tF, TPIX, tM, META, TW, TH, TN, 777, 32, 32, 0);
ex.add_food(tF, TPIX, tT, TPIX, tSa, TPIX, TW, TH, 32, 32, 8);
ex.add_wall_rect(tF, TPIX, tT, TPIX, tSa, TPIX, TW, TH, 20, 12, 23, 50);
for (let s = 0; s < 160; s++) ex.physarum_step(tA, TN * 4, tT, TPIX, tSc, TPIX, tS, TPIX, tSa, TPIX, tF, TPIX, tP, TPIX * 4, tM, META, TW, TH, 0, 700 + s);
const scView = new Float32Array(ex.memory.buffer, tS, TPIX);
const scentAcrossWall = scView[32 * TW + 16]; // opposite side of stone wall!
const scentInWall = scView[32 * TW + 21];
const mazeScentOk = scentAcrossWall > 0.01 && scentInWall === 0;
const tAg = new Float32Array(ex.memory.buffer, tA, TN * 4);
let cornerCount = 0, aliveTotal = 0, centerCount = 0;
let cTL = 0, cTR = 0, cBL = 0, cBR = 0;
for (let i = 0; i < TN; i++) {
  if (tAg[i * 4 + 3] <= 0) continue;
  aliveTotal++;
  const x = tAg[i * 4], y = tAg[i * 4 + 1];
  if (x < 10 && y < 10) { cornerCount++; cTL++; }
  else if (x > TW - 10 && y < 10) { cornerCount++; cTR++; }
  else if (x < 10 && y > TH - 10) { cornerCount++; cBL++; }
  else if (x > TW - 10 && y > TH - 10) { cornerCount++; cBR++; }
  const d = Math.hypot(x - 32, y - 32);
  if (d < 16) centerCount++;
}
const cornerPct = (cornerCount / Math.max(1, aliveTotal)) * 100;
const centerPct = (centerCount / Math.max(1, aliveTotal)) * 100;
const foodAttractionOk = centerPct >= 30;
console.log(`MAZE_SCENT_FLOW_OK=${mazeScentOk} (across=${scentAcrossWall.toFixed(4)}, wall=${scentInWall}) CORNER_AGENTS_PCT=${cornerPct.toFixed(1)}% CENTER_FOOD_AGENTS=${centerPct.toFixed(1)}% FOOD_ATTRACTION_OK=${foodAttractionOk}`);

// 4. 300-step anti-auto-win + non-stick corner check on REAL 512x384 dish
const DW = 512, DH = 384, DPIX = DW * DH, DN = 1200;
const dA = ex.blood_alloc(DN * 4 * 4, 16) >>> 0;
const dT = ex.blood_alloc(DPIX * 4, 16) >>> 0;
const dS = ex.blood_alloc(DPIX * 4, 16) >>> 0;
const dSc = ex.blood_alloc(DPIX * 4, 16) >>> 0;
const dSa = ex.blood_alloc(DPIX * 4, 16) >>> 0;
const dF = ex.blood_alloc(DPIX, 16) >>> 0;
const dP = ex.blood_alloc(DPIX * 4, 16) >>> 0;
const dM = ex.blood_alloc(META * 4, 16) >>> 0;
const nests = { 1: [64, 68], 2: [66, 192], 3: [66, 192], 4: [256, 336], 5: [54, 334] };
const goals = { 1: [[446, 318]], 2: [[444, 192]], 3: [[444, 92], [444, 292]], 4: [[88, 72], [256, 68], [424, 72]], 5: [[256, 192]] };
let noAutoWin = true, maxCornerTrail = 0;
for (let pid = 1; pid <= 5; pid++) {
  const [nx, ny] = nests[pid];
  ex.reset_sim(dA, DN * 4, dT, DPIX, dSc, DPIX, dSa, DPIX, dF, DPIX, dM, META, DW, DH, DN, 500 + pid, nx, ny, 14);
  if (pid === 1) {
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 122, 0, 138, 286);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 208, 96, 224, 383);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 298, 0, 314, 290);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 386, 92, 402, 383);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 138, 132, 186, 146);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 314, 228, 366, 242);
  } else if (pid === 2) {
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 204, 108, 222, 156);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 204, 228, 222, 383);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 284, 0, 302, 162);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 284, 226, 302, 290);
    for (let y = 160; y <= 224; y += 4) ex.add_salt(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 213, y, 11);
    ex.add_salt(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 252, 92, 8);
  } else if (pid === 3) {
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 216, 144, 336, 240);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 156, 62, 172, 134);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 156, 250, 172, 322);
    ex.add_salt(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 188, 192, 12);
  } else if (pid === 4) {
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 128, 132, 220, 150);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 292, 132, 384, 150);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 172, 224, 188, 286);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 324, 224, 340, 286);
    ex.add_salt(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 256, 192, 18);
    ex.add_salt(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 124, 246, 14);
    ex.add_salt(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 388, 246, 14);
  } else if (pid === 5) {
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 96, 52, 434, 68);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 418, 52, 434, 326);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 142, 310, 434, 326);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 142, 114, 158, 326);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 142, 114, 366, 130);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 350, 114, 366, 254);
    ex.add_wall_rect(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 204, 238, 366, 254);
    ex.add_salt(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, 150, 192, 9);
  }
  for (const [gx, gy] of goals[pid]) ex.add_food(dF, DPIX, dT, DPIX, dSa, DPIX, DW, DH, gx, gy, 9);
  for (let s = 0; s < 300; s++) ex.physarum_step(dA, DN * 4, dT, DPIX, dS, DPIX, dSc, DPIX, dSa, DPIX, dF, DPIX, dP, DPIX * 4, dM, META, DW, DH, 0, 1000 + s);
  const tv = new Float32Array(ex.memory.buffer, dT, DPIX);
  for (const cv of [tv[0], tv[DW - 1], tv[(DH - 1) * DW], tv[DPIX - 1], tv[2 * DW + 2]]) if (cv > maxCornerTrail) maxCornerTrail = cv;
  const prog = ex.puzzle_progress(dT, DPIX, dF, DPIX, DW, DH, pid) >>> 0;
  const solved = ex.puzzle_solved(dT, DPIX, dF, DPIX, dM, META, DW, DH, pid) >>> 0;
  console.log(`PUZZLE_${pid}_300STEP: prog=${prog}% solved=${solved}`);
  if (solved !== 0 || prog >= 40) noAutoWin = false;
}
const noCornerTrap = maxCornerTrail === 0 && cornerPct < 5.0;
console.log(`FEED_GROWTH=${beforeFeed}->${afterFeed} MAX_AGENTS=${capLimit} GROWTH_OK=${growthOk} EATEN=${eaten} SALT_DEATH=${beforeSalt}->${afterSalt} SALT_CONSUMED=${saltConsumed} NO_CORNER_TRAP_OK=${noCornerTrap} NO_300STEP_AUTO_WIN_OK=${noAutoWin}`);
if (imports.length !== 0 || !growthOk || eaten <= 0 || afterSalt >= beforeSalt || !saltConsumed || !mazeScentOk || !foodAttractionOk || !noCornerTrap || !noAutoWin) {
  process.exit(1);
}
console.log("WASM_VERIFY_OK");
