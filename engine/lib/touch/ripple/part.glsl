vec2 uv(vec2 u) {
  for (int i = 0; i < 6; i++) {
    vec4 k = P[i];
    if (k.w <= 0. || k.z > 2.5) continue;
    vec2 v = (u - k.xy) * vec2(R.x / R.y, 1.);
    float d = length(v), r = d - k.z * .32;
    u += v / (d + 1e-3) * sin(r * 60.) * exp(-abs(r) * 14.) * exp(-k.z * 1.3) * .016 * k.w;
  }
  return u;
}
