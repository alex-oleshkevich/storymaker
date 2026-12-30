import { glow, hold, type Host, type Play } from '../../../src/api.ts';
import { clamp } from '../../../src/math.ts';

export default (h: Host, o: { sec: number; force: number; color: string }): Play => {
  let a = .1, w = 0, t = 0, kick = 0, dir = 1;
  return {
    tick(dt, c) {
      const { W, H, P } = h;
      t += dt;
      if (t > kick) { kick = t + 1.3 + h.random() * 1.1; dir = h.random() < .5 ? -1 : 1; h.sound('creak', .5); if (h.random() < .4) h.sound('neigh', .5) }
      const pull = h.keys['ArrowLeft'] ? -1 : h.keys['ArrowRight'] ? 1 : P.down ? clamp((P.x - W / 2) / (W * .3), -1, 1) : 0, ease = clamp((t - 1) / 4) * o.force;
      w += (a * 1.1 * ease + dir * .42 * ease + pull * 1.7) * dt; w *= 1 - 1.4 * dt; a += w * dt;
      h.camera({ tilt: a * 13 }); h.progress(t / o.sec);
      const x = W / 2 + pull * W * .28, y = H * .82, lx = W / 2, ly = H * .13, L = H * .16, ex = lx + Math.sin(a * 1.1) * L, ey = ly + Math.cos(a * 1.1) * L;
      c.strokeStyle = '#2a1f14'; c.lineWidth = 9;
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * 22, y); c.quadraticCurveTo(W / 2 + s * W * .12 + pull * 40, H * .66, W / 2 + s * W * .1, H * .5); c.stroke() }
      c.lineWidth = 3; c.strokeStyle = '#6b5a3a'; c.beginPath(); c.moveTo(lx, ly); c.lineTo(ex, ey); c.stroke();
      glow(c, ex, ey, H * .11, Math.abs(a) > .65 ? '#ff7a4a' : '#ffb45a', .8); c.fillStyle = '#fff2c8'; c.beginPath(); c.arc(ex, ey, 9, 0, 7); c.fill();
      c.strokeStyle = '#e9e3d366'; c.beginPath(); c.arc(lx, ly, L + 22, Math.PI / 2 - .85, Math.PI / 2 + .85); c.stroke();
      glow(c, x, y, 60, o.color, P.down ? .7 : .35);
      if (Math.abs(a) > 1) { if (h.outs.includes('lose')) h.done('lose'); else h.fail() } else if (t > o.sec) h.done('win');
    },
    want: goal => goal === 'lose' ? hold(h.W * .95, h.H * .8) : hold(h.W / 2 + clamp(-(a * 1.8 + w * 1.6 + dir * .2), -1, 1) * h.W * .3, h.H * .8),
  };
};
