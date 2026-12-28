vec3 turn(vec2 u, vec2 a, float t) {
  float w=.05*sin(u.x*9.+T*1.4)+.03*sin(u.x*23.-T),e=1.25-t*1.5+w+(fbm(vec2(a.x*5.,a.y*3.-T*.2))-.5)*.22,d=u.y-e;
  vec3 m=tint*(.55+.9*fbm(a*9.+vec2(0.,T*.12)));
  vec3 k=d<0.?X(u+vec2(sin(u.y*40.+T*4.)*.004*smoothstep(-.12,0.,d),0.)):mix(m,Y(u),smoothstep(.10,.34,d));
  return k+vec3(.5,.55,.4)*.25*smoothstep(.012,0.,abs(d));
}
