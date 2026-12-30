import fs from 'node:fs';
const R=new URL('./stories/',import.meta.url).href;globalThis.location={hostname:'x'};globalThis.localStorage={};
const {GROUPS,MAP}=await import(R+'stories/index.js');const out=new Set();
const L=['be','de'];const ids=GROUPS.flatMap(g=>g.items).filter(s=>!s.href).map(s=>s.id);
for(const s of GROUPS.flatMap(g=>g.items)) out.add(`art/map/${s.id}.webp`);
for(const e of ['webp','jpg']) out.add('art/map/map.'+e);
out.add('art/og.jpg');out.add('art/icon.png');for(const i of [...ids,'ui','map'])out.add(`lang/de/${i}.json`);out.add('lang/de/novel.json');out.add('novel/stach/lang/de/novel.json');
for(const id of ids){ if(!fs.existsSync(R+`stories/${id}.js`)){out.add(`stories/${id}.js`);continue}
 const s=(await import(R+`stories/${id}.js`)).default;out.add(`art/${id}/cover.webp`);out.add(`art/${id}/cover.jpg`);
 for(const c of s.scenes){ if(c.k)for(const e of['webp','jpg'])out.add(`art/${id}/${c.k}.${e}`);
  for(const p of c.panels??[])out.add(`art/${id}/${p[0]}.webp`);
  for(const x of [c,...(c.say??[])]) if(x?.act?.pic)out.add(`art/${id}/${x.act.pic}.webp`)}}
for(const k of Object.keys(JSON.parse(fs.readFileSync(R+'snd/index.json'))))out.add(`snd/${k}.mp3`);
const txt=['main','data','games','script1','script2','script3'].map(f=>fs.readFileSync(R+`novel/stach/${f}.js`,'utf8')).join('\n');
for(const m of txt.matchAll(/^\s*@ ?(\S+)/gm)){const k=m[1];if(k.startsWith('n:'))for(const e of['webp','jpg'])out.add(`art/novel/${k.slice(2)}.${e}`);else for(const e of['webp','jpg'])out.add(`art/stach/${k}.${e}`)}
const who=[...new Set([...txt.matchAll(/^\s*([a-z]+)(?:\.([a-z]+))?~?(?:\|[^:\n]+)?: /gm)].map(m=>m[1]+(m[2]?'-'+m[2]:'')))];
for(const w of who){out.add(`art/novel/${w}.webp`)}
for(const m of txt.matchAll(/(?:DEF|FACE) = \{([^}]*)\}/g))for(const n of m[1].matchAll(/(\w+): '(\w+)'/g))out.add(`art/novel/${n[1]}-${n[2]}.webp`);
console.log([...out].join('\n'));
