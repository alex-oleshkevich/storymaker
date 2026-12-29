import type { PanelHost } from '../../../src/api.ts';
import { row } from '../../../src/row.ts';
import { el } from '../../../src/text.ts';

export default (h: PanelHost): void => {
  const list = h.knobs(), rows = el('div', h.box, 'rows');
  for (const k of list) {
    const step = (k.max - k.min) / 10, value = (v: number): string => String(+(k.min + v * step).toFixed(2));
    const b = row(rows, { label: `${h.t(k.label)} · ${k.name.split('.')[0]}`, max: 10, now: Math.round((k.value - k.min) / step), set(v) { now.textContent = value(v); h.tune(k.path, Number(value(v))) } });
    const now = el('output', b.querySelector('.ticks')?.parentElement ?? b, '', String(+k.value.toFixed(2)));
  }
  if (!list.length) el('p', h.box, 'none', h.t('tuner.none'));
  if (h.demo) { const b = el('button', el('nav', h.box), 'word', h.t('tuner.demo')); b.onclick = h.demo }
};
