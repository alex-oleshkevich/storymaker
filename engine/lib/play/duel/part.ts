import { glow, tap, UP, type Host, type Play } from '../../../src/api.ts';

export default (h: Host, o: { rounds: number; easy: boolean; lives: number }): Play => {
  const rounds = Math.round(o.rounds);
  let me = 1, foe = 1, round = 0, hits = 0, t = 0, phase: 'walk' | 'aim' | 'shot' = 'walk', next = .8, steps = 2, flash = 0, mark = 0, trial = true;
  const X = (i: number): number => h.W * (i + .5) / 3, step = (i: number): void => { me = Math.max(0, Math.min(2, i)); h.sound('step', .5, { pan: me - 1 }) };
  for (const i of [0, 1, 2]) { const b = h.el('button', 'third'); b.style.left = `${i * 33.33}%`; b.setAttribute('aria-label', String(i + 1)); b.onclick = () => step(i) }
  if (h.has('duel.try')) h.after(1.4, () => h.hint('duel.try'));
  return {
    tick(dt, c) {
      const { W, H } = h;
      t += dt; flash = Math.max(0, flash - dt);
      c.fillStyle = '#000'; c.globalAlpha = .95; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
      if (t > next) {
        const pan = { pan: (foe - 1) * .9 };
        if (phase === 'walk') {
          if (steps-- > 0) { foe = Math.floor(h.random() * 3); mark = t; h.sound('step', .8, { pan: (foe - 1) * .9 }); next = t + .85 }
          else { phase = 'aim'; if (h.random() < .7) foe = me; mark = t; h.sound('tick', 1, { pan: (foe - 1) * .9 }); h.sound('clink', .4, { pan: (foe - 1) * .9 }); next = t + (o.easy ? 1.45 : 1.15) }
        } else if (phase === 'aim') { phase = 'shot'; flash = .22; h.sound('shot', .9, pan); if (me === foe) { if (!trial) hits++; h.shake() } if (!trial) round++; trial = false; next = t + 1.5; h.progress(round / rounds) }
        else if (hits >= o.lives) { if (h.outs.includes('lose')) h.done('lose'); else h.fail(); return }
        else if (round >= rounds) { h.done('win'); return }
        else { phase = 'walk'; steps = 1 + Math.floor(h.random() * 2); next = t + .5 }
      }
      const q = t - mark;
      if (phase !== 'shot' && q < 1.2) glow(c, X(foe), H * .34, H * (phase === 'aim' ? .13 : .1), phase === 'aim' ? '#ff8a4a' : '#8fa0a8', Math.max(0, (o.easy ? .55 : .34) * (1 - q / 1.2) + (phase === 'aim' ? .2 : 0)));
      if (h.still ? phase === 'shot' : flash) glow(c, X(foe), H * .34, H * (h.still ? .14 : .5), '#ffe2a8', h.still ? .6 : Math.min(1, flash * 3));
      glow(c, X(me), H * .84, 90, '#c9e58a', .55); c.fillStyle = '#e9e3d3'; c.beginPath(); c.arc(X(me), H * .84, 8, 0, 7); c.fill();
      for (let i = 0; i < o.lives; i++) { c.globalAlpha = i < o.lives - hits ? 1 : .2; c.beginPath(); c.arc(W / 2 + (i - (o.lives - 1) / 2) * 26, H * .93, 7, 0, 7); c.fill() }
      c.globalAlpha = 1;
    },
    key(k) { if (k === 'ArrowLeft') step(me - 1); if (k === 'ArrowRight') step(me + 1) },
    want: goal => phase !== 'aim' ? UP : goal === 'lose' ? me !== foe ? tap(h, X(foe), h.H * .7) : UP : me === foe ? tap(h, X((foe + 1) % 3), h.H * .7) : UP,
  };
};
