import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { build, serve } from './sm.mjs';

export function browserPath() {
  if (process.env.CHROME) return process.env.CHROME;
  const base = join(homedir(), '.cache/ms-playwright');
  for (const d of existsSync(base) ? readdirSync(base).filter(x => /^chromium-\d+$/.test(x)).sort().reverse() : []) for (const p of ['chrome-linux64/chrome', 'chrome-linux/chrome']) if (existsSync(join(base, d, p))) return join(base, d, p);
  return '/usr/bin/chromium';
}

export async function open(url, { tall = false, still = false, headed = false, pixels = 0, size, touch = tall, locale } = {}) {
  const browser = await chromium.launch({ executablePath: browserPath(), headless: !headed, args: ['--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
  const context = await browser.newContext({ viewport: size ?? (tall ? { width: 390, height: 844 } : { width: 1180, height: 760 }), deviceScaleFactor: 1, hasTouch: touch, locale, reducedMotion: still ? 'reduce' : 'no-preference' });
  if (pixels) await context.addInitScript(n => { globalThis.__smPixels = n }, pixels);
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.stack ?? e.message));
  page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver Message|swiftshader/i.test(m.text())) errors.push(m.text()) });
  page.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) errors.push(`${r.status()} ${r.url()}`) });
  await page.goto(url);
  await page.waitForFunction(() => window.__sm);
  return { browser, page, errors };
}

const wait = (page, ms) => page.waitForTimeout(ms);
export async function walk(page, gates, { log = () => {}, shot, limit = 60 } = {}) {
  await page.evaluate(() => window.__sm.open([], 0, 7));
  const plan = [...gates], seen = [];
  let down = false, stuck = Date.now(), since = 0, was = '', shotAt = -1, used = 0, astray = 0;
  for (;;) {
    const { taken, ...s } = await page.evaluate(plan => { const s = window.__sm.state(), w = window.__sm.want(plan.find(g => g[0] === s.gate?.id)?.[1] ?? s.gate?.outs?.[0]?.id ?? ''); return { ...s, w, open: window.__sm.screens.open, taken: window.__sm.game.tape?.decisions ?? [] } }, plan);
    for (; used < taken.length; used++) { const i = plan.findIndex(g => g[0] === taken[used][0]); if (i >= 0) plan.splice(0, i + 1); astray = i < 0 ? astray + 1 : 0 }
    if (astray > 30) throw Error(`ходит по кругу на ${s.beat} (${s.scene}): ${JSON.stringify(s)}`);
    const key = `${s.beat}/${s.run?.game}/${s.gate?.done}/${s.open}`;
    if (key !== was) { was = key; stuck = Date.now(); since = s.played }
    if (s.played - since > limit * (s.run ? 5 : 1) || Date.now() - stuck > 15e5) throw Error(`застрял на ${s.beat} (${s.scene}): ${JSON.stringify(s)}`);
    if (shot && s.settled && shotAt !== s.cur && s.picture && Date.now() - stuck > 900) { shotAt = s.cur; await shot(s) }
    if (s.beat && seen.at(-1) !== s.beat) { seen.push(s.beat); log(s.beat) }
    if (s.open?.startsWith('ending')) return { ending: s.gate, seen, taken }
    if (s.w.kind === 'game' || s.w.kind === 'act') {
      const tale = page.frames().find(f => f !== page.mainFrame());
      if (tale) { await tale.waitForFunction(() => window.__sm); await tale.evaluate(() => parent.postMessage({ storymaker: 'back' }, '*')); await wait(page, 300); continue }
      if (down && !s.w.down) { down = false; await page.mouse.up() }
      if (s.w.x || s.w.y) await page.mouse.move(s.w.x, s.w.y);
      if (!down && s.w.down) { down = true; await page.mouse.down() }
      await wait(page, 16);
      continue;
    }
    if (down) { down = false; await page.mouse.up() }
    if (s.w.kind === 'choice') {
      const id = plan.find(g => s.gate.options.some(o => o.id === g[0]))?.[0] ?? s.gate.options[0].id;
      if (shot && shotAt !== s.cur) { await wait(page, 900); shotAt = s.cur; await shot(s) }
      await page.click(`.sm-choice:not(.off) .opt[data-id="${id}"]`, { timeout: 60000 });
    } else if (s.w.kind === 'next' || s.w.kind === 'ending' || s.w.kind === 'end') { if (!shot || shotAt === s.cur || !s.picture) await page.keyboard.press('ArrowDown') }
    await wait(page, 60);
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  }
}

