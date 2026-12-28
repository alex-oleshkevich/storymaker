vec2 uv(vec2 q, float z) { q.x += power * z * (1. - q.y * .7) * sin(T * 6. + q.y * 14.) * .0025 * n(vec2(T * .7, 3.)); return q; }
vec3 over(vec3 k, vec2 u, float z) {
  vec2 a = u * vec2(R.x / R.y, 1.);
  float way = wind < 0. ? -1. : 1., gust = .55 + .6 * n(vec2(T * .55, 4.)); a.x *= way;
  float veil = smoke(vec2(a.x * 1.1, a.y * 2.6 - a.x * .5), vec2(T * .85, -T * .12)), thin = fbm(vec2(a.x * 1.6 - T * 2.3, a.y * 9. - a.x * 2.4));
  k = mix(k, vec3(.86, .9, .95), clamp(power * gust * (.1 + smoothstep(.3, .75, veil) * .5 + smoothstep(.5, .8, thin) * .3) * (1. - z * .55), 0., .6));
  for (int i = 0; i < 6; i++) {
    float I = float(i), near = I / 5.;
    vec2 q = spin(.3 + .12 * sin(T * .4 + I) + .1 * (I - 2.)) * a * mix(30., 9., near);
    q.y += sin(q.x * .35 + T * 1.3 + I) * .6; q *= vec2(.42, 1.);
    q.x -= T * mix(5., 3.8, near) * (1. + .1 * I) + I * 3.;
    vec2 g = floor(q), r = h2(g + I * 17.), e = (fract(q) - .5 - (r - .5) * vec2(.3, .6));
    k = mix(k, vec3(1.), step(1. - (.14 + .5 * power), h(g + 5.5)) * smoothstep(mix(.16, .1, r.y), .02, length(e * vec2(.36, 1.))) * mix(.7, .5, near));
  }
  return k;
}
