import { tapOn, UP, type Host, type Play } from '../../../src/api.ts';

type Spot = [x: number, y: number, r: number, text: string, sound?: string];
export default (h: Host, o: { spots: Spot[]; sound: string }): Play => {
  const seen = new Set<number>(), note = h.el('p', 'found');
  note.setAttribute('role', 'status');
  const aim = (): void => { const s = o.spots.find((_, i) => !seen.has(i)); if (s) h.see([s[0], s[1]]) };
  const all = o.spots.map(([, , , text, sound], i) => {
    const b = h.el('button', 'spot');
    b.style.setProperty('--d', `${i * -.7}s`); b.setAttribute('aria-label', String(i + 1));
    b.onclick = () => {
      if (seen.has(i)) return;
      seen.add(i); b.classList.add('got'); b.setAttribute('aria-label', h.t(text));
      note.textContent = h.t(text); note.classList.remove('in'); void note.offsetWidth; note.classList.add('in');
      h.sound(sound ?? o.sound, .7);
      const [x, y] = h.place([o.spots[i]?.[0] ?? 0, o.spots[i]?.[1] ?? 0]);
      h.burst('spark', x, y, 9); h.progress(seen.size / o.spots.length);
      h.after(.9, aim);
      if (seen.size === o.spots.length) h.after(2.6, () => h.done());
    };
    return b;
  });
  aim();
  return {
    tick() { const w = h.lens().width; o.spots.forEach(([x, y, r], i) => { const [a, b] = h.place([x, y]), e = all[i]; if (e) { e.style.left = `${a}px`; e.style.top = `${b}px`; e.style.setProperty('--r', `${r * h.W / w}px`) } }) },
    want: () => { const e = all.find((_, i) => !seen.has(i)); return e ? tapOn(h, e) : UP },
  };
};
