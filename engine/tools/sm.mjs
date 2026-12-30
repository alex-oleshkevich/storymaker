#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BURSTS } from '../src/burst.ts';
import { contrast, glyphs } from './glyphs.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), LIB = resolve(process.env.SM_LIB ?? join(ROOT, 'lib'));
const KINDS = ['transition', 'fx', 'touch', 'form', 'play', 'panel', 'theme'], CODE = ['form', 'play', 'panel'];
const json = file => { try { return JSON.parse(readFileSync(file, 'utf8')) } catch (e) { throw Error(`${relative(ROOT, file)}: ${e.message}`) } };
const list = dir => existsSync(dir) ? readdirSync(dir).filter(x => !x.startsWith('.')).sort() : [];

const ART = resolve(ROOT, '../reference/stories'), NAME = /^[\w-]+$/;
const inside = (path, roots) => { const real = realpathSync(path); return roots.some(r => { if (!r || !existsSync(r)) return false; const root = realpathSync(r); return real === root || real.startsWith(root + sep) }) };
const media = () => { const path = process.env.SM_MEDIA; return path && existsSync(path) ? realpathSync(path) : '' };
function noEscape(dir) {
  const shared = media(), link = resolve(dir, 'media');
  for (const root of [dir, shared].filter(Boolean)) for (const e of readdirSync(root, { recursive: true, withFileTypes: true })) {
    const path = resolve(e.parentPath, e.name);
    if (e.isSymbolicLink() && existsSync(path) && !inside(path, [root]) && !(shared && path === link && realpathSync(path) === shared)) throw Error(`${relative(ROOT, path)}: ссылка ведёт за пределы истории`);
  }
}
function outsiders(dir, { story, art, heroes }, home = dir) {
  const bad = [], from = resolve(dir, art.from ?? '.'), away = (path, where) => { const out = existsSync(path) && !inside(path, [dir, home, ART, media()]); if (out) bad.push(`${where}: путь ведёт за пределы истории`); return out };
  for (const lang of [story.language, ...story.languages]) if (!NAME.test(lang)) bad.push(`story.json: язык ${lang}, можно латиницу, цифры, _ и -`);
  for (const [id, to] of Object.entries(story.tales ?? {})) {
    if (!NAME.test(id)) bad.push(`story.json: сказка ${id}, в имени можно латиницу, цифры, _ и -`);
    if (existsSync(tale(dir, to)) && !inside(tale(dir, to), [dirname(resolve(dir)), STORIES])) bad.push(`story.json: сказка ${id} лежит не рядом с историей`);
  }
  for (const [k, v] of Object.entries(art.files ?? {})) for (const f of typeof v === 'string' ? [v] : [v.src, v.depth, v.video]) if (f) away(join(from, f), `assets.json ${k}`);
  for (const [id, h] of Object.entries(heroes)) for (const [mood, f] of Object.entries(h.moods ?? {})) away(join(from, f), `heroes.json ${id}.${mood}`);
  const sounds = resolve(dir, art.sounds ?? '.'), fonts = resolve(dir, art.fonts ?? '.');
  if (!away(sounds, 'assets.json sounds')) for (const k of Object.keys(json(join(sounds, 'index.json')))) if (!NAME.test(k)) bad.push(`index.json: звук ${k}, в имени можно латиницу, цифры, _ и -`);
  if (!away(fonts, 'assets.json fonts')) for (const [, f] of readFileSync(join(fonts, 'fonts.css'), 'utf8').matchAll(/url\(([^)]*)\)/g)) if (!/^[\w-][\w.-]*$/.test(f)) bad.push(`fonts.css: ${f}, нужен файл рядом с fonts.css`);
  return bad;
}
const FX = { speed: { type: 'number', min: 0, max: 3, default: 1, slider: 'fx.speed' }, alpha: { type: 'number', min: 0, max: 1, default: 1, slider: 'fx.alpha' } };
export function passports(own) {
  const out = {};
  if (own) noEscape(own);
  for (const base of [LIB, own && join(own, 'lib')].filter(Boolean)) for (const kind of KINDS) for (const id of list(join(base, kind))) {
    const dir = join(base, kind, id);
    if (existsSync(join(dir, 'part.json')) && base !== LIB && out[kind]?.[id]) throw Error(`${relative(ROOT, dir)}: деталь ${kind}/${id} уже есть в библиотеке, назовите свою иначе`);
    if (existsSync(join(dir, 'part.json'))) { const p = json(join(dir, 'part.json')); (out[kind] ??= {})[id] = { ...p, params: kind === 'fx' ? { ...p.params, ...FX } : p.params, dir } }
  }
  return out;
}

