import { tapOn, UP, type Host, type Play } from '../../../src/api.ts';

export default (h: Host, o: { steps: number; show: number }): Play => {
  const N = Math.round(o.steps), box = h.el('div', 'hums'), way = Array.from({ length: N }, () => Math.floor(h.random() * 3));
  let shown = -1, t = -.9, at = 0, open = false, bad = 0;
  const lives = h.outs.includes('lose') ? h.el('p', 'tries', '●●●') : null;
  const rows = way.map((_, r) => {
    const line = h.el('div', 'line', undefined, box);
    return [0, 1, 2].map(i => { const b = h.el('button', 'hum', undefined, line); b.setAttribute('aria-label', `${r + 1}, ${i + 1}`); b.style.setProperty('--dy', `${h.random() * 18 - 9}px`); b.onclick = () => step(r, i); return b });
  });
  const again = (): void => { open = false; at = 0; shown = -1; t = -.9; for (const b of rows.flat()) b.className = 'hum' };
  function step(r: number, i: number): void {
    if (!open || r !== at) return;
    if (i !== way[r]) {
      bad++; h.progress(0); if (lives) lives.textContent = '●'.repeat(Math.max(0, 3 - bad)) + '○'.repeat(Math.min(3, bad)); h.sound('gulp', .8); h.shake(); h.hint('path.no');
      if (bad >= 3 && h.outs.includes('lose')) { open = false; h.done('lose'); return }
      if (bad >= 2) h.pass();
      again();
      return;
    }
    rows[r]?.[i]?.classList.add('got'); h.sound('splash', .3); at++; h.progress(at / N);
    for (const b of rows[r] ?? []) b.classList.remove('now');
    for (const b of rows[at] ?? []) b.classList.add('now');
    if (at === N) h.after(.6, () => h.done('win'));
  }
  return {
    tick(dt) {
      t += dt;
      if (open) return;
      const i = Math.floor(t / o.show);
      rows.forEach((r, k) => r[way[k] ?? 0]?.classList.toggle('lit', i === k));
      if (i !== shown && i >= 0 && i < N) { shown = i; h.sound('step', .5) }
      if (i >= N) { open = true; h.hint('path.go'); for (const b of rows[0] ?? []) b.classList.add('now') }
    },
    key(k) { const i = Number(k) - 1; if (i >= 0 && i < 3) step(at, i) },
    want: goal => { if (!open || at >= N) return UP; const right = way[at] ?? 0; return tapOn(h, rows[at]?.[goal === 'lose' ? (right + 1) % 3 : right]) },
  };
};
