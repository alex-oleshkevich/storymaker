import { tapOn, UP, type Host, type Play } from '../../../src/api.ts';

export default (h: Host, o: { word: string; abc: string; sound: string }): Play => {
  const word = [...h.t(o.word)], abc = [...h.t(o.abc)], box = h.el('div', 'dials'), at = word.map(c => (abc.indexOf(c) + 3 + Math.floor(h.random() * (abc.length - 5))) % abc.length);
  let end = false;
  const wheels = word.map((c, i) => {
    const d = h.el('div', 'dial', undefined, box), up = h.el('button', '', '▲', d), m = h.el('b', '', abc[at[i] ?? 0], d), down = h.el('button', '', '▼', d);
    m.setAttribute('role', 'status'); up.setAttribute('aria-label', `${i + 1} ▲`); down.setAttribute('aria-label', `${i + 1} ▼`);
    let y: number | null = null;
    const turn = (k: number): void => {
      if (end) return;
      at[i] = ((at[i] ?? 0) + k + abc.length) % abc.length; m.textContent = abc[at[i]] ?? ''; m.classList.toggle('good', abc[at[i]] === c); h.sound('tick', .6);
      if (word.every((c, i) => abc[at[i] ?? 0] === c)) { end = true; box.classList.add('got'); h.sound(o.sound, .9); h.after(1.1, () => h.done()) }
    };
    up.onclick = () => turn(-1); down.onclick = () => turn(1);
    d.onpointerdown = e => { y = e.clientY }; d.onpointerup = d.onpointerleave = () => { y = null };
    d.onpointermove = e => { if (y !== null && Math.abs(e.clientY - y) > 26) { turn(e.clientY > y ? -1 : 1); y = e.clientY } };
    return { up, down };
  });
  return {
    tick() {},
    want() {
      const i = word.findIndex((c, i) => abc[at[i] ?? 0] !== c), w = wheels[i];
      if (!w || end) return UP;
      const far = (abc.indexOf(word[i] ?? '') - (at[i] ?? 0) + abc.length) % abc.length;
      return tapOn(h, far > abc.length / 2 ? w.up : w.down);
    },
  };
};
