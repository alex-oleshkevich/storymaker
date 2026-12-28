vec3 over(vec3 k, vec2 u, float z) {
  vec2 a = u * vec2(R.x / R.y, 1.);
  float x = a.x + u.y * .55 - .35 * R.x / R.y, beam = smoothstep(.55, .0, abs(x - .2)) * (.7 + .3 * n(vec2(x * 9., T * .15)));
  k += vec3(1., .86, .58) * beam * power * .2 * (1. - z * .4);
  for (int i = 0; i < 4; i++) {
    float I = float(i);
    vec2 q = a * (7. + I * 6.) + vec2(sin(T * .11 + I) * 1.2 + I * 3., T * -.07 * (1. + I * .4) + cos(T * .13 + I * 2.) * .5);
    vec2 g = floor(q), r = h2(g + I * 17.), e = fract(q) - .5 - (r - .5) * .6;
    float s = mix(.035, .012 * (3. - .5 * I), r.x), tw = .35 + .65 * pow(.5 + .5 * sin(T * (.5 + r.y) + r.x * 40.), 2.);
    k += vec3(1., .9, .66) * step(1. - (.3 + .6 * power), h(g + 4.4)) * smoothstep(s, s * .25, length(e)) * tw * (.18 + beam);
  }
  return k;
}
