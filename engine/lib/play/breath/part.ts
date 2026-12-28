import { glow, hold, UP, type Host, type Play } from '../../../src/api.ts';
import { clamp } from '../../../src/math.ts';

export default (h: Host, o: { looks: number; air: number; eyes: Array<[number, number]>; call: string }): Play => {
  const need = Math.round(o.looks);
  let t = 0, air = 1, look = 0, next = 3.2, warn = 0, n = 0, loose = 0;
  return {
    tick(dt, c) {
      const { W, H, P } = h, held = (P.down || !!h.keys[' ']) && air > 0;
      t += dt; air = clamp(air + (held ? -dt / o.air : dt / 2.2));
      if (!warn && !look && t > next) { warn = t; h.sound(o.call, .7) }
      if (warn && t - warn > 1.05) { warn = 0; look = t; loose = 0; h.sound('sniff', .5) }
      if (look) {
        if (!held && (loose += dt) > .45) { if (h.outs.includes('lose')) h.done('lose'); else h.fail(); return }
        if (t - look > 1.9) { look = 0; n++; next = t + 1.8 + h.random() * 1.2; h.progress(n / need) }
      }
      const a = look ? 1 : warn ? (t - warn) / 1.05 * .5 : 0, r = Math.min(W, H) * .11 * (held ? .82 : 1 + .05 * Math.sin(t * 3)), y = H * .78;
      if (a) { for (const e of o.eyes) { const [x, y] = h.place(e); glow(c, x, y, 26, '#d6e88a', a) } if (!o.eyes.length) { const g = c.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, H * .9); g.addColorStop(0, 'transparent'); g.addColorStop(1, '#2a0a08'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1 } }
      h.camera({ zoom: 1 + (look ? .06 : 0) });
      glow(c, W / 2, y, r * 1.9, held ? '#38424a' : '#9fb7a8', .5);
      c.lineWidth = 7; c.strokeStyle = '#e9e3d355'; c.beginPath(); c.arc(W / 2, y, r, 0, 7); c.stroke();
      c.strokeStyle = air < .3 ? '#ff8a5a' : '#c9e58a'; c.beginPath(); c.arc(W / 2, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * air); c.stroke();
      if (held && Math.floor(t * 1.4) !== Math.floor((t - dt) * 1.4)) h.sound('heart', .8);
      if (n >= need) h.done('win');
    },
    want: goal => goal !== 'lose' && (look || warn && t - warn > .5) ? hold(h.W / 2, h.H * .78) : UP,
  };
};
