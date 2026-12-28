import re,sys,urllib.request,urllib.parse,pathlib,collections,concurrent.futures as cf
HOST=sys.argv[1];ROOT=pathlib.Path(sys.argv[2]);BASE=f'https://{HOST}/'
seen=set();q=collections.deque(['']+sys.argv[3:]);miss=[]
EXT=r'(?:js|mjs|css|json|webp|jpg|jpeg|png|svg|mp3|ogg|opus|m4a|wav|woff2|webm|mp4|txt|html|ico|webmanifest)'
def get(u):
    r=urllib.request.Request(BASE+urllib.parse.quote(u),headers={'User-Agent':'Mozilla/5.0'})
    try:
        with urllib.request.urlopen(r,timeout=60) as f: return u,f.read(),f.headers.get_content_type()
    except Exception as e: return u,None,str(e)
def refs(u,b):
    s=b.decode('utf8','replace');d=u.rsplit('/',1)[0]+'/' if '/' in u else ''
    for m in re.findall(r'''["'`(=\s]([\w./%-]+\.'''+EXT+r''')(?=["'`)\s?#])''',s):
        if m.startswith('/'): yield m[1:]
        else:
            for x in {d+m,m}:
                p=[]
                for k in x.split('/'):
                    if k=='..': p and p.pop()
                    elif k not in('.',''): p.append(k)
                yield '/'.join(p)
with cf.ThreadPoolExecutor(12) as ex:
    fut=set()
    while q or fut:
        while q:
            u=q.popleft()
            if u in seen: continue
            seen.add(u);fut.add(ex.submit(get,u))
        done,fut=cf.wait(fut,return_when=cf.FIRST_COMPLETED)
        for f in done:
            u,b,t=f.result()
            if b is None: miss.append((u,t));continue
            p=ROOT/(u or 'index.html');p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
            if not u or re.search(r'\.(js|mjs|css|json|html)$',u): q.extend(refs(u,b))
n=[p for p in ROOT.rglob('*') if p.is_file()]
print(len(n),'files',sum(p.stat().st_size for p in n)//2**20,'MB; missed',len(miss))
open(ROOT.parent/(ROOT.name+'.missed'),'w').write('\n'.join(f'{a}\t{b}' for a,b in sorted(miss)))
