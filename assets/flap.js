// Split-flap tiles, like a station departure board: each tile spins through characters and lands on its letter.
window.Flap = (() => {
  const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,$€¥£₺₦₹';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // make n tiles inside el (or reuse what's there)
  function tiles(el, n) {
    if (el.children.length !== n) el.innerHTML = Array.from({ length: n }, () => '<span class="ft"><b>&nbsp;</b></span>').join('');
    return [...el.children];
  }
  // flip el's tiles to text; spins = how many random characters each tile shows first; stagger in ms per tile
  function set(el, text, o = {}) {
    const n = o.len || Math.max(text.length, el.children.length || 0), ts = tiles(el, n), t = text.padEnd(n, ' ').slice(0, n);
    const spins = RM ? 0 : (o.spins ?? 5), stagger = o.stagger ?? 38, speed = o.speed ?? 55;
    ts.forEach((tile, i) => {
      const target = t[i], b = tile.firstChild, cur = tile.dataset.c ?? ' ';
      if (cur === target && !o.force) { tile.classList.toggle('sp', target === ' ' && !!o.blank); return; }
      tile.dataset.c = target; clearTimeout(tile._t);
      let k = 0; const total = target === ' ' && cur === ' ' ? 0 : spins + (o.jitter ? Math.floor(Math.random() * 3) : 0);
      const step = () => {
        const last = k >= total;
        const ch = last ? target : CH[Math.floor(Math.random() * CH.length)];
        b.textContent = ch === ' ' ? ' ' : ch; tile.classList.toggle('sp', last && target === ' ' && !!o.blank);
        tile.classList.remove('go'); void tile.offsetWidth; tile.classList.add('go');
        if (!last) { k++; tile._t = setTimeout(step, speed); }
      };
      tile._t = setTimeout(step, i * stagger);
    });
  }
  return { set, tiles };
})();
