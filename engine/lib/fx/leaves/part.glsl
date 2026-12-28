vec4 leaf(vec2 p, float kind, vec2 r) {
  float d, vein;
  if (kind < .5) {
    float a = atan(p.x, -p.y), lobe = .58 + .42 * pow(abs(cos(a * 2.5)), .7) - .1 * abs(sin(a * 11.)), l = length(p);
    d = l - lobe * (.82 + .18 * cos(a)); vein = smoothstep(.05, .0, abs(sin(a * 2.5)) * l) * step(l, .75);
  } else {
    float w = .52 * max(0., 1. - p.y * p.y) * (1.15 + .35 * p.y);
    d = abs(p.x) - w + .03 * abs(sin(p.y * 24.)); vein = max(smoothstep(.05, .01, abs(p.x)), smoothstep(.12, .0, abs(fract((p.y + abs(p.x) * .9) * 3.5) - .5) - .02) * .5);
  }
  float stem = smoothstep(.06, .02, abs(p.x)) * step(.5, p.y) * step(p.y, 1.5);
  vec3 c = mix(mix(vec3(.93, .66, .12), vec3(.86, .33, .08), smoothstep(.2, .6, r.x)), vec3(.62, .13, .08), smoothstep(.65, .95, r.x));
  c *= .82 + .3 * n(p * 3. + r * 9.); c = mix(c, c * .6, vein * .7);
  return vec4(mix(c, vec3(.35, .2, .1), step(0., d) * stem), max(smoothstep(.05, -.03, d), stem));
}
vec3 over(vec3 k, vec2 u, float z) {
  vec2 a = u * vec2(R.x / R.y, 1.);
  for (int i = 0; i < 4; i++) {
    float I = float(i), m = 8. - I * 1.2;
    vec2 q = a * m + vec2(I * 3.7 - T * .16, -T * (.42 + .1 * I));
    q.x += sin(T * .7 + I * 2.) * .3;
    vec2 g = floor(q), r = h2(g + I * 17.);
    float w = T * (.7 + r.x) + r.y * 40.;
    vec2 e = fract(q) - .5 - (r - .5) * .2 - vec2(sin(w * .9) * .08, abs(cos(w * .9)) * .06);
    e = spin(sin(w * .9) * .9 + r.y * 6.) * e; e.x /= .3 + .7 * abs(cos(w * .8));
    vec4 l = leaf(e / .19, step(.5, h(g + 2.2)), vec2(h(g + 5.), r.y));
    l.rgb *= .75 + .35 * abs(cos(w * .8));
    k = mix(k, l.rgb, l.a * step(1. - (.08 + .4 * power), h(g + I * 7.7)));
  }
  return k;
}
