vec3 over(vec3 k, vec2 u, float z) {
  vec2 a = u * vec2(R.x / R.y, 1.);
  for (int i = 0; i < 6; i++) {
    float I = float(i), m = 16. - I * 1.8;
    vec2 q = a * m;
    q += vec2(-T * (.9 + .16 * I) + sin(a.y * 3. + T * .5 + I) * .7 + I * 5.1, -T * (.28 + .05 * I) + sin(a.x * 4. - T * .8 + I * 2.) * .55);
    vec2 g = floor(q), r = h2(g + I * 13.);
    float w = T * (1.4 + 1.6 * r.x) + r.y * 40., flock = smoothstep(.38, .62, n(g * .23 + I * 3.));
    vec2 e = spin(w * .45) * (fract(q) - .5 - (r - .5) * .4); e.y /= .35 + .65 * abs(sin(w));
    vec2 p = e / mix(.13, .2, r.y);
    float side = max(0., p.y + .2), d = length(vec2(p.x * (1.25 - .3 * p.y), p.y)) - 1. + .45 * smoothstep(.22, .0, abs(p.x)) * smoothstep(.45, 1., p.y);
    vec3 c = mix(tint, vec3(1., .95, .96), clamp(.25 + .6 * side, 0., 1.)) * (.88 + .16 * abs(sin(w)));
    k = mix(k, c, smoothstep(.1, -.12, d) * .88 * flock * step(1. - (.2 + .55 * power), h(g + I * 3.3)));
  }
  return k;
}
