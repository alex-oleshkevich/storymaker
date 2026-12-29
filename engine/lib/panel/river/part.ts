import type { PanelHost } from '../../../src/api.ts';
import { el } from '../../../src/text.ts';

export default (h: PanelHost): void => {
  const list = el('ol', h.box, 'river');
  let key = '';
  h.beats.forEach((b, n) => {
    if (n > h.now) return;
    if (b.scene !== key) {
      key = b.scene;
      const s = h.bundle.scenes[b.scene], stop = el('button', el('li', list), 'word stop'), pic = el('i', stop, 'pic');
      if (s?.bg) pic.style.backgroundImage = `url("${h.src(s.bg)}")`;
      el('span', stop, 'label', h.t(`scene.${b.scene}`));
      stop.onclick = () => h.go(n);
    }
    if (b.gate?.kind === 'choice' && b.gate.done) {
      const fork = el('div', el('li', list), 'fork');
      for (const o of b.gate.options) el('span', fork, o.id === b.gate.done ? 'on' : '', o.id === b.gate.done ? h.bundle.lines[document.documentElement.lang]?.[o.id] ?? o.text : '···');
    }
  });
  list.scrollLeft = list.scrollWidth;
};
