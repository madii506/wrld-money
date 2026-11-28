// The background: the world's currency symbols falling in columns, a bright head and a fading tail,
// characters re-rolling as they fall. ~24 fps, paused when the tab is hidden, off for reduced motion.
(() => {
  const cv = document.getElementById('rain'); if (!cv || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const g = cv.getContext('2d'); const SYM = '$€¥£₺₦₹₩฿₱₫₴₪₡₲₵₸₼₾₽R$FrKčzłkrLeRpRMS/Bs.'.split('').filter(c => c.trim());
  let W, H, d, cols = [], fs = 15, last = 0, hidden = false;
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; });
  const pick = () => SYM[Math.floor(Math.random() * SYM.length)];
  function size() {
    d = Math.min(1.5, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    fs = W < 700 ? 13 : 15; const n = Math.ceil(W / (fs * 1.9));
    cols = Array.from({ length: n }, (_, i) => ({ x: i * fs * 1.9 + fs, y: Math.random() * -H, v: 40 + Math.random() * 90, len: 6 + Math.floor(Math.random() * 14), ch: Array.from({ length: 22 }, pick), on: Math.random() < .55 }));
  }
  size(); addEventListener('resize', size);
  function frame(now) {
    requestAnimationFrame(frame); if (hidden || now - last < 42) return; const dt = Math.min(.1, (now - last) / 1000); last = now;
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.font = `500 ${fs}px JB, monospace`; g.textAlign = 'center';
    const fade = Math.max(0, 1 - scrollY / (H * 1.6)) * .75 + .25;   // strongest behind the hero, quieter further down
    for (const c of cols) {
      if (!c.on) { if (Math.random() < .004) { c.on = true; c.y = -c.len * fs; } continue; }
      c.y += c.v * dt; if (Math.random() < .25) c.ch[Math.floor(Math.random() * c.ch.length)] = pick();
      for (let k = 0; k < c.len; k++) { const y = c.y - k * fs * 1.15; if (y < -fs || y > H + fs) continue;
        const a = (k === 0 ? .34 : .16 * (1 - k / c.len)) * fade; g.fillStyle = k === 0 ? `rgba(242,241,236,${a})` : `rgba(169,191,174,${a})`; g.fillText(c.ch[k % c.ch.length], c.x, y); }
      if (c.y - c.len * fs > H) { c.on = Math.random() < .7; c.y = -Math.random() * H * .5; c.v = 40 + Math.random() * 90; c.len = 6 + Math.floor(Math.random() * 14); }
    }
  }
  requestAnimationFrame(frame);
})();
