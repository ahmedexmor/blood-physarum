(() => {
  "use strict";

  const W = 512;
  const H = 384;
  const PIX = W * H;

  const PUZZLES = [
    { id: 0, label: "Sandbox", goal: "Sandbox: Morocco Caravan network — paint Feed (attracts), Salt (repels), or Walls." },
    { id: 1, label: "1 · Connect", goal: "Connect all 4 oasis food nodes into 1 living transport network." },
    { id: 2, label: "2 · Salt Maze", goal: "Guide the mold around the Salt barriers from Start (left) to Goal (right) using Feed." },
    { id: 3, label: "3 · Shortest Path", goal: "Guide the mold across the short upper bridge instead of the long lower detour." },
    { id: 4, label: "4 · Steer Clear", goal: "Use Salt to deflect mold away from the center hazard into both safe sanctuaries." },
  ];

  const canvas = document.getElementById("c");
  const ctx = canvas.getContext("2d", { alpha: false });
  const hud = document.getElementById("hud");
  const goalText = document.getElementById("goalText");
  const badge = document.getElementById("badge");
  const bFeed = document.getElementById("bFeed");
  const bSalt = document.getElementById("bSalt");
  const bWall = document.getElementById("bWall");
  const bPuzzle = document.getElementById("bPuzzle");
  const bReset = document.getElementById("bReset");
  const paletteSel = document.getElementById("palette");
  const agentsSel = document.getElementById("agents");

  let ex = null, mem = null, wasmBytes = 0, importCount = 0;
  let agentCount = 50000, palette = 0, puzzleIdx = 0, brush = 1, seed = 133742;
  let pAgents = 0, pTrail = 0, pScratch = 0, pSalt = 0, pFood = 0, pPixels = 0;
  let nAgentsF32 = 0, nPixelsU8 = PIX * 4, imgData = null;

  function allocBuffers(count) {
    if (pAgents) ex.blood_free(pAgents, nAgentsF32 * 4);
    if (pTrail) ex.blood_free(pTrail, PIX * 4);
    if (pScratch) ex.blood_free(pScratch, PIX * 4);
    if (pSalt) ex.blood_free(pSalt, PIX * 4);
    if (pFood) ex.blood_free(pFood, PIX);
    if (pPixels) ex.blood_free(pPixels, nPixelsU8);

    agentCount = count;
    nAgentsF32 = agentCount * 4;
    pAgents = ex.blood_alloc(nAgentsF32 * 4, 16) >>> 0;
    pTrail = ex.blood_alloc(PIX * 4, 16) >>> 0;
    pScratch = ex.blood_alloc(PIX * 4, 16) >>> 0;
    pSalt = ex.blood_alloc(PIX * 4, 16) >>> 0;
    pFood = ex.blood_alloc(PIX, 16) >>> 0;
    pPixels = ex.blood_alloc(nPixelsU8, 16) >>> 0;
    if (!pAgents || !pTrail || !pScratch || !pSalt || !pFood || !pPixels) {
      throw new Error("blood_alloc failed");
    }
    loadPuzzle(puzzleIdx);
  }

  function paintKind(x, y, r, kind) {
    if (kind === 1) ex.add_food(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, x | 0, y | 0, r | 0);
    else if (kind === 3) ex.add_salt(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, x | 0, y | 0, r | 0);
    else ex.add_wall(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, x | 0, y | 0, r | 0);
  }

  function linePaint(x0, y0, x1, y1, r, kind) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 4;
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps;
      paintKind(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), r, kind);
    }
  }

  function loadPuzzle(idx) {
    puzzleIdx = idx % PUZZLES.length;
    const p = PUZZLES[puzzleIdx];
    seed = (seed + 7919) >>> 0;
    ex.reset_sim(pAgents, nAgentsF32, pTrail, PIX, pSalt, PIX, pFood, PIX, W, H, seed);
    bPuzzle.textContent = "Puzzle ▸ " + p.label;
    goalText.textContent = p.goal;

    if (p.id === 0) {
      const pts = [[235, 62, 10], [192, 146, 11], [152, 190, 13], [305, 148, 11], [182, 272, 12], [118, 326, 9], [412, 122, 9]];
      for (const [x, y, r] of pts) paintKind(x, y, r, 1);
      badge.className = "badge";
      badge.textContent = "SANDBOX";
    } else if (p.id === 1) {
      for (const [x, y] of [[128, 96], [384, 96], [128, 288], [384, 288]]) paintKind(x, y, 12, 1);
    } else if (p.id === 2) {
      paintKind(88, 192, 14, 1);
      paintKind(424, 192, 14, 1);
      linePaint(200, 40, 200, 250, 10, 3);
      linePaint(316, 135, 316, 344, 10, 3);
    } else if (p.id === 3) {
      paintKind(96, 192, 13, 1);
      paintKind(416, 192, 13, 1);
      linePaint(160, 192, 352, 192, 12, 2);
      linePaint(140, 146, 256, 134, 8, 1);
      linePaint(256, 134, 372, 146, 8, 1);
    } else if (p.id === 4) {
      paintKind(96, 192, 14, 1);
      paintKind(408, 96, 13, 1);
      paintKind(408, 288, 13, 1);
      paintKind(270, 192, 20, 3);
    }
  }

  function setBrush(k) {
    brush = k;
    bFeed.className = k === 1 ? "active-feed" : "";
    bSalt.className = k === 3 ? "active-salt" : "";
    bWall.className = k === 2 ? "active-wall" : "";
  }

  let drawing = false, activeKind = 1;
  function pos(ev) {
    const r = canvas.getBoundingClientRect();
    return [Math.round(((ev.clientX - r.left) / r.width) * W), Math.round(((ev.clientY - r.top) / r.height) * H)];
  }
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    drawing = true;
    activeKind = e.button === 2 ? 3 : brush;
    const [x, y] = pos(e);
    paintKind(x, y, activeKind === 2 ? 12 : 9, activeKind);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drawing) return;
    const [x, y] = pos(e);
    paintKind(x, y, activeKind === 2 ? 12 : 8, activeKind);
  });
  window.addEventListener("pointerup", () => { drawing = false; });

  bFeed.addEventListener("click", () => setBrush(1));
  bSalt.addEventListener("click", () => setBrush(3));
  bWall.addEventListener("click", () => setBrush(2));
  bPuzzle.addEventListener("click", () => loadPuzzle(puzzleIdx + 1));
  bReset.addEventListener("click", () => loadPuzzle(puzzleIdx));
  paletteSel.addEventListener("change", () => { palette = parseInt(paletteSel.value, 10) || 0; });
  agentsSel.addEventListener("change", () => allocBuffers(parseInt(agentsSel.value, 10) || 50000));

  let frames = 0, lastAt = performance.now();
  function frame(now) {
    if (ex) {
      seed = (seed + 1) >>> 0;
      ex.physarum_step(pAgents, nAgentsF32, pTrail, PIX, pScratch, PIX, pSalt, PIX, pFood, PIX, pPixels, nPixelsU8, W, H, palette >>> 0, seed);
      if (!imgData) imgData = ctx.createImageData(W, H);
      imgData.data.set(new Uint8ClampedArray(mem.buffer, pPixels, nPixelsU8));
      ctx.putImageData(imgData, 0, 0);
    }
    frames++;
    if (now - lastAt >= 500) {
      const fps = Math.round((frames * 1000) / (now - lastAt));
      frames = 0;
      lastAt = now;
      hud.textContent = `${fps} FPS · ${(agentCount / 1000).toFixed(0)}K agents · ${(wasmBytes / 1024).toFixed(1)} KB .wasm · ${importCount} host imports`;
      const pid = PUZZLES[puzzleIdx].id;
      if (pid > 0) {
        const pct = ex.puzzle_progress(pTrail, PIX, W, H, pid) >>> 0;
        const solved = (ex.puzzle_solved(pTrail, PIX, W, H, pid) >>> 0) === 1;
        badge.className = solved ? "badge solved" : "badge";
        badge.textContent = solved ? `SOLVED! (${pct}%)` : `${pct}%`;
      }
    }
    requestAnimationFrame(frame);
  }

  async function boot() {
    const bytes = await (await fetch("physarum.wasm")).arrayBuffer();
    wasmBytes = bytes.byteLength;
    const mod = await WebAssembly.compile(bytes);
    importCount = WebAssembly.Module.imports(mod).length;
    const inst = await WebAssembly.instantiate(mod, {});
    ex = inst.exports;
    mem = ex.memory;
    if (typeof ex.__wasm_call_ctors === "function") ex.__wasm_call_ctors();
    allocBuffers(agentCount);
    requestAnimationFrame(frame);
  }

  boot().catch((err) => { hud.textContent = "Wasm load failed: " + String(err); });
})();
