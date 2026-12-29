import { tapOn, UP, type Host, type Play } from '../../../src/api.ts';

export default (h: Host, o: { q?: string; need: number; cards: string[]; right: string[]; people: boolean; hint?: string }): Play => {
  const box = h.el('div', 'board words'), list = o.cards.filter(id => o.people || !(id in h.vars) || h.vars[id]), picked: string[] = [];
  if (o.q) h.el('h3', '', h.t(o.q), box);
  const note = h.el('p', 'msg', '', box), grid = h.el('div', 'cards', undefined, box), go = h.el('button', 'word btn', h.t(o.people ? 'link.name' : 'link.go'), box);
  note.setAttribute('role', 'status'); if (h.has('hint.link')) note.textContent = h.t('hint.link'); go.disabled = true;
  let bad = 0, end = false;
  const all = list.map(id => {
    const b = h.el('button', 'word clue', undefined, grid), hero = h.heroes[id];
    if (hero) h.img(`hero/${id}.${hero.mood}`, 'face', b);
    h.el('b', '', h.t(hero ? `hero.${id}` : `clue.${id}`), b);
    const about = hero ? `person.${id}` : `clue.${id}.text`;
    if (h.has(about)) h.el('p', '', h.t(about), b);
    b.onclick = () => {
      if (end) return;
      const i = picked.indexOf(id);
      if (i >= 0) picked.splice(i, 1); else { picked.push(id); if (picked.length > o.need) picked.shift() }
      paint(); h.sound('tick', .5);
    };
    return { id, b };
  });
  const paint = (): void => { for (const { id, b } of all) b.setAttribute('aria-pressed', String(picked.includes(id))); go.disabled = picked.length < o.need };
  paint();
  go.onclick = () => {
    if (end) return;
    if (o.people) { end = true; h.sound('press', .7); h.done(picked[0]); return }
    if (picked.every(id => o.right.includes(id))) { end = true; h.sound('chime', .8); h.done('win'); return }
    bad++; h.sound('thud', .5); note.textContent = h.t(bad > 1 && o.hint ? o.hint : 'link.no'); picked.length = 0; paint();
    if (bad >= 2) h.pass();
  };
  return {
    tick() {},
    want(goal) {
      if (end) return UP;
      const wanted = o.people ? [goal] : o.right.slice(0, o.need), next = all.find(x => wanted.includes(x.id) && !picked.includes(x.id));
      const e = next?.b ?? go, r = e.getBoundingClientRect();
      if (r.top < 0 || r.bottom > innerHeight) e.scrollIntoView({ block: 'center' });
      return tapOn(h, e);
    },
  };
};
