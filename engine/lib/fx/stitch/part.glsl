vec3 color(vec3 k0, vec2 q, float z) {
  vec2 G = vec2(cam.x, 1.) * size, C = floor(q * G), e = fract(q * G);
  vec3 col = picLod((C + .5) / G, 3.);
  float w = .93 + .05 * sin(q.x * G.x * 12.566) * sin(q.y * G.y * 12.566) + .05 * (n(q * vec2(900., 60.)) + n(q * vec2(60., 900.)) - 1.);
  vec3 lin = vec3(.945, .925, .88) * w;
  float mx = max(col.r, max(col.g, col.b)), mn = min(col.r, min(col.g, col.b)), bare = smoothstep(.62, .74, mn) * (1. - smoothstep(.16, .3, mx - mn));
  float on = step(h(C) * .5 + C.y / G.y * .5, scroll * 4. + 1.55) * (1. - bare), d1 = abs(e.x - e.y), d2 = abs(e.x + e.y - 1.);
  float s1 = smoothstep(.27, .17, d1), s2 = smoothstep(.27, .17, d2);
  vec3 th = floor(col * 7. + .5) / 7.;
  th = mix(th, col, .4) * (.85 + .3 * h(C + 3.));
  vec3 k = mix(lin, lin * .72, on * .18);
  k = mix(k, th * (.78 + .3 * (1. - d1 / .27)), s1 * on);
  return mix(k, th * (.9 + .35 * (1. - d2 / .27)), s2 * on);
}