export function retarget(was, now) {
  const file = join(now, 'part.ts');
  if (existsSync(file)) writeFileSync(file, readFileSync(file, 'utf8').replace(/(from\s*|import\()(['"])(\.[^'"]+)\2/g, (_, a, q, path) => { const to = relative(now, resolve(was, path)); return `${a}${q}${to.startsWith('.') ? to : `./${to}`}${q}` }));
}
const VERSION = json(join(ROOT, 'package.json')).version;

const CHECK = {
  number: v => typeof v === 'number' || v && typeof v === 'object' && 'var' in v, bool: v => typeof v === 'boolean', text: v => typeof v === 'string', asset: v => typeof v === 'string',
  color: v => /^#([\da-f]{3}|[\da-f]{6})$/i.test(v), point: v => Array.isArray(v) && v.length === 2, points: v => Array.isArray(v), list: v => Array.isArray(v), enum: (v, p) => p.options?.includes(v),
};
const LOOSE = new Set(['id', 'sec', 'wait', 'stay', 'hint', 'power', 'tint']);
function checkUse(use, kind, parts, where, bad) {
  const u = typeof use === 'string' ? { id: use } : use, part = parts[kind]?.[u.id];
  if (!part) { const near = Object.keys(parts[kind] ?? {}).filter(k => k[0] === String(u.id)[0]); bad.push(`${where}: нет детали ${kind}/${u.id}${near.length ? `, может, ${near.join(', ')}?` : ''}`); return }
  for (const [k, v] of Object.entries(u)) {
    const p = part.params[k];
    if (!p) { if (!LOOSE.has(k)) bad.push(`${where}: у ${kind}/${u.id} нет параметра ${k}, есть ${Object.keys(part.params).join(', ')}`); continue }
    if (!CHECK[p.type](v, p)) bad.push(`${where}: ${kind}/${u.id}.${k} должен быть ${p.type}${p.options ? ` (${p.options.join(', ')})` : ''}, стоит ${JSON.stringify(v)}`);
    else if (typeof v === 'number' && (v < (p.min ?? -Infinity) || v > (p.max ?? Infinity))) bad.push(`${where}: ${kind}/${u.id}.${k} = ${v}, можно ${p.min}…${p.max}`);
  }
}

export function checkParts(parts, only) {
  const bad = [];
  for (const f of list(join(ROOT, 'src'))) if (/(from|import\()\s*['"][^'"]*\/lib\//.test(readFileSync(join(ROOT, 'src', f), 'utf8'))) bad.push(`src/${f}: ядро не может брать код из lib`);
  for (const kind of KINDS) for (const [id, p] of Object.entries(parts[kind] ?? {})) {
    if (only && only !== `${kind}/${id}`) continue;
    const at = `${relative(ROOT, p.dir)}/part.json`;
    if (p.id !== id || p.kind !== kind) bad.push(`${at}: id или kind не совпадает с папкой`);
    for (const k of ['about', 'example', 'still', 'params', ...kind === 'transition' && p.dir.startsWith(LIB) ? ['name'] : []]) if (!p[k]) bad.push(`${at}: нет ${k}`);
    checkUse({ id, ...p.example }, kind, parts, `${at} example`, bad);
    if (Object.values(p.params ?? {}).filter(x => x.slider && x !== FX.speed && x !== FX.alpha).length > 4) bad.push(`${at}: ползунков больше четырёх`);
    const file = join(p.dir, CODE.includes(kind) ? 'part.ts' : kind === 'theme' ? 'theme.json' : 'part.glsl');
    if (!existsSync(file)) { bad.push(`${relative(ROOT, file)}: нет файла`); continue }
    if (!CODE.includes(kind)) continue;
    const code = readFileSync(file, 'utf8');
    if (kind === 'play' && !/\bwant\b/.test(code)) bad.push(`${relative(ROOT, file)}: нет want()`);
    const ban = kind === 'play' ? /\b(window|fetch|localStorage|setTimeout|setInterval|requestAnimationFrame|performance|Date|Math\.random)\b|(?<![.\w])document\b/ : /\b(fetch|localStorage|setTimeout|setInterval|requestAnimationFrame|performance|Math\.random)\b/;
    code.split('\n').forEach((line, i) => { const m = line.match(ban); if (m) bad.push(`${relative(ROOT, file)}:${i + 1}: запрещено ${m[0]}, есть dt, h.after, h.random`) });
  }
  return bad;
}

async function compileInk(dir, bad, draft) {
  const { Compiler, CompilerOptions } = await import('inkjs/full'), file = join(dir, 'main.ink'), errors = [], ink = f => { const text = readFileSync(f, 'utf8'); return draft ? text : text.replace(/#about:[^#\n]*/g, '') };
  const options = new CompilerOptions(null, [], false, (text) => errors.push(text), { ResolveInkFilename: f => { const path = join(dir, f); if (existsSync(path) && !inside(path, [dir])) throw Error(`INCLUDE ${f} ведёт за пределы истории`); return path }, LoadInkFileContents: ink });
  try { const story = new Compiler(ink(file), options).Compile(); if (!errors.some(e => /ERROR/.test(e))) return story.ToJson() } catch (e) { errors.push(String(e.message ?? e)) }
  bad.push(...errors.map(e => `${relative(ROOT, file)}: ${e}`));
  return null;
}
function addIds(dir) {
  for (const name of list(dir).filter(f => f.endsWith('.ink'))) {
    const file = join(dir, name), text = readFileSync(file, 'utf8'), used = new Set([...text.matchAll(/#id:([\w-]+)/g)].map(m => m[1]));
    const fresh = line => { let n = 0, id; do id = 'r' + createHash('sha1').update(line + n++).digest('hex').slice(0, 5); while (used.has(id)); used.add(id); return id };
    const next = text.split('\n').map(line => {
      if (/#id:|#out:/.test(line)) return line;
      if (/^\s*[*+]+\s*(\{[^}]*\}\s*)?\[[^\]]+\]/.test(line)) return line.replace(/\]/, () => ` #id:${fresh(line)}]`);
      if (/^\s*(>>>\s*game|[a-z][\w-]*(\.[\w-]+)?~?:\s|«)/.test(line)) { const [, body, divert = ''] = line.match(/^(.*?)(\s*->\s*\w+\s*)?$/); return `${body.trimEnd()} #id:${fresh(line)}${divert}` }
      return line;
    }).join('\n');
    if (next !== text) { writeFileSync(file, next); console.log(`${relative(ROOT, file)}: дописаны номера`) }
  }
}

function inkLines(dir, bad) {
  for (const name of list(dir).filter(f => f.endsWith('.ink'))) readFileSync(join(dir, name), 'utf8').split('\n').forEach((line, i) => {
    if (!/#id:/.test(line)) return;
    const text = line.replace(/#.*$/, '').replace(/^\s*[-*+\s]*(\{[^}]*\}\s*)*/, '').replace(/^\s*\{[^:{}]*:/, '');
    if (/\{/.test(text)) bad.push(`${name}:${i + 1}: условие внутри реплики, перевод его потеряет. Сделайте отдельную строку на каждый вариант`);
  });
}
const family = css => css.split(',')[0].trim().replace(/^['"]|['"]$/g, '');
function checkFonts(dir, r, bad, warn) {
  const from = resolve(dir, r.art.fonts ?? '.'), css = readFileSync(join(from, 'fonts.css'), 'utf8').split('\n'), title = /^(story\.title|chapter\.|ending\.|scene\.|panel\.|hero\.|clue\.\w+$|thing\.)/, all = { text: new Set(), title: new Set() };
  const add = (kind, s) => { for (const c of String(s)) if (c.codePointAt(0) > 32) all[kind].add(c) };
  for (const b of r.walked?.beats ?? []) { add('text', b.text); for (const o of b.gate?.options ?? []) add('title', o.text) }
  for (const lines of Object.values(r.lines)) for (const s of Object.values(lines)) add('text', s);
  for (const strings of Object.values(r.strings)) for (const [k, s] of Object.entries(strings)) add(title.test(k) ? 'title' : 'text', s);
  for (const kind of ['text', 'title']) {
    const name = family(r.theme.fonts[kind] ?? ''), files = css.filter(l => l.includes(`font-family:'${name}'`)).map(l => l.match(/url\(([^)]+)\)/)[1]);
    if (!files.length) { bad.push(`theme.json: шрифта ${name || kind} нет в fonts.css`); continue }
    const have = new Set(files.flatMap(f => [...glyphs(join(from, f))])), miss = [...all[kind]].filter(c => !have.has(c.codePointAt(0)) && !/\p{Default_Ignorable_Code_Point}/u.test(c));
    const letters = miss.filter(c => /[\p{L}\p{N}]/u.test(c)), other = miss.filter(c => !letters.includes(c));
    if (letters.length) bad.push(`theme.json: в шрифте ${name} нет букв ${letters.join(' ')}`);
    if (other.length) warn.push(`theme.json: в шрифте ${name} нет знаков ${other.join(' ')}, возьмутся из запасного`);
  }
}
function checkVideo(file, at, bad, warn) {
  let info;
  try { info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8' })) } catch (e) { if (e.code === 'ENOENT') warn.push(`${at}: видео не проверено, нет ffprobe`); else bad.push(`${at}: видео не читается`); return }
  const v = info.streams.find(s => s.codec_type === 'video');
  if (!v) return bad.push(`${at}: в файле нет видео`);
  if (Number(info.format.duration) > 8.1) bad.push(`${at}: видео ${Number(info.format.duration).toFixed(1)} с, можно до 8`);
  if (Math.max(v.width, v.height) > 1280) bad.push(`${at}: видео ${v.width}×${v.height}, можно до 1280`);
  if (v.codec_name !== 'h264') bad.push(`${at}: видео ${v.codec_name}, нужен h264`);
  if (info.streams.some(s => s.codec_type === 'audio')) bad.push(`${at}: у видео есть звук, уберите дорожку`);
}

export async function routes(ink, ids = [], limit = 400) {
  const { Tape } = await import('../src/tape.ts'), seen = new Map(), all = [], beats = new Map(), left = new Set(ids);
  const play = gates => { const tape = new Tape(ink, 1); for (const [id, out] of gates) if (out ? !tape.finish(out) : !tape.choose(id)) break; return tape };
  const told = tape => tape.beats.flatMap(b => [b.id, ...(b.gate?.options ?? []).map(o => o.id)]);
  const run = queue => { while (queue.length && all.length < limit) {
    const gates = queue.shift(), tape = play(gates);
    for (const b of tape.beats) beats.set(b.id, b);
    for (const id of told(tape)) left.delete(id);
    const g = tape.gate;
    if (g?.kind === 'choice' || g?.kind === 'game') {
      const next = (g.kind === 'choice' ? g.options : g.outs).map(o => g.kind === 'choice' ? [o.id] : [g.id, o.id]), key = o => `${g.id}/${o.join('/')}`;
      if (!next.length) all.push({ gates, tape, broken: `${g.id}: нет ни одного исхода` });
      const used = o => seen.get(key(o)) ?? 0, fresh = next.filter(o => !used(o));
      for (const o of fresh.length ? fresh : next.sort((a, b) => used(a) - used(b)).slice(0, 1)) { seen.set(key(o), used(o) + 1); queue.push([...gates, o]) }
    } else all.push({ gates, tape });
  } };
  run([[]]);
  const states = new Set(), ways = [[]];
  for (let n = 0; left.size && ways.length && n < limit; n++) {
    const gates = ways.shift(), tape = play(gates), g = tape.gate, vars = JSON.stringify(tape.beats.at(-1)?.vars);
    if (told(tape).some(id => left.has(id))) run([gates]);
    if (g?.kind !== 'choice' && g?.kind !== 'game') continue;
    for (const o of g.options ?? g.outs) { const key = `${g.id}/${o.id}/${vars}`; if (!states.has(key)) { states.add(key); ways.push([...gates, g.kind === 'choice' ? [o.id] : [g.id, o.id]]) } }
  }
  return { all, beats: [...beats.values()], unseen: [...left] };
}

const KEY = /^[a-z][\w-]*\.[a-z][\w.-]*$/;
const tale = (dir, from) => existsSync(resolve(dir, from)) ? resolve(dir, from) : join(STORIES, from);
export async function read(dir, strict = true, home = dir) {
  const parts = passports(dir), bad = [], warn = [], story = json(join(dir, 'story.json'));
  if (existsSync(join(dir, 'main.ink'))) addIds(dir);
  bad.push(...checkParts(parts)); inkLines(dir, bad);
  const ink = await compileInk(dir, bad, !strict), folder = (name) => Object.fromEntries(list(join(dir, name)).filter(f => f.endsWith('.json')).map(f => [f.slice(0, -5), json(join(dir, name, f))]));
  const scenes = folder('scenes'), strings = folder('strings'), lines = folder('lines'), heroes = existsSync(join(dir, 'heroes.json')) ? json(join(dir, 'heroes.json')) : {}, own = json(join(dir, 'theme.json')), base = own.use ? json(join(parts.theme[own.use].dir, 'theme.json')) : {};
  const theme = { ...base, ...own, colors: { ...base.colors, ...own.colors }, fonts: { ...base.fonts, ...own.fonts } }, art = json(join(dir, 'assets.json')), from = resolve(dir, art.from ?? '.');
  delete theme.use;
  if (existsSync(join(dir, 'theme.css'))) theme.css = readFileSync(join(dir, 'theme.css'), 'utf8');
  const used = { transition: new Set(), fx: new Set(), touch: new Set(), form: new Set(), play: new Set(), panel: new Set() };
  const note = (use, kind, where) => { if (!use) return; checkUse(use, kind, parts, where, bad); const u = typeof use === 'string' ? { id: use } : use; used[kind].add(u.id); for (const [k, p] of Object.entries(parts[kind]?.[u.id]?.params ?? {})) { const v = u[k] ?? p.default; if (p.type === 'text' && KEY.test(v)) words.add(v); if (p.type === 'asset' && v) pics.add(v) } };
  const words = new Set(), pics = new Set(), cues = new Set(), foul = outsiders(dir, { story, art, heroes }, home);
  if (foul.length) return { voices: {}, bad: [...bad, ...foul], warn, parts, story, ink, scenes, strings, lines, heroes, theme, art, from, used, pics, walked: null };
  const walk = (look, where) => {
    note(look.enter, 'transition', where); note(look.touch, 'touch', where); note(look.form, 'form', where); note(look.act, 'play', where);
    for (const f of look.fx ?? []) note(f, 'fx', where);
    if ((look.fx ?? []).length > 3) bad.push(`${where}: эффектов больше трёх`);
    if ((look.fx ?? []).filter(f => parts.fx?.[f.id ?? f]?.particles).length > 1) bad.push(`${where}: эффектов с частицами больше одного`);
    for (const [, name] of look.cues ?? []) cues.add(name);
    for (const [k, v] of Object.entries(look.play ?? {})) note({ id: k, ...v }, 'play', where);
    for (const [, , , name, pic] of [look.act?.items, look.play?.search?.items].flatMap(x => x ?? [])) { words.add(name); if (pic) pics.add(pic) }
    if (look.play?.search?.dark || look.act?.id === 'search' && look.act.dark) used.touch.add('light');
    if (look.act?.id === 'rub') used.touch.add(look.act.touch ?? 'fog');
    if (look.bg) pics.add(look.bg);
    if (look.act?.pic) pics.add(look.act.pic);
    if (look.form?.panels) for (const p of look.form.panels) pics.add(p[0]);
    if (look.hint) words.add(look.hint);
    for (const id of Object.keys(look.cast ?? {})) if (!heroes[id]) bad.push(`${where}: нет героя ${id}`);
    for (const k of ['tall', 'variants', 'beats']) if (look[k]) for (const [name, l] of k === 'tall' ? [['', look.tall]] : Object.entries(look[k])) walk(l, `${where}.${k}${name && '.' + name}`);
  };
  for (const [id, s] of Object.entries(scenes)) { s.id = id; s.format ??= 1; walk(s, `scenes/${id}.json`) }
  if (theme.enter || parts.transition?.soft) note(theme.enter ?? 'soft', 'transition', 'theme.json');
  if (parts.transition?.fade) used.transition.add('fade');
  for (const [k, m] of Object.entries(theme.moods ?? {})) { for (const id of Object.keys(m.fx ?? {})) note(id, 'fx', `theme.json moods.${k}`); if (!m.var || !Array.isArray(m.from)) bad.push(`theme.json moods.${k}: нужны var и from`) }
  for (const [a, b] of [['ink', 'paper'], ['paper', 'accent']]) { const c = contrast(theme.colors[a], theme.colors[b]); if (c < 4.5) bad.push(`theme.json: ${a} на ${b}, контраст ${c.toFixed(1)}, нужно от 4,5`) }
  { const rgb = c => c.length === 4 ? [...c.slice(1)].map(x => parseInt(x + x, 16)) : c.slice(1).match(/../g).map(x => parseInt(x, 16)), { ink, paper } = theme.colors, P = rgb(paper), dim = `#${rgb(ink).map((v, i) => Math.round(v * .68 + P[i] * .32).toString(16).padStart(2, '0')).join('')}`, c = contrast(dim, paper); if (c < 4.5) bad.push(`theme.json: невыбранный пункт меню на paper, контраст ${c.toFixed(1)}, нужно от 4,5`) }
  const { cursor, tick, slot, sound: heard = {} } = theme.menu ?? {};
  if (cursor && !['glow', 'lamp', ...BURSTS].includes(cursor)) pics.add(cursor);
  for (const [k, v, all] of [['tick', tick, ['bar', 'flame', 'star', 'drop']], ['slot', slot, ['photo', 'frame', 'nest']]]) if (v && !all.includes(v)) bad.push(`theme.json menu.${k}: нет ${v}, есть ${all.join(', ')}`);
  const catalog = Object.keys(json(join(resolve(dir, art.sounds ?? '.'), 'index.json')));
  for (const [k, v] of Object.entries(heard)) if (!catalog.includes(v)) bad.push(`theme.json menu.sound.${k}: нет звука ${v}`);
  for (const p of story.panels ?? []) note(p, 'panel', 'story.json');
  for (const [id, h] of Object.entries(heroes)) for (const [mood, file] of Object.entries(h.moods)) { art.files[`hero/${id}.${mood}`] = { src: file, alpha: true }; pics.add(`hero/${id}.${mood}`) }
  for (const p of pics) if (!art.files[p]) bad.push(`assets.json: нет картинки ${p}`);
  for (const [k, v] of Object.entries(art.files)) for (const f of [typeof v === 'string' ? v : v.src, v.depth, v.video].filter(Boolean)) if (!existsSync(join(from, f))) bad.push(`assets.json: ${k} не найден, ${f}`); else if (f === v.video) checkVideo(join(from, f), `assets.json ${k}`, bad, warn);
  let walked = null;
  if (ink) {
    const ids = new Map();
    for (const [, id] of readFileSync(join(dir, 'main.ink'), 'utf8').matchAll(/#id:([\w-]+)/g)) ids.set(id, (ids.get(id) ?? 0) + 1);
    walked = await routes(ink, ids.keys());
    if (walked.unseen.length) warn.push(`main.ink: не нашёл пути к репликам ${walked.unseen.join(' ')}`);
    for (const [id, n] of ids) if (n > 1) bad.push(`main.ink: номер ${id} встречается ${n} раза`);
    for (const r of walked.all) if (r.broken) bad.push(`main.ink: ${r.broken}`);
    const known = new Set(walked.beats.map(b => b.id));
    for (const b of walked.beats) {
      const at = `main.ink ${b.id}`;
      if (!scenes[b.scene]) bad.push(`${at}: нет сцены ${b.scene || '(пусто)'}`); else if (b.variant && !scenes[b.scene].variants?.[b.variant]) bad.push(`${at}: у сцены ${b.scene} нет варианта ${b.variant}`);
      if (b.who && !heroes[b.who]) bad.push(`${at}: нет героя ${b.who}`); else if (b.mood && !heroes[b.who].moods[b.mood]) bad.push(`${at}: у ${b.who} нет эмоции ${b.mood}`);
      if (b.id.startsWith('auto-')) bad.push(`${at}: нет номера, «${b.text}»`);
      if (strict && b.stub) bad.push(`${at}: заглушка`);
      if (b.gate?.kind === 'game') { if (!used.play.has(b.gate.game) && parts.play[b.gate.game]) note(b.gate.game, 'play', at); if (!parts.play[b.gate.game]) bad.push(`${at}: нет игры ${b.gate.game}`); for (const o of b.gate.outs) if (/^\d+$/.test(o.id)) bad.push(`${at}: у исхода нет #out`) }
      if (b.gate?.kind === 'ending' && !(story.endings ?? []).some(e => e.id === b.gate.id && e.mood === b.gate.mood)) bad.push(`${at}: концовки ${b.gate.id}.${b.gate.mood} нет в story.json`);
      for (const f of b.facts) words.add(`fact.${f}`);
    }
    for (const e of story.endings ?? []) { words.add(`ending.${e.id}`); if (!walked.beats.some(b => b.gate?.id === e.id)) bad.push(`story.json: до концовки ${e.id} не дойти`) }
    for (const [id, s] of Object.entries(scenes)) for (const b of Object.keys(s.beats ?? {})) if (!known.has(b)) bad.push(`scenes/${id}.json: реплики ${b} нет`);
    for (const lang of story.languages.filter(l => l !== story.language)) {
      const need = walked.beats.flatMap(b => [...(b.text ? [b.id] : []), ...(b.gate?.kind === 'choice' ? b.gate.options.map(o => o.id) : [])]), miss = [...new Set(need)].filter(id => !lines[lang]?.[id]);
      if (miss.length) bad.push(`lines/${lang}.json: нет перевода ${miss.length} строк: ${miss.slice(0, 12).join(' ')}`);
    }
  }
  for (const c of story.chapters ?? []) { words.add(`chapter.${c.id}`); if (!scenes[c.scene]) bad.push(`story.json: глава ${c.id}, нет сцены ${c.scene}`) }
  words.add('story.title');
  for (const lang of story.languages) for (const w of words) if (!strings[lang]?.[w]) bad.push(`strings/${lang}.json: нет ${w}`);
  const main = Object.keys(strings[story.language] ?? {});
  for (const lang of story.languages) for (const k of main) if (!strings[lang]?.[k]) bad.push(`strings/${lang}.json: нет ${k}`);
  for (const [i, k] of Object.keys(art.files).entries()) if (!pics.has(k) && i >= 0) warn.push(`assets.json: ${k} не используется`);
  const voices = Object.fromEntries(list(join(dir, 'voice')).map(lang => [lang, Object.fromEntries(list(join(dir, 'voice', lang)).filter(f => f.endsWith('.mp3')).map(f => [f.slice(0, -4), join(dir, 'voice', lang, f)]))]));
  if (walked) for (const [lang, files] of Object.entries(voices)) for (const id of Object.keys(files)) if (!walked.beats.some(b => b.id === id)) bad.push(`voice/${lang}/${id}.mp3: реплики ${id} нет`);
  for (const [id, from] of Object.entries(story.tales ?? {})) if (!existsSync(join(tale(dir, from), 'story.json'))) bad.push(`story.json: сказки ${id} нет в ${from}`);
  for (const [id, s] of Object.entries(scenes)) for (const p of [s, ...Object.values(s.variants ?? {}), ...Object.values(s.beats ?? {})]) for (const u of [p.play?.tale, p.act?.id === 'tale' && p.act]) if (u && !story.tales?.[u.tale]) bad.push(`scenes/${id}.json: сказки ${u.tale} нет в story.json`);
  const mute = [...cues].filter(k => !strings[story.language]?.[`sound.${k}`]);
  if (mute.length) warn.push(`strings: нет подписей к звукам ${mute.map(k => `sound.${k}`).join(' ')}`);
  checkFonts(dir, { art, theme, lines, strings, walked }, bad, warn);
  return { voices, bad, warn, parts, story, ink, scenes, strings, lines, heroes, theme, art, from, used, pics, walked };
}

export async function build(dir, out, mode = {}, home) {
  const r = await read(dir, !mode.draft, home);
  if (r.bad.length) throw Error(r.bad.join('\n'));
  const { build: esbuild } = await import('esbuild');
  rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, 'a'), { recursive: true }); mkdirSync(join(out, 'snd')); mkdirSync(join(out, 'fonts'));
  const put = file => { const data = readFileSync(join(r.from, file)), name = `a/${createHash('sha1').update(data).digest('hex').slice(0, 10)}${extname(file)}`; if (!existsSync(join(out, name))) writeFileSync(join(out, name), data); return name };
  const assets = {};
  for (const id of r.pics) { const v = r.art.files[id], a = typeof v === 'string' ? { src: v } : v, depth = a.depth ?? (a.alpha ? '' : a.src.replace(/\.webp$/, '.jpg')); assets[id] = { src: put(a.src), ...(depth && depth !== a.src && existsSync(join(r.from, depth)) ? { depth: put(depth) } : {}), ...(a.alpha ? { alpha: true } : {}), ...(a.video ? { video: put(a.video) } : {}) } }
  if (mode.draft) for (const id of Object.keys(r.parts.transition)) r.used.transition.add(id);
  const uses = Object.entries(r.used).flatMap(([kind, ids]) => [...ids].map(id => [kind, id, r.parts[kind][id].dir]));
  const text = JSON.stringify([r.scenes, r.theme, r.story]) + uses.filter(([k]) => CODE.includes(k)).map(([, , d]) => readFileSync(join(d, 'part.ts'), 'utf8') + readFileSync(join(d, 'part.json'), 'utf8')).join('') + readFileSync(join(ROOT, 'src/sound.ts'), 'utf8') + readFileSync(join(ROOT, 'src/host.ts'), 'utf8') + readFileSync(join(ROOT, 'src/player.ts'), 'utf8');
  const from = resolve(dir, r.art.sounds ?? '.'), catalog = json(join(from, 'index.json')), sounds = {};
  for (const [k, v] of Object.entries(catalog)) if ((text.includes(`"${k}"`) || text.includes(`'${k}'`)) && existsSync(join(from, `${k}.mp3`))) { sounds[k] = v; cpSync(join(from, `${k}.mp3`), join(out, 'snd', `${k}.mp3`)) }
  const fontsFrom = resolve(dir, r.art.fonts ?? '.'), wanted = Object.values(r.theme.fonts).join(), css = readFileSync(join(fontsFrom, 'fonts.css'), 'utf8').split('\n').filter(l => { const m = l.match(/font-family:'([^']+)'/); return m && wanted.includes(m[1]) });
  for (const l of css) { const f = l.match(/url\(([^)]+)\)/)[1]; cpSync(join(fontsFrom, f), join(out, 'fonts', f)) }
  const { story } = r, voices = {};
  for (const [lang, files] of Object.entries(r.voices)) { mkdirSync(join(out, 'voice', lang), { recursive: true }); voices[lang] = {}; for (const [id, file] of Object.entries(files)) { voices[lang][id] = `voice/${lang}/${id}.mp3`; cpSync(file, join(out, voices[lang][id])) } }
  const stamp = createHash('sha1').update(r.ink + JSON.stringify(r.scenes)).digest('hex').slice(0, 10);
  const bundle = { id: story.id, build: stamp, language: story.language, languages: story.languages, shell: story.shell ?? 'menu', driver: story.driver, voices, title: story.title, ink: r.ink, scenes: r.scenes, strings: r.strings, lines: r.lines, heroes: r.heroes, assets, sounds, theme: r.theme, panels: story.panels ?? [], chapters: story.chapters ?? [], endings: story.endings ?? [], credits: story.credits ?? [] };
  const slim = ({ dir: _dir, about, example: _example, from: _from, name, ...p }) => JSON.stringify(mode.draft ? { ...p, name: name ?? about.split('.')[0] } : p), group = kind => `${kind}: { ${uses.filter(u => u[0] === kind).map(([, id, d]) => `${JSON.stringify(id)}: ${CODE.includes(kind) ? `{ passport: ${slim(r.parts[kind][id])}, make: ${kind}_${id} }` : `{ passport: ${slim(r.parts[kind][id])}, glsl: ${JSON.stringify(readFileSync(join(d, 'part.glsl'), 'utf8'))} }`}`).join(', ')} }`;
  const entry = `import { mount } from ${JSON.stringify(join(ROOT, 'src/index.ts'))};
${uses.filter(([k]) => CODE.includes(k)).map(([k, id, d]) => `import ${k}_${id} from ${JSON.stringify(join(d, 'part.ts'))};`).join('\n')}
mount(document.querySelector('#story'), ${JSON.stringify(bundle)}, { ${Object.keys(r.used).map(group).join(', ')} });`;
  const code = [dir, join(ROOT, 'src'), LIB, join(ROOT, 'node_modules')];
  const fence = { name: 'fence', setup(b) { b.onLoad({ filter: /.*/, namespace: 'file' }, ({ path }) => inside(path, code) ? undefined : { errors: [{ text: `${path}: деталь берёт файл за пределами истории` }] }) } };
  await esbuild({ plugins: [fence], stdin: { contents: entry, resolveDir: ROOT, loader: 'js' }, bundle: true, minify: !mode.dev, sourcemap: mode.dev ? 'inline' : false, format: 'iife', target: ['es2022', 'safari16.4'], outfile: join(out, 'app.js'), logLevel: 'warning' });
  await esbuild({ entryPoints: [join(ROOT, 'src/style.css')], minify: !mode.dev, outfile: join(out, 'style.css'), logLevel: 'warning', target: ['safari17'] });
  writeFileSync(join(out, 'fonts/fonts.css'), css.join('\n'));
  const t = r.strings[story.language]['story.title'], esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  writeFileSync(join(out, 'index.html'), `<!DOCTYPE html>
<html lang="${story.language}">
<head>
<meta charset="utf-8">
<title>${esc(t)}</title>
<meta name="claude:search" content="${esc(story.search ?? t)}">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="${r.theme.colors.paper}">
<link rel="stylesheet" href="fonts/fonts.css">
<link rel="stylesheet" href="style.css">
<style>html,body{height:100%;margin:0;overflow:hidden;background:${r.theme.colors.paper}}</style>
</head>
<body>
<div id="story"></div>
<script src="app.js"></script>
</body>
</html>
`);
  const size = d => list(d).reduce((a, f) => { const p = join(d, f), s = statSync(p); return a + (s.isDirectory() ? size(p) : s.size) }, 0);
  const count = d => list(d).reduce((a, f) => a + (statSync(join(d, f)).isDirectory() ? count(join(d, f)) : 1), 0);
  for (const [id, from] of Object.entries(story.tales ?? {})) if (!home) await build(tale(dir, from), join(out, 'tales', id), mode, dir); else throw Error(`${relative(ROOT, dir)}: сборник внутри сборника`);
  const app = statSync(join(out, 'app.js')).size, core = app - Buffer.byteLength(JSON.stringify(bundle)), cover = assets[r.scenes[story.title.scene.split('.')[0]]?.bg] ?? {}, first = app + size(join(out, 'fonts')) + statSync(join(out, 'style.css')).size + [cover.src, cover.depth].filter(Boolean).reduce((a, f) => a + statSync(join(out, f)).size, 0), heavy = [];
  if (core > 25e4 && !mode.draft) heavy.push(`движок ${(core / 1e3).toFixed(0)} КБ, цель до 250`);
  if (first > 15e5) heavy.push(`до обложки ${(first / 1e6).toFixed(1)} МБ, цель до 1,5`);
  return { out, files: count(out), bytes: size(out), app, core, first, heavy, read: r };
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };
export function serve(dir, port = 0) {
  const server = createServer((q, s) => {
    const path = resolve(dir, '.' + decodeURIComponent(new URL(q.url, 'http://x').pathname)), file = existsSync(path) && statSync(path).isDirectory() ? join(path, 'index.html') : path;
    if (q.url === '/favicon.ico') { s.writeHead(204); return s.end() }
    if (!file.startsWith(resolve(dir) + sep) || !existsSync(file)) { s.writeHead(404); return s.end() }
    s.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); s.end(readFileSync(file));
  });
  return new Promise(r => server.listen(port, '127.0.0.1', () => r({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() })));
}

const HELP = `sm: движок историй
  sm parts [вид]                  какие детали есть
  sm part new <вид> <id> [история]  заготовка детали, в библиотеке или у истории
  sm part copy <вид> <id> <новый> [история]  копия готовой детали
  sm part check <вид> <id> [история]  типы, шейдер, лист кадров, бот игры
  sm lint [история…]              проверить детали и истории
  sm build <история> [папка]      собрать страницу
  sm showcase                     собрать историю-витрину из паспортов
  sm serve <папка> [порт]         открыть собранное
  sm bot <история> [--tall] [--fast] [--shots папка]  пройти все ветки в браузере
  sm screens <история> [--on phone-tall,ultra] [--only сцена,реплика] [--shots папка]  снять сцены на шести экранах и найти обрезанное
  sm screens <история> --still --shots a, потом --against a --shots b  какие кадры изменились больше чем на 2%`;
const STORIES = join(ROOT, 'stories'), where = name => { const dir = [resolve(name), join(STORIES, name)].find(d => existsSync(d)); if (!dir) throw Error(`нет истории ${name}, создайте папку stories/${name}`); return dir };

async function main([cmd, ...rest]) {
  const flags = Object.fromEntries(rest.flatMap((x, i) => x.startsWith('--') ? [[x.slice(2), rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[i + 1] : true]] : [])), args = rest.filter((x, i) => !x.startsWith('--') && !['--shots', '--on', '--only', '--against', '--lang'].includes(rest[i - 1]));
  if (cmd === 'parts') { for (const [kind, all] of Object.entries(passports())) if (!args[0] || args[0] === kind) for (const [id, p] of Object.entries(all)) console.log(`${kind}/${id}`.padEnd(24), p.about) }
  else if (cmd === 'part' && args[0] === 'copy') {
    const [, kind, id, name, story] = args, own = story && where(story), part = passports(own)[kind]?.[id], to = join(own ? join(own, 'lib') : LIB, kind, name ?? '');
    if (!part || !name) throw Error(part ? 'нужно имя новой детали' : `нет детали ${kind}/${id}`);
    if (passports(own)[kind][name]) throw Error(`${kind}/${name} уже есть`);
    cpSync(part.dir, to, { recursive: true }); retarget(part.dir, to);
    writeFileSync(join(to, 'part.json'), JSON.stringify({ ...json(join(to, 'part.json')), id: name, from: `${id}@${VERSION}` }, null, 2) + '\n'); console.log(relative(process.cwd(), to));
  }
  else if (cmd === 'part' && args[0] === 'check') { const { check } = await import('./check.mjs'); await check(args[1], args[2], args[3] && where(args[3])) }
  else if (cmd === 'part' && args[0] === 'new') { const sample = { transition: 'soft', fx: 'dust', touch: 'light', form: 'pins', play: 'taps', panel: 'river', theme: 'dusk' }[args[1]]; if (!sample) throw Error(`виды: ${KINDS.join(', ')}`); return main(['part', 'copy', args[1], sample, args[2], ...args.slice(3)]) }
  else if (cmd === 'lint') {
    const bad = checkParts(passports());
    for (const s of args.length ? args : list(STORIES)) { const dir = where(s), r = await read(dir); bad.push(...r.bad.map(x => `${s}: ${x}`)); for (const w of r.warn) console.log(`${s}: ${w}`); if (r.walked) console.log(`${s}: ${r.walked.beats.length} реплик, ${r.walked.all.length} проходов`);
      if (!r.bad.length) for (const [id, from] of Object.entries(r.story.tales ?? {})) { const t = await read(tale(dir, from), true, dir); bad.push(...t.bad.map(x => `${s}, сказка ${id}: ${x}`)); if (Object.keys(t.story.tales ?? {}).length) bad.push(`${s}, сказка ${id}: сборник внутри сборника`) }
    }
    if (bad.length) { console.error(bad.join('\n')); process.exitCode = 1 } else console.log('Всё сходится');
  } else if (cmd === 'build') { const dir = where(args[0] ?? 'museum'), r = await build(dir, resolve(args[1] ?? join(ROOT, 'dist', args[0] ?? 'museum')), flags); console.log(`${relative(process.cwd(), r.out)}: ${r.files} файлов, ${(r.bytes / 1e6).toFixed(1)} МБ, движок ${(r.core / 1e3).toFixed(0)} КБ, до обложки ${(r.first / 1e6).toFixed(1)} МБ`); for (const h of [...r.read.warn, ...r.heavy]) console.log(h) }
  else if (cmd === 'showcase') { const { showcase } = await import('./showcase.mjs'); showcase(join(STORIES, 'showcase'), passports(), join(STORIES, 'museum')); await main(['lint', 'showcase']) }
  else if (cmd === 'serve') console.log((await serve(resolve(args[0]), Number(args[1] ?? 4173))).url);
  else if (cmd === 'bot') { const { bot } = await import('./bot.mjs'); await bot(where(args[0] ?? 'museum'), flags) }
  else if (cmd === 'screens') { const { screens } = await import('./bot.mjs'); await screens(where(args[0] ?? 'museum'), flags) }
  else console.log(HELP);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exitCode = 1 });
