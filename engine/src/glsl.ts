import type { Param, Passport, Use } from './types.ts';

export interface ShaderPart { passport: Passport; glsl: string }

export const VERT = `#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0,1);}`;

const BASE = `
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
const mat2 TWIST=mat2(1.62,1.22,-1.22,1.62);
float fbm(vec2 p){float s=0.,a=.5;p=TWIST*p*.493;for(int i=0;i<5;i++){s+=a*n(p);p=TWIST*p+7.1;a*=.5;}return s;}
float drift(vec2 p){p=TWIST*p*.493;return n(p)*.56+n(TWIST*p+7.1)*.3+n(TWIST*TWIST*p+3.3)*.14;}
float smoke(vec2 p,vec2 v){vec2 w=vec2(drift(p*.7-v*.6),drift(p*.7+vec2(5.2,1.3)+v*.4))-.5;return fbm(p+w*2.4-v);}
mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec2 h2(vec2 p){float a=h(p);return vec2(a,h(p+a*7.3+3.7));}
float lu(vec3 c){return dot(c,vec3(.3,.59,.11));}
vec3 vor(vec2 p){vec2 i=floor(p),b=vec2(0);float d1=9.,d2=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 c=i+vec2(x,y);c+=.15+.7*vec2(h(c),h(c+7.7));float d=distance(p,c);if(d<d1){d2=d1;d1=d;b=c;}else d2=min(d2,d);}return vec3(d2-d1,b);}
`;
const HEAD = `#version 300 es
precision highp float;
uniform vec2 R;
uniform float T,T0,tw;
uniform vec4 L,P[6];
uniform sampler2D H;
uniform vec3 paper;
${BASE}`;

const SCENE = `
out vec4 o;
uniform sampler2D M,D,S0,S1,S2,S3,S4,S5;
uniform vec2 ms;
uniform vec4 cam,J[4],I,W,V,Z,HB[3],HF[3];
uniform float par,scroll,shown;
float LB=0.,glow=0.;
float win(vec2 u,vec4 W,vec4 V){vec2 a=vec2(R.x/R.y,1.),p=(u-W.xy)*a,b=W.zw*a;float m=min(b.x,b.y),r=m*(p.y<0.?V.x:V.y);vec2 q=abs(p)-b+r;float d=min(max(q.x,q.y),0.)+length(max(q,0.))-r;d=mix(d,(length(p/b)-1.)*m,V.z);return V.w>0.?d+(fbm(u*a*7.)-.5)*V.w+(n(u*a*60.)-.5)*V.w*.25:d;}
vec2 cover(vec2 u){u=(u-W.xy)/(2.*W.zw)+.5;float r=R.x*W.z/(R.y*W.w);vec2 s=(r>cam.x?vec2(1,cam.x/r):vec2(r/cam.x,1))/cam.y;return clamp(cam.zw-s*.5,vec2(0),1.-s)+u*s;}
vec3 picLod(vec2 q,float l){return textureLod(M,clamp(q,.001,.999),max(l,LB)).rgb;}
vec3 pic(vec2 q){q=clamp(q,.001,.999);return LB>0.?textureLod(M,q,LB).rgb:texture(M,q).rgb;}
float deep(vec2 q){return texture(D,clamp(q,0.,1.)).r;}
vec2 toy(vec2 q,float r){vec2 s=vec2(r,1.);for(int i=0;i<4;i++){float a=I[i];vec4 j=J[i];if(j.w<.5||a>2.6)continue;vec2 v=(q-j.xy)*s;float m=smoothstep(j.z,j.z*.45,length(v)),e=exp(-a*2.);
 if(j.w<1.5)v.y+=m*e*abs(sin(a*8.))*j.z*.5;
 else if(j.w<2.5){float b=m*e*sin(a*17.)*.34;v=mat2(cos(b),-sin(b),sin(b),cos(b))*v;}
 else if(j.w<3.5)v*=1.-m*.45*sin(min(a*2.6,3.1416));
 else if(j.w<4.5){float b=m*6.2832*pow(1.-min(a/1.5,1.),3.);v=mat2(cos(b),-sin(b),sin(b),cos(b))*v;}
 else if(j.w<5.5)v.y=(v.y-j.z)*(1.-m*.32*e*abs(sin(a*7.)))+j.z;
 else glow+=m*sin(min(a*1.7,3.1416));
 q=j.xy+v/s;}return q;}
vec4 hero(sampler2D A,sampler2D B,vec2 u,vec4 b,vec4 f){if(f.z<=0.)return vec4(0);vec2 v=vec2((u.x-b.x)/(2.*b.z)+.5,1.-(b.y-u.y)/b.w);if(v.x<0.||v.x>1.||v.y<0.||v.y>1.)return vec4(0);return mix(texture(A,v),texture(B,v),f.y)*vec4(vec3(f.w),1.)*f.z;}
vec2 poke(vec2 u){for(int i=0;i<6;i++){vec4 k=P[i];if(k.w<=0.||k.z>2.5)continue;vec2 v=(u-k.xy)*vec2(R.x/R.y,1.);float d=length(v);u-=v/(d+1e-3)*sin(k.z*15.-d*9.)*exp(-d*7.)*exp(-k.z*3.4)*.012*k.w;}return u;}
`;

