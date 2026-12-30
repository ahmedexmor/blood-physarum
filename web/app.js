(() => {
  "use strict";

  const W = 512;
  const H = 384;
  const PIX = W * H;

  const canvas = document.getElementById("c");
  const ctx = canvas.getContext("2d", { alpha: false });
  const hud = document.getElementById("hud");
  const paletteSel = document.getElementById("palette");
  const agentsSel = document.getElementById("agents");
  const brushFoodBtn = document.getElementById("brushFood");
  const brushWallBtn = document.getElementById("brushWall");
  const brushEraseBtn = document.getElementById("brushErase");
  const btnReset = document.getElementById("btnReset");
  const btnPause = document.getElementById("btnPause");
  const presetBtns = Array.from(document.querySelectorAll("button[data-preset]"));

  let ex = null;
  let mem = null;
  let wasmBytes = 0;
  let importCount = 0;

  let agentCount = 50000;
  let palette = 0;
  let preset = "morocco";
  let brush = 1; // 1 = food, 2 = wall, 0 = erase
  let paused = false;
  let seed = 133742;

  let pAgents = 0, pTrail = 0, pScratch = 0, pFood = 0, pPixels = 0;
  let nAgentsF32 = 0, nPixelsU8 = PIX * 4;
  let imgData = null;

  function allocBuffers(count) {
    if (pAgents) ex.blood_free(pAgents, nAgentsF32 * 4);
    if (pTrail) ex.blood_free(pTrail, PIX * 4);
    if (pScratch) ex.blood_free(pScratch, PIX * 4);
    if (pFood) ex.blood_free(pFood, PIX);
    if (pPixels) ex.blood_free(pPixels, nPixelsU8);

    agentCount = count;
    nAgentsF32 = agentCount * 4;
    pAgents = ex.blood_alloc(nAgentsF32 * 4, 16) >>> 0;
    pTrail = ex.blood_alloc(PIX * 4, 16) >>> 0;
    pScratch = ex.blood_alloc(PIX * 4, 16) >>> 0;
    pFood = ex.blood_alloc(PIX, 16) >>> 0;
    pPixels = ex.blood_alloc(nPixelsU8, 16) >>> 0;
    if (!pAgents || !pTrail || !pScratch || !pFood || !pPixels) {
      throw new Error("blood_alloc failed");
    }
    ex.physarum_init(pAgents, nAgentsF32, pTrail, PIX, pFood, PIX, W, H, seed >>> 0);
    applyPreset(preset);
  }

  function paint(cx, cy, r, kind) {
    ex.physarum_paint(pFood, PIX, pTrail, PIX, W, H, cx | 0, cy | 0, r | 0, kind & 255);
  }

  function applyPreset(name) {
    preset = name;
    for (const b of presetBtns) {
      b.classList.toggle("active", b.dataset.preset === name);
    }
    if (name === "morocco") {
      // Tangier, Rabat, Casablanca, Fes, Marrakech, Agadir, Oujda
      const pts = [
        [235, 62, 10],  // Tangier
        [192, 146, 11], // Rabat
        [152, 190, 13], // Casablanca
        [305, 148, 11], // Fes
        [182, 272, 12], // Marrakech
        [118, 326, 9],  // Agadir
        [412, 122, 9],  // Oujda
        [262, 214, 7],  // Beni Mellal
      ];
      for (const [x, y, r] of pts) paint(x, y, r, 1);
    } else if (name === "tokyo") {
      const pts = [
        [256, 192, 14], // Central hub
        [196, 118, 8], [312, 122, 8], [358, 196, 9],
        [314, 268, 8], [220, 290, 9], [148, 224, 8],
        [136, 138, 7], [256, 78, 7], [408, 142, 7],
        [406, 266, 7], [108, 304, 7],
      ];
      for (const [x, y, r] of pts) paint(x, y, r, 1);
    } else if (name === "ring") {
      const n = 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        paint(Math.round(W * 0.5 + Math.cos(a) * 145), Math.round(H * 0.5 + Math.sin(a) * 125), 9, 1);
      }
      paint(W >> 1, H >> 1, 10, 1);
    }
  }

  function resetSim() {
    seed = (seed + 7919) >>> 0;
    ex.physarum_init(pAgents, nAgentsF32, pTrail, PIX, pFood, PIX, W, H, seed);
    applyPreset(preset);
  }

  function setBrush(k) {
    brush = k;
    brushFoodBtn.classList.toggle("active", k === 1);
    brushWallBtn.classList.toggle("active", k === 2);
    brushEraseBtn.classList.toggle("active", k === 0);
  }

  let drawing = false;
  let activeKind = 1;
  function pointerPos(ev) {
    const rect = canvas.getBoundingClientRect();
    return [
      Math.round(((ev.clientX - rect.left) / rect.width) * W),
      Math.round(((ev.clientY - rect.top) / rect.height) * H),
    ];
  }
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    drawing = true;
    activeKind = e.button === 2 ? 2 : brush;
    const [x, y] = pointerPos(e);
    paint(x, y, activeKind === 2 ? 12 : 9, activeKind);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drawing) return;
    const [x, y] = pointerPos(e);
    paint(x, y, activeKind === 2 ? 12 : 8, activeKind);
  });
  window.addEventListener("pointerup", () => { drawing = false; });

  presetBtns.forEach((b) => {
    b.addEventListener("click", () => {
      preset = b.dataset.preset;
      resetSim();
    });
  });
  paletteSel.addEventListener("change", () => { palette = parseInt(paletteSel.value, 10) || 0; });
  agentsSel.addEventListener("change", () => { allocBuffers(parseInt(agentsSel.value, 10) || 50000); });
  brushFoodBtn.addEventListener("click", () => setBrush(1));
  brushWallBtn.addEventListener("click", () => setBrush(2));
  brushEraseBtn.addEventListener("click", () => setBrush(0));
  btnReset.addEventListener("click", resetSim);
  btnPause.addEventListener("click", () => {
    paused = !paused;
    btnPause.textContent = paused ? "Resume" : "Pause";
    btnPause.classList.toggle("active", paused);
  });

  let frames = 0;
  let lastFpsAt = performance.now();
  let fps = 0;

  function frame(now) {
    if (!paused && ex) {
      seed = (seed + 1) >>> 0;
      ex.physarum_step(pAgents, nAgentsF32, pTrail, PIX, pScratch, PIX, pFood, PIX, pPixels, nPixelsU8, W, H, palette >>> 0, seed);
      const view = new Uint8ClampedArray(mem.buffer, pPixels, nPixelsU8);
      if (!imgData) imgData = ctx.createImageData(W, H);
      imgData.data.set(view);
      ctx.putImageData(imgData, 0, 0);
    }
    frames++;
    if (now - lastFpsAt >= 500) {
      fps = Math.round((frames * 1000) / (now - lastFpsAt));
      frames = 0;
      lastFpsAt = now;
      hud.textContent = `${fps} FPS · ${(agentCount / 1000).toFixed(0)}K agents · ${(wasmBytes / 1024).toFixed(1)} KB .wasm · ${importCount} host imports`;
    }
    requestAnimationFrame(frame);
  }

  async function boot() {
    const resp = await fetch("physarum.wasm");
    const bytes = await resp.arrayBuffer();
    wasmBytes = bytes.byteLength;
    const mod = await WebAssembly.compile(bytes);
    importCount = WebAssembly.Module.imports(mod).length;
    const inst = await WebAssembly.instantiate(mod, {});
    ex = inst.exports;
    mem = ex.memory;
    if (typeof ex.__wasm_call_ctors === "function") ex.__wasm_call_ctors();
    allocBuffers(agentCount);
    hud.textContent = `Booted · ${(agentCount / 1000).toFixed(0)}K agents · ${(wasmBytes / 1024).toFixed(1)} KB .wasm · ${importCount} host imports`;
    requestAnimationFrame(frame);
  }

  boot().catch((err) => {
    hud.textContent = "Wasm load failed: " + String(err);
  });
})();
