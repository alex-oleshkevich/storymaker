import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { open } from './bot.mjs';
import { build, checkParts, passports, retarget, ROOT, serve } from './sm.mjs';
import { gameOuts, showcase } from './showcase.mjs';

const SEED = 7, wait = (page, ms) => page.waitForTimeout(ms);
const ready = page => page.waitForFunction(() => { const s = window.__sm.state(); return s.settled && s.picture }, null, { timeout: 60000 });
const state = (page, goal) => page.evaluate(goal => { const s = window.__sm.state(), w = window.__sm.want(goal); return { played: s.played, x: w.x, y: w.y, down: w.down, kind: w.kind, beat: s.beat, tries: s.run?.tries ?? 0, end: window.__sm.game.tape.decisions.at(-1)?.[1] } }, goal);

function report(trail, frames, to, name, why) {
  const files = frames.map((f, i) => { const file = join(to, `${name}-${i + 1}.jpg`); writeFileSync(file, f); return relative(process.cwd(), file) });
  return `${name}: ${why}. Зерно ${SEED}, последние касания ${trail.slice(-8).join(' ') || 'не было'}, кадры ${files.join(', ')}`;
}

async function outcome(site, n, goal, game, to) {
  const { browser, page, errors } = await open(site.url, { pixels: 6e4 }), trail = [], frames = [];
  try {
    await page.evaluate(([n, seed]) => window.__sm.open([], n, seed), [n, SEED]); await ready(page);
    let down = false, shot = 0, was = {}, first;
    for (const stop = Date.now() + 9e5; Date.now() < stop && !errors.length;) {
      const s = await state(page, goal);
      if (s.played - (first ??= s.played) > 60) break;
      if (game ? s.end === goal || goal === 'lose' && s.tries > 0 : s.kind !== 'act' && s.kind !== 'wait') return [];
      const turned = s.down !== down; down = s.down;
      if (turned) trail.push(`${down ? '↓' : '↑'}${Math.round(s.x)},${Math.round(s.y)}`);
      if (turned && !down) await page.mouse.up();
      if (s.x || s.y) await page.mouse.move(s.x, s.y);
      if (turned && down) await page.mouse.down();
      if (Date.now() - shot > 1500) { shot = Date.now(); frames.push(await page.screenshot({ type: 'jpeg', quality: 70 })); if (frames.length > 3) frames.shift() }
      was = s; await wait(page, 16);
    }
    return [report(trail, frames, to, `исход-${goal}`, errors[0] ?? `за минуту игры не дошёл, ${JSON.stringify(was)}`)];
  } finally { await browser.close() }
}

async function abuse(site, n, name, seconds, act, to) {
  const { browser, page, errors } = await open(site.url, { pixels: 6e4 }), trail = [], frames = [];
  try {
    await page.evaluate(([n, seed]) => window.__sm.open([], n, seed), [n, SEED]); await ready(page);
    for (const stop = Date.now() + seconds * 1000; Date.now() < stop && !errors.length;) await act(page, trail);
    frames.push(await page.screenshot({ type: 'jpeg', quality: 70 }));
    const alive = await page.evaluate(() => new Promise(done => { const t = setTimeout(() => done(false), 3000); requestAnimationFrame(() => { clearTimeout(t); done(true) }) }));
    return errors.length || !alive ? [report(trail, frames, to, name, errors[0] ?? 'страница замерла')] : [];
  } finally { await browser.close() }
}
const RANDOM = () => { let x = SEED; return () => (x = (x * 16807) % 2147483647) / 2147483647 };
function monkey() {
  const r = RANDOM();
  return async (page, trail) => {
    const x = Math.round(20 + r() * 1140), y = Math.round(80 + r() * 640);
    trail.push(`${x},${y}`); await page.mouse.move(x, y); await page.mouse.down();
    if (r() < .5) await page.mouse.move(20 + r() * 1140, 80 + r() * 640, { steps: 4 });
    await page.mouse.up();
    if (r() < .25) await page.keyboard.press(['ArrowLeft', 'ArrowRight', 'Enter', ' ', '1', '2'][Math.floor(r() * 6)]);
    await wait(page, 40);
  };
}

