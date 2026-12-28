import type { FormHost, Form } from '../../../src/api.ts';
import { el, say } from '../../../src/text.ts';

type Panel = [asset: string, position?: string, zoom?: number];
export default (h: FormHost, o: { panels: Panel[]; grid: string }): Form => {
  const page = el('div', h.layer, `comic g-${o.grid} n${o.panels.length}`);
  const figs = o.panels.map(([asset, position = '50% 50%', zoom = 1.12], i) => {
    const f = el('figure', page, `p${i}`), im = el('img', f);
    im.alt = ''; im.src = h.src(asset); im.style.objectPosition = position; im.style.setProperty('--zz', String(zoom));
    return f;
  });
  const captions = h.beats.map((b, i) => { const f = figs[Math.min(i, figs.length - 1)], c = f && el('figcaption', f); if (c) say(c, b.text); return c });
  return {
    own: true,
    draw({ n, on }) {
      const k = n - (h.beats[0]?.n ?? 0);
      figs.forEach((f, i) => { f.classList.toggle('in', on && k >= i); f.classList.toggle('now', on && k === i) });
      captions.forEach((c, i) => { if (i >= figs.length - 1 && c) c.hidden = i !== Math.max(k, figs.length - 1) });
    },
  };
};
