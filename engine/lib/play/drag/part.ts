import { hold, UP, type Host, type Play } from '../../../src/api.ts';
import { clamp } from '../../../src/math.ts';
import { put } from '../ring.ts';

type P2 = [number, number];
export default (h: Host, o: { from: P2; to: P2; pic?: string; size: number; turn: number; sound: string; hit: string }): Play => {
  const goal = h.el('span', 'goal'), b = h.el('button', o.pic ? 'thing' : 'thing plain');
  if (o.pic) h.img(o.pic, '', b);
  b.setAttribute('aria-label', h.t('hint.drag'));
  let v = 0, last = 0, end = false, base: [number, number, number] | null = null;
  const turn = (x: number): void => { v = clamp(x); if (Math.abs(v - last) > .14) { last = v; h.sound(o.sound, .5) } if (v > .94) finish() };
  const finish = (): void => { if (end) return; end = true; v = 1; b.classList.add('got'); goal.classList.add('got'); h.sound(o.hit, .9); h.done() };
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); base = [e.clientX, e.clientY, v]; b.classList.add('on') };
  b.onpointermove = e => { if (!base || end) return; const p = h.place(o.from), q = h.place(o.to), dx = q[0] - p[0], dy = q[1] - p[1]; turn(base[2] + ((e.clientX - base[0]) * dx + (e.clientY - base[1]) * dy) / (dx * dx + dy * dy)) };
  b.onpointerup = b.onpointercancel = () => { base = null; b.classList.remove('on') };
  b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (!end) turn(v + .25) } };
  h.see(o.from, o.to);
  const now = (): P2 => [o.from[0] + (o.to[0] - o.from[0]) * v, o.from[1] + (o.to[1] - o.from[1]) * v];
  return {
    tick() {
      const px = `${Math.max(72, o.size * h.W / h.lens().width)}px`;
      for (const e of [goal, b]) e.style.setProperty('--r', px);
      put(h, goal, o.to); put(h, b, now()); b.style.setProperty('--turn', `${o.turn * v}deg`);
    },
    want() {
      if (end) return UP;
      const q = h.time % 2.4 / 2, a = h.place(o.from), z = h.place(o.to), [x, y] = h.place(now());
      if (!base) return q < .08 ? UP : hold(x, y);
      const s = clamp(v + .06);
      return hold(a[0] + (z[0] - a[0]) * s, a[1] + (z[1] - a[1]) * s);
    },
  };
};
