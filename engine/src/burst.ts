type Draw = (c: CanvasRenderingContext2D, s: number, hue: string) => void;
const leaf = (c: CanvasRenderingContext2D, s: number): void => { c.beginPath(); c.moveTo(0, -s * .7); c.bezierCurveTo(s * .7, -s * .5, s * .4, s * .5, 0, s * .7); c.bezierCurveTo(-s * .4, s * .5, -s * .7, -s * .5, 0, -s * .7); c.fill() };
const SHAPE: Record<string, Draw> = {
  feather(c, s) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * .55, s, 0); c.quadraticCurveTo(0, s * .3, -s, 0); c.fill(); c.strokeStyle = '#c9c4bb'; c.lineWidth = 1; c.beginPath(); c.moveTo(-s * 1.2, 0); c.lineTo(s * .8, 0); c.stroke() },
  grain(c, s) { c.fillStyle = '#e9b23c'; c.beginPath(); c.ellipse(0, 0, s * .55, s * .28, 0, 0, 7); c.fill() },
  petal(c, s, hue) { c.fillStyle = hue; leaf(c, s) },
  paper(c, s, hue) { c.fillStyle = hue; c.fillRect(-s * .5, -s * .35, s, s * .7) },
  spark(c, s) { const g = c.createRadialGradient(0, 0, 0, 0, 0, s); g.addColorStop(0, '#fff6c8'); g.addColorStop(.3, '#ffc24a'); g.addColorStop(1, '#ff8a0000'); c.fillStyle = g; c.fillRect(-s, -s, 2 * s, 2 * s) },
  star(c, s, hue) { c.fillStyle = hue; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * .38 : s * .85, a = i * Math.PI / 5; c.lineTo(Math.sin(a) * r, -Math.cos(a) * r) } c.fill() },
  note(c, s, hue) { c.fillStyle = hue; c.beginPath(); c.ellipse(-s * .2, s * .4, s * .3, s * .22, -.4, 0, 7); c.fill(); c.fillRect(s * .02, -s * .6, s * .09, s) },
  ink(c, s) { c.fillStyle = '#16110d'; c.beginPath(); c.arc(0, 0, s * .4, 0, 7); c.fill() },
};
const HUES: Record<string, string[]> = { petal: ['#e8432e', '#f26d85', '#f7c64b', '#fff'], paper: ['#d9271c', '#f3b52f', '#2f7d46', '#fdf6e8'], star: ['#ffe48a', '#fff6d6', '#ffc75a'], note: ['#d8342a', '#e8e2d2', '#e39a1c'] };
const FALL: Record<string, number> = { feather: 60, spark: -40, star: 140, note: -120, ink: 700 };
interface Bit { kind: string; x: number; y: number; vx: number; vy: number; r: number; w: number; s: number; t: number; life: number; hue: string }

export function glyph(kind: string, size: number): HTMLCanvasElement {
  const e = document.createElement('canvas'), c = e.getContext('2d');
  e.width = e.height = size * 2;
  if (c) { c.translate(size, size); SHAPE[kind]?.(c, size * .8, HUES[kind]?.[0] ?? '#fff') }
  return e;
}
export const BURSTS = Object.keys(SHAPE);
export function bursts(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d'), bits: Bit[] = [];
  let clean = true;
  return {
    add(kind: string | undefined, x: number, y: number, n = 9): void {
      if (!kind || !SHAPE[kind] || bits.length > 160) return;
      const hues = HUES[kind] ?? ['#fff'];
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.28, v = 90 + Math.random() * 260;
        bits.push({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: a, w: (Math.random() - .5) * 9, s: 9 + Math.random() * 13, t: 0, life: 1 + Math.random() * 1.3, hue: hues[Math.floor(Math.random() * hues.length)] ?? '#fff' });
      }
    },
    draw(dt: number): void {
      if (!c || !bits.length && clean) return;
      const w = canvas.clientWidth, h = canvas.clientHeight, q = Math.min(2, devicePixelRatio);
      if (canvas.width !== Math.floor(w * q) || canvas.height !== Math.floor(h * q)) { canvas.width = w * q; canvas.height = h * q }
      c.setTransform(q, 0, 0, q, 0, 0); c.clearRect(0, 0, w, h);
      clean = !bits.length;
      for (let i = bits.length; i--;) {
        const b = bits[i];
        if (!b) continue;
        b.t += dt;
        if (b.t > b.life) { bits.splice(i, 1); continue }
        const d = Math.exp(-dt * (b.kind === 'feather' ? 2.4 : 1));
        b.vy = (b.vy + (FALL[b.kind] ?? 420) * dt) * d; b.vx *= d; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.w * dt;
        c.save(); c.translate(b.x, b.y); c.rotate(b.r); c.globalAlpha = Math.min(1, (b.life - b.t) * 2.5); SHAPE[b.kind]?.(c, b.s, b.hue); c.restore();
      }
    },
  };
}
