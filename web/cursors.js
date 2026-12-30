(() => {
  "use strict";

  function drawDropper(cctx, x, y, active, now) {
    // Radius ring
    cctx.strokeStyle = "#4ADE80";
    cctx.fillStyle = "rgba(34, 197, 94, 0.16)";
    cctx.lineWidth = 1.6;
    cctx.beginPath();
    cctx.arc(x, y, 9, 0, Math.PI * 2);
    cctx.fill();
    cctx.stroke();

    // Stylized pipette / nutrient dropper tilted toward (x, y)
    cctx.save();
    cctx.translate(x, y);
    const tilt = active ? 0.55 + Math.sin(now * 0.025) * 0.08 : 0.72;
    cctx.rotate(-tilt);
    // Glowing emerald drop when active
    if (active) {
      const dy = (now * 0.05) % 8;
      cctx.fillStyle = "#4ADE80";
      cctx.beginPath();
      cctx.arc(0, -1 + dy * 0.45, 2.3, 0, Math.PI * 2);
      cctx.fill();
    }
    // Glass barrel
    cctx.fillStyle = "rgba(247, 239, 224, 0.9)";
    cctx.strokeStyle = "#12100E";
    cctx.lineWidth = 1.2;
    cctx.beginPath();
    cctx.moveTo(0, -2);
    cctx.lineTo(-3.5, -10);
    cctx.lineTo(-3.5, -20);
    cctx.lineTo(3.5, -20);
    cctx.lineTo(3.5, -10);
    cctx.closePath();
    cctx.fill();
    cctx.stroke();
    // Green nutrient liquid inside barrel
    cctx.fillStyle = "#22C55E";
    cctx.fillRect(-2.4, -14, 4.8, 5);
    // Rubber bulb
    cctx.fillStyle = "#166534";
    cctx.beginPath();
    cctx.roundRect(-4.5, -26, 9, 7, 3);
    cctx.fill();
    cctx.stroke();
    cctx.restore();
  }

  function drawSaltShaker(cctx, x, y, active, now) {
    // Crimson hazard ring
    cctx.strokeStyle = "#EF4444";
    cctx.fillStyle = "rgba(239, 68, 68, 0.16)";
    cctx.lineWidth = 1.6;
    cctx.beginPath();
    cctx.arc(x, y, 9, 0, Math.PI * 2);
    cctx.fill();
    cctx.stroke();

    // Falling salt grains while sprinkling
    if (active) {
      cctx.fillStyle = "#FCA5A5";
      for (let i = 0; i < 5; i++) {
        const phase = ((now * 0.045 + i * 2.1) % 9);
        const gx = x + Math.sin(i * 4.3 + now * 0.02) * 5;
        const gy = y - 6 + phase * 1.1;
        cctx.fillRect(gx, gy, 1.8, 1.8);
      }
    }

    // Playful shaking salt shaker
    cctx.save();
    cctx.translate(x, y - 2);
    const wobble = active ? Math.sin(now * 0.06) * 0.32 : 0.0;
    cctx.rotate(2.45 + wobble);
    // Glass body
    cctx.fillStyle = "rgba(248, 250, 252, 0.92)";
    cctx.strokeStyle = "#12100E";
    cctx.lineWidth = 1.2;
    cctx.beginPath();
    cctx.roundRect(-6, -18, 12, 14, 2);
    cctx.fill();
    cctx.stroke();
    // Red salt level band
    cctx.fillStyle = "#EF4444";
    cctx.fillRect(-5, -17, 10, 6);
    // Perforated metal cap
    cctx.fillStyle = "#CBD5E1";
    cctx.beginPath();
    cctx.roundRect(-5.5, -4, 11, 4.5, 1.5);
    cctx.fill();
    cctx.stroke();
    cctx.fillStyle = "#12100E";
    cctx.fillRect(-3, -2.5, 1.3, 1.3);
    cctx.fillRect(-0.6, -2.5, 1.3, 1.3);
    cctx.fillRect(1.8, -2.5, 1.3, 1.3);
    cctx.restore();
  }

  function drawTrowel(cctx, x, y) {
    cctx.save();
    cctx.translate(x, y);
    cctx.rotate(-0.45);
    // Blade
    cctx.fillStyle = "#CBD5E1";
    cctx.strokeStyle = "#12100E";
    cctx.lineWidth = 1.2;
    cctx.beginPath();
    cctx.moveTo(0, 0);
    cctx.lineTo(-6, -12);
    cctx.lineTo(6, -12);
    cctx.closePath();
    cctx.fill();
    cctx.stroke();
    // Neck + handle
    cctx.fillStyle = "#94A3B8";
    cctx.fillRect(-1.5, -15, 3, 4);
    cctx.fillStyle = "#B45309";
    cctx.beginPath();
    cctx.roundRect(-3, -25, 6, 10, 2);
    cctx.fill();
    cctx.stroke();
    cctx.restore();
  }

  window.PhysarumCursors = {
    draw(cctx, W, H, opts) {
      cctx.clearRect(0, 0, W, H);
      if (!opts.inside) return;
      if (opts.rectDragging) {
        const rx = Math.min(opts.rectX0, opts.x);
        const ry = Math.min(opts.rectY0, opts.y);
        const rw = Math.max(6, Math.abs(opts.x - opts.rectX0));
        const rh = Math.max(6, Math.abs(opts.y - opts.rectY0));
        cctx.save();
        cctx.fillStyle = "rgba(203, 213, 225, 0.34)";
        cctx.strokeStyle = "#CBD5E1";
        cctx.lineWidth = 2;
        cctx.setLineDash([5, 4]);
        cctx.fillRect(rx, ry, rw, rh);
        cctx.strokeRect(rx, ry, rw, rh);
        cctx.restore();
      }
      if (opts.kind === 1) drawDropper(cctx, opts.x, opts.y, opts.drawing, opts.now);
      else if (opts.kind === 3) drawSaltShaker(cctx, opts.x, opts.y, opts.drawing, opts.now);
      else drawTrowel(cctx, opts.x, opts.y);
    },
  };
})();
