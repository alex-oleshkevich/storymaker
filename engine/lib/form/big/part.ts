import type { FormHost, Form } from '../../../src/api.ts';
import { el, letters, say } from '../../../src/text.ts';
import { ACTS, act, type Wording } from '../../../src/words.ts';

export default (h: FormHost, o: { p: [number, number]; size: number; color: string; edge?: string } & Wording): Form => {
  const words = h.beats.map(b => {
    const e = el('div', h.layer, `big ${h.still || ACTS[o.anim] ? '' : o.anim}`);
    e.style.cssText = `left:${o.p[0] * 100}%;top:${o.p[1] * 100}%;--s:${o.size};--c:${o.color};--o:${o.edge ?? 'var(--paper)'};--len:${Math.max(4, ...b.text.split(/ \/ |\n/).map(x => x.length))}`;
    say(e, b.text, false); letters(e, 'char');
    return { e, move: act(h, e, o) };
  });
  return { own: true, draw({ u, n, on, dt }) { h.beats.forEach((b, i) => { const now = on && b.n === n; words[i]?.e.classList.toggle('on', now); words[i]?.move(now, u - b.n, dt) }) } };
};
