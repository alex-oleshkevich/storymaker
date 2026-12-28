import { hold, type Host, type Play } from '../../../src/api.ts';
import { clamp } from '../../../src/math.ts';

export default (h: Host, o: { spots: Array<[number, number]>; touch: string; sound: string }): Play => {
  const left = new Set(o.spots.keys()), all = left.size;
  h.touch(o.touch);
  const where = (i: number): [number, number] => { const [x, y] = h.place(o.spots[i] ?? [.5, .5]); return [clamp(x, h.W * .08, h.W * .92), clamp(y, h.H * .1, h.H * .8)] };
  const first = (): number => left.values().next().value ?? 0;
  let wipe = 0;
  const round = (): [number, number] => { const [x, y] = where(first()); return [x + Math.sin(h.time * 5) * 50, y + Math.cos(h.time * 7) * 36] };
  h.see(o.spots[0] ?? [.5, .5]);
  return {
    tick(dt) {
      if (h.P.down) h.rub(h.P.x, h.P.y);
      if (wipe > 0 && left.size) { wipe -= dt; h.rub(...round()) }
      for (const i of left) if (h.time > .3 && h.clear(...where(i)) > .55) { left.delete(i); h.sound(o.sound, .6); h.progress(1 - left.size / all); if (left.size) h.see(o.spots[first()] ?? [.5, .5]); else h.after(.7, () => h.done()) }
    },
    key(name) { if (name === ' ' || name === 'Enter') wipe = .7 },
    want: () => hold(...round()),
  };
};
