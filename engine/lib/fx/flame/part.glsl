vec3 color(vec3 k, vec2 q, float z) {
  vec2 v = vec2((q.x - p.x) * cam.x / (width * cam.x * .5), (p.y - q.y) / height);
  float beat = .85 + .3 * n(vec2(T * 4.3, 2.)), glow = exp(-dot(v * vec2(.55, .8) - vec2(0., .2), v * vec2(.55, .8) - vec2(0., .2)) * 1.6);
  k += vec3(.85, .33, .07) * glow * power * .5 * beat;
  if (v.y < -.12 || v.y > 1.5 || abs(v.x) > 1.9) return k;
  float x = width * cam.x / height, y = max(v.y, 0.);
  vec2 s = vec2(v.x * x * 1.7, v.y * 1.5 - T * 1.5);
  float bend = (fbm(s * .9 + 4.) - .48) * 1.5 * y, N = fbm(vec2((v.x + bend) * x * 2.6, v.y * 1.7 - T * 2.3)), fine = fbm(vec2((v.x + bend) * x * 6., v.y * 3.6 - T * 4.));
  float body = 1. - pow(abs(v.x + bend * .8), 1.8) * (1. + y * 1.6), f = body * (.62 + .2 * power) + (N - .48) * 1.7 * (.45 + y) + (fine - .48) * .55 - y * .95 - 1.4 * smoothstep(.5 + .7 * n(vec2(v.x * x * 3., T * 1.3)), 1.5, y);
  f *= smoothstep(-.12, .04, v.y);
  vec3 c = mix(vec3(.75, .08, .01), vec3(1., .42, .04), smoothstep(.06, .24, f));
  c = mix(c, vec3(1., .8, .22), smoothstep(.22, .46, f)); c = mix(c, vec3(1., .97, .78), smoothstep(.44, .78, f));
  return mix(k, c, smoothstep(.02, .13, f) * clamp(power * 1.6, 0., 1.));
}
