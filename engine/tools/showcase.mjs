import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const ART = ['wawel/cover', 'muzyka/listen', 'svityaz/moons', 'minotaur/ship', 'katok/cover', 'grunwald/cover', 'vdova/light', 'halshany/gallery', 'shapka/path', 'kot/party', 'vseslav/hors', 'skaryna/sun', 'stach/dawn', 'wawel/pop'];
const FX = { water: 'svityaz/moons', fire: 'muzyka/fire', sway: 'muzyka/listen', flicker: 'stach/hall', fog: 'halshany/lake', stitch: 'muzyka/road', embers: 'vdova/smith', snow: 'kot/letter', rain: 'stach/storm', fireflies: 'svityaz/today', leaves: 'katok/road', petals: 'shapka/flowers', dust: 'halshany/bookold', bubbles: 'svityaz/flowers', flame: 'stach/corridor', blizzard: 'kot/letter', storm: 'svityaz/moons', hail: 'grunwald/storm', wind: 'shapka/path' };
const TOUCH = { ripple: 'svityaz/moons', light: 'stach/corridor', dark: 'stach/hall', fog: 'halshany/lake', blur: 'shapka/path', paper: 'skaryna/title', glint: 'grunwald/cover' };
const TINT = ['#1c1412', '#e9b25a', '#ffffff', '#0b1b28', '#c8602a'];
const FORM = {
  names: ['svityaz/moons', { text: 'names.show', p: [.5, .3] }, null],
  note: ['svityaz/moons', { p: [.5, .24], width: .6 }, ['Слова прямо на картинке']], big: ['wawel/pop', { p: [.5, .45], size: 15, anim: 'shout' }, ['БА-БАХ!']],
  comic: ['wawel/tiny', { panels: [['bg/shapka-talk'], ['bg/shapka-ears'], ['bg/shapka-tea']] }, ['Шла через лес.', 'Зашла к бабушке.', 'Осталась на чай.']],
  route: ['vseslav/way', { pts: [[.433, .56, 'pin.a', 'l'], [.47, .66], [.5, .74], [.56, .79], [.6, .86, 'pin.b', 'r']], to: [4] }, null], pins: ['halshany/moonclock', { pts: [[.72, .5, 'pin.clock', 'r'], [.2, .35, 'pin.window', 'u']] }, null],
};

const WORDS = [['fly', 'Вылетает'], ['bounce', 'Прыгает'], ['roll', 'Катится'], ['slam', 'Бух!'], ['flip', 'Табло'], ['swirl', 'Воронка'], ['shatter', 'Вдребезги'], ['burst', 'Взрыв'], ['cut', 'Разрез'], ['dust', 'В пыль'], ['melt', 'Тает'], ['float', 'Шарики'], ['neon', 'Неон'], ['cipher', 'Шифр']];
export const gameOuts = p => { const code = readFileSync(join(p.dir, 'part.ts'), 'utf8'), outs = [...new Set([...code.matchAll(/done\(([^)]*)\)/g)].flatMap(m => [...m[1].matchAll(/'(\w+)'/g)].map(w => w[1])))]; return outs.length ? outs.sort((a, b) => (b === 'win') - (a === 'win')) : ['win'] };
const KNOBS = { 'fx.power': 'Сила', 'sound.power': 'Громкость', 'fx.size': 'Размер', 'fx.line': 'Линия воды', 'fx.width': 'Ширина', 'fx.height': 'Высота', 'fx.wind': 'Куда дует', 'fx.twister': 'Смерч', 'fx.ground': 'Земля', 'form.hold': 'Держится, с', 'fx.speed': 'Скорость', 'fx.alpha': 'Заметность', 'play.limit': 'Время, с', 'play.zoom': 'Приближение', 'play.miss': 'Штраф, с', 'play.help': 'Подсказка, с', 'form.size': 'Размер букв', 'form.pace': 'Пауза между именами', 'play.air': 'Запас воздуха', 'play.count': 'Сколько ударов', 'play.force': 'Сила качки', 'play.looks': 'Сколько раз смотрит', 'play.rounds': 'Раунды', 'play.sec': 'Секунды', 'play.show': 'Время показа', 'play.size': 'Размер', 'play.slip': 'Откат', 'play.steps': 'Шаги' };

