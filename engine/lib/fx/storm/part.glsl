vec2 uv(vec2 q, float z) {
  float g = .4 + .9 * n(vec2(T * .8, 6.));
  return q + power * g * vec2((sin(T * 5. + q.y * 9. + z * 3.) + .5 * sin(T * 11. + q.x * 13.)) * .006 * (.25 + z) * (1.1 - q.y * .8), sin(T * 7. + q.x * 8.) * .0018);
}
vec3 color(vec3 k, vec2 q, float z) {
  k = mix(k, vec3(lu(k)) * vec3(.55, .63, .7), power * .45) * (1. - power * .18);
  float y = clamp((p.y - q.y) / max(p.y, .1), 0., 1.), sway = sin(T * .9 + y * 3.2) * .05 * y + sin(T * 1.7 + y * 7.) * .012, w = .02 + .06 * y + .22 * pow(y, 2.4), x = (q.x - p.x - sway) * cam.x / (w * cam.x);
  float round = sqrt(max(0., 1. - x * x)), lon = asin(clamp(x, -1., 1.)), rope = fbm(vec2(lon * 1.1 - T * 2.6 + y * 5., y * 7. + lon * 1.3 - T * .5)), edge = .84 + .5 * (fbm(vec2(y * 9. + x * 1.5 - T * 1.2, T * 1.1)) - .5);
  float on = smoothstep(edge + .14, edge - .22, abs(x)) * step(q.y, p.y + .02) * (1. - smoothstep(.55, .95, z) * .9);
  k = mix(k, mix(vec3(.05, .06, .08), vec3(.66, .7, .72), smoothstep(.3, .72, rope) * (.3 + .8 * round) * (.75 - .35 * x)), on * twister * min(1., power * 1.25));
  float foot = exp(-dot((q - p) * vec2(cam.x, 2.) * 9., (q - p) * vec2(cam.x, 2.) * 9.)), d = smoke(q * vec2(9., 14.), vec2(T * 2., T));
  return mix(k, vec3(.42, .42, .4), clamp(foot * 2.4 * d, 0., .95) * twister * power);
}
vec3 over(vec3 k, vec2 u, float z) {
  vec2 a = u * vec2(R.x / R.y, 1.);
  float gust = .5 + .7 * n(vec2(T * .8, 6.));
  k = mix(k, vec3(.55, .6, .64), clamp(power * gust * smoothstep(.45, .8, smoke(vec2(a.x * .9, a.y * 3. - a.x * .4), vec2(T * 1.3, 0.))) * .38, 0., .45));
  for (int i = 0; i < 4; i++) {
    float I = float(i);
    vec2 q = spin(.42 + I * .05 + .1 * sin(T * .7)) * a * vec2(1.5 + I * .3, 26. + I * 13.); q.x -= T * (3.4 + I * .4);
    q.x += h(vec2(floor(q.y), I)) * 9.;
    vec2 g = floor(q), r = h2(g + I * 17.), e = fract(q) - vec2(.5, .3 + .4 * r.x);
    k = mix(k, vec3(.8, .86, .9), step(1. - (.1 + .45 * power), r.y) * smoothstep(.14, .0, abs(e.y)) * smoothstep(-.45, .35, e.x) * smoothstep(.48, .4, e.x) * .28);
  }
  for (int i = 0; i < 3; i++) {
    float I = float(i);
    vec2 q = a * (5. + I * 2.2); q.y += sin(a.x * 3. - T * 2.2 + I * 2.) * .7 + a.x * .5; q.x -= T * (3.4 + I * .7);
    vec2 g = floor(q), r = h2(g + I * 23.), e = spin(T * (5. + 5. * r.x) + r.y * 9.) * (fract(q) - .5 - (r - .5) * .4);
    float twig = step(.55, r.x), s = mix(length(e * vec2(1., 2.3)) - .07, min(max(abs(e.y + .012 * sin(e.x * 22.)) - .009 * (1. - e.x * 2.), abs(e.x) - .15), max(abs(e.y - e.x * .8) - .006, abs(e.x - .05) - .05)), twig);
    k = mix(k, mix(vec3(.3, .24, .1), vec3(.1, .08, .07), twig), step(1. - .26 * power, h(g + 4.4)) * smoothstep(.02, .0, s) * .95);
  }
  return k;
}
