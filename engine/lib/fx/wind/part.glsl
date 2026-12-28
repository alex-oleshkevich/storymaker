vec2 uv(vec2 q, float z) {
  float s = way < 0. ? -1. : 1., gust = n(vec2(q.x * s * 2.4 - T * .95, q.y * .7 + 2.)); gust *= gust;
  q.x -= s * power * z * (1.1 - q.y * .8) * gust * (.05 + .011 * sin(T * 5.2 - q.x * s * 16. + q.y * 9.));
  q.y += power * z * gust * .006 * sin(T * 4.1 - q.x * s * 11.);
  return q;
}
vec3 over(vec3 k, vec2 u, float z) {
  vec2 a = u * vec2(R.x / R.y, 1.); if (way < 0.) a.x = R.x / R.y - a.x;
  a.y += sin(a.x * 1.9 - T * .6) * .045 + sin(a.x * .8 + T * .27) * .06;
  float gust = .3 + .7 * smoothstep(.25, .75, n(vec2(a.x * .9 - T * .95, 3.)));
  float haze = smoke(vec2(a.x * .8, a.y * 3.4), vec2(T * .7, 0.)), silk = fbm(vec2(a.x * .9 - T * 1.25, a.y * 12.));
  vec3 c = mix(vec3(.93, .91, .86), vec3(.62, .6, .56), smoothstep(.55, .9, lu(k)));
  k = mix(k, c, clamp(power * gust * (smoothstep(.4, .75, haze) * .4 + smoothstep(.46, .74, silk) * .4) * (1. - z * .45), 0., .55));
  for (int i = 0; i < 4; i++) {
    float I = float(i), m = 17. - I * 3.6;
    vec2 q = vec2(a.x, a.y + sin(a.x * (2.4 + I * .5) - T * 1.3 + I * 2.) * .035) * m; q.x -= T * (.5 + .06 * I) * m - I * 5.3; q.y += I * 3.1;
    vec2 g = floor(q), r = h2(g + I * 23.), e = fract(q) - .5 - (r - .5) * vec2(.3, .7);
    float blade = step(.3, h(g + 1.7)), w = T * (2. + 4. * r.x) + r.y * 9.;
    vec2 b = spin(.7 * sin(w)) * e;
    float d = mix(length(e * vec2(.16, 1.)) - .014, max(abs(b.y + .05 * cos(b.x * 7.) - .04) - .018 * (1. - abs(b.x) * 3.6), abs(b.x) - .26), blade);
    k = mix(k, mix(c * 1.04, vec3(.32, .27, .12) + .22 * lu(k), blade), step(1. - .34 * power, h(g + 4.4)) * smoothstep(.022, .0, d) * mix(.45, .9, blade) * (.4 + .6 * gust));
  }
  return k;
}