export function trial(dir, parts, [kind, id], own) {
  const from = f => JSON.parse(readFileSync(join(own, f), 'utf8')), part = parts[kind][id], story = from('story.json'), art = from('assets.json'), lang = story.language, ink = readFileSync(join(own, 'main.ink'), 'utf8');
  cpSync(own, dir, { recursive: true, filter: f => !['scenes', 'lines', 'voice', 'main.ink'].includes(relative(own, f)) });
  mkdirSync(join(dir, 'scenes'));
  const write = (f, v) => writeFileSync(join(dir, f), typeof v === 'string' ? v : JSON.stringify(v)), scenes = readdirSync(join(own, 'scenes')).filter(f => f.endsWith('.json')).map(f => [f.slice(0, -5), from(`scenes/${f}`)]);
  const looks = (l, bg = l.bg) => [{ ...l, bg: l.bg ?? bg }, ...[l.tall, ...Object.values(l.variants ?? {}), ...Object.values(l.beats ?? {})].filter(Boolean).flatMap(x => looks(x, l.bg ?? bg))];
  const uses = l => [...(l.fx ?? []), l.enter, l.touch, l.form, l.act, ...Object.entries(l.play ?? {}).map(([id, p]) => ({ id, ...p }))].find(u => u === id || u?.id === id);
  const all = scenes.flatMap(([, s]) => looks(s)), home = all.find(l => l.bg && uses(l)), cover = scenes.find(([k]) => k === story.title.scene.split('.')[0])?.[1].bg, bg = home?.bg ?? cover ?? all.find(l => l.bg)?.bg, found = home ? uses(home) : part.example, spec = { ...(typeof found === 'string' ? {} : found), id };
  const { x, y, z, win, frame, keep, tall } = home ?? {}, { id: _, ...params } = spec, game = kind === 'play' && (home ? !!home.play?.[id] : new RegExp(`>>> game ${id}\\b`).test(ink) || /done\('/.test(readFileSync(join(part.dir, 'part.ts'), 'utf8')));
  const look = { transition: { enter: { sec: 2, ...spec } }, fx: { fx: [spec] }, touch: { touch: spec }, form: { form: spec }, play: game ? { play: { [id]: params } } : { act: { ...spec, stay: true } } }[kind] ?? {}, say = from(`strings/${lang}.json`)['story.title'];
  for (const [k, s] of Object.entries({ from: { bg: cover ?? bg }, part: { bg, x, y, z, win, frame, keep, tall, driver: game ? 'click' : 'swipe', at: 'lb', ...look }, to: { bg } })) write(`scenes/${k}.json`, { format: 1, id: k, ...s });
  write('main.ink', [...ink.split('\n').filter(l => /^\s*VAR /.test(l)), '#scene:from', `${say} #id:a`, '#scene:part', `${say} #id:p`, ...(game ? [`>>> game ${id} #id:g`, ...gameOuts(part).map(o => `+ [${o} #out:${o}]`), '-'] : []), '#scene:to', `${say} #id:z`, '-> END', ''].join('\n'));
  const inside = to => !relative(own, to).startsWith('..'), move = p => { const to = resolve(own, p ?? '.'); return inside(to) ? relative(own, to) || '.' : relative(dir, to) };
  const base = move(art.from), pic = f => { const to = resolve(own, art.from ?? '.', f); return inside(to) ? relative(resolve(dir, base), join(dir, relative(own, to))) : f };
  write('assets.json', { ...art, from: base, sounds: move(art.sounds), fonts: move(art.fonts), files: Object.fromEntries(Object.entries(art.files).map(([k, v]) => [k, typeof v === 'string' ? pic(v) : Object.fromEntries(Object.entries(v).map(([n, x]) => [n, typeof x === 'string' ? pic(x) : x]))])) });
  write('story.json', { ...story, languages: [lang], title: { scene: 'from' }, chapters: [], endings: [], tales: {}, panels: kind === 'panel' ? [{ id }] : [] });
}

export function showcase(dir, parts, museum, only) {
  if (!only) rmSync(dir, { recursive: true, force: true });
  for (const d of ['scenes', 'strings', 'lines']) mkdirSync(join(dir, d), { recursive: true });
  const write = (f, v) => writeFileSync(join(dir, f), typeof v === 'string' ? v : JSON.stringify(v, null, 1) + '\n'), files = {}, pic = k => { const id = `bg/${k.replace('/', '-')}`; files[id] = `art/${k}.webp`; return id };
  for (const k of ['talk', 'ears', 'tea']) pic(`shapka/${k}`);
  const from = f => JSON.parse(readFileSync(join(museum, f), 'utf8')), scene = id => from(`scenes/${id}.json`), act = (id, b) => { const s = scene(id); return [s.bg, b ? s.beats[b].act : s.act] }, game = (id, k) => { const s = scene(id); return [s.bg, s.play[k]] }, art = from('assets.json').files;
  const PLAY = { find: act('desk', 's01'), hold: act('m_wrestle'), drag: act('m_back'), taps: act('m_roar'), rub: [pic('halshany/lake'), { spots: [[.52, .68], [.35, .5]], touch: 'fog' }], trace: act('m_maze'), pick: act('portrait'), dials: act('album'), rod: act('rod'),
    search: [pic('shapka/flowers'), { items: [[.225, .25, .03, 'thing.bee1'], [.39, .36, .03, 'thing.bee2'], [.715, .335, .03, 'thing.bee3'], [.572, .55, .03, 'thing.bee4']], zoom: 1.7, ...(only ? { sec: 30 } : {}) }],
    reins: [scene('r_coach').bg, { sec: 8 }], duel: [scene('duel').bg, { rounds: 3, easy: true }], path: game('r_mire', 'path'), letter: game('stove', 'letter'), breath: game('face', 'breath'), link: game('board', 'link') };
  const strings = { ...from('strings/ru.json'), 'story.title': 'Витрина деталей', 'thing.bee1': 'Пчела слева', 'thing.bee2': 'Пчела у огня', 'thing.bee3': 'Пчела у ёлок', 'thing.bee4': 'Пчела внизу', 'story.sub': 'Всё, из чего движок собирает истории: каждую деталь можно посмотреть и потрогать.', 'pin.a': 'Отсюда', 'pin.b': 'Досюда', 'pin.clock': 'Часы', 'pin.window': 'Окно', 'names.show': 'Алесь / Марыля / Янка / Тэкля / Базыль / Ганна / Тодар / Зоська / Лявон', 'panel.tuner': 'Ползунки', 'tuner.none': 'У этой детали ползунков нет', 'tuner.demo': 'Показать, как играть', ...KNOBS };
  const base = p => p.from?.split('@')[0] ?? p.id;
  const scenes = {}, ink = [], about = p => `«${p.id}» ${p.about}`.replace(/[|{}#\[\]]/g, ' ');
  const SECTIONS = [
    ['transition', 'Переходы', (p, i) => [{ bg: pic(ART[i % ART.length]), enter: { id: p.id, ...(p.params.tint ? { tint: TINT[i % TINT.length] } : {}), sec: 2 } }, about(p)]],
    ['fx', 'Эффекты', p => [{ bg: pic(FX[base(p)] ?? ART[0]), fx: [{ ...p.example, id: p.id, power: .7 }] }, about(p)]],
    ['touch', 'Свет и прикосновения', p => [{ bg: pic(TOUCH[base(p)] ?? ART[0]), touch: p.id }, about(p)]],
    ['form', 'Формы текста', p => { const [bg, params, text] = FORM[base(p)] ?? [ART[0], p.example, null]; return [{ bg: pic(bg), form: { id: p.id, ...params } }, text ?? about(p), text && about(p)] }],
    ['word', 'Слова', p => [{ bg: pic(ART[WORDS.findIndex(w => w[0] === p.id) % ART.length]), form: { id: 'big', p: [.5, .45], size: 15, anim: p.id, out: p.leave } }, p.say]],
    ['play', 'Касания', p => { const [bg, params] = PLAY[p.id] ?? [pic(ART[0]), p.example]; return [{ bg, act: { ...params, id: p.id, stay: true }, ...(['find', 'taps'].includes(p.id) ? { at: 'rt' } : {}) }, about(p)] }, p => !p.game],
    ['play', 'Мини-игры', p => { const [bg, params] = PLAY[p.id] ?? [pic(ART[0]), p.example]; return [{ bg, play: { [p.id]: params } }, about(p), null, true] }, p => p.game],
  ];
  const GAMES = new Set(['reins', 'duel', 'path', 'letter', 'breath', 'link', 'search']);
  if (!only) scenes.hub = { bg: pic('stach/hall'), driver: 'click', y: .4, enter: 'soft', fx: ['dust'], sound: { fire: .2, music: ['oldwaltz', .26] } };
  ink.push('VAR done = 0', ...['wax', 'note', 'photo', 'order'].map(k => `VAR ${k} = true`), '-> hub', '=== hub ===', '#scene:hub', 'Что показать? #id:hub');
  const body = [];
  if (only) {
    const [kind, id] = only, p = parts[kind][id], game = kind === 'play' && (GAMES.has(base(p)) || /done\('/.test(readFileSync(join(p.dir, 'part.ts'), 'utf8'))), row = SECTIONS.find(s => s[0] === kind && (!s[3] || s[3]({ game }))), [look, text, note] = row ? row[2](p, 0) : [{ bg: pic(ART[2]) }, 'Панель'];
    scenes.from = { bg: pic(ART[1]) }; scenes.part = { driver: game ? 'click' : 'swipe', at: 'lb', ...look, ...(note ? { beats: { p_a: { form: null } } } : {}) }; scenes.to = { bg: pic(ART[4]) };
    ink.length = 0;
    ink.push('VAR done = 0', ...['wax', 'note', 'photo', 'order'].map(k => `VAR ${k} = true`), '#scene:from', 'До. #id:a', '#scene:part', ...(note ? [`${note} #id:p_a`] : []), ...[text].flat().map((t, j) => `${t} #id:p${j || ''}`), ...(game ? [`>>> game ${id} #id:g`, ...gameOuts(p).flatMap(o => [`+ [${o} #out:${o}]`]), '-'] : []), '#scene:to', 'После. #id:z', '-> END');
  } else {
  SECTIONS.forEach(([kind, name, make, only], n) => {
    const all = (kind === 'word' ? WORDS.map(([id, say]) => ({ id, say, leave: id })) : Object.values(parts[kind])).filter(p => !p.nested).map(p => ({ ...p, game: GAMES.has(p.id) })).filter(only ?? (() => true));
    ink.push(`+ [${name}: ${all.length} #id:k${n}] -> k${n}`); body.push(`=== k${n} ===`);
    strings[`chapter.k${n}`] = name;
    all.forEach((p, i) => {
      const [look, text, note, isGame] = make(p, i), id = `${kind[0]}${n}_${p.id}`;
      scenes[id] = { driver: isGame ? 'click' : 'swipe', at: 'lb', sound: { music: ['pizz', .22] }, ...look };
      body.push(`#scene:${id}`);
      if (note) { body.push(`${note} #id:${id}_a`); scenes[id].beats = { [`${id}_a`]: { form: null } } }
      [text].flat().forEach((t, j) => body.push(`${t} #id:${id}${j || ''}`));
      if (isGame) body.push(`>>> game ${p.id} #id:g_${p.id}`, '+ [готово #out:win]', '-');
    });
    body.push('-> hub');
  });
  }
  if (!only) ink.push('+ [Закончить #id:bye] -> bye', ...body, '=== bye ===', '#scene:hub', 'Это всё. Остальное напишем, когда попросит история. #id:bye1', '-> END');
  write('main.ink', ink.join('\n') + '\n');
  for (const [id, s] of Object.entries(scenes)) { write(`scenes/${id}.json`, { format: 1, id, ...s }); for (const a of [s.bg, s.act?.pic]) if (a && !files[a]) files[a] = art[a] }
  write('strings/ru.json', strings); write('heroes.json', {}); write('theme.json', { use: 'dusk', fonts: { hand: "'Bad Script', cursive" } });
  write('assets.json', { ...from('assets.json'), files });
  write('story.json', { id: 'showcase', language: 'ru', languages: ['ru'], title: { scene: only ? 'from' : 'hub', look: { x: .3, z: 1.25 } }, chapters: [], endings: [], credits: ['credit.engine', 'credit.art'], panels: only?.[0] === 'panel' ? [{ id: only[1] }] : only ? [] : [{ id: 'tuner' }] });
}
