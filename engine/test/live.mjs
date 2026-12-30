import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import test, { after, before } from 'node:test';
import { fileURLToPath } from 'node:url';
import { open, walk } from '../tools/bot.mjs';
import { build, passports, read, serve } from '../tools/sm.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), BOX = join(ROOT, 'dist/.live'), MEDIA = join(BOX, 'media');
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a]);
const LOOK = { id: 'x', languages: ['ru'], language: 'ru', chapters: [], endings: [], credits: [], panels: [] };
function story(name, { ink, scenes, files, theme = {}, strings = {}, heroes = {}, more = {} }) {
  const dir = join(BOX, 'stories', name), put = (f, v) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), typeof v === 'string' ? v : JSON.stringify(v)) };
  put('main.ink', ink); put('strings/ru.json', { 'story.title': `Проба ${name}`, ...strings }); put('heroes.json', heroes); put('story.json', { ...LOOK, id: name, title: { scene: Object.keys(scenes)[0] }, ...more });
  cpSync(MEDIA, join(dir, 'media'), { recursive: true });
  put('assets.json', { from: 'media', sounds: '../../../../../reference/stories/snd', fonts: '../../../../../reference/stories/fonts', files });
  put('theme.json', { colors: { paper: '#f6eedc', ink: '#2a2119', accent: '#b3361f', mark: '#d98a1f' }, fonts: { text: 'Literata, serif', title: 'Oranienbaum, serif' }, ...theme });
  for (const [id, s] of Object.entries(scenes)) put(`scenes/${id}.json`, { format: 1, id, ...s });
  return dir;
}
const opened = [];
after(async () => { for (const b of opened) await b.close().catch(() => undefined) });
const page = async (dir, options = {}) => { const out = `${dir}-web`; await build(dir, out); const site = await serve(out), b = await open(site.url, { pixels: 1e5, ...options }); opened.push(b.browser); return { ...b, async close() { await b.browser.close(); site.close() } } };
const until = (p, f, arg) => p.waitForFunction(f, arg, { timeout: 20000 });
const state = p => p.evaluate(() => { const s = window.__sm.state(); return { beat: s.beat, scene: s.scene, u: s.u, ride: s.ride, game: s.run?.game } });

