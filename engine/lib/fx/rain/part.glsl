vec3 over(vec3 k, vec2 u, float z) {
  vec2 a = u * vec2(R.x / R.y, 1.);
  k = mix(k, vec3(.45, .52, .6), .08 * power);
  for (int i = 0; i < 4; i++) {
    float I = float(i), near = I / 3.;
    vec2 q = vec2(a.x + a.y * .16, a.y) * vec2(mix(60., 17., near), mix(5., 1.7, near));
    q.x += I * 7.7; q.y += h(vec2(floor(q.x), I)) * 9. - T * mix(4.8, 3.7, near);
    vec2 g = floor(q), r = h2(g + I * 17.), e = fract(q) - vec2(.2 + .6 * r.x, .5);
    float tail = smoothstep(-.45, .4, e.y) * smoothstep(.46, .4, e.y);
    k = mix(k, vec3(.84, .91, .98), step(1. - (.08 + .6 * power), r.y) * smoothstep(.09, .0, abs(e.x)) * tail * mix(.16, .36, near));
  }
  vec2 s = vec2(a.x * 9., (u.y - .74) * 26.); s.x += floor(s.y) * .37;
  vec2 g = floor(s), r = h2(g); float t = fract(T * 1.6 + r.x * 7.), c = h(g + floor(T * 1.6 + r.x * 7.));
  vec2 e = (fract(s) - .5 - (r - .5) * .4) * vec2(1., 1.1);
  return k + vec3(.8, .88, .95) * step(.74, u.y) * step(1. - .7 * power, c) * smoothstep(.05, .0, abs(length(e) - t * .4)) * (1. - t) * .28;
}
