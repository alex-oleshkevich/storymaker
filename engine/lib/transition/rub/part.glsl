vec3 turn(vec2 u, vec2 a, float t) {
  float N=fbm(a*4.+3.);
  vec2 d=vec2(a.x*.8+a.y*.6,a.y*.8-a.x*.6);
  float g=n(vec2(d.x*1.6,d.y*30.))*.55+n(vec2(d.x*6.,d.y*110.))*.45,e=t*1.9-(u.x*.5+N*.3)-g*.62;
  vec3 k=mix(X(u),Y(u),smoothstep(-.03,.10,e));
  return k*(1.-.35*smoothstep(-.10,0.,e)*(1.-smoothstep(0.,.14,e)));
}
