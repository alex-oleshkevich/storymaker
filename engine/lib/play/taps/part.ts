import { tapOn, type Host, type Play } from '../../../src/api.ts';
import { put, ring } from '../ring.ts';

export default (h: Host, o: { p: [number, number]; count: number; slip: number; word: string; sound: string }): Play => {
  const b = ring(h, o.word);
  let v = 0, end = false;
  b.classList.add('beat'); h.see(o.p);
  b.onclick = () => { if (end) return; v++; h.sound(o.sound, .9); h.shake(); if (v > o.count - .5) { end = true; b.style.setProperty('--v', '100'); b.classList.add('got'); h.done() } };
  return { tick(dt) { put(h, b, o.p); if (end) return; v = Math.max(0, v - dt * o.slip); b.style.setProperty('--v', String(v / o.count * 100)) }, want: () => tapOn(h, b) };
};
