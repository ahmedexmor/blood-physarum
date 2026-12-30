(() => {
  "use strict";

  let ctx = null;
  let muted = false;
  let lastFeedAt = 0;
  let lastSaltAt = 0;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function makeNoiseBuffer(ac, durSec) {
    const len = Math.max(1, Math.floor(ac.sampleRate * durSec));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function playFeed() {
    const nowMs = performance.now();
    if (nowMs - lastFeedAt < 95) return;
    lastFeedAt = nowMs;
    const ac = ensureCtx();
    if (!ac) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    const base = 480 + Math.random() * 140;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, t + 0.075);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.08, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  function playSalt() {
    const nowMs = performance.now();
    if (nowMs - lastSaltAt < 85) return;
    lastSaltAt = nowMs;
    const ac = ensureCtx();
    if (!ac) return;
    const t = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = makeNoiseBuffer(ac, 0.07);
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(3400 + Math.random() * 900, t);
    bp.Q.setValueAtTime(2.6, t);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.09, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.068);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(ac.destination);
    src.start(t);
    src.stop(t + 0.072);
  }

  function playWall() {
    const ac = ensureCtx();
    if (!ac) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.14);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  function playWin() {
    const ac = ensureCtx();
    if (!ac) return;
    const notes = [523.25, 659.25, 783.99];
    const t0 = ac.currentTime;
    notes.forEach((freq, i) => {
      const t = t0 + i * 0.1;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  function playExtinct() {
    const ac = ensureCtx();
    if (!ac) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(92, t + 0.45);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  window.PhysarumSfx = {
    unlock: ensureCtx,
    playFeed,
    playSalt,
    playWall,
    playWin,
    playExtinct,
    isMuted: () => muted,
    toggleMute: () => {
      muted = !muted;
      return muted;
    },
  };
})();
