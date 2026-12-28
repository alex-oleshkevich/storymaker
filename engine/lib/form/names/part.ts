import type { Form, FormHost } from '../../../src/api.ts';
import { el } from '../../../src/text.ts';

export default (h: FormHost, o: { text: string; p: [number, number]; width: number; columns: number; sec: number; color?: string; halo: boolean }): Form => {
  const box = el('div', h.layer, o.halo ? 'roll halo' : 'roll'), all = h.t(o.text).split(' / ').map(name => el('span', box, '', name));
  box.style.cssText = `left:${o.p[0] * 100}%;top:${o.p[1] * 100}%;width:${o.width * 100}%;--c:${o.color ?? 'var(--ink)'}`;
  let age = 0;
  return {
    draw({ on, dt }) {
      age = on ? age + dt : 0;
      box.style.gridTemplateColumns = `repeat(${h.size[0] < h.size[1] ? Math.min(2, o.columns) : o.columns}, 1fr)`;
      all.forEach((e, i) => e.classList.toggle('on', on && (h.still || age > .4 + i * o.sec)));
    },
  };
};
