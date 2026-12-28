import type { FormHost, Form } from '../../../src/api.ts';
import { clamp } from '../../../src/math.ts';
import { side } from '../../../src/forms.ts';
import { el } from '../../../src/text.ts';

type Stop = [x: number, y: number, name?: string, side?: string];
export default (h: FormHost, o: { pts: Stop[]; to: number[]; color: string }): Form => {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), line = document.createElementNS(NS, 'path');
  svg.classList.add('road'); svg.append(line); h.layer.append(svg); line.style.stroke = o.color;
  const tags = o.pts.map(([, , name, side = 'r']) => { const t = el('span', h.layer, `town ${side}`); if (name) el('b', t, '', h.t(name)); else t.classList.add('bare'); return t });
  const curve = (p: Array<[number, number]>): string => p.slice(1).reduce((d, e, i) => {
    const b = p[i] ?? e, a = p[i - 1] ?? b, f = p[i + 2] ?? e;
    return `${d}C${b[0] + (e[0] - a[0]) / 6},${b[1] + (e[1] - a[1]) / 6} ${e[0] - (f[0] - b[0]) / 6},${e[1] - (f[1] - b[1]) / 6} ${e}`;
  }, `M${p[0]}`);
  let share = 0;
  return {
    draw({ n, on, dt }) {
      const last = o.pts.length - 1, k = n - (h.beats[0]?.n ?? 0), stop = o.to[clamp(k, 0, o.to.length - 1)] ?? clamp(k + 1, 0, last), P = o.pts.map(([x, y]) => h.place([x, y]));
      if (k < 0) share = 0;
      if (on) share = h.still ? stop : share + clamp(stop - share, -dt * .8, dt * .8);
      line.setAttribute('d', curve(P));
      const all = line.getTotalLength(), marks = P.map((_, i) => { if (!i) return 0; const m = document.createElementNS(NS, 'path'); m.setAttribute('d', curve(P).split('C').slice(0, i + 1).join('C')); return m.getTotalLength() });
      const i = Math.floor(share), len = (marks[i] ?? 0) + ((marks[i + 1] ?? all) - (marks[i] ?? 0)) * (share - i);
      line.style.strokeDasharray = `${len} ${all + 10}`;
      tags.forEach((t, i) => { const [x, y] = P[i] ?? [0, 0]; t.style.left = `${x}px`; t.style.top = `${y}px`; side(t, o.pts[i]?.[3] ?? 'r', x, h.size[0]); t.classList.toggle('on', share >= i - .02) });
    },
  };
};
