vec3 turn(vec2 u, vec2 a, float t) {
  vec2 g=vec2(R.x/R.y,1.)*vec2(4.5,9.),p=u*g;
  p.x+=.5*mod(floor(p.y),2.);
  vec2 c=floor(p),f=fract(p);
  float q=clamp(t*2.1-h(c)*.7-(1.-u.y)*.4,0.,1.),w=1.-q*q;
  vec2 z=(f-.5)/max(w,.02);
  bool in_=abs(z.x)<.5&&abs(z.y)<.5&&q<1.;
  float m=smoothstep(.5,.44,abs(f.x-.5))*smoothstep(.5,.40,abs(f.y-.5));
  vec3 k=in_?X(clamp(u+(z-(f-.5))/g,0.,1.))*(1.-.6*q):Y(u)*(1.-.5*(1.-smoothstep(.6,1.,q)));
  return k*mix(1.,.35+.65*m,smoothstep(0.,.18,t)*(1.-smoothstep(.75,1.,t)));
}