async function frames(site, kind, id, n, last, mode) {
  const { browser, page, errors } = await open(site.url, { ...mode, pixels: 3e5 }), out = [];
  const snap = async () => out.push((await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64'));
  try {
    await page.evaluate(([n, seed]) => window.__sm.open([], n, seed), [n, SEED]); await ready(page);
    if (kind === 'transition') for (const part of [.06, .36, .68, .95]) { await page.evaluate(u => window.__sm.game.seek(u), n - 1 + part); await wait(page, 350); await snap() }
    else if (kind === 'panel') { await page.evaluate(id => window.__sm.screens.panel(id), id); for (let i = 0; i < 4; i++) { await wait(page, 250); await snap() } }
    else if (kind === 'form') for (let i = 0; i < 4; i++) { await page.evaluate(u => window.__sm.game.seek(u), Math.min(last, n + i)); await wait(page, 700); await snap() }
    else if (kind === 'fx') for (let i = 0; i < 4; i++) { await snap(); await wait(page, 700) }
    else {
      const [w, h] = mode.tall ? [390, 844] : [1180, 760];
      await snap();
      for (let i = 1; i < 4; i++) {
        for (let k = 0; k < (kind === 'play' ? 8 : 24); k++) {
          const s = kind === 'play' ? await state(page, 'win') : { x: w * (.2 + .6 * ((k / 24 + i / 3) % 1)), y: h * (.4 + .15 * Math.sin(k)), down: kind === 'touch' };
          if (!s.down) await page.mouse.up();
          if (s.x || s.y) await page.mouse.move(s.x, s.y);
          if (s.down) await page.mouse.down(); await wait(page, 30);
        }
        await snap();
      }
    }
    return { out, errors: [...new Set(errors)] };
  } finally { await browser.close() }
}

export async function check(kind, id, story) {
  const own = story && resolve(story), parts = passports(own), part = parts[kind]?.[id];
  if (!part) throw Error(`нет детали ${kind}/${id}`);
  const bad = checkParts(parts, `${kind}/${id}`), t = Date.now();
  try { execFileSync(join(ROOT, 'node_modules/.bin/tsc'), ['--noEmit', '-p', ROOT], { cwd: ROOT, encoding: 'utf8' }) } catch (e) { const mine = String(e.stdout).split('\n').filter(l => l.includes(relative(ROOT, part.dir))); bad.push(...mine) }
  const done = () => { for (const b of bad) console.log(`✗ ${b}`); console.log(bad.length ? `Не вышла: ${kind}/${id}` : `✓ ${kind}/${id}, ${((Date.now() - t) / 1000).toFixed(0)} с`); if (bad.length) process.exitCode = 1 };
  if (bad.length || kind === 'theme' || part.nested) return done();
  const dir = join(ROOT, 'dist', `.check-${id}`), web = `${dir}-web`, to = join(ROOT, 'dist', 'check', `${kind}-${id}`);
  for (const d of [dir, web, to]) { rmSync(d, { recursive: true, force: true }); mkdirSync(d, { recursive: true }) }
  if (part.dir.startsWith(own ?? '\0')) { cpSync(part.dir, join(dir, 'lib', kind, id), { recursive: true }); retarget(part.dir, join(dir, 'lib', kind, id)) }
  let site;
  try {
    showcase(dir, parts, join(ROOT, 'stories/museum'), [kind, id]);
    if (own && existsSync(join(own, 'theme.css'))) cpSync(join(own, 'theme.css'), join(dir, 'theme.css'));
    const r = await build(dir, web); site = await serve(web);
    const beats = r.read.walked.all[0].tape.beats, list = r.read.walked.beats.length > beats.length ? r.read.walked.beats : beats;
    const n = list.findIndex(b => b.scene === 'part'), at = kind === 'play' ? list.findIndex(b => b.scene === 'part' && (b.gate?.kind === 'game' || !r.read.scenes.part.play)) : n, last = list.findLastIndex(b => b.scene === 'part'), game = kind === 'play' && !!r.read.scenes.part.play;
    const looks = [['широко', {}], ['высоко', { tall: true }], ['меньше движения', { still: true }]], goals = kind === 'play' ? game ? gameOuts(part) : ['done'] : [];
    const [shots, ...tests] = await Promise.all([
      Promise.all(looks.map(([, mode]) => frames(site, kind, id, at, last, mode))),
      ...goals.map(goal => outcome(site, at, goal, game, to)),
      ...(kind === 'play' ? [abuse(site, at, 'без-касаний', 20, page => wait(page, 250), to), abuse(site, at, 'случайные', 10, monkey(), to)] : []),
    ]);
    bad.push(...tests.flat(), ...new Set(shots.flatMap(s => s.errors)));
    const { browser, page } = await open('data:text/html,<script>window.__sm=1</script>', { size: { width: 1240, height: 900 } });
    await page.setContent(`<body style="margin:8px;background:#777;font:14px sans-serif;color:#fff">${looks.map(([name], i) => `<div>${name}</div><div style="display:flex;gap:6px;margin:4px 0 12px">${shots[i].out.map(f => `<img height="${i === 1 ? 420 : 190}" src="data:image/jpeg;base64,${f}">`).join('')}</div>`).join('')}`);
    await page.screenshot({ path: join(to, 'лист.png'), fullPage: true }); await browser.close();
    console.log(`кадры: ${relative(process.cwd(), join(to, 'лист.png'))}`);
  } catch (e) { bad.push(e.message) } finally { site?.close(); for (const d of [dir, web]) rmSync(d, { recursive: true, force: true }) }
  done();
}