const FINAL = `
out vec4 o;
uniform sampler2D SA,SB;
uniform float t;
vec3 X(vec2 u){return texture(SA,vec2(u.x,1.-u.y)).rgb;}
vec3 Y(vec2 u){return texture(SB,vec2(u.x,1.-u.y)).rgb;}
float depthX(vec2 u){return texture(SA,vec2(u.x,1.-u.y)).a;}
float depthY(vec2 u){return texture(SB,vec2(u.x,1.-u.y)).a;}
`;

const uniformType = (p: Param): string => p.type === 'color' ? 'vec3' : p.type === 'point' ? 'vec2' : 'float';
const FN = /^(?:float|vec[234]|bool|int|mat2)\s+(\w+)\s*\(/gm;
export const has = (part: ShaderPart | undefined, name: string): boolean => !!part && new RegExp(`^(?:float|vec[234])\\s+${name}\\s*\\(`, 'm').test(part.glsl);

function wrap(part: ShaderPart, slot: string, line: number): string {
  const names = [...new Set([...part.glsl.matchAll(FN)].map(m => m[1] ?? ''))], params = Object.entries(part.passport.params).filter(([, p]) => ['number', 'bool', 'color', 'point'].includes(p.type));
  const all = [...names, ...params.map(([k]) => k)];
  return [
    ...params.map(([k, p]) => `uniform ${uniformType(p)} ${slot}_${k};`), ...all.map(k => `#define ${k} ${slot}_${k}`),
    ...slot[0] === 'F' ? [`#define T (T0*${slot}_speed)`] : [], `#line 1 ${line}`, part.glsl, ...all.map(k => `#undef ${k}`), ...slot[0] === 'F' ? ['#undef T'] : [], '',
  ].join('\n');
}

export function sceneShader(fx: ShaderPart[], touch: ShaderPart | undefined): string {
  const parts = fx.map((p, i) => wrap(p, `F${i}`, i + 1)).join('\n'), each = (name: string, value: string, args: string): string => fx.map((p, i) => has(p, name) ? `${value}=mix(${value},F${i}_${name}(${args}),F${i}_alpha);` : '').join('');
  return `${HEAD}${SCENE}${touch ? wrap(touch, 'TT', 9) : ''}${parts}
void main(){
 vec2 u=gl_FragCoord.xy/R;u.y=1.-u.y;vec2 s=u;
 ${has(touch, 'lod') ? 'LB=TT_lod(texture(H,u).r);' : ''}
 u=clamp(${has(touch, 'uv') ? 'TT_uv(u)' : 'poke(u)'},0.,1.);
 vec2 q=clamp(cover(u),0.,1.);
 if(I.x+I.y+I.z+I.w<35.9)q=clamp(toy(q,cam.x),0.,1.);
 float z=deep(q);vec2 F=vec2(cam.z,.52),q0=q;
 for(int i=0;i<3;i++){q=q0-(q0-F)*(scroll+.5)*(.03+.085*z)*par+ms*vec2(.012,.008)*(z-.25)*min(par,1.);z=deep(q);}
 ${each('uv', 'q', 'q,z')}
 q=clamp(q,.001,.999);
 vec3 k=pic(q);
 ${each('color', 'k', 'k,q,z')}
 k=1.-(1.-k)*(1.-glow*vec3(.34,.27,.12));k=mix(paper,k,shown);
 vec4 e;
 e=hero(S0,S1,u-ms*.006,HB[0],HF[0]);k=k*(1.-e.a)+e.rgb;z=mix(z,.9,e.a);
 e=hero(S2,S3,u-ms*.006,HB[1],HF[1]);k=k*(1.-e.a)+e.rgb;z=mix(z,.9,e.a);
 e=hero(S4,S5,u-ms*.006,HB[2],HF[2]);k=k*(1.-e.a)+e.rgb;z=mix(z,.9,e.a);
 ${each('over', 'k', 'k,u,z')}
 if(W.z<.4999||W.w<.4999){float d=win(u,W,V),e=1.5/R.y;vec3 b=paper*(.965+.05*n(gl_FragCoord.xy*.6)+.03*fbm(u*vec2(R.x/R.y,1.)*5.));b*=1.-.42*exp(-max(win(u-vec2(0.,.012),W,V)-Z.w,0.)*34.);if(Z.w>0.){float g=clamp(d/Z.w,0.,1.);b=mix(Z.rgb*(.62+.55*sin(g*3.14)+.25*n(u*vec2(90.,160.))),b,smoothstep(-e,e,d-Z.w));}k=mix(k,b,smoothstep(-e,e,d));z=mix(z,0.,smoothstep(-e,e,d));}
 o=vec4(clamp(k,0.,1.),z);
}`;
}

export function finalShader(transition: ShaderPart | undefined, touch: ShaderPart | undefined): string {
  return `${HEAD}${FINAL}${touch ? wrap(touch, 'TT', 9) : ''}${transition ? wrap(transition, 'TR', 1) : ''}
void main(){
 vec2 u=gl_FragCoord.xy/R;u.y=1.-u.y;vec2 a=u*vec2(R.x/R.y,1.);
 vec3 k=${transition ? 'TR_turn(u,a,t)' : 'X(u)'};
 ${has(touch, 'color') ? 'k=TT_color(k,u,a,texture(H,u).r);' : ''}
 o=vec4(k+(h(u*R+fract(T))-.5)*.018,1);
}`;
}

export const rgb = (hex: string): number[] => {
  const x = hex.length === 4 ? hex.replace(/[^#]/g, '$&$&') : hex;
  return [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16) / 255 || 0);
};

export function values(part: ShaderPart, use: Use): Array<[name: string, value: number[]]> {
  return Object.entries(part.passport.params).flatMap(([k, p]): Array<[string, number[]]> => {
    const v = use[k] ?? p.default;
    if (p.type === 'color') return [[k, rgb(String(v))]];
    if (p.type === 'point') return [[k, (v as number[]).map(Number)]];
    return p.type === 'number' || p.type === 'bool' ? [[k, [Number(v ?? 0)]]] : [];
  });
}

export function explain(log: string, files: Record<number, string>): string {
  return log.replace(/ERROR: (\d+):(\d+)/g, (all, n: string, line: string) => files[Number(n)] ? `${files[Number(n)]}:${line}` : all).trim();
}
