vec3 turn(vec2 u, vec2 a, float t) {
  float N=fbm(a*4.+3.);
  return mix(X(u),Y(u),smoothstep(N*.6,N*.6+.4,t));
}
