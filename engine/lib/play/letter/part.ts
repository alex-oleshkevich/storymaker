import { hold, middle, UP, type Host, type Play } from '../../../src/api.ts';
import { clamp } from '../../../src/math.ts';

export default (h: Host, o: { pieces: string[] }): Play => {
  const N = o.pieces.length, box = h.el('div', 'letter'), order = o.pieces.map((_, i) => i);
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(h.random() * (i + 1)); [order[i], order[j]] = [order[j] ?? 0, order[i] ?? 0] }
  if (order.every((x, i) => x === i)) order.reverse();
  box.style.setProperty('--rows', String(N));
  const slots = o.pieces.map(() => h.el('i', 'gap', undefined, box)), done = new Set<number>(), moved = o.pieces.map(() => [0, 0] as [number, number]), pieces: HTMLButtonElement[] = [];
  let drag: { i: number; x: number; y: number; from: [number, number] } | null = null, from: [number, number] | null = null, began = 0, cur = -1;
  const set = (i: number, x: number, y: number): void => { moved[i] = [x, y]; const p = pieces[i]; if (p) p.style.transform = `translate(${x}px,${y}px) rotate(var(--r))` };
  let wide = h.W, high = h.H;
  function seat(i: number): void { const p = pieces[i], s = slots[i]; if (!p || !s) return; const [mx, my] = moved[i] ?? [0, 0]; p.style.transition = 'none'; set(i, 0, 0); const [x, y] = middle(p), [a, b] = middle(s); set(i, mx, my); void p.offsetWidth; p.style.transition = ''; set(i, a - x, b - y) }
  function fix(i: number): void {
    const p = pieces[i];
    if (!p || done.has(i)) return;
    done.add(i); p.style.setProperty('--r', '0deg'); seat(i); p.classList.add('got'); h.sound('crackle', .6); h.progress(done.size / N);
    if (done.size === N) h.after(1.6, () => h.done('win'));
  }
  for (const i of order) {
    const p = h.el('button', 'scrap', h.t(o.pieces[i] ?? ''), box);
    pieces[i] = p; p.style.setProperty('--r', `${h.random() * 14 - 7}deg`);
    p.onpointerdown = e => { if (done.has(i)) return; p.setPointerCapture(e.pointerId); drag = { i, x: e.clientX, y: e.clientY, from: moved[i] ?? [0, 0] }; p.classList.add('up'); h.sound('rustle', .4) };
    p.onpointermove = e => { if (drag?.i === i) set(i, drag.from[0] + e.clientX - drag.x, drag.from[1] + e.clientY - drag.y) };
    p.onpointerup = p.onpointercancel = () => {
      if (drag?.i !== i) return;
      drag = null; p.classList.remove('up');
      const [x, y] = middle(p), s = slots[i], [a, b] = s ? middle(s) : [0, 0];
      if (Math.abs(x - a) < p.offsetWidth * .5 && Math.abs(y - b) < (s?.offsetHeight ?? 0) * .7) fix(i); else { set(i, 0, 0); h.sound('thud', .3) }
    };
    p.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fix(i) } };
  }
  return {
    tick() { if (wide === h.W && high === h.H) return; wide = h.W; high = h.H; drag = null; pieces.forEach((_, i) => { if (done.has(i)) seat(i); else set(i, 0, 0) }) },
    want() {
      const i = pieces.findIndex((_, i) => !done.has(i)), p = pieces[i], s = slots[i];
      if (!p || !s) return UP;
      if (cur !== i || !from) { cur = i; began = h.time; from = middle(p); return UP }
      const q = (h.time - began) / .8, e = clamp(q - .2), [x, y] = middle(s);
      if (q > 1.6) { cur = -1; return UP }
      return q < .1 ? UP : hold(from[0] + (x - from[0]) * e, from[1] + (y - from[1]) * e);
    },
  };
};
