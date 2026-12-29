import { glow, hold, UP, type Host, type Play } from '../../../../../src/api.ts';
import { clamp, mix } from '../../../../../src/math.ts';

const BEADS = 23, FAR = .8, BACK = .19;

export default (h: Host, o: { face: [number, number]; flame: [number, number]; sec: number; pace: number; noise: number }): Play => {
  const l = h.lens(), from = [l.left + l.width / 2, l.top + l.height / 2] as const;
  let t = 0, gap = .6, noise = 0, step = 2.6, beat = 1, rustle = 0, held = false;

  function pearls(c: CanvasRenderingContext2D): void {
    const { W, H } = h, size = clamp(W / 95, 7, 14), wide = Math.min(W * .43, size * BEADS), sway = h.still ? 0 : noise ** 1.5 * size;
    const all = Array.from({ length: BEADS }, (_, i) => {
      const k = i / (BEADS - 1) * 2 - 1, r = size * (1.3 - .5 * Math.abs(k)), loose = 1 - k * k;
      return { r, x: W / 2 + k * wide + Math.sin(t * 7) * sway * 2.6 * loose, y: H * .79 + loose * H * .1 + Math.sin(t * 15 + i * .9) * sway * loose };
    });
    c.strokeStyle = '#8f7a70'; c.lineWidth = 1.5; c.beginPath();
    for (const { x, y } of all) c.lineTo(x, y);
    c.stroke();
    for (const { x, y, r } of all) {
      if (noise > .55) glow(c, x, y, r * 3, '#d9574b', (noise - .55) * 1.4);
      const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
      g.addColorStop(0, '#fffaf4'); g.addColorStop(.45, '#e6d3c8'); g.addColorStop(1, '#5e4943');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
  }

  return {
    tick(dt, c) {
      const { W, H, P } = h;
      held = P.down || !!h.keys[' '] || !!h.keys['ArrowDown'];
      t += dt;
      if (t > step) { step = t + 1.1; h.sound('step', .5 + .5 * (1 - gap)) }
      if (t > beat) { beat = t + mix(.45, 1, clamp(gap / FAR)); h.sound('heart', .8) }
      if (held && t > rustle) { rustle = t + .8; h.sound('rustle', .35) }
      const walk = t < 2.6 ? 0 : o.pace * (.85 + .3 * t / o.sec) * (.5 + 1.5 * Math.exp(-3 * (1.1 - (step - t))));
      gap = Math.min(FAR, gap + ((held ? BACK : 0) - walk) * dt);
      noise = clamp(noise + (held ? o.noise : -.45) * dt);
      if (noise >= 1) { noise = .4; gap -= .2; h.sound('clink', 1); h.sound('coins', .5); h.shake() }

      const near = clamp(1 - gap / FAR) * clamp(t / 1.5), burnt = clamp(t / o.sec);
      h.camera({ x: mix(from[0], o.face[0], near), y: mix(from[1], o.face[1], near), zoom: 1 + near * 1.3 });
      const [fx, fy] = h.place(o.flame), [mx, my] = h.place([o.face[0], o.face[1] + .17]), R = Math.max(W, H) * mix(1.5, .3, burnt ** 2) * (h.still ? 1 : 1 + .02 * Math.sin(t * 11) * Math.sin(t * 5));
      if (near > .5) glow(c, mx, my, Math.min(W, H) * .3, '#c9d2d6', (near - .5) * (.5 + .3 * Math.sin(t * 2.4)));
      const dark = c.createRadialGradient(fx, fy, R * .25, fx, fy, R);
      dark.addColorStop(0, 'transparent'); dark.addColorStop(1, `rgb(5 3 3/${.35 + .6 * burnt})`);
      c.fillStyle = dark; c.fillRect(0, 0, W, H);
      pearls(c);

      if (gap <= 0) { if (h.outs.includes('lose')) h.done('lose'); else h.fail() } else if (t >= o.sec) h.done('win');
    },
    want: goal => goal !== 'lose' && gap < .7 && noise < (held ? .75 : .3) ? hold(h.W / 2, h.H * .6) : UP,
  };
};
