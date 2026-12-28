vec3 over(vec3 k, vec2 u, float z) {
  vec2 a = u * vec2(R.x / R.y, 1.);
  vec3 c = mix(vec3(1.), vec3(.74, .82, .93), smoothstep(.72, .98, lu(k)));
  for (int i = 0; i < 6; i++) {
    float I = float(i), near = I / 5.;
    vec2 q = a * mix(28., 7., sqrt(near));
    q.y -= T * mix(.7, .4, near);
    q.x += sin(T * .35 + I * 1.7) * .4 + sin(q.y * .7 + I) * .3 + I * 5.3;
    vec2 g = floor(q), r = h2(g + I * 17.);
    vec2 e = fract(q) - .5 - (r - .5) * .5;
    float d = length(e), s = mix(.13, .2, r.y) * (.75 + .25 * near), arm = atan(e.y, e.x) + T * (r.x - .5) * 1.2, on = step(1. - (.16 + .5 * power), h(g + I * 3.1));
    float soft = smoothstep(s, s * .1, d), star = smoothstep(s, s * .82, d) * smoothstep(.16, .05, abs(sin(arm * 3.)) * d / s) + smoothstep(s * .32, s * .2, d) + smoothstep(.05, .02, abs(d - s * .62)) * smoothstep(.45, .2, abs(sin(arm * 3.))) * .7;
    k = mix(k, c, on * clamp(mix(soft * .95, star * .92, step(.5, near) * step(near, .9)) * mix(.6, .4, step(.9, near)), 0., 1.));
  }
  return k;
}
