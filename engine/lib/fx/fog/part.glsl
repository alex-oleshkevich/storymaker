vec3 over(vec3 k, vec2 u, float z) {
  vec2 a = u * vec2(R.x / R.y, 1.);
  float far = smoke(a * vec2(1.1, 2.) + 3., vec2(T * .035, 0.)), near = smoke(a * vec2(.7, 1.5), vec2(T * .07, T * .01));
  float low = smoothstep(.0, .95, u.y + (near - .5) * .5);
  vec3 c = tint * (.5 + .6 * lu(paper));
  k = mix(k, c * .94, clamp(power * .95 * smoothstep(.3, .75, far) * low * (1. - z * .85), 0., .6));
  return mix(k, c * 1.05, clamp(power * .95 * smoothstep(.38, .8, near) * low * low * (1. - z * .4), 0., .6));
}
