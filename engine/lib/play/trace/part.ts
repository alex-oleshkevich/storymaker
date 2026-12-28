import { hold, UP, type Host, type Play } from '../../../src/api.ts';
import { put } from '../ring.ts';

type P2 = [number, number];
export default (h: Host, o: { points: P2[]; path: P2[]; thread: string; sound: string }): Play => {
  const path = o.path.length ? o.path : o.points, far = o.points.map(([x, y]) => path.reduce((m, p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); return d < m[0] ? [d, i] as const : m }, [9, 0] as readonly [number, number])[1] + 1);
  const dots = o.points.map((_, i) => { const b = h.el('button', 'step'); b.setAttribute('aria-label', String(i + 1)); b.onclick = () => hit(i); return b });
  let n = 0, drawn = 0, at: P2 | null = null;
  const next = (): void => { dots[n]?.classList.add('now'); const p = o.points[n]; if (p) h.see(p) };
  function hit(i: number): void {
    if (i !== n) return;
    dots[i]?.classList.replace('now', 'got'); h.sound(o.sound, .7); n++; h.progress(n / dots.length);
    if (n === dots.length) h.after(.5, () => h.done()); else next();
  }
  next();
  return {
    tick(dt, c) {
      o.points.forEach((p, i) => { const b = dots[i]; if (b) put(h, b, p) });
      const goal = o.points[n];
      if (h.P.down && goal) { const [x, y] = h.place(goal); if (Math.hypot(h.P.x - x, h.P.y - y) < 40) hit(n) }
      const to = n ? far[n - 1] ?? 0 : 0;
      drawn = h.still ? to : Math.min(to, drawn + dt * Math.max(8, path.length / 2.2));
      c.strokeStyle = o.thread; c.lineWidth = 7; c.lineCap = c.lineJoin = 'round';
      c.beginPath(); for (const p of path.slice(0, Math.ceil(drawn))) c.lineTo(...h.place(p)); c.stroke();
    },
    want() { const goal = o.points[n]; if (!goal) return UP; const [x, y] = h.place(goal); at ??= [x, y]; at = [at[0] + (x - at[0]) * .2, at[1] + (y - at[1]) * .2]; return hold(...at) },
  };
};
