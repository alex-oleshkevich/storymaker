vec3 over(vec3 k, vec2 u, float z) {
  vec2 a = u * vec2(R.x / R.y, 1.);
  for (int i = 0; i < 4; i++) {
    float I = float(i);
    vec2 q = a * (14. - I * 2.6) + vec2(I * 4.3, T * (.95 - .14 * I));
    vec2 g = floor(q), r = h2(g + I * 17.);
    vec2 e = fract(q) - .5 - (r - .5) * .3 - vec2(sin(T * 2. + r.x * 30.) * .06, 0.);
    float s = mix(.05, .27, r.y * r.y), on = step(1. - (.08 + .42 * power), h(g + 6.6));
    e *= 1. + .05 * sin(T * 5. + r.y * 20. + vec2(0., 1.6));
    float d = length(e) / s, body = smoothstep(1.02, .96, d);
    k += on * body * (vec3(.5, .8, .9) * pow(d, 4.) * .75 + vec3(.05, .09, .1) + vec3(1.) * smoothstep(.24, .1, length(e / s - vec2(-.42, -.45))) * .9 + vec3(.6) * smoothstep(.12, .05, length(e / s - vec2(.45, .5))) * .6);
  }
  return k;
}