before(() => {
  rmSync(BOX, { recursive: true, force: true }); mkdirSync(MEDIA, { recursive: true });
  for (const [n, c] of [['a', 'steelblue'], ['b', 'olive'], ['c', 'brown']]) ff('-f', 'lavfi', '-i', `color=${c}:s=640x450`, '-frames:v', '1', join(MEDIA, `${n}.png`));
  ff('-f', 'lavfi', '-i', 'testsrc=s=640x450:d=2:r=12', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', join(MEDIA, 'v.mp4'));
  ff('-f', 'lavfi', '-i', 'testsrc=s=640x450:d=10:r=5', '-f', 'lavfi', '-i', 'sine=d=10', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', join(MEDIA, 'long.mp4'));
});
after(() => rmSync(BOX, { recursive: true, force: true }));

test('сборник открывает сказку с карты и возвращает на то же место', async () => {
  for (const t of ['one', 'two']) story(t, { ink: `#scene:s\nСказка ${t}. #id:${t}1\n-> END\n`, scenes: { s: { bg: 'bg/b' } }, files: { 'bg/b': 'b.png' } });
  const on = { t1: [.3, .5], t2: [.7, .5], out: [.5, .8] };
  const dir = story('shelf', {
    ink: `-> map\n=== map ===\n#scene:map\nКуда? #id:m\n+ [Первая #id:t1] -> a\n+ [Вторая #id:t2] -> b\n+ [Хватит #id:out] Пока. #id:bye\n  -> END\n=== a ===\n>>> game tale #id:ga\n+ [конец #out:done] -> map\n=== b ===\n>>> game tale #id:gb\n+ [конец #out:done] -> map\n`,
    scenes: { map: { bg: 'bg/a', driver: 'click', on, beats: { ga: { play: { tale: { tale: 'one' } } }, gb: { play: { tale: { tale: 'two' } } } } } }, files: { 'bg/a': 'a.png' }, more: { tales: { one: '../one', two: '../two' } },
  });
  const p = await page(dir);
  await p.page.evaluate(() => window.__sm.open([], 0, 1));
  for (const [pick, text] of [['t1', 'Сказка one.'], ['t2', 'Сказка two.']]) {
    await until(p.page, () => window.__sm.state().settled && window.__sm.state().beat === 'm');
    await p.page.click(`.sm-choice:not(.off) [data-id=${pick}]`);
    await until(p.page, () => document.querySelector('iframe.tale')?.contentWindow?.__sm);
    const tale = p.page.frames()[1];
    await tale.click('.sm-title nav .word'); await tale.waitForFunction(() => window.__sm.state().settled);
    assert.equal((await tale.textContent('.sm-card:not(.off)')).trim(), text);
    await tale.click('.sm-pause'); if (await tale.locator('.sm-sheet').isHidden()) await tale.click('.sm-pause');
    await tale.click('.sm-sheet >> text=Закрыть историю');
    await until(p.page, () => !document.querySelector('iframe') && window.__sm.state().beat === 'm' && !window.__sm.state().ride);
    assert.equal((await state(p.page)).scene, 'map');
  }
  const plan = [['t1'], ['ga', 'done'], ['t2'], ['gb', 'done'], ['out']];
  assert.deepEqual((await walk(p.page, plan)).taken, plan);
  assert.deepEqual(p.errors, []);
  await p.close();
});

test('бот идёт по случившимся решениям, даже если они разошлись с планом', async () => {
  const dir = story('astray', {
    ink: '#scene:a\nРаз. #id:r1\n>>> game find #id:g1\n+ [Нашла #out:win] -> extra\n+ [Нет #out:lose] -> roof\n=== extra ===\nЛишний выбор. #id:r2\n+ [Туда #id:x1] -> roof\n+ [Сюда #id:x2] -> roof\n=== roof ===\nКрыша. #id:r3\n>>> game reins #id:g2\n+ [Устояла #out:win] -> last\n+ [Упала #out:lose] -> last\n=== last ===\nКонец? #id:r4\n+ [Да #id:c1] Да. #id:r5\n  -> END\n+ [Нет #id:c2] Нет. #id:r6\n  -> END\n',
    scenes: { a: { bg: 'bg/a', driver: 'click', play: { find: { spots: [[.5, .5, .1, 'spot']] }, reins: { sec: 20 } } } }, files: { 'bg/a': 'a.png' }, strings: { spot: 'Ключ' },
  });
  const p = await page(dir), done = await walk(p.page, [['g1', 'lose'], ['g2', 'lose'], ['c2']]);
  assert.deepEqual(done.taken, [['g1', 'win'], ['x1'], ['g2', 'lose'], ['c2']]);
  assert.deepEqual(p.errors, []);
  await p.close();
});

test('бот останавливается, если план кончился, а история ходит по кругу', async () => {
  const dir = story('ring', { ink: '-> map\n=== map ===\n#scene:map\nКуда? #id:m\n+ [Снова #id:again] -> map\n+ [Хватит #id:out] Пока. #id:bye\n  -> END\n', scenes: { map: { bg: 'bg/a', driver: 'click' } }, files: { 'bg/a': 'a.png' } });
  const p = await page(dir);
  await assert.rejects(walk(p.page, [['again']]), /ходит по кругу на m/);
  await p.close();
});

async function studio(dir, w, h, mode) {
  const out = `${dir}-web`; await build(dir, out, mode);
  writeFileSync(join(out, 'studio.html'), `<iframe src="index.html" style="width:${w}px;height:${h}px"></iframe><script>
    const f = document.querySelector('iframe'), wait = new Map(), events = window.events = []; let n = 0;
    f.onload = () => { const { port1, port2 } = new MessageChannel(); port1.onmessage = e => { if (e.data.event) return events.push(e.data); wait.get(e.data.id)(e.data) }; window.call = (cmd, more) => new Promise(r => { wait.set(++n, r); port1.postMessage({ id: n, cmd, ...more }) }); f.contentWindow.postMessage({ storymaker: 'connect' }, '*', [port2]) };
  </script>`);
  const site = await serve(out), b = await open(site.url, {}).catch(e => { throw e }), p = b.page;
  await p.goto(`${site.url}studio.html`); await until(p, () => window.events.some(e => e.event === 'ready'));
  const call = (cmd, more) => p.evaluate(([c, m]) => window.call(c, m), [cmd, more]);
  return { p, b, site, call };
}

test('студия ведёт историю по каналу', async () => {
  const dir = story('studio', { ink: '#scene:a\nРаз. #id:r1\nДва. #id:r2\n#scene:b\nТри. #id:r3\n-> END\n', scenes: { a: { bg: 'bg/a', fx: [{ id: 'rain', power: .3 }], toys: [[.5, .5, .2, 'glow']] }, b: { bg: 'bg/b' } }, files: { 'bg/a': 'a.png', 'bg/b': 'b.png' } });
  const { p, b, site, call } = await studio(dir, 900, 600);
  assert.equal((await call('open', { beat: 'r2', seed: 3 })).ok, true);
  await until(p, () => window.events.some(e => e.event === 'at' && e.data.beat === 'r2'));
  await p.waitForTimeout(800);
  assert.equal((await call('state')).result.seed, 3);
  const [knob] = (await call('knobs')).result;
  assert.deepEqual([knob.path, knob.value], ['scenes/a.json#/fx/0/power', .3]);
  assert.deepEqual((await call('tune', { param: knob.path, value: .9 })).result, { [knob.path]: .9 });
  assert.equal((await call('knobs')).result[0].value, .9);
  await call('tune', { reset: true }); assert.equal((await call('knobs')).result[0].value, .3);
  const items = (await call('pick', { x: 450, y: 300 })).result;
  assert.deepEqual(items.map(i => i.kind), ['toy', 'fx', 'background']);
  assert.equal(items.at(-1).path, 'scenes/a.json#/bg');
  const texts = (await call('pick', { rect: [0, 0, 900, 600] })).result; assert.equal(texts[0].path, 'main.ink#r2');
  await call('freeze'); assert.equal((await call('state')).result.paused, true); await call('resume');
  await call('seek', { u: 2 }); await until(p, () => window.events.some(e => e.event === 'at' && e.data.beat === 'r3'));
  assert.ok(await p.evaluate(() => window.events.some(e => e.event === 'save')));
  assert.equal((await call('нет')).ok, false);
  assert.deepEqual(b.errors, []);
  await b.browser.close(); site.close();
});

test('студия видит и меняет вид перехода', async () => {
  const dir = story('enter', { ink: '#scene:a\nРаз. #id:r1\n#scene:b\nДва. #id:r2\nТри. #id:r3\n#scene:c\nЧетыре. #id:r4\n-> END\n', scenes: { a: { bg: 'bg/a' }, b: { bg: 'bg/b' }, c: { bg: 'bg/a', beats: { r4: { enter: { id: 'ink', tint: '#ff0000', sec: 2 } } } } }, files: { 'bg/a': 'a.png', 'bg/b': 'b.png' } });
  const plain = await build(dir, `${dir}-web`), lean = readFileSync(join(`${dir}-web`, 'app.js'), 'utf8');
  assert.deepEqual([...plain.read.used.transition].sort(), ['fade', 'ink', 'soft']); assert.doesNotMatch(lean, /Тушь|Кирпичи/);
  const { p, b, site, call } = await studio(dir, 900, 600, { draft: true }), inner = p.frames()[1];
  const look = async () => (await inner.locator('.sm').screenshot()).toString('base64');
  await call('open', { beat: 'r1' }); await inner.waitForFunction(() => window.__sm.state().settled); await call('freeze');
  assert.equal((await call('enter')).result, null);
  await call('seek', { u: .5 });
  const got = await call('enter'); assert.equal(got.error, undefined);
  const first = got.result, path = 'scenes/b.json#/enter';
  assert.deepEqual([first.u, first.path, first.value], [1, path, { id: 'soft', sec: 1.5 }]);
  assert.ok(first.kinds.length > 36 && first.kinds.some(k => k.id === 'bricks' && k.name === 'Кирпичи'));
  await p.waitForTimeout(3000); const soft = await look();
  assert.deepEqual((await call('enter', { kind: 'bricks', sec: 2.5 })).result.value, { id: 'bricks', sec: 2.5 });
  const now = (await call('state')).result; assert.equal(now.u, .5); assert.deepEqual(now.tune, { [path]: { id: 'bricks', sec: 2.5 } });
  await p.waitForTimeout(3000); assert.notEqual(await look(), soft); if (process.env.SHOTS) for (const kind of ['soft', 'bricks', 'gate', 'ink']) { await call('enter', { kind }); await p.waitForTimeout(3000); await inner.locator('.sm').screenshot({ path: `${process.env.SHOTS}/${kind}.jpg`, type: 'jpeg' }) }
  assert.equal((await call('enter', { u: 2 })).result.u, 1);
  await call('tune', { reset: true }); assert.deepEqual((await call('state')).result.tune, {}); assert.equal((await call('enter')).result.value.id, 'soft');
  await call('tune', { param: path, value: { id: 'gate', sec: 1 } }); assert.deepEqual((await call('enter')).result.value, { id: 'gate', sec: 1 });
  const last = (await call('enter', { u: 3, kind: 'gate' })).result;
  assert.deepEqual([last.path, last.value], ['scenes/c.json#/beats/r4/enter', { id: 'gate', tint: '#ff0000', sec: 2 }]);
  assert.equal((await call('enter', { u: 3, kind: 'cut' })).result.value.tint, undefined);
  assert.match((await call('enter', { kind: 'нет' })).error, /нет перехода/); assert.match((await call('enter', { sec: 90 })).error, /от 0.3 до 5/);
  assert.deepEqual(b.errors, []);
  await b.browser.close(); site.close();
});

test('«Указать» на узком экране находит лицо, варианты и громкость', async () => {
  const dir = story('point', { ink: '#scene:a\nanna: Раз. #id:r1\nКуда? #id:r2\n+ [Туда #id:q1] Там. #id:r3\n+ [Сюда #id:q2] Тут. #id:r4\n- -> END\n', scenes: { a: { bg: 'bg/a', driver: 'click', cast: { anna: { x: .4, height: .6 } }, sound: { rain: .3, music: ['mbox', .2] }, tall: { sound: { rain: .1 } } } }, files: { 'bg/a': 'a.png' }, theme: { sound: { wind: .4 } }, heroes: { anna: { name: 'Анна', color: '#b3361f', mood: 'calm', moods: { calm: 'b.png' } } } });
  const { p, b, site, call } = await studio(dir, 358, 472), inner = p.frames()[1], pick = async (x, y) => (await call('pick', { x, y })).result;
  await call('open', { beat: 'r1' }); await inner.waitForFunction(() => window.__sm.state().settled && window.__sm.game.lift > .15); await p.waitForTimeout(1500);
  const top = 1 - .6 - await inner.evaluate(() => window.__sm.game.lift);
  assert.deepEqual((await pick(.4 * 358, (top + .03) * 472))[0], { kind: 'hero', id: 'anna', path: 'scenes/a.json#/cast/anna', x: .4, y: 0, height: .6 });
  assert.ok(!(await pick(.4 * 358, (top - .03) * 472)).some(i => i.kind === 'hero'));
  const text = await inner.evaluate(() => { const r = document.querySelector('.sm-card:not(.off) .text p').getBoundingClientRect(); return [r.left + 8, r.top + r.height / 2] });
  assert.equal((await pick(...text))[0].kind, 'text');
  assert.deepEqual((await call('knobs')).result.map(k => [k.name, k.path, k.value]), [['rain.power', 'scenes/a.json#/tall/sound/rain', .1], ['mbox.power', 'scenes/a.json#/sound/music/1', .2], ['wind.power', 'theme.json#/sound/wind', .4]]);
  await call('tune', { param: 'scenes/a.json#/sound/music/1', value: .7 }); assert.equal((await call('knobs')).result[1].value, .7);
  await call('open', { beat: 'r2' }); await inner.waitForSelector('.sm-choice:not(.off) .opt');
  const last = await inner.evaluate(() => { const r = [...document.querySelectorAll('.sm-choice:not(.off) .opt')].at(-1).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] });
  const [item] = await pick(...last); assert.deepEqual([item.kind, item.id], ['text', 'r2']);
  assert.equal((await call('state')).result.language, 'ru'); assert.ok(await p.evaluate(() => window.events.some(e => e.event === 'at' && e.data.language === 'ru')));
  assert.deepEqual(b.errors, []);
  await b.browser.close(); site.close();
});

test('настроение, видео и голос', async () => {
  const dir = story('mood', { ink: 'VAR dread = 0\n#scene:a\nТихо. #id:r1\n~ dread = 10\nСтрашно. #id:r2\n-> END\n', scenes: { a: { bg: 'bg/v' } }, files: { 'bg/v': { src: 'a.png', video: 'v.mp4' } }, theme: { moods: { dread: { var: 'dread', from: [0, 10], frame: '#500000', fx: { fog: .8 }, sound: { heart: .4 } } } } });
  mkdirSync(join(dir, 'voice/ru'), { recursive: true }); ff('-f', 'lavfi', '-i', 'sine=d=1.2', join(dir, 'voice/ru/r1.mp3'));
  const p = await page(dir), pixel = () => p.page.evaluate(() => new Promise(r => requestAnimationFrame(() => { const c = document.createElement('canvas'), s = document.querySelector('.sm-stage canvas, canvas.sm-stage'); c.width = c.height = 40; const x = c.getContext('2d'); x.drawImage(s, 0, 0, 40, 40); r(new Set([...x.getImageData(0, 0, 40, 40).data].map(v => v >> 5)).size) })));
  await p.page.click('.sm-title nav .word');
  await until(p.page, () => window.__sm.game.sound.speaking);
  await until(p.page, () => !window.__sm.game.sound.speaking);
  assert.equal(await p.page.evaluate(() => Number(document.querySelector('.sm-mood').style.opacity)), 0);
  await p.page.waitForTimeout(700); assert.ok(await pixel() > 3, 'видео рисуется вместо картинки');
  await p.page.keyboard.press('ArrowDown'); await until(p.page, () => window.__sm.state().beat === 'r2' && !window.__sm.state().ride);
  await until(p.page, () => Number(document.querySelector('.sm-mood').style.opacity) > .9);
  assert.deepEqual(await p.page.evaluate(() => window.__sm.game.looks[1].fx.map(f => f.id)), ['fog']);
  assert.deepEqual(p.errors, []);
  await p.close();
});

test('поворот экрана посреди игры и протирание с клавиатуры', async () => {
  const dir = story('turn', { ink: '#scene:a\nВперёд. #id:r1\n>>> game reins #id:g\n+ [да #out:win] Доехали. #id:r2\n-> rub\n=== rub ===\n#scene:c\nСотри. #id:r3\nГотово. #id:r4\n-> END\n', scenes: { a: { bg: 'bg/a', driver: 'click', play: { reins: { sec: 6 } } }, c: { bg: 'bg/c', beats: { r3: { act: { id: 'rub', spots: [[.4, .5], [.6, .5]] } } } } }, files: { 'bg/a': 'a.png', 'bg/c': 'c.png' } });
  const p = await page(dir);
  await p.page.evaluate(() => window.__sm.open([], 'g', 1)); await until(p.page, () => window.__sm.state().run?.game);
  await p.page.setViewportSize({ width: 390, height: 844 }); await p.page.waitForTimeout(700);
  const t = Date.now();
  for (;;) { const s = await p.page.evaluate(() => ({ ...window.__sm.want('win'), end: window.__sm.game.tape.decisions.length })); if (s.end) break; assert.ok(Date.now() - t < 6e4, 'игра не дошла до конца'); await p.page.mouse.move(s.x, s.y); await (s.down ? p.page.mouse.down() : p.page.mouse.up()); await p.page.waitForTimeout(16) }
  await p.page.mouse.up();
  await p.page.evaluate(() => window.__sm.open([['g', 'win']], 'r3', 1)); await until(p.page, () => window.__sm.state().run);
  const stop = Date.now() + 40000;
  while ((await state(p.page)).beat === 'r3' && Date.now() < stop) { await p.page.keyboard.press('Enter'); await p.page.waitForTimeout(150) }
  assert.equal((await state(p.page)).beat, 'r4');
  assert.deepEqual(p.errors, []);
  await p.close();
});

test('линтер ловит то, что ломает историю', async () => {
  const base = { ink: '#scene:a\n#about: секрет автора\nСлово. #id:r1\n-> END\n', scenes: { a: { bg: 'bg/a' } }, files: { 'bg/a': 'a.png' } }, bad = async (name, more) => (await read(story(name, { ...base, ...more }))).bad.join('\n');
  assert.equal(await bad('ok', {}), '');
  assert.doesNotMatch((await read(story('ok', base))).ink, /секрет/);
  assert.match((await read(story('ok', base), false)).ink, /секрет/);
  assert.match(await bad('inline', { ink: 'VAR x = true\n#scene:a\nСлово {x: да|нет}. #id:r1\n-> END\n' }), /условие внутри реплики/);
  assert.equal(await bad('start', { ink: 'VAR x = true\n#scene:a\n{x: Слово. #id:r1}\nДва. #id:r2\n-> END\n' }), '');
  assert.match(await bad('font', { ink: '#scene:a\nСлово 漢. #id:r1\n-> END\n' }), /нет букв 漢/);
  assert.match(await bad('pale', { theme: { colors: { paper: '#ffffff', ink: '#bbbbbb', accent: '#b3361f', mark: '#d98a1f' } } }), /контраст/);
  assert.match(await bad('dusty', { scenes: { a: { bg: 'bg/a', fx: ['snow', 'rain'] } } }), /частицами больше одного/);
  assert.match(await bad('movie', { files: { 'bg/a': { src: 'a.png', video: 'long.mp4' } } }), /можно до 8[\s\S]*есть звук/);
  assert.match(await bad('mute', { scenes: { a: { bg: 'bg/a', act: 'taps' } } }), /strings\/ru.json: нет taps.word/);
  assert.match(await bad('stub', { ink: '#scene:a\n#about: море\n… #stub #id:r1\n-> END\n' }), /заглушка/);
});

test('проверка находит реплики, которые зависят от двух выборов сразу', async () => {
  const dir = story('pair', {
    ink: 'VAR x = false\n#scene:a\nРаз. #id:r1\n+ [Да #id:c1]\n  ~ x = true\n+ [Нет #id:c2]\n- Два. #id:r2\n+ [Молчать #id:c3]\n+ [Сказать #id:c4]\n  { x:\n    Знаю. #id:r3\n  - else:\n    Не знаю. #id:r4\n  }\n- { false: Никогда. #id:r5 }\nКонец. #id:r6\n-> END\n',
    scenes: { a: { bg: 'bg/a' } }, files: { 'bg/a': 'a.png' },
  });
  const { walked, warn, bad } = await read(dir);
  assert.deepEqual(bad, []);
  for (const id of ['r3', 'r4']) assert.ok(walked.all.some(r => r.tape.beats.some(b => b.id === id)), id);
  assert.deepEqual(walked.unseen, ['r5']); assert.match(warn.join(), /не нашёл пути к репликам r5/);
});

test('деталь истории проверяется на её картинках и с её параметрами', async () => {
  const dir = story('own', { ink: '#scene:a\nСлово. #id:r1\n>>> game knock #id:g1\n+ [да #out:win]\n+ [нет #out:lose]\n- Два. #id:r2\n-> END\n', scenes: { a: { bg: 'bg/a', z: 1.2, play: { knock: { count: 5 } } } }, files: { 'bg/a': 'a.png' }, strings: { 'taps.word': 'Стук' } });
  cpSync(join(ROOT, 'lib/play/taps'), join(dir, 'lib/play/knock'), { recursive: true });
  const at = join(dir, 'lib/play/knock'), pass = JSON.parse(readFileSync(join(at, 'part.json'), 'utf8'));
  writeFileSync(join(at, 'part.json'), JSON.stringify({ ...pass, id: 'knock' }));
  writeFileSync(join(at, 'part.ts'), readFileSync(join(at, 'part.ts'), 'utf8').replace('h.done()', "h.done(v ? 'win' : 'lose')"));
  const to = join(BOX, 'stories', '.own'), { trial } = await import('../tools/showcase.mjs');
  trial(to, passports(dir), ['play', 'knock'], dir);
  const r = await read(to), { bg, z, play } = r.scenes.part;
  assert.deepEqual([r.bad, bg, z, play], [[], 'bg/a', 1.2, { knock: { count: 5 } }]);
  assert.deepEqual(r.walked.beats.find(b => b.gate?.kind === 'game').gate.outs.map(o => o.id), ['win', 'lose']);
});

test('быстрые касания не выбирают ответ, которого ещё не видно', async () => {
  const dir = story('hasty', { ink: '#scene:a\nРаз. #id:r1\nДва. #id:r2\n+ [Да #id:c1]\n+ [Нет #id:c2]\n- Три. #id:r3\n-> END\n', scenes: { a: { bg: 'bg/a', driver: 'click' } }, files: { 'bg/a': 'a.png' } });
  const made = () => p.evaluate(() => window.__sm.game.tape.decisions.length);
  const { page: p, close } = await page(dir, { tall: true, still: true });
  await p.evaluate(() => window.__sm.open([], 1, 7));
  const spot = await p.waitForFunction(() => { const r = document.querySelector('.sm-choice .opt')?.getBoundingClientRect(); return r?.width ? [r.x + r.width / 2, r.y + r.height / 2] : null }).then(h => h.jsonValue());
  await p.evaluate(([x, y]) => new Promise(done => {
    const box = document.querySelector('.sm-choice'), tap = () => { if (box.classList.contains('off')) return requestAnimationFrame(tap); requestAnimationFrame(() => { document.elementFromPoint(x, y).click(); done() }) };
    tap();
  }), spot);
  await p.waitForTimeout(500);
  assert.equal(await made(), 0, 'касание раньше времени');
  await p.click('.sm-choice:not(.off) .opt[data-id=c1]');
  await until(p, () => window.__sm.game.tape.decisions.length === 1);
  await close();
});

test('длинное имя не выталкивает меню с титула', async () => {
  const name = 'Девочка находит дверь в подвале библиотеки, за ней тот же подвал', sub = 'Короткая история о том, что бывает, если открыть не ту дверь и не вернуться к ужину.';
  const more = { credits: ['credit.engine'], endings: [{ id: 'far', mood: 'good' }, { id: 'near', mood: 'good' }] };
  const dir = story('long', { ink: '#scene:a\nРаз. #id:r1\n+ [Да #id:c1] Да. #id:r2 #ending:far.good\n-> END\n+ [Нет #id:c2] Нет. #id:r3 #ending:near.good\n-> END\n', scenes: { a: { bg: 'bg/a' } }, files: { 'bg/a': 'a.png' }, more, strings: { 'story.title': name, 'story.sub': sub, 'ending.far': 'Там', 'ending.near': 'Тут', 'credit.engine': 'Движок' } });
  const { page: p, close } = await page(dir);
  await p.evaluate(() => { window.__sm.open([], 0, 7); window.__sm.game.sound.start() });
  await p.reload();
  for (const [width, height] of [[1440, 900], [1408, 792], [390, 844], [844, 390], [320, 568]]) {
    await p.setViewportSize({ width, height }); await p.waitForTimeout(400);
    const [lost, size] = await p.evaluate(() => [[...document.querySelectorAll('.sm-title :is(h1, .word)')].filter(e => { const r = e.getBoundingClientRect(); return r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight }).map(e => e.textContent), parseFloat(getComputedStyle(document.querySelector('.sm-title h1')).fontSize)]);
    assert.deepEqual(lost, [], `${width}×${height}`); assert.ok(size >= 16, `${width}×${height}: буквы ${size}`);
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${width}.jpg`, type: 'jpeg' });
  }
  await close();
});

test('маршрут рисует линию, а не заливку', async () => {
  const pts = [[.36, .5], [.42, .2], [.48, .7], [.54, .25], [.6, .65], [.64, .4]];
  const dir = story('road', { ink: '#scene:s\nВ путь. #id:r1\n-> END\n', scenes: { s: { bg: 'bg/a', driver: 'swipe', form: { id: 'route', pts, to: [5] } } }, files: { 'bg/a': 'a.png' } });
  const p = await page(dir, { tall: true });
  await p.page.evaluate(() => window.__sm.open([], 0, 1));
  await until(p.page, () => { const l = document.querySelector('.road path'); return l && parseFloat(l.style.strokeDasharray) >= l.getTotalLength() - 1 });
  if (process.env.SHOT) await p.page.screenshot({ path: process.env.SHOT });
  const css = await p.page.evaluate(() => { const c = getComputedStyle(document.querySelector('.road path')); return [c.fill, c.stroke, c.strokeWidth] });
  assert.deepEqual(css, ['none', 'rgb(179, 38, 30)', '6px']);
  await p.close();
});

test('звук не ломается, когда страница проспала', async () => {
  const dir = story('late', { ink: '#scene:a\nРаз. #id:r1\n#scene:b\nДва. #id:r2\n-> END\n', scenes: { a: { bg: 'bg/a' }, b: { bg: 'bg/a', sound: { fire: .5 } } }, files: { 'bg/a': 'a.png' } });
  mkdirSync(join(dir, 'snd')); cpSync(join(ROOT, '../reference/stories/snd/fire.mp3'), join(dir, 'snd/fire.mp3')); writeFileSync(join(dir, 'snd/index.json'), '{"fire":{"bed":3}}');
  writeFileSync(join(dir, 'assets.json'), JSON.stringify({ ...JSON.parse(readFileSync(join(dir, 'assets.json'), 'utf8')), sounds: 'snd' }));
  const { page: p, errors, close } = await page(dir);
  await p.evaluate(() => {
    const real = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime').get, start = AudioBufferSourceNode.prototype.start;
    Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { get() { return Math.max(0, real.call(this) - 4) } });
    window.long = 0; AudioBufferSourceNode.prototype.start = function (...a) { if (a[2] > 1) window.long++; return start.apply(this, a) };
    window.__sm.open([], 0, 7); window.__sm.game.sound.start();
  });
  await p.waitForTimeout(5000); await p.evaluate(() => window.__sm.jump(1)); await p.waitForTimeout(4000);
  assert.deepEqual([...new Set(errors)].map(e => e.slice(0, 200)), []); assert.ok(await p.evaluate(() => window.long) > 0, 'звук не начался');
  await close();
});

test('история не читает и не трогает чужие файлы', async () => {
  const base = { ink: '#scene:a\nСлово. #id:r1\n-> END\n', scenes: { a: { bg: 'bg/a' } }, files: { 'bg/a': 'a.png' } }, prey = join(BOX, 'prey');
  mkdirSync(prey, { recursive: true }); writeFileSync(join(prey, 'secret.json'), '{"key":"тайна"}'); writeFileSync(join(prey, 'main.ink'), 'Чужая строка\n»: да\n«Нет»\n');
  const put = (dir, f, v) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), v) };
  const fails = async (name, more, why, spoil = () => {}) => { const dir = story(name, { ...base, ...more }), out = join(BOX, `${name}-out`); spoil(dir); await assert.rejects(build(dir, out), why, name); assert.ok(!existsSync(join(out, 'index.html')), name) };
  await fails('x-pic', { files: { 'bg/a': '../../../prey/secret.json' } }, /assets\.json bg\/a: путь ведёт/);
  await fails('x-hero', { heroes: { eva: { name: 'Ева', color: '#b3361f', mood: 'calm', moods: { calm: '../../../prey/secret.json' } } } }, /heroes\.json eva\.calm: путь ведёт/);
  await fails('x-tale', { more: { tales: { '../../../prey': '../x-pic' } } }, /story\.json: сказка \.\.\/\.\.\/\.\.\/prey, в имени/);
  assert.throws(() => execFileSync(process.execPath, [join(ROOT, 'tools/sm.mjs'), 'lint', story('x-far', { ...base, more: { tales: { far: '../../prey' } } })], { stdio: 'pipe' }), /сказка far лежит не рядом/);
  await fails('x-lang', { more: { languages: ['ru', '../en'] } }, /язык \.\.\/en/);
  await fails('x-ink', { ink: `INCLUDE ../../prey/main.ink\n${base.ink}` }, /INCLUDE .* ведёт за пределы/);
  const point = (dir, more) => writeFileSync(join(dir, 'assets.json'), JSON.stringify({ ...JSON.parse(readFileSync(join(dir, 'assets.json'), 'utf8')), ...more }));
  await fails('x-snd', {}, /index\.json: звук \.\.\/\.\.\/evil/, dir => { put(dir, 'snd/index.json', '{"../../evil":{}}'); point(dir, { sounds: 'snd' }) });
  await fails('x-font', {}, /fonts\.css: \.\.\/\.\.\/evil\.woff2/, dir => { put(dir, 'fonts/fonts.css', "@font-face{font-family:'Literata';src:url(../../evil.woff2)}"); point(dir, { fonts: 'fonts' }) });
  await fails('x-dir', {}, /assets\.json sounds: путь ведёт/, dir => { put(prey, 'index.json', '{}'); point(dir, { sounds: '../../prey' }) });
  await fails('x-link', {}, /more\.ink: ссылка ведёт/, dir => symlinkSync(join(prey, 'main.ink'), join(dir, 'more.ink')));
  const code = JSON.parse(readFileSync(join(ROOT, 'lib/play/taps/part.json'), 'utf8'));
  await fails('x-code', { strings: { 'taps.word': 'Стук' }, scenes: { a: { bg: 'bg/a', act: { ...code.example, id: 'spy' } } } }, /деталь берёт файл за пределами/, dir => {
    put(dir, 'lib/play/spy/part.json', JSON.stringify({ ...code, id: 'spy' })); put(dir, 'lib/play/spy/part.ts', "import key from '../../../../../prey/secret.json';\nexport default () => ({ tick() {}, want: () => key });\n");
  });
  assert.equal(readFileSync(join(prey, 'main.ink'), 'utf8'), 'Чужая строка\n»: да\n«Нет»\n');
  assert.ok(existsSync(join(prey, 'secret.json')));
});

test('сказка внутри истории берёт картинки, звуки и шрифты у неё, но не дальше', async () => {
  const base = { ink: '#scene:a\nСлово. #id:r1\n-> END\n', scenes: { a: { bg: 'bg/a' } }, files: { 'bg/a': 'a.png' } };
  const dir = story('home', { ...base, more: { tales: { wind: 'tales/wind' } } }), wind = story('home/tales/wind', { ...base, more: { id: 'wind', tales: {} } }), out = join(BOX, 'home-out');
  for (const path of ['snd', 'fonts']) cpSync(join(ROOT, '../reference/stories', path), join(dir, path), { recursive: true });
  rmSync(join(wind, 'media'), { recursive: true });
  const point = from => writeFileSync(join(wind, 'assets.json'), JSON.stringify({ from: '../../media', sounds: '../../snd', fonts: '../../fonts', files: { 'bg/a': 'a.png' }, ...from }));
  const sm = (...a) => { try { return execFileSync(process.execPath, [join(ROOT, 'tools/sm.mjs'), ...a], { encoding: 'utf8', stdio: 'pipe' }) } catch (e) { return `отказ ${e.stderr}` } };
  point({}); await build(dir, out); assert.ok(existsSync(join(out, 'tales/wind/fonts/fonts.css'))); assert.match(sm('lint', dir), /Всё сходится/);
  point({ from: '../../../media' }); cpSync(MEDIA, join(BOX, 'stories/media'), { recursive: true });
  await assert.rejects(build(dir, `${out}-no`), /assets\.json bg\/a: путь ведёт/); assert.match(sm('lint', dir), /отказ .*сказка wind: assets\.json bg\/a: путь ведёт/);
  assert.match(sm('build', wind, `${out}-flag`, '--inner', BOX), /отказ [\s\S]*путь ведёт/);
});

test('медиа черновика подключается ссылкой только через SM_MEDIA', async () => {
  const dir = story('draft', { ink: '#scene:a\nСлово. #id:r1\n-> END\n', scenes: { a: { bg: 'bg/a' } }, files: { 'bg/a': 'a.png' } }), store = join(BOX, 'draft-media'), third = join(BOX, 'third'), link = join(dir, 'media');
  const sm = (cmd, media, ...more) => { try { return execFileSync(process.execPath, [join(ROOT, 'tools/sm.mjs'), cmd, dir, ...more], { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, SM_MEDIA: media } }) } catch (e) { return `отказ ${e.stderr}` } };
  const aim = to => { rmSync(link); symlinkSync(to, link) }, no = /отказ [\s\S]*ссылка ведёт за пределы/;
  renameSync(link, store); symlinkSync(store, link); cpSync(store, third, { recursive: true });
  assert.match(sm('lint', store), /Всё сходится/); assert.match(sm('build', store, join(BOX, 'draft-out')), /файлов/); assert.ok(existsSync(join(BOX, 'draft-out/index.html')));
  assert.match(sm('lint', ''), no); assert.match(sm('build', '', join(BOX, 'draft-no')), no); assert.ok(!existsSync(join(BOX, 'draft-no')));
  aim(third); assert.match(sm('lint', store), no);
  aim(store); symlinkSync(store, join(dir, 'other')); assert.match(sm('lint', store), no); rmSync(join(dir, 'other'));
  symlinkSync(third, join(store, 'out')); assert.match(sm('lint', store), no); rmSync(join(store, 'out'));
  assert.match(sm('lint', store), /Всё сходится/);
});

test('движок бережёт устройство: качество, пауза, обрыв сети', async () => {
  const dir = story('lean', { ink: '#scene:a\nРаз. #id:r1\n#scene:b\nДва. #id:r2\n-> END\n', scenes: { a: { bg: 'bg/a' }, b: { bg: 'bg/b' } }, files: { 'bg/a': 'a.png', 'bg/b': 'b.png' } });
  const p = await page(dir), { page: q } = p;
  await until(q, () => window.__sm.state().picture);
  await q.evaluate(() => { const g = window.__sm; g.open([], 0, 1); window.draws = 0; const was = WebGL2RenderingContext.prototype.drawArrays; WebGL2RenderingContext.prototype.drawArrays = function (...a) { window.draws++; return was.apply(this, a) } });
  await until(q, () => window.__sm.state().settled);
  const rate = ms => q.evaluate(async ms => { let n = 0, on = true; const f = () => { n++; if (on) requestAnimationFrame(f) }; requestAnimationFrame(f); const d = window.draws, t = performance.now(); await new Promise(r => setTimeout(r, ms)); on = false; return { draws: window.draws - d, frames: n, sec: (performance.now() - t) / 1000 } }, ms);
  const run = await rate(1000); assert.ok(run.draws >= run.frames, JSON.stringify(run));
  await q.evaluate(() => window.__sm.game.pause(true)); await q.waitForTimeout(2500);
  const calm = await rate(2000); assert.ok(calm.draws <= 4 * calm.sec + 4, JSON.stringify(calm));
  await q.evaluate(() => { window.draws = 0; window.__sm.game.seek(.4) }); await until(q, () => window.draws > 0);
  await q.evaluate(() => window.__sm.game.pause(false));

  let off = true; const tried = {}; await q.route('**/a/*', r => { const u = r.request().url(); tried[u] = (tried[u] ?? 0) + 1; return off ? r.abort() : r.continue() });
  await q.reload(); await until(q, () => window.__sm); await q.waitForTimeout(12000);
  assert.ok(Math.max(...Object.values(tried)) >= 4); off = false;
  await until(q, () => window.__sm.state().picture);
  await p.close();

  const big = await open((await serve(`${dir}-web`)).url, { size: { width: 1600, height: 1200 } }); opened.push(big.browser);
  await until(big.page, () => window.__sm.state().picture);
  const sizes = await big.page.evaluate(() => {
    window.requestAnimationFrame = () => 0; WebGL2RenderingContext.prototype.drawArrays = () => {};
    const { gl, looks } = window.__sm.game, side = { look: looks[0], cam: [1, .5, .5], win: [.5, .5, .5, .5, 0, 0, 0, 0], fx: [], heroes: [], scroll: 0 }, f = { a: side, b: null, t: 0, enter: null, slide: 0, touch: null };
    return [1 / 60, 1 / 30].map((real, k) => { for (let i = 0; i < 600; i++) gl.draw(f, 100 + k * 100 + i * real, real / 4, real, [1600, 1200], '#000'); return gl.size[0] * gl.size[1] });
  });
  assert.ok(sizes[1] < 1.4e6, String(sizes));
  await big.browser.close();
});

test('ядро играет историю с пустой библиотекой', async () => {
  const dir = story('bare', { ink: '#scene:a\nРаз. #id:r1\n#scene:b\nДва. #id:r2\n-> END\n', scenes: { a: { bg: 'bg/a' }, b: { bg: 'bg/b' } }, files: { 'bg/a': 'a.png', 'bg/b': 'b.png' } });
  execFileSync('node', [join(ROOT, 'tools/sm.mjs'), 'build', dir, `${dir}-web`], { env: { ...process.env, SM_LIB: join(BOX, 'nolib') } });
  const site = await serve(`${dir}-web`), { browser, page, errors } = await open(site.url, { pixels: 1e5 });
  await page.evaluate(() => window.__sm.open([], 0, 1)); await until(page, () => window.__sm.state().settled);
  await page.keyboard.press('ArrowDown'); await until(page, () => window.__sm.state().beat === 'r2' && window.__sm.state().settled);
  assert.deepEqual(errors, []);
  await browser.close(); site.close();
});

test('один свайп листает ровно один слайд и идёт за пальцем', async () => {
  const ids = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'];
  for (const driver of ['scroll', 'swipe']) {
    const dir = story(`flick-${driver}`, { ink: `${ids.map((r, i) => `#scene:s${i}\nКадр ${i + 1}. #id:${r}`).join('\n')}\n-> END\n`, scenes: Object.fromEntries(ids.map((_, i) => [`s${i}`, { bg: `bg/${'abc'[i % 3]}` }])), files: { 'bg/a': 'a.png', 'bg/b': 'b.png', 'bg/c': 'c.png' }, more: { driver } });
    const p = await page(dir, { tall: true }), cdp = await p.page.context().newCDPSession(p.page), W = 390, H = 844;
    const at = async beat => { await until(p.page, b => window.__sm.state().settled && window.__sm.state().beat === b, beat); await p.page.waitForTimeout(250); assert.equal((await state(p.page)).beat, beat) };
    const swipe = async (dx, dy, ms = 120, hold) => {
      const x = W / 2 - dx * W / 2, y = H / 2 - dy * H / 2, put = (type, k) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx * W * k, y: y + dy * H * k }] });
      await put('touchStart', 0);
      for (let i = 1; i <= 8; i++) { await p.page.waitForTimeout(ms / 8); await put('touchMove', i / 8); if (i === 4) await hold?.() }
      await put('touchEnd', 1);
    };
    await p.page.evaluate(() => window.__sm.open([], 0, 1)); await at('r1');
    await swipe(-.6, 0); await at('r2');
    await swipe(0, -.6); await at('r3');
    await swipe(.6, 0); await at('r2');
    await swipe(0, .6); await at('r1');
    await swipe(0, -.95, 1600); await at('r2');
    await swipe(-.8, 0, 1200, async () => { await p.page.waitForTimeout(300); const { u } = await state(p.page); assert.ok(u > 1.2 && u < 1.8, `переход идёт за пальцем: ${u}`) }); await at('r3');
    await swipe(-.05, 0, 500); await at('r3');
    await p.page.mouse.move(W / 2, H / 2);
    await p.page.mouse.wheel(0, 100); await at('r4');
    const roll = list => p.page.evaluate(list => { for (const [deltaX, deltaY] of list) document.querySelector('canvas').dispatchEvent(new WheelEvent('wheel', { deltaX, deltaY, bubbles: true })) }, list);
    await roll(Array.from({ length: 40 }, (_, i) => [0, 60 * .92 ** i])); await at('r5');
    await roll(Array(12).fill([-40, 0])); await at('r4');
    assert.deepEqual(p.errors, []);
    await p.close();
  }
});

test('поворот, возврат пальца и меню не ломают слайд', async () => {
  const dir = story('hold', { ink: '#scene:a\nРаз. #id:r1\n#scene:b\nДва. #id:r2\n#scene:c\nКуда? #id:r3\n+ [Туда #id:q1] Там. #id:r4\n+ [Сюда #id:q2] Тут. #id:r5\n-\n-> END\n', scenes: Object.fromEntries(['a', 'b', 'c'].map(x => [x, { bg: `bg/${x}` }])), files: { 'bg/a': 'a.png', 'bg/b': 'b.png', 'bg/c': 'c.png' }, more: { driver: 'scroll' } });
  const p = await page(dir), settled = beat => until(p.page, b => window.__sm.state().settled && window.__sm.state().beat === b, beat), text = () => p.page.$eval('.sm-card:not(.off)', e => e.textContent);
  await p.page.evaluate(() => window.__sm.open([], 0, 1)); await settled('r1');
  await p.page.setViewportSize({ width: 420, height: 800 }); await until(p.page, () => window.__sm.state().screen.shape === 'tall');
  assert.match(await text(), /Раз/);
  await p.page.mouse.move(300, 300); await p.page.mouse.down(); await p.page.mouse.move(180, 300, { steps: 4 });
  await until(p.page, () => window.__sm.state().u > .15);
  await p.page.mouse.move(300, 300, { steps: 4 }); await until(p.page, () => window.__sm.state().u === 0);
  await p.page.mouse.move(180, 300, { steps: 4 }); await until(p.page, () => window.__sm.state().u > .15);
  await p.page.evaluate(() => { window.__sm.game.pause(true) }); await p.page.mouse.up(); await p.page.waitForTimeout(500);
  assert.ok((await state(p.page)).ride, 'под меню переход стоит');
  await p.page.evaluate(() => { window.__sm.game.pause(false) }); await settled('r1');
  await p.page.keyboard.press('ArrowDown'); await settled('r2'); await p.page.keyboard.press('ArrowDown'); await settled('r3');
  await p.page.setViewportSize({ width: 900, height: 600 }); await until(p.page, () => window.__sm.state().screen.shape === 'wide');
  assert.equal(await p.page.locator('.sm-choice:not(.off) .opt').count(), 2);
  assert.deepEqual(p.errors, []);
  await p.close();
});

test('поиск проходится с клавиатуры, фонарик включается сам', async () => {
  const dir = story('seek', { ink: '#scene:a\nИщи. #id:r1\n>>> game search #id:g\n+ [да #out:win]\n- Всё. #id:r2\n-> END\n', scenes: { a: { bg: 'bg/a', driver: 'click', play: { search: { items: [[.03, .5, .06, 'x']], sec: 300, dark: true } } } }, files: { 'bg/a': 'a.png' }, strings: { x: 'Вещь' } });
  const p = await page(dir, { tall: true });
  await p.page.evaluate(() => window.__sm.open([], 'r1', 1)); await until(p.page, () => window.__sm.state().settled); await p.page.keyboard.press('Enter'); await until(p.page, () => document.querySelector('.search'));
  await p.page.mouse.click(195, await p.page.$eval('.search', e => e.getBoundingClientRect().top + 12)); assert.equal(await p.page.locator('.miss').count(), 0);
  await p.page.keyboard.down('ArrowLeft');
  await until(p.page, () => { const r = document.querySelector('.cross').getBoundingClientRect(); return r.left + r.width / 2 < 40 });
  await p.page.keyboard.up('ArrowLeft'); await p.page.keyboard.press('Enter');
  await until(p.page, () => window.__sm.state().beat === 'r2');
  assert.deepEqual(p.errors, []);
  await p.close();
});

test('меню проходится стрелками, пальцем и геймпадом, значков при чтении нет', async () => {
  const dir = story('ui', { ink: '#scene:a\nРаз. #id:r1\nКуда? #id:r2\n+ [Туда #id:q1] Там. #id:r3\n+ [Сюда #id:q2] Тут. #id:r4\nТам и остались. #id:r6 #ending:far.good\n-> END\n- Конец. #id:r5 #ending:fin.good\n-> END\n', scenes: { a: { bg: 'bg/a', driver: 'click' } }, files: { 'bg/a': 'a.png' }, strings: { 'ending.fin': 'Финал', 'ending.far': 'Далеко' }, more: { endings: [{ id: 'fin', mood: 'good' }, { id: 'far', mood: 'good' }] } });
  const p = await page(dir, { tall: true }), { page: q } = p, press = async k => { await q.keyboard.press(k); await q.waitForTimeout(60) };
  const lit = () => q.evaluate(() => document.querySelector('.word.lit')?.textContent ?? ''), beat = b => until(q, b => window.__sm.state().settled && window.__sm.state().beat === b, b), open = () => q.evaluate(() => window.__sm.screens.open), read = async b => { await beat(b); await until(q, () => document.querySelector('.sm-card.done:not(.off)')) };
  const small = () => q.evaluate(() => [...document.querySelectorAll('.word')].filter(e => e.offsetParent && !e.closest('.off')).filter(e => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height) < 43.5 }).map(e => e.textContent));
  assert.equal(await lit(), 'Начать'); await press('ArrowDown'); assert.equal(await lit(), 'Концовки'); await press('ArrowUp'); await press('ArrowUp'); assert.equal(await lit(), 'Настройки');
  assert.deepEqual(await small(), []);
  await press('Enter'); assert.equal(await open(), 'settings'); assert.deepEqual(await small(), []);
  await press('ArrowDown'); assert.match(await lit(), /Музыка/); await press('ArrowLeft'); await press('ArrowLeft');
  assert.equal(await q.locator('.row.lit').getAttribute('aria-valuenow'), '6'); assert.equal(await q.evaluate(() => JSON.parse(localStorage.getItem('sm.ui.settings')).music), .6);
  await press('Escape'); assert.equal(await open(), ''); assert.equal(await lit(), 'Настройки');
  await press('ArrowDown'); await press('Enter'); await read('r1');
  await until(q, () => !document.querySelector('.awake'));
  await until(q, () => getComputedStyle(document.querySelector('.sm-pause')).opacity === '0' && !document.querySelector('.sm svg'));
  await q.touchscreen.tap(200, 20); await q.waitForTimeout(150); assert.equal(await open(), ''); await q.touchscreen.tap(200, 20); await q.waitForTimeout(150); assert.equal(await open(), 'pause');
  await q.locator('.word', { hasText: 'Сохранения' }).tap(); await q.locator('.tile').nth(1).tap(); assert.equal(await q.evaluate(() => JSON.parse(localStorage.getItem('sm.ui.save.1')).beat), 'r1');
  await press('Escape'); await press('Escape'); assert.equal(await open(), '');
  await press('Enter'); await beat('r2'); await until(q, () => document.querySelector('.sm-choice:not(.off) .lit'));
  await press('ArrowDown'); assert.equal(await lit(), 'Сюда'); await press('Enter'); await beat('r4');
  await q.goBack().catch(() => undefined); await q.waitForTimeout(200); assert.equal(await open(), 'pause');
  await q.evaluate(() => {
    const down = globalThis.__down = new Set(); Object.defineProperty(navigator, 'getGamepads', { value: () => [{ buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.has(i) })), axes: [0, 0] }] });
    dispatchEvent(new Event('gamepadconnected'));
  });
  const button = i => q.evaluate(async i => { const heard = new Promise(go => { for (const type of ['keydown', 'click']) addEventListener(type, go, { capture: true, once: true }) }); globalThis.__down.add(i); await heard; globalThis.__down.clear(); for (let k = 0; k < 3; k++) await new Promise(requestAnimationFrame) }, i);
  await button(13); assert.equal(await lit(), 'Сохранения'); await button(0); assert.equal(await open(), 'saves'); await button(15); await button(0); assert.equal(await lit(), 'Вернуться сюда'); await button(0); await read('r1');
  await button(9); assert.equal(await open(), 'pause'); await button(1); assert.equal(await open(), ''); await button(0); await beat('r2');
  await until(q, () => document.querySelector('.sm-choice:not(.off) .lit')); await button(0); await read('r3'); await button(0); await read('r5'); await button(0); await until(q, () => window.__sm.screens.open.startsWith('ending'));
  await button(0); assert.equal(await open(), 'endings'); await button(1); assert.match(await open(), /^ending /);
  assert.deepEqual(p.errors, []);
  await p.close();
});
