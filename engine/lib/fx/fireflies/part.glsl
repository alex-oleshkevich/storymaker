vec3 over(vec3 k, vec2 u, float z) {
  vec2 a = u * vec2(R.x / R.y, 1.);
  for (int i = 0; i < 3; i++) {
    float I = float(i);
    vec2 q = a * (4. + I * 2.6) + I * 5.3 + vec2(T * .04, sin(T * .1 + I) * .3), g = floor(q), r = h2(g + I * 17.);
    float w = T * (.6 + r.x) + r.y * 40.;
    vec2 e = fract(q) - .5 - vec2(sin(w * .7), cos(w * .53)) * .26;
    float d = length(e), lit = pow(.5 + .5 * sin(w * 1.1), 3.) * step(1. - (.3 + .6 * power), h(g + 9.1)) * smoothstep(.5, .3, max(abs(fract(q.x) - .5), abs(fract(q.y) - .5)));
    k += (vec3(.95, 1., .62) * smoothstep(.035, .008, d) + vec3(.55, .9, .15) * exp(-d * 13.) * .75) * lit;
  }
  return k;
}
