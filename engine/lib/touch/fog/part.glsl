vec3 color(vec3 k, vec2 u, vec2 a, float w) {
  float N = smoke(a * 1.5, vec2(T * .05, 0.));
  return mix(k, tint * (.84 + .3 * N), tw * (1. - smoothstep(.05, .8, w + (N - .5) * .3)) * (.6 + .4 * N));
}
