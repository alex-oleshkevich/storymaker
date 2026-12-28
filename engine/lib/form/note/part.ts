import type { FormHost, Form } from '../../../src/api.ts';
import { el, letters, say } from '../../../src/text.ts';
import { ACTS, act, type Wording } from '../../../src/words.ts';

export default (h: FormHost, o: { p: [number, number]; width: number; size: number; font: string; color: string; edge?: string } & Wording): Form => {
  const notes = h.beats.map(b => {
    const e = el('div', h.layer, `note${ACTS[o.anim] && !h.still ? ' acts' : ''}`);
    e.style.cssText = `left:${o.p[0] * 100}%;top:${o.p[1] * 100}%;max-width:${o.width * 100}%;--s:${o.size};--c:${o.color};--o:${o.edge ?? 'var(--paper)'};--f:var(--font-${o.font})`;
    say(e, b.text);
    if (o.anim !== 'none' || o.out !== 'none') letters(e, 'char');
    return { e, move: act(h, e, o) };
  });
  return { own: true, draw({ u, n, on, dt }) { h.beats.forEach((b, i) => { const now = on && b.n === n; notes[i]?.e.classList.toggle('on', now); notes[i]?.move(now, u - b.n, dt) }) } };
};
