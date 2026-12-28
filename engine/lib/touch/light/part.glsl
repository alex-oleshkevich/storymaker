vec3 color(vec3 k, vec2 u, vec2 a, float w) {
  float l = length((u - L.xy) * vec2(R.x / R.y, 1.)), g = exp(-l * l * L.w * max(1.2, 1.6 * R.y / R.x));
  vec3 lit = (pow(k, vec3(.72)) * 1.12 + .025) * vec3(1.1, 1., .8);
  return mix(k, mix(k * vec3(.3, .31, .4), lit, g * L.z), tw);
}
