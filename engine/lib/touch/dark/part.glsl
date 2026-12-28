vec3 color(vec3 k, vec2 u, vec2 a, float w) {
  return mix(k, k * vec3(.24, .26, .36) + vec3(.0, .005, .02), tw * (1. - smoothstep(.05, .75, w)));
}
