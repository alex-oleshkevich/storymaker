vec3 turn(vec2 u, vec2 a, float t) {
  float N=fbm(a*7.),c=floor(u.x*46.),e=t*1.9-h(vec2(c,2.))*.35-N*.6-(1.-u.y)*.25;
  float q=max(e,0.);
  vec2 o=vec2(u.x+(N-.5)*.06*q,u.y-q*q*1.1);
  bool in_=e<.62&&o.y>0.;
  vec3 k=in_?X(o)*(1.-.7*q):Y(u);
  return mix(k,tint*(.6+.6*N),smoothstep(.0,.3,e)*(1.-smoothstep(.45,.75,e))*.75);
}
