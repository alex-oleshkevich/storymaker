vec3 color(vec3 k, vec2 u, vec2 a, float w) {
  return mix(k, mix(tint * (.95 + .06 * n(gl_FragCoord.xy * .7)), k, .16), tw * (1. - smoothstep(.1, .6, w + (n(gl_FragCoord.xy * .35) - .5) * .35)));
}
