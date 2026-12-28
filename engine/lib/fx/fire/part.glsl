float red(vec3 c) { return smoothstep(.12, .42, c.r - max(c.b, c.g * .85)); }
vec3 color(vec3 k, vec2 q, float z) {
  float e = red(picLod(q, 3.)), near = red(picLod(q, 5.5));
  vec2 v = vec2(fbm(q * vec2(16., 9.) + vec2(0., T * 1.9)) - .48, fbm(q * vec2(12., 7.) + vec2(9., T * 2.3)) - .4) * vec2(.05, .07) * power * e;
  k = pic(q + v);
  float beat = .55 * n(vec2(T * 3.1, 1.)) + .45 * n(vec2(T * 7.7, 5.)) - .5, lick = fbm(vec2(q.x * 11., q.y * 7. + T * 2.4)) - .45;
  return k * (1. + red(k) * power * (lick * 2.2 + beat * .7)) + vec3(.5, .2, .05) * near * power * (.35 + beat * .8);
}
