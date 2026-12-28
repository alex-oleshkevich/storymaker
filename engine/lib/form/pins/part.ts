import type { FormHost, Form } from '../../../src/api.ts';
import { side } from '../../../src/forms.ts';
import { el } from '../../../src/text.ts';

export default (h: FormHost, o: { pts: Array<[number, number, string, string?]> }): Form => {
  const tags = o.pts.map(([, , name, side = 'r']) => { const t = el('span', h.layer, `town ${side}`); el('b', t, '', h.t(name)); return t });
  let age = 0;
  return { draw({ on, dt }) { age = on ? age + dt : 0; o.pts.forEach(([x, y, , s = 'r'], i) => { const [a, b] = h.place([x, y]), t = tags[i]; if (!t) return; t.style.left = `${a}px`; t.style.top = `${b}px`; side(t, s, a, h.size[0]); t.classList.toggle('on', h.still || age > .5 + i * .6) }) } };
};
