(() => {
  "use strict";

  const W = 512, H = 384, PIX = W * H;
  const PUZZLES = [
    { id: 0, badge: "SANDBOX", goal: "Sandbox: Morocco Caravan — paint Feed, Salt, or Walls." },
    { id: 1, badge: "LEVEL 1/4 · CONNECT", goal: "Connect all 4 green oasis nodes into 1 golden mold network." },
    { id: 2, badge: "LEVEL 2/4 · SALT MAZE", goal: "Guide mold around crimson Salt barriers from Left to Right using Feed." },
    { id: 3, badge: "LEVEL 3/4 · SHORTEST PATH", goal: "Guide mold over the short upper bridge instead of the long detour." },
    { id: 4, badge: "LEVEL 4/4 · STEER CLEAR", goal: "Use Salt to deflect mold around the center hazard into both safe nodes." },
  ];

  const canvas = document.getElementById("c");
  const ctx = canvas.getContext("2d", { alpha: false });
  const curCanvas = document.getElementById("cur");
  const cctx = curCanvas.getContext("2d");
  const lvlBadge = document.getElementById("lvlBadge");
  const moldVal = document.getElementById("moldVal");
  const eatenVal = document.getElementById("eatenVal");
  const dropsVal = document.getElementById("dropsVal");
  const timeVal = document.getElementById("timeVal");
  const techPill = document.getElementById("techPill");
  const goalText = document.getElementById("goalText");
  const pctText = document.getElementById("pctText");
  const barFill = document.getElementById("barFill");
  const victory = document.getElementById("victory");
  const extinct = document.getElementById("extinct");
  const starsEl = document.getElementById("stars");
  const bFeed = document.getElementById("bFeed");
  const bSalt = document.getElementById("bSalt");
  const bWall = document.getElementById("bWall");
  const bNext = document.getElementById("bNext");
  const bReset = document.getElementById("bReset");
  const vReplay = document.getElementById("vReplay");
  const vNext = document.getElementById("vNext");
  const eRetry = document.getElementById("eRetry");
  const paletteSel = document.getElementById("palette");
  const agentsSel = document.getElementById("agents");

  let ex = null, mem = null, wasmBytes = 0, importCount = 0;
  let agentCount = 50000, palette = 0, puzzleIdx = 0, brush = 1;
  let drops = 0, levelStartAt = performance.now(), levelSolved = false, lastMold = 0;
  let seed = ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 133742;
  let pAgents = 0, pTrail = 0, pScratch = 0, pSalt = 0, pFood = 0, pPixels = 0, pMeta = 0;
  let nAgentsF32 = 0, nPixelsU8 = PIX * 4, imgData = null;

  let curX = -100, curY = -100, curInside = false, drawing = false, activeKind = 1;
  let rectDragging = false, rectX0 = 0, rectY0 = 0;

  function freshSeed() {
    seed = ((seed + Date.now() + Math.floor(Math.random() * 0xffff)) >>> 0) || 42;
    return seed;
  }

  function allocBuffers(count) {
    if (pAgents) ex.blood_free(pAgents, nAgentsF32 * 4);
    if (pTrail) ex.blood_free(pTrail, PIX * 4);
    if (pScratch) ex.blood_free(pScratch, PIX * 4);
    if (pSalt) ex.blood_free(pSalt, PIX * 4);
    if (pFood) ex.blood_free(pFood, PIX);
    if (pPixels) ex.blood_free(pPixels, nPixelsU8);
    if (pMeta) ex.blood_free(pMeta, 16);
    agentCount = count;
    nAgentsF32 = agentCount * 4;
    pAgents = ex.blood_alloc(nAgentsF32 * 4, 16) >>> 0;
    pTrail = ex.blood_alloc(PIX * 4, 16) >>> 0;
    pScratch = ex.blood_alloc(PIX * 4, 16) >>> 0;
    pSalt = ex.blood_alloc(PIX * 4, 16) >>> 0;
    pFood = ex.blood_alloc(PIX, 16) >>> 0;
    pPixels = ex.blood_alloc(nPixelsU8, 16) >>> 0;
    pMeta = ex.blood_alloc(16, 16) >>> 0;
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
    drops = 0;
    levelSolved = false;
    levelStartAt = performance.now();
    dropsVal.textContent = "0";
    victory.classList.remove("show");
    extinct.classList.remove("show");
    lvlBadge.textContent = p.badge;
    goalText.textContent = p.goal;
    barFill.style.width = p.id === 0 ? "100%" : "0%";
    pctText.textContent = p.id === 0 ? "FREE PLAY" : "0%";

    const startAlive = p.id === 0 ? Math.min(20000, agentCount) : Math.min(15000, agentCount);
    lastMold = startAlive;
    ex.reset_sim(pAgents, nAgentsF32, pTrail, PIX, pSalt, PIX, pFood, PIX, pMeta, 4, W, H, startAlive, freshSeed());
    if (p.id === 0) {
      for (const [x, y, r] of [[235, 62, 10], [192, 146, 11], [152, 190, 13], [305, 148, 11], [182, 272, 12], [118, 326, 9], [412, 122, 9]]) paintKind(x, y, r, 1);
    } else if (p.id === 1) {
      for (const [x, y] of [[128, 96], [384, 96], [128, 288], [384, 288]]) paintKind(x, y, 13, 1);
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
    bFeed.className = k === 1 ? "btn-feed active" : "btn-feed";
    bSalt.className = k === 3 ? "btn-salt active" : "btn-salt";
    bWall.className = k === 2 ? "btn-wall active" : "btn-wall";
  }

  function drawCursor() {
    cctx.clearRect(0, 0, W, H);
    if (!curInside) return;
    const k = drawing ? activeKind : brush;
    const r = k === 2 ? 12 : 9;
    cctx.save();
    cctx.lineWidth = 2;
    if (rectDragging) {
      const rx = Math.min(rectX0, curX);
      const ry = Math.min(rectY0, curY);
      const rw = Math.max(6, Math.abs(curX - rectX0));
      const rh = Math.max(6, Math.abs(curY - rectY0));
      cctx.fillStyle = "rgba(203, 213, 225, 0.34)";
      cctx.strokeStyle = "#CBD5E1";
      cctx.setLineDash([5, 4]);
      cctx.fillRect(rx, ry, rw, rh);
      cctx.strokeRect(rx, ry, rw, rh);
      cctx.restore();
      return;
    }
    if (k === 1) {
      cctx.strokeStyle = "#4ADE80";
      cctx.fillStyle = "rgba(34, 197, 94, 0.2)";
      cctx.beginPath(); cctx.arc(curX, curY, r, 0, Math.PI * 2); cctx.fill(); cctx.stroke();
      cctx.beginPath(); cctx.moveTo(curX - 4, curY); cctx.lineTo(curX + 4, curY); cctx.moveTo(curX, curY - 4); cctx.lineTo(curX, curY + 4); cctx.stroke();
    } else if (k === 3) {
      cctx.strokeStyle = "#EF4444";
      cctx.fillStyle = "rgba(239, 68, 68, 0.22)";
      cctx.beginPath(); cctx.arc(curX, curY, r, 0, Math.PI * 2); cctx.fill(); cctx.stroke();
      cctx.beginPath(); cctx.moveTo(curX - 4, curY - 4); cctx.lineTo(curX + 4, curY + 4); cctx.moveTo(curX + 4, curY - 4); cctx.lineTo(curX - 4, curY + 4); cctx.stroke();
    } else {
      cctx.strokeStyle = "#CBD5E1";
      cctx.fillStyle = "rgba(203, 213, 225, 0.22)";
      cctx.fillRect(curX - r, curY - r, r * 2, r * 2);
      cctx.strokeRect(curX - r, curY - r, r * 2, r * 2);
    }
    cctx.restore();
  }

  function pos(ev) {
    const r = canvas.getBoundingClientRect();
    return [Math.round(((ev.clientX - r.left) / r.width) * W), Math.round(((ev.clientY - r.top) / r.height) * H)];
  }
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerenter", () => { curInside = true; });
  canvas.addEventListener("pointerleave", () => { curInside = false; cctx.clearRect(0, 0, W, H); });
  canvas.addEventListener("pointerdown", (e) => {
    drawing = true;
    activeKind = e.button === 2 ? 3 : brush;
    [curX, curY] = pos(e);
    if (activeKind === 2) {
      rectDragging = true;
      rectX0 = curX;
      rectY0 = curY;
    } else {
      paintKind(curX, curY, 9, activeKind);
      drops++; dropsVal.textContent = String(drops);
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    curInside = true;
    [curX, curY] = pos(e);
    if (drawing && !rectDragging) {
      paintKind(curX, curY, 8, activeKind);
      drops++; dropsVal.textContent = String(drops);
    }
  });
  window.addEventListener("pointerup", () => {
    if (rectDragging) {
      const x0 = Math.min(rectX0, curX), y0 = Math.min(rectY0, curY);
      const x1 = Math.max(x0 + 5, Math.max(rectX0, curX));
      const y1 = Math.max(y0 + 5, Math.max(rectY0, curY));
      ex.add_wall_rect(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, x0 | 0, y0 | 0, x1 | 0, y1 | 0);
      drops++; dropsVal.textContent = String(drops);
      rectDragging = false;
    }
    drawing = false;
  });

  bFeed.addEventListener("click", () => setBrush(1));
  bSalt.addEventListener("click", () => setBrush(3));
  bWall.addEventListener("click", () => setBrush(2));
  bNext.addEventListener("click", () => loadPuzzle(puzzleIdx + 1));
  bReset.addEventListener("click", () => loadPuzzle(puzzleIdx));
  vReplay.addEventListener("click", () => loadPuzzle(puzzleIdx));
  vNext.addEventListener("click", () => loadPuzzle(puzzleIdx + 1));
  eRetry.addEventListener("click", () => loadPuzzle(puzzleIdx));
  paletteSel.addEventListener("change", () => { palette = parseInt(paletteSel.value, 10) || 0; });
  agentsSel.addEventListener("change", () => allocBuffers(parseInt(agentsSel.value, 10) || 50000));
  window.addEventListener("keydown", (e) => {
    if (e.key === "1") setBrush(1);
    else if (e.key === "2") setBrush(3);
    else if (e.key === "3") setBrush(2);
    else if (e.key === "r" || e.key === "R") loadPuzzle(puzzleIdx);
    else if (e.key === "n" || e.key === "N") loadPuzzle(puzzleIdx + 1);
  });

  let frames = 0, lastAt = performance.now();
  function frame(now) {
    if (ex) {
      seed = (seed + 1) >>> 0;
      ex.physarum_step(pAgents, nAgentsF32, pTrail, PIX, pScratch, PIX, pSalt, PIX, pFood, PIX, pPixels, nPixelsU8, pMeta, 4, W, H, palette >>> 0, seed);
      if (!imgData) imgData = ctx.createImageData(W, H);
      imgData.data.set(new Uint8ClampedArray(mem.buffer, pPixels, nPixelsU8));
      ctx.putImageData(imgData, 0, 0);
      drawCursor();
    }
    frames++;
    if (!levelSolved) timeVal.textContent = ((now - levelStartAt) / 1000).toFixed(1) + "s";
    if (now - lastAt >= 400) {
      const fps = Math.round((frames * 1000) / (now - lastAt));
      frames = 0; lastAt = now;
      techPill.textContent = `${fps} FPS · ${(wasmBytes / 1024).toFixed(1)} KB · ${importCount} imp`;
      const alive = ex.living_agents(pMeta, 4) >>> 0;
      const eaten = ex.food_eaten(pMeta, 4) >>> 0;
      moldVal.textContent = alive >= 1000 ? `${(alive / 1000).toFixed(1)}K` : String(alive);
      moldVal.style.color = alive > lastMold ? "#4ADE80" : (alive < lastMold ? "#EF4444" : "#F7EFE0");
      lastMold = alive;
      eatenVal.textContent = eaten >= 1000 ? `${(eaten / 1000).toFixed(1)}K` : String(eaten);
      if (alive === 0 && !levelSolved) {
        extinct.classList.add("show");
      }
      const pid = PUZZLES[puzzleIdx].id;
      if (pid > 0 && !levelSolved) {
        const pct = ex.puzzle_progress(pTrail, PIX, W, H, pid) >>> 0;
        const solved = (ex.puzzle_solved(pTrail, PIX, W, H, pid) >>> 0) === 1;
        barFill.style.width = `${pct}%`;
        pctText.textContent = `${pct}%`;
        if (solved) {
          levelSolved = true;
          starsEl.textContent = drops <= 12 ? "★★★" : (drops <= 30 ? "★★☆" : "★☆☆");
          victory.classList.add("show");
        }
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
  boot().catch((err) => { techPill.textContent = "Wasm error: " + String(err); });
})();
