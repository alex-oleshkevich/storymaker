float deepness(vec2 q) { return smoothstep(line - .015, line + .05, q.y) * power; }
vec2 uv(vec2 q, float z) {
  float d = deepness(q), y = max(q.y - line, 0.) + .05, w = 9. / (y * 3. + .25);
  return q + d * (.35 + y * 1.6) * vec2(sin(q.y * w * 9. + T * .95 + sin(q.x * 9.) * 1.2) * .006 + sin(q.y * w * 21. - T * 1.3) * .0025, sin(q.x * 26. + T * .75 + q.y * 30.) * .004);
}
vec3 color(vec3 k, vec2 q, float z) {
  float d = deepness(q), y = max(q.y - line, 0.) + .04, s = 1. / (y * 2.2 + .16);
  vec2 p = vec2((q.x - .5) * cam.x * s * 5., s * 13.);
  float a = n(p * vec2(1., 1.6) + vec2(T * .22, T * .42)), b = n(p * vec2(1.7, 2.3) + vec2(-T * .28, T * .32) + 7.), wave = a + b - 1.;
  float glint = smoothstep(.1, .0, abs(wave)) * smoothstep(.45, .8, n(p * .6 + vec2(T * .09, 3.)));
  k *= 1. + d * wave * .55;
  return k + d * glint * (vec3(.55, .62, .66) + .4 * k) * .75;
}
