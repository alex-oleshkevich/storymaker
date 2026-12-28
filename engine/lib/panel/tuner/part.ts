import type { PanelHost } from '../../../src/api.ts';
import { el } from '../../../src/text.ts';

export default (h: PanelHost): void => {
  const list = h.knobs();
  for (const k of list) {
    const row = el('label', h.box, 'knob'), slide = el('input', null), now = el('output', null, '', String(+k.value.toFixed(2)));
    el('span', row, '', `${h.t(k.label)} · ${k.name.split('.')[0]}`);
    Object.assign(slide, { type: 'range', min: String(k.min), max: String(k.max), step: String((k.max - k.min) / 100) });
    slide.value = String(k.value);
    slide.oninput = () => { now.textContent = String(+Number(slide.value).toFixed(2)); h.tune(k.path, Number(slide.value)) };
    row.append(slide, now);
  }
  if (!list.length) el('p', h.box, '', h.t('tuner.none'));
  if (h.demo) { const b = el('button', el('nav', h.box), 'btn main', h.t('tuner.demo')); b.onclick = h.demo }
};
