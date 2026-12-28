vec3 turn(vec2 u, vec2 a, float t) {
  float N=fbm(a*4.+3.);
  vec2 c=floor(gl_FragCoord.xy/max(2.,R.y/420.));
  float r=h(c),e=t*1.7-(N*.55+(1.-u.y)*.35+r*.35);
  vec3 k=e>0.?Y(u):X(u);
  return mix(k,tint*(.8+.5*h(c+9.)),step(-.13,e)*step(e,.10)*step(.35,h(c+floor(T*9.)*.01)));
}
