vec3 turn(vec2 u, vec2 a, float t) {
  float N=fbm(a*4.+3.),M=fbm(a*13.),e=t*1.75-(N*.95+M*.22+length((u-vec2(.62,.45))*vec2(1.3,1.))*.35);
  vec3 k=mix(X(u),Y(u),smoothstep(.0,.16,e));
  return k*(1.-.92*smoothstep(-.10,-.01,e)*(1.-smoothstep(.02,.2,e)));
}
