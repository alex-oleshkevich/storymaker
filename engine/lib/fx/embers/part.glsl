vec3 over(vec3 k, vec2 u, float z) {
  vec2 a = u * vec2(R.x / R.y, 1.);
  float up = 1. - u.y;
  k += vec3(.9, .28, .05) * power * .35 * pow(u.y, 5.) * (.8 + .2 * n(vec2(T * 4., 1.)));
  for (int i = 0; i < 5; i++) {
    float I = float(i), v = 1.5 + I * .55;
    vec2 q = a;
    q.x += (sin(u.y * 6. + T * 1.3 + I * 2.1) + .6 * sin(u.y * 15. - T * 2.3 + I)) * .035 * up;
    q = q * vec2(11. + I * 5., 3.2 + I * .8) + vec2(I * 9.7, T * v);
    vec2 g = floor(q), r = h2(g + I * 11.);
    vec2 e = fract(q) - .5 - (r - .5) * vec2(.7, .4);
    e /= vec2(11. + I * 5., 3.2 + I * .8);
    e.x += e.y * .5 * cos(u.y * 6. + T * 1.3 + I * 2.1);
    float life = smoothstep(.35 + .65 * r.y, 0., up) * step(1. - (.3 + .6 * power), r.x), size = mix(.0042, .0016, I / 4.), d = length(e * vec2(1., .3));
    float hot = life * (.65 + .35 * sin(T * 17. + r.x * 90.));
    k += (vec3(1., .85, .5) * smoothstep(size, size * .3, d) + vec3(1., .36, .06) * exp(-d / size * .75) * .8) * hot;
  }
  return k;
}
