float lod(float w) { return max(0., 5.2 * tw * (1. - smoothstep(.1, .7, w))); }
vec3 color(vec3 k, vec2 u, vec2 a, float w) {
  return mix(k, vec3(.80, .80, .74) * (.7 + .3 * lu(k)) + .05, .55 * tw * (1. - smoothstep(.1, .7, w)));
}