export async function bot(dir, flags = {}) {
  const out = resolve('dist', `.bot-${Date.now()}`), r = await build(dir, out), site = await serve(out), shots = typeof flags.shots === 'string' ? resolve(flags.shots) : null;
  if (shots) mkdirSync(shots, { recursive: true });
  const routes = r.read.walked.all, beats = new Set();
  let bad = 0;
  await Promise.all(Array.from({ length: Math.min(4, routes.length) }, async (_, lane) => {
    for (let i = lane; i < routes.length; i += 4) {
      if (flags.only && String(flags.only) !== String(i)) continue;
      const { gates } = routes[i], { browser, page, errors } = await open(site.url, { tall: !!flags.tall, still: !!flags.still, locale: flags.lang ?? r.read.story.language, pixels: shots ? 4e5 : 6e4 }), name = gates.map(g => g.at(-1)).join(' › ') || 'прямо';
      try {
        const done = await walk(page, gates, { shot: shots && (async s => { await page.screenshot({ path: join(shots, `${i}-${String(s.cur).padStart(2, '0')}-${s.beat}.png`) }) }) });
        for (const b of done.seen) beats.add(b);
        if (shots) await page.screenshot({ path: join(shots, `${i}-end.png`) });
        console.log(`${errors.length ? '✗' : '✓'} ${i} ${name}: ${done.ending.id ?? 'конец'}, ${done.seen.length} реплик`);
      } catch (e) { bad++; console.log(`✗ ${i} ${name}: ${e.message.slice(0, 700)}`); if (shots) await page.screenshot({ path: join(shots, `${i}-stuck.png`) }) }
      if (errors.length) { bad++; console.log([...new Set(errors)].slice(0, 6).map(x => '   ' + x.slice(0, 400)).join('\n')) }
      await browser.close();
    }
  }));
  site.close();
  const { rmSync } = await import('node:fs');
  rmSync(out, { recursive: true, force: true });
  const missed = [...r.read.walked.beats.filter(b => !beats.has(b.id)).map(b => b.id), ...r.read.walked.unseen];
  if (!flags.only) console.log(missed.length ? `Не показаны: ${missed.join(' ')}` : `Показаны все ${beats.size} реплик`);
  if (bad || !flags.only && missed.length) process.exitCode = 1;
}

export const SCREENS = { 'phone-tall': [390, 844, true], 'phone-wide': [844, 390, true], 'tablet-tall': [820, 1180, true], 'tablet-wide': [1180, 820, true], monitor: [1600, 900, false], ultra: [2100, 880, false] };
const faults = () => {
  const out = [], W = innerWidth, H = innerHeight, s = window.__sm.state(), at = `${s.beat} (${s.scene})`, box = e => e.getBoundingClientRect(), shown = e => { const r = box(e); return r.width && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.off, [hidden]') };
  const name = e => `${e.className || e.tagName}`.split(' ').slice(0, 2).join('.');
  for (const e of document.querySelectorAll('.sm-card, .opt, .sm-play .field > *, .sm-play .field button, .note.on, .big.on, .comic figure.in figcaption, .sm-hint.on')) {
    if (!shown(e) || e.matches('.third, .hums, .letter, .stash, .cross, .miss')) continue;
    let r = box(e);
    if (e.matches('.spot, .step')) r = new DOMRect((r.left + r.right) / 2 - 22, (r.top + r.bottom) / 2 - 22, 44, 44);
    if (e.matches('.clue, .board *')) continue;
    if (r.left < -3 || r.top < -3 || r.right > W + 3 || r.bottom > H + 3) out.push(`${at}: ${name(e)} за краем экрана (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`);
    if (e.matches('button') && Math.min(r.width, r.height) < 43) out.push(`${at}: ${name(e)} мельче 44 точек`);
  }
  for (const e of document.querySelectorAll('.sm-card:not(.off), .board')) if (e.scrollHeight > e.clientHeight + 4 && e.matches('.sm-card')) out.push(`${at}: текст не помещается`);
  const text = [...document.querySelectorAll('.sm-card:not(.off) .text, .sm-choice:not(.off) .opt')].map(box);
  for (const e of document.querySelectorAll('.sm-play .field > :is(.ring, .thing, .step, .spot, .goal, .pick, .dials, .rod, .slide)')) { const r = box(e), pad = e.matches('.step, .spot') ? 22 : 6; for (const t of text) if (r.left + pad < t.right && r.right - pad > t.left && r.top + pad < t.bottom && r.bottom - pad > t.top) out.push(`${at}: ${name(e)} под текстом`) }
  const menu = document.querySelector('.sm-pause'), m = menu && box(menu), seen = menu && getComputedStyle(menu);
  if (!menu || Math.min(m.width, m.height) < 43 || seen.visibility === 'hidden' || m.left < 0 || m.top < 0 || m.right > W || !menu.contains(document.elementFromPoint(m.left + m.width / 2, m.top + m.height / 2))) out.push(`${at}: знак паузы перекрыт или мельче 44 точек`);
  return [...new Set(out)];
};
const cover = () => {
  const lost = [...document.querySelectorAll('.sm-title :is(h1, .sub, .word)')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -3 || r.top < -3 || r.right > innerWidth + 3 || r.bottom > innerHeight + 3) });
  return lost.map(e => `титул: «${e.textContent.slice(0, 40)}» за краем экрана`);
};
async function changed(pairs) {
  const { browser, page } = await open('data:text/html,<script>window.__sm=1</script>'), out = [], url = f => `data:image/jpeg;base64,${readFileSync(f).toString('base64')}`;
  for (const [was, now] of pairs) {
    const share = await page.evaluate(async srcs => {
      const [a, b] = await Promise.all(srcs.map(async src => { const i = new Image(); i.src = src; await i.decode(); const c = new OffscreenCanvas(200, 200), x = c.getContext('2d'); x.drawImage(i, 0, 0, 200, 200); return x.getImageData(0, 0, 200, 200).data }));
      let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++;
      return n / 40000;
    }, [url(was), url(now)]);
    if (share > .02) out.push([now, share]);
  }
  await browser.close();
  return out;
}

