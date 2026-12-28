vec3 color(vec3 k, vec2 q, float z) {
  return k * (1. + power * 2. * (n(vec2(T * 5., 2.)) + .5 * n(vec2(T * 13., 7.)) - .75) * .34 * smoothstep(.15, .7, lu(k)));
}
