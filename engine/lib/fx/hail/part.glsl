float ice(vec2 e, float s) { return smoothstep(s, s * .72, length(e)); }
vec3 bead(vec3 k, vec2 e, float s, float a) {
  float l = clamp(.72 - dot(e / s, vec2(.5, .62)) * .5, .35, 1.15);
  k = mix(k, k * .45, ice(e - vec2(.12, .16) * s, s * 1.22) * a * .6);
  return mix(k, vec3(.86, .93, 1.) * l, ice(e, s) * a) + vec3(1.) * ice(e + s * .34, s * .26) * a * .6;
}
vec3 over(vec3 k, vec2 u, float z) {
  vec2 a = u * vec2(R.x / R.y, 1.);
  k = mix(k, vec3(.36, .43, .52), .15 * power);
  for (int i = 0; i < 4; i++) {
    float I = float(i), m = 17. - I * 3.4;
    vec2 q = vec2(a.x + a.y * .07, a.y) * vec2(m, m * .3); q.x += I * 5.7; q.y += h(vec2(floor(q.x), I)) * 7. - T * (5.4 + I * .3);
    vec2 g = floor(q), r = h2(g + I * 17.), e = (fract(q) - vec2(.25 + .5 * r.x, .6)) / vec2(m, m * .3);
    float s = mix(.0045, .0075, r.y) * (.7 + I * .35), on = step(1. - (.08 + .45 * power), h(g + 8.8)) * step(u.y, ground + .03 + .05 * r.x);
    k = mix(k, vec3(.9, .95, 1.), on * smoothstep(s, .0, abs(e.x)) * smoothstep(-.13, 0., e.y) * step(e.y, 0.) * .3);
    k = bead(k, e, s, on);
  }
  for (int i = 0; i < 4; i++) {
    float I = float(i), m = 10. + I * 3., x = a.x * m + I * 3.3, c = floor(x), r = h(vec2(c, I)), t = T * (1.5 + .5 * r) + r * 9., b = floor(t), f = fract(t), r1 = h(vec2(c, b + I * 9.));
    vec2 e = vec2((fract(x) - .5 - (r1 - .5) * f * .8) / m, u.y - ground - .1 * h(vec2(c, b)) + (.04 + .13 * r1) * 4. * f * (1. - f));
    k = bead(k, e, mix(.0045, .008, r1), step(1. - (.12 + .5 * power), h(vec2(b, c))) * smoothstep(1., .85, f));
  }
  return k;
}
