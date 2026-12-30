(() => {
  "use strict";

  const W = 512, H = 384, PIX = W * H;
  const PUZZLES = [
    { id: 0, label: "Sandbox", badge: "SANDBOX", goal: "Sandbox: Morocco Caravan — paint delicate Feed blobs, granular Salt, or drag Stone walls." },
    { id: 1, label: "01 · The Labyrinth", badge: "01 · THE LABYRINTH", goal: "Navigate the 5-wall Nakagaki maze with 2 dead-end traps to reach the bottom-right sanctuary." },
    { id: 2, label: "02 · Salt Bottleneck", badge: "02 · SALT BOTTLENECK", goal: "Bypass the lethal Salt plug via the stealth upper corridor (or grow biomass to breach it)." },
    { id: 3, label: "03 · Twin Fork", badge: "03 · TWIN FORK", goal: "Split living veins around the central island, baffles & Salt guard to feed BOTH sanctuaries." },
    { id: 4, label: "04 · Toxic Gauntlet", badge: "04 · TOXIC GAUNTLET", goal: "Reach all 3 chambered sanctuaries behind staggered stone baffles & Salt pools." },
    { id: 5, label: "05 · Spiral Vault", badge: "05 · SPIRAL VAULT", goal: "Thread the coiling stone spiral — or risk the Salt shortcut — to feed the hidden central oasis." },
  ];

  const canvas = document.getElementById("c");
  const ctx = canvas.getContext("2d", { alpha: false });
  const curCanvas = document.getElementById("cur");
  const cctx = curCanvas.getContext("2d");
  const lvlBadge = document.getElementById("lvlBadge");
  const levelListEl = document.getElementById("levelList");
  const moldVal = document.getElementById("moldVal");
  const eatenVal = document.getElementById("eatenVal");
  const techPill = document.getElementById("techPill");
  const goalText = document.getElementById("goalText");
  const pctText = document.getElementById("pctText");
  const barFill = document.getElementById("barFill");
  const victory = document.getElementById("victory");
  const extinct = document.getElementById("extinct");
  const bFeed = document.getElementById("bFeed");
  const bSalt = document.getElementById("bSalt");
  const bWall = document.getElementById("bWall");
  const bMute = document.getElementById("bMute");
  const bReset = document.getElementById("bReset");
  const vReplay = document.getElementById("vReplay");
  const vNext = document.getElementById("vNext");
  const eRetry = document.getElementById("eRetry");
  const paletteSel = document.getElementById("palette");
  const agentsSel = document.getElementById("agents");
  const speedInput = document.getElementById("speed");
  const speedVal = document.getElementById("speedVal");

  let ex = null, mem = null, wasmBytes = 0, importCount = 0;
  let agentCount = 50000, palette = 0, puzzleIdx = 0, brush = 1;
  let simSpeed = 1.0, speedAccum = 0.0;
  let levelSolved = false, extinctPlayed = false, lastMold = 0;
  const solvedIds = new Set();
  let seed = ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 133742;
  let pAgents = 0, pTrail = 0, pScratch = 0, pScent = 0, pSalt = 0, pFood = 0, pPixels = 0, pMeta = 0;
  let nAgentsF32 = 0, nPixelsU8 = PIX * 4, imgData = null;

  let curX = -100, curY = -100, curInside = false, drawing = false, activeKind = 1;
  let rectDragging = false, rectX0 = 0, rectY0 = 0;

  function freshSeed() {
    seed = ((seed + Date.now() + Math.floor(Math.random() * 0xffff)) >>> 0) || 42;
    return seed;
  }

  function renderLevelList() {
    while (levelListEl.firstChild) levelListEl.removeChild(levelListEl.firstChild);
    PUZZLES.forEach((p, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = idx === puzzleIdx ? "lvl-item active" : "lvl-item";
      const lbl = document.createElement("span");
      lbl.textContent = p.label;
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

  const META_U32 = 6;
  function allocBuffers(count) {
    if (pAgents) ex.blood_free(pAgents, nAgentsF32 * 4);
    if (pTrail) ex.blood_free(pTrail, PIX * 4);
    if (pScratch) ex.blood_free(pScratch, PIX * 4);
    if (pScent) ex.blood_free(pScent, PIX * 4);
    if (pSalt) ex.blood_free(pSalt, PIX * 4);
    if (pFood) ex.blood_free(pFood, PIX);
    if (pPixels) ex.blood_free(pPixels, nPixelsU8);
    if (pMeta) ex.blood_free(pMeta, META_U32 * 4);
    agentCount = count;
    nAgentsF32 = agentCount * 4;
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

  function wallRect(x0, y0, x1, y1) {
    ex.add_wall_rect(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, x0 | 0, y0 | 0, x1 | 0, y1 | 0);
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
    levelSolved = false;
    extinctPlayed = false;
    victory.classList.remove("show");
    extinct.classList.remove("show");
    lvlBadge.textContent = p.badge;
    goalText.textContent = p.goal;
    barFill.style.width = p.id === 0 ? "100%" : "0%";
    pctText.textContent = p.id === 0 ? "FREE PLAY" : "0%";
    renderLevelList();

    const startAlive = p.id === 0 ? Math.min(20000, agentCount) : Math.min(12000, agentCount);
    lastMold = startAlive;
    let nx = 256, ny = 192, nr = 0;
    if (p.id === 1) { nx = 64; ny = 68; nr = 14; }
    else if (p.id === 2) { nx = 66; ny = 192; nr = 14; }
    else if (p.id === 3) { nx = 66; ny = 192; nr = 14; }
    else if (p.id === 4) { nx = 256; ny = 336; nr = 14; }
    else if (p.id === 5) { nx = 54; ny = 334; nr = 14; }
    ex.reset_sim(pAgents, nAgentsF32, pTrail, PIX, pScent, PIX, pSalt, PIX, pFood, PIX, pMeta, META_U32, W, H, startAlive, freshSeed(), nx, ny, nr);

    if (p.id === 0) {
      for (const [x, y, r] of [[235, 62, 6], [192, 146, 6], [152, 190, 7], [305, 148, 6], [182, 272, 7], [118, 326, 5], [412, 122, 5]]) paintKind(x, y, r, 1);
    } else if (p.id === 1) {
      // 01 · The Labyrinth: 5-wall multi-turn Nakagaki maze with 2 dead-end traps
      wallRect(122, 0, 138, 286);
      wallRect(208, 96, 224, 383);
      wallRect(298, 0, 314, 290);
      wallRect(386, 92, 402, 383);
      wallRect(138, 132, 186, 146); // dead-end trap #1
      wallRect(314, 228, 366, 242); // dead-end trap #2
      paintKind(446, 318, 9, 1);
    } else if (p.id === 2) {
      // 02 · Salt Bottleneck: double-wall choke w/ lethal Salt plug vs winding stealth corridor
      wallRect(204, 108, 222, 156);
      wallRect(204, 228, 222, 383);
      wallRect(284, 0, 302, 162);
      wallRect(284, 226, 302, 290);
      linePaint(213, 160, 213, 224, 11, 3);
      paintKind(252, 92, 8, 3);
      paintKind(444, 192, 9, 1);
    } else if (p.id === 3) {
      // 03 · Twin Fork: central island + staggered baffles + Salt guard -> 2 sanctuaries
      wallRect(216, 144, 336, 240);
      wallRect(156, 62, 172, 134);
      wallRect(156, 250, 172, 322);
      paintKind(188, 192, 12, 3);
      paintKind(444, 92, 9, 1);
      paintKind(444, 292, 9, 1);
    } else if (p.id === 4) {
      // 04 · Toxic Gauntlet: 3 chambered sanctuaries behind staggered baffles & Salt pools
      wallRect(128, 132, 220, 150);
      wallRect(292, 132, 384, 150);
      wallRect(172, 224, 188, 286);
      wallRect(324, 224, 340, 286);
      paintKind(256, 192, 18, 3);
      paintKind(124, 246, 14, 3);
      paintKind(388, 246, 14, 3);
      paintKind(88, 72, 9, 1);
      paintKind(256, 68, 9, 1);
      paintKind(424, 72, 9, 1);
    } else if (p.id === 5) {
      // 05 · Spiral Vault: coiling stone spiral with a thin Salt shortcut into the hidden center oasis
      wallRect(96, 52, 434, 68);
      wallRect(418, 52, 434, 326);
      wallRect(142, 310, 434, 326);
      wallRect(142, 114, 158, 326);
      wallRect(142, 114, 366, 130);
      wallRect(350, 114, 366, 254);
      wallRect(204, 238, 366, 254);
      paintKind(150, 192, 9, 3); // risky Salt breach shortcut
      paintKind(256, 192, 9, 1);
    }
  }

  function setBrush(k) {
    brush = k;
    bFeed.className = k === 1 ? "btn-feed active" : "btn-feed";
    bSalt.className = k === 3 ? "btn-salt active" : "btn-salt";
    bWall.className = k === 2 ? "btn-wall active" : "btn-wall";
  }

  function drawCursor(now) {
    if (window.PhysarumCursors) {
      window.PhysarumCursors.draw(cctx, W, H, {
        inside: curInside,
        x: curX,
        y: curY,
        kind: drawing ? activeKind : brush,
        drawing,
        rectDragging,
        rectX0,
        rectY0,
        now,
      });
    }
  }

  function pos(ev) {
    const r = canvas.getBoundingClientRect();
    return [Math.round(((ev.clientX - r.left) / r.width) * W), Math.round(((ev.clientY - r.top) / r.height) * H)];
  }
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerenter", () => { curInside = true; });
  canvas.addEventListener("pointerleave", () => { curInside = false; cctx.clearRect(0, 0, W, H); });
  canvas.addEventListener("pointerdown", (e) => {
    if (window.PhysarumSfx) window.PhysarumSfx.unlock();
    drawing = true;
    activeKind = e.button === 2 ? 3 : brush;
    [curX, curY] = pos(e);
    if (activeKind === 2) {
      rectDragging = true;
      rectX0 = curX;
      rectY0 = curY;
    } else {
      paintKind(curX, curY, 5, activeKind);
      if (window.PhysarumSfx) {
        if (activeKind === 1) window.PhysarumSfx.playFeed();
        else if (activeKind === 3) window.PhysarumSfx.playSalt();
      }
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    curInside = true;
    [curX, curY] = pos(e);
    if (drawing && !rectDragging) {
      paintKind(curX, curY, 5, activeKind);
      if (window.PhysarumSfx) {
        if (activeKind === 1) window.PhysarumSfx.playFeed();
        else if (activeKind === 3) window.PhysarumSfx.playSalt();
      }
    }
  });
  window.addEventListener("pointerup", () => {
    if (rectDragging) {
      const x0 = Math.min(rectX0, curX), y0 = Math.min(rectY0, curY);
      const x1 = Math.max(x0 + 5, Math.max(rectX0, curX));
      const y1 = Math.max(y0 + 5, Math.max(rectY0, curY));
      ex.add_wall_rect(pFood, PIX, pTrail, PIX, pSalt, PIX, W, H, x0 | 0, y0 | 0, x1 | 0, y1 | 0);
      if (window.PhysarumSfx) window.PhysarumSfx.playWall();
      rectDragging = false;
    }
    drawing = false;
  });

  bFeed.addEventListener("click", () => setBrush(1));
  bSalt.addEventListener("click", () => setBrush(3));
  bWall.addEventListener("click", () => setBrush(2));
  bMute.addEventListener("click", () => {
    if (!window.PhysarumSfx) return;
    const isMuted = window.PhysarumSfx.toggleMute();
    bMute.textContent = isMuted ? "SFX OFF" : "SFX ON";
  });
  bReset.addEventListener("click", () => loadPuzzle(puzzleIdx));
  vReplay.addEventListener("click", () => loadPuzzle(puzzleIdx));
  vNext.addEventListener("click", () => loadPuzzle(puzzleIdx + 1));
  eRetry.addEventListener("click", () => loadPuzzle(puzzleIdx));
  paletteSel.addEventListener("change", () => { palette = parseInt(paletteSel.value, 10) || 0; });
  agentsSel.addEventListener("change", () => allocBuffers(parseInt(agentsSel.value, 10) || 50000));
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

  let frames = 0, lastAt = performance.now();
  function frame(now) {
    if (ex) {
      speedAccum += simSpeed;
      let steps = Math.floor(speedAccum);
      if (steps > 1) steps = 1;
      speedAccum -= steps;
      for (let i = 0; i < steps; i++) {
        seed = (seed + 1) >>> 0;
        ex.physarum_step(pAgents, nAgentsF32, pTrail, PIX, pScratch, PIX, pScent, PIX, pSalt, PIX, pFood, PIX, pPixels, nPixelsU8, pMeta, META_U32, W, H, palette >>> 0, seed);
      }
      if (steps > 0 || !imgData) {
        if (!imgData) imgData = ctx.createImageData(W, H);
        imgData.data.set(new Uint8ClampedArray(mem.buffer, pPixels, nPixelsU8));
        ctx.putImageData(imgData, 0, 0);
      }
      drawCursor(now);
    }
    frames++;
    if (now - lastAt >= 400) {
      const fps = Math.round((frames * 1000) / (now - lastAt));
      frames = 0; lastAt = now;
      techPill.textContent = `${fps} FPS · ${(wasmBytes / 1024).toFixed(1)} KB · ${importCount} imp`;
      const alive = ex.living_agents(pMeta, META_U32) >>> 0;
      const eaten = ex.food_eaten(pMeta, META_U32) >>> 0;
      moldVal.textContent = alive >= 1000 ? `${(alive / 1000).toFixed(1)}K` : String(alive);
      moldVal.style.color = alive > lastMold ? "#4ADE80" : (alive < lastMold ? "#EF4444" : "#F7EFE0");
      lastMold = alive;
      eatenVal.textContent = eaten >= 1000 ? `${(eaten / 1000).toFixed(1)}K` : String(eaten);
      if (alive === 0 && !levelSolved) {
        extinct.classList.add("show");
        if (!extinctPlayed && window.PhysarumSfx) {
          extinctPlayed = true;
          window.PhysarumSfx.playExtinct();
        }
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
