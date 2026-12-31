(() => {
  "use strict";

  const W = 512, H = 384, PIX = W * H, META_U32 = 6, START_ALIVE = 12000;
  const PALETTES = [
    "linear-gradient(135deg, #F59E0B 50%, #2B1F11 50%)",
    "linear-gradient(135deg, #F6F0E4 50%, #292524 50%)",
    "linear-gradient(135deg, #D97706 50%, #0E172A 50%)",
  ];
  const PUZZLES = [
    { id: 0, glyph: "∞", tip: "Sandbox" },
    { id: 1, glyph: "1", tip: "01 · Labyrinth" },
    { id: 2, glyph: "2", tip: "02 · Salt Plug" },
    { id: 3, glyph: "3", tip: "03 · Twin Fork" },
    { id: 4, glyph: "4", tip: "04 · Gauntlet" },
    { id: 5, glyph: "5", tip: "05 · Spiral Vault" },
  ];

  const $ = (id) => document.getElementById(id);
  const canvas = $("c"), ctx = canvas.getContext("2d", { alpha: false });
  const cctx = $("cur").getContext("2d");
  const levelListEl = $("levelList"), techBadge = $("techBadge");
  const moldVal = $("moldVal"), bioFill = $("bioFill");
  const goalMeter = $("goalMeter"), pctText = $("pctText"), barFill = $("barFill");
  const victory = $("victory"), extinct = $("extinct");
  const bFeed = $("bFeed"), bSalt = $("bSalt"), bWall = $("bWall");
  const bPalette = $("bPalette"), palDot = $("palDot");
  const icoOn = $("icoOn"), icoOff = $("icoOff");
  const speedInput = $("speed"), speedVal = $("speedVal");

  let ex = null, mem = null, wasmBytes = 0;
  let maxAgents = 80000, palette = 0, puzzleIdx = 0, brush = 1;
  let simSpeed = 1.0, speedAccum = 0.0, levelSolved = false, extinctPlayed = false, lastMold = START_ALIVE;
  const solvedIds = new Set();
  let seed = ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 133742;
  let pAgents = 0, pTrail = 0, pScratch = 0, pScent = 0, pSalt = 0, pFood = 0, pPixels = 0, pMeta = 0;
  let nAgentsF32 = 0, nPixelsU8 = PIX * 4, imgData = null;
  let curX = -100, curY = -100, curInside = false, drawing = false, activeKind = 1;
  let rectDragging = false, rectX0 = 0, rectY0 = 0;
  let lastPointerType = "mouse";

  const fmt = (n) => (n >= 1000 ? `${(n / 1000).toFixed(0)}K` : String(n));
  const freshSeed = () => { seed = ((seed + Date.now() + Math.floor(Math.random() * 0xffff)) >>> 0) || 42; return seed; };

  function renderLevelList() {
    while (levelListEl.firstChild) levelListEl.removeChild(levelListEl.firstChild);
    PUZZLES.forEach((p, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = idx === puzzleIdx ? "lvl-item active" : "lvl-item";
      btn.title = p.tip;
      btn.setAttribute("aria-label", p.tip);
      const lbl = document.createElement("span");
      lbl.textContent = p.glyph;
      btn.appendChild(lbl);
      if (solvedIds.has(p.id)) {
        const chk = document.createElement("span");
        chk.className = "lvl-check";
        chk.textContent = "✓";
        btn.appendChild(chk);
      }
      btn.addEventListener("click", () => loadPuzzle(idx));
      levelListEl.appendChild(btn);
    });
  }

  function allocBuffers(count) {
    if (pAgents) ex.blood_free(pAgents, nAgentsF32 * 4);
    if (pTrail) ex.blood_free(pTrail, PIX * 4);
    if (pScratch) ex.blood_free(pScratch, PIX * 4);
    if (pScent) ex.blood_free(pScent, PIX * 4);
    if (pSalt) ex.blood_free(pSalt, PIX * 4);
    if (pFood) ex.blood_free(pFood, PIX);
    if (pPixels) ex.blood_free(pPixels, nPixelsU8);
    if (pMeta) ex.blood_free(pMeta, META_U32 * 4);
    maxAgents = count;
    nAgentsF32 = maxAgents * 4;
    pAgents = ex.blood_alloc(nAgentsF32 * 4, 16) >>> 0;
    pTrail = ex.blood_alloc(PIX * 4, 16) >>> 0;
    pScratch = ex.blood_alloc(PIX * 4, 16) >>> 0;
    pScent = ex.blood_alloc(PIX * 4, 16) >>> 0;
    pSalt = ex.blood_alloc(PIX * 4, 16) >>> 0;
    pFood = ex.blood_alloc(PIX, 16) >>> 0;
    pPixels = ex.blood_alloc(nPixelsU8, 16) >>> 0;
    pMeta = ex.blood_alloc(META_U32 * 4, 16) >>> 0;
    loadPuzzle(puzzleIdx);
  }

  const wallRect = (x0, y0, x1, y1) => ex.add_wall_rect(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, x0 | 0, y0 | 0, x1 | 0, y1 | 0);
  function paintKind(x, y, r, kind) {
    if (kind === 1) ex.add_food(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, x | 0, y | 0, r | 0);
    else if (kind === 3) ex.add_salt(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, x | 0, y | 0, r | 0);
    else ex.add_wall(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, x | 0, y | 0, r | 0);
  }

  function loadPuzzle(idx) {
    puzzleIdx = idx % PUZZLES.length;
    const p = PUZZLES[puzzleIdx];
    levelSolved = false;
    extinctPlayed = false;
    victory.classList.remove("show");
    extinct.classList.remove("show");
    if (p.id === 0) goalMeter.classList.add("hidden");
    else {
      goalMeter.classList.remove("hidden");
      barFill.style.width = "0%";
      pctText.textContent = "0%";
    }
    renderLevelList();

    const startAlive = Math.min(START_ALIVE, maxAgents);
    lastMold = startAlive;
    let nx = 256, ny = 192, nr = 0;
    if (p.id === 1) { nx = 64; ny = 68; nr = 14; }
    else if (p.id === 2 || p.id === 3) { nx = 66; ny = 192; nr = 14; }
    else if (p.id === 4) { nx = 256; ny = 336; nr = 14; }
    else if (p.id === 5) { nx = 54; ny = 334; nr = 14; }
    ex.reset_sim(pAgents, nAgentsF32, pTrail, PIX, pScent, PIX, pSalt, PIX, pFood, PIX, pMeta, META_U32, W, H, startAlive, freshSeed(), nx, ny, nr);
    ex.load_puzzle_layout(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, p.id);
  }

  function setBrush(k) {
    brush = k;
    bFeed.className = k === 1 ? "gbtn btn-feed active" : "gbtn btn-feed";
    bSalt.className = k === 3 ? "gbtn btn-salt active" : "gbtn btn-salt";
    bWall.className = k === 2 ? "gbtn btn-wall active" : "gbtn btn-wall";
  }

  function pos(ev) {
    const r = canvas.getBoundingClientRect();
    const x = Math.round(((ev.clientX - r.left) / r.width) * W);
    const y = Math.round(((ev.clientY - r.top) / r.height) * H);
    return [Math.max(0, Math.min(W - 1, x)), Math.max(0, Math.min(H - 1, y))];
  }
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerenter", () => { curInside = true; });
  canvas.addEventListener("pointerleave", () => { curInside = false; cctx.clearRect(0, 0, W, H); });
  canvas.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary) return;
    if (window.PhysarumSfx) window.PhysarumSfx.unlock();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    lastPointerType = e.pointerType || "mouse";
    drawing = true;
    activeKind = e.button === 2 ? 3 : brush;
    [curX, curY] = pos(e);
    if (activeKind === 2) { rectDragging = true; rectX0 = curX; rectY0 = curY; }
    else {
      paintKind(curX, curY, 5, activeKind);
      if (window.PhysarumSfx) { if (activeKind === 1) window.PhysarumSfx.playFeed(); else if (activeKind === 3) window.PhysarumSfx.playSalt(); }
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    lastPointerType = e.pointerType || lastPointerType;
    curInside = true;
    [curX, curY] = pos(e);
    if (drawing && !rectDragging) {
      paintKind(curX, curY, 5, activeKind);
      if (window.PhysarumSfx) { if (activeKind === 1) window.PhysarumSfx.playFeed(); else if (activeKind === 3) window.PhysarumSfx.playSalt(); }
    }
  });
  function finishPointer() {
    if (rectDragging) {
      const x0 = Math.min(rectX0, curX), y0 = Math.min(rectY0, curY);
      wallRect(x0, y0, Math.max(x0 + 5, Math.max(rectX0, curX)), Math.max(y0 + 5, Math.max(rectY0, curY)));
      if (window.PhysarumSfx) window.PhysarumSfx.playWall();
      rectDragging = false;
    }
    drawing = false;
    if (lastPointerType === "touch") {
      curInside = false;
      cctx.clearRect(0, 0, W, H);
    }
  }
  window.addEventListener("pointerup", finishPointer);
  window.addEventListener("pointercancel", finishPointer);

  bFeed.addEventListener("click", () => setBrush(1));
  bSalt.addEventListener("click", () => setBrush(3));
  bWall.addEventListener("click", () => setBrush(2));
  bPalette.addEventListener("click", () => {
    palette = (palette + 1) % PALETTES.length;
    palDot.style.background = PALETTES[palette];
  });
  $("bMute").addEventListener("click", () => {
    if (!window.PhysarumSfx) return;
    const isMuted = window.PhysarumSfx.toggleMute();
    icoOn.classList.toggle("hidden", isMuted);
    icoOff.classList.toggle("hidden", !isMuted);
  });
  $("bReset").addEventListener("click", () => loadPuzzle(puzzleIdx));
  $("vReplay").addEventListener("click", () => loadPuzzle(puzzleIdx));
  $("vNext").addEventListener("click", () => loadPuzzle(puzzleIdx + 1));
  $("eRetry").addEventListener("click", () => loadPuzzle(puzzleIdx));
  speedInput.addEventListener("input", () => {
    simSpeed = Math.max(0.10, Math.min(1.0, parseFloat(speedInput.value) || 1.0));
    speedVal.textContent = simSpeed >= 1.0 ? "1.0×" : `${simSpeed.toFixed(2)}×`;
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "1") setBrush(1);
    else if (e.key === "2") setBrush(3);
    else if (e.key === "3") setBrush(2);
    else if (e.key === "r" || e.key === "R") loadPuzzle(puzzleIdx);
    else if (e.key === "n" || e.key === "N") loadPuzzle(puzzleIdx + 1);
  });

  let lastAt = performance.now();
  function frame(now) {
    if (ex) {
      speedAccum += simSpeed;
      let steps = Math.floor(speedAccum);
      if (steps > 1) steps = 1;
      speedAccum -= steps;
      if (steps > 0) {
        seed = (seed + 1) >>> 0;
        ex.physarum_step(pAgents, nAgentsF32, pTrail, PIX, pScratch, PIX, pScent, PIX, pSalt, PIX, pFood, PIX, pPixels, nPixelsU8, pMeta, META_U32, W, H, palette >>> 0, seed);
      }
      if (steps > 0 || !imgData) {
        if (!imgData) imgData = ctx.createImageData(W, H);
        imgData.data.set(new Uint8ClampedArray(mem.buffer, pPixels, nPixelsU8));
        ctx.putImageData(imgData, 0, 0);
      }
      if (window.PhysarumCursors) window.PhysarumCursors.draw(cctx, W, H, { inside: curInside, x: curX, y: curY, kind: drawing ? activeKind : brush, drawing, rectDragging, rectX0, rectY0, now });
    }
    if (now - lastAt >= 350) {
      lastAt = now;
      const alive = ex.living_agents(pMeta, META_U32) >>> 0;
      moldVal.textContent = fmt(alive);
      moldVal.style.color = alive > lastMold ? "#4ADE80" : (alive < lastMold ? "#EF4444" : "#F7EFE0");
      bioFill.style.width = `${Math.min(100, (alive / maxAgents) * 100).toFixed(1)}%`;
      lastMold = alive;
      if (alive === 0 && !levelSolved) {
        extinct.classList.add("show");
        if (!extinctPlayed && window.PhysarumSfx) { extinctPlayed = true; window.PhysarumSfx.playExtinct(); }
      }
      const pid = PUZZLES[puzzleIdx].id;
      if (pid > 0 && !levelSolved) {
        const pct = ex.puzzle_progress(pTrail, PIX, pFood, PIX, W, H, pid) >>> 0;
        const solved = (ex.puzzle_solved(pTrail, PIX, pFood, PIX, pMeta, META_U32, W, H, pid) >>> 0) === 1;
        barFill.style.width = `${pct}%`;
        pctText.textContent = `${pct}%`;
        if (solved) {
          levelSolved = true;
          solvedIds.add(pid);
          renderLevelList();
          victory.classList.add("show");
          if (window.PhysarumSfx) window.PhysarumSfx.playWin();
        }
      }
    }
    requestAnimationFrame(frame);
  }

  async function boot() {
    const bytes = await (await fetch("physarum.wasm")).arrayBuffer();
    wasmBytes = bytes.byteLength;
    const mod = await WebAssembly.compile(bytes);
    const inst = await WebAssembly.instantiate(mod, {});
    ex = inst.exports;
    mem = ex.memory;
    if (typeof ex.__wasm_call_ctors === "function") ex.__wasm_call_ctors();
    maxAgents = typeof ex.max_agents === "function" ? (ex.max_agents() >>> 0) : 80000;
    techBadge.textContent = `${Math.round(wasmBytes / 1024)}KB`;
    allocBuffers(maxAgents);
    requestAnimationFrame(frame);
  }
  boot().catch((err) => { techBadge.textContent = "ERR"; console.error(err); });
})();
