import { hold, middle, type Host, type Play } from '../../../src/api.ts';
import { clamp } from '../../../src/math.ts';
import { put, ring } from '../ring.ts';

export default (h: Host, o: { p: [number, number]; sec: number; word: string; sound: string; beat: number }): Play => {
  const b = ring(h, o.word);
  let v = 0, on = false, beat = 0, end = false;
  const set = (x: boolean) => (e: Event): void => { if (e instanceof KeyboardEvent && e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); on = x; b.classList.toggle('on', x) };
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); set(true)(e) };
  b.onpointerup = b.onpointercancel = b.onblur = b.onkeyup = set(false); b.onkeydown = set(true);
  h.see(o.p);
  return {
    tick(dt) {
      put(h, b, o.p);
      if (end) return;
      v = clamp(v + (on ? dt / o.sec : -dt / o.sec * 1.4)); beat -= dt;
      b.style.setProperty('--v', String(v * 100)); h.camera({ zoom: 1 + v * .06 });
      if (on && beat <= 0) { beat = o.beat * (1 - v * .35); h.sound(o.sound, .5 + v * .5) }
      if (v >= 1) { end = true; b.classList.add('got'); h.done() }
    },
    want: () => { const [x, y] = middle(b); return hold(x, y) },
  };
};
