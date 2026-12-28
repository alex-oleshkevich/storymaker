import { hold, UP, type Host, type Play } from '../../../src/api.ts';
import { clamp } from '../../../src/math.ts';

export default (h: Host, o: { lines: string[]; goal: number; start: number; sound: string }): Play => {
  const lines = o.lines.map(l => h.t(l)), n = Math.max(1, ...lines.map(l => l.length)), box = h.el('div', 'rod'), slide = h.el('input', 'slide');
  const cols = Array.from({ length: n }, (_, i) => { const c = h.el('span', 'col', undefined, box); for (const l of lines) h.el('b', '', l[i] ?? ' ', c); return c });
  Object.assign(slide, { type: 'range', min: '0', max: '1', step: '.005' }); slide.value = String(o.start); slide.setAttribute('aria-label', h.t('hint.rod'));
  let end = false, tick = 0, near = 0;
  const show = (): boolean => {
    const v = Number(slide.value), d = v - o.goal, ok = Math.abs(d) < .035, k = lines.length;
    cols.forEach((c, i) => { const s = ok ? 0 : d * (i - n / 2) * 1.6; c.style.transform = `translateY(${(((s + k / 2) % k + k) % k - k / 2) * 100 / k}%)` });
    if (Math.abs(v - tick) > .06) { tick = v; h.sound('tick', .5) }
    box.classList.toggle('good', ok);
    return ok;
  };
  slide.oninput = show;
  show();
  return {
    tick(dt) { if (end) return; near = show() ? near + dt : 0; if (near > .5) { end = true; slide.value = String(o.goal); show(); slide.disabled = true; h.sound(o.sound, .9); h.after(2.4, () => h.done()) } },
    want() {
      if (end) return UP;
      const r = slide.getBoundingClientRect(), root = slide.closest('.sm')?.getBoundingClientRect(), v = clamp(Number(slide.value) + clamp(o.goal - Number(slide.value), -.05, .05));
      return hold(r.left - (root?.left ?? 0) + 8 + v * (r.width - 16), r.top - (root?.top ?? 0) + r.height / 2);
    },
  };
};