export async function screens(dir, flags = {}) {
  const out = resolve('dist', `.screens-${Date.now()}`), r = await build(dir, out), site = await serve(out), to = resolve(typeof flags.shots === 'string' ? flags.shots : join('dist', 'screens'));
  mkdirSync(to, { recursive: true });
  const want = new Map();
  for (const { gates, tape } of r.read.walked.all) tape.beats.forEach((b, n) => { const key = flags.all ? b.id : `${b.scene}.${b.variant}${b.gate?.kind ?? ''}${r.read.scenes[b.scene]?.beats?.[b.id] ? b.id : ''}`; if (!want.has(key) && (!flags.only || String(flags.only).split(',').some(x => [b.id, b.scene].includes(x)))) want.set(key, { gates: b.gate?.done ? gates.slice(0, tape.gateAt(n)) : gates, n, id: b.id }) });
  const list = [...want.values()], sheet = {};
  let bad = 0;
  const jobs = Object.entries(SCREENS).filter(([k]) => !flags.on || String(flags.on).split(',').includes(k)), work = async () => {
    for (let job; (job = jobs.shift());) {
      const [name, [width, height, touch]] = job, { browser, page, errors } = await open(site.url, { size: { width, height }, touch, still: !!flags.still || !!flags.against, locale: flags.lang ?? r.read.story.language, pixels: 2e5 });
      sheet[name] = [];
      let was = '';
      const check = async (test, id) => {
        await page.waitForFunction(() => !document.getAnimations().some(a => a.playState === 'running' && a.effect.getComputedTiming().iterations < 1e3 && a.effect.target.closest('.sm-cards, .sm-forms')), null, { timeout: 10000 }).catch(() => {});
        const found = await page.evaluate(test), file = join(to, `${name}-${id}.jpg`);
        bad += found.length;
        for (const f of found) console.log(`${name} ${f}`);
        await page.screenshot({ path: file, type: 'jpeg', quality: 80 }); sheet[name].push(file);
      };
      if (!flags.only) { await wait(page, flags.still || flags.against ? 3500 : 1500); await check(cover, 'title') }
      for (const { gates, n, id } of list) {
        const key = JSON.stringify(gates);
        await page.evaluate(([g, n, same]) => { if (same) window.__sm.jump(n); else window.__sm.open(g, n, 7) }, [gates, n, key === was]);
        was = key;
        await page.waitForFunction(() => { const s = window.__sm.state(); return s.settled && (s.picture || !s.scene) && (s.gate?.kind !== 'choice' || s.gate.done || document.querySelector('.sm-choice:not(.off)')) }, null, { timeout: 60000 }).catch(() => {});
        await wait(page, flags.still || flags.against ? 3500 : 1500);
        await check(faults, id);
      }
      if (errors.length) { bad++; console.log(`${name}: ${[...new Set(errors)].slice(0, 5).join('\n').slice(0, 900)}`) }
      await browser.close();
    }
  };
  await Promise.all([work(), work(), work()]);
  site.close();
  const { rmSync, writeFileSync } = await import('node:fs');
  rmSync(out, { recursive: true, force: true });
  writeFileSync(join(to, 'index.html'), `<meta charset=utf-8><title>Экраны</title><body style="background:#777;font:13px sans-serif;margin:8px">${Object.entries(sheet).map(([k, all]) => `<h2>${k}</h2><div style="display:flex;flex-wrap:wrap;gap:6px">${all.map(f => `<img loading=lazy height=${SCREENS[k][1] > SCREENS[k][0] ? 420 : 230} src="${f.split('/').at(-1)}">`).join('')}</div>`).join('')}`);
  if (flags.against) {
    const from = resolve(String(flags.against)), files = Object.values(sheet).flat(), pairs = files.map(f => [join(from, f.split('/').at(-1)), f]), diff = await changed(pairs.filter(([a]) => existsSync(a)));
    for (const [f, share] of diff) console.log(`изменился на ${(share * 100).toFixed(0)}%: ${f}`);
    console.log(`Сравнили ${pairs.filter(([a]) => existsSync(a)).length} кадров, изменились ${diff.length}, новых ${pairs.filter(([a]) => !existsSync(a)).length}`);
  }
  console.log(`${list.length} сцен × ${Object.keys(sheet).length} экранов: ${bad ? `${bad} замечаний` : 'всё помещается'}, снимки в ${to}`);
  if (bad) process.exitCode = 1;
}
