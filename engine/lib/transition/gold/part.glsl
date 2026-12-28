vec3 turn(vec2 u, vec2 a, float t) {
  vec3 c=vor(a*26.);
  float N=fbm(a*3.+1.),e=t*1.7-(N*.8+h(c.yz)*.5+.1);
  vec3 k=e>.16?Y(u):X(u);
  float g=step(0.,e)*step(e,.16);
  return mix(k,vec3(.98,.76,.26)*(.55+.7*h(c.yz+floor(T*5.)*.1))+.15,g);
}
