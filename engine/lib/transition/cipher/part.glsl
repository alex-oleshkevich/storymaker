vec3 turn(vec2 u, vec2 a, float t) {
  vec2 g=vec2(R.x/R.y,1.)*15.,c=floor(u*g),f=fract(u*g);
  float q=clamp(t*2.2-h(c)*.8-u.x*.35,0.,1.),b=sin(3.1416*q);
  vec2 r=floor(f*vec2(5.,6.));
  float gl=step(.5,h(r+c*7.+floor(T*9.+h(c)*9.)))*step(.5,r.x)*step(r.x,3.5)*step(.5,r.y)*step(r.y,4.5);
  vec3 k=mix(X(u),Y(u),step(.5,q));
  return mix(k,mix(tint*.22,tint*1.5,gl),smoothstep(0.,.35,b)*.92);
}
