vec3 turn(vec2 u, vec2 a, float t) {
  vec2 g=vec2(R.x/R.y,1.)*4.5,c=floor(u*g),f=fract(u*g)-.5;
  f+=(vec2(h(c),h(c+4.))-.5)*.3;
  float q=clamp((t*1.5-(1.-c.x/g.x)*.55-h(c+9.)*.25)*3.4,0.,1.);
  float o=length(f*vec2(1.15,.95)),r=.30*q,hf=smoothstep(r,r-.02,o)*(1.-smoothstep(r*.55,r*.55-.02,length(f*vec2(1.3,1.)-vec2(0.,.09))));
  float full=smoothstep(.55,1.,q);
  vec3 k=mix(X(u),Y(u),max(full,smoothstep(.62,.95,t)));
  return mix(k,tint*.5,hf*(1.-smoothstep(.62,.95,t)));
}
