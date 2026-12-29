import { tapOn, UP, type Host, type Play } from '../../../src/api.ts';

type Answer = [text: string, reply: string, right: boolean, sound?: string];
export default (h: Host, o: { q?: string; answers: Answer[] }): Play => {
  const box = h.el('div', 'pick words');
  if (o.q) h.el('p', 'q', h.t(o.q), box);
  const buttons = o.answers.map(([text, reply, right, sound]) => {
    const b = h.el('button', 'word opt', h.t(text), box);
    b.onclick = () => {
      say.textContent = reply ? h.t(reply) : ''; b.classList.add(right ? 'taken' : 'bad'); h.sound(sound ?? (right ? 'chime' : 'thud'), .7);
      if (!right) { b.disabled = true; return }
      for (const x of buttons) x.disabled = true;
      h.after(reply ? 2.2 : .5, () => h.done());
    };
    return b;
  });
  const say = h.el('p', 'say', '', box);
  say.setAttribute('role', 'status');
  const good = o.answers.findIndex(a => a[2]);
  return { tick() {}, key(name) { buttons[Number(name) - 1]?.click() }, want: () => buttons[good]?.disabled ? UP : tapOn(h, buttons[good]) };
};
