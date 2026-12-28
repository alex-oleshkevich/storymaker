import type { PanelHost } from '../../../src/api.ts';
import { el } from '../../../src/text.ts';

export default (h: PanelHost, o: { clues: string[]; people: string[]; sums: string[] }): void => {
  const tabs = el('nav', h.box, 'tabs'), list = el('div', h.box, 'cards');
  const show = (kind: 'clues' | 'people' | 'sums'): void => {
    list.replaceChildren();
    for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.getAttribute('data-kind') === kind));
    for (const id of o[kind].filter(id => h.vars[id])) {
      const c = el('div', list, `clue ${kind}`), who = kind === 'people' ? id.replace(/^met_/, '') : '';
      const hero = h.bundle.heroes[who];
      if (hero) el('i', c, 'face').style.backgroundImage = `url("${h.src(`hero/${who}.${hero.mood}`)}")`;
      el('b', c, '', h.t(hero ? `hero.${who}` : `${kind === 'sums' ? 'sum' : 'clue'}.${id}`));
      const about = hero ? `person.${who}` : `${kind === 'sums' ? 'sum' : 'clue'}.${id}.text`;
      if (h.has(about)) el('p', c, '', h.t(about));
    }
    if (!list.children.length) el('p', list, 'none', h.t('notebook.none'));
  };
  for (const kind of ['clues', 'people', 'sums'] as const) { if (!o[kind].length) continue; const b = el('button', tabs, 'chip', h.t(`notebook.${kind}`)); b.dataset['kind'] = kind; b.onclick = () => show(kind) }
  show('clues');
};
