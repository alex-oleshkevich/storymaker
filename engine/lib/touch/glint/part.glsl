vec3 color(vec3 k, vec2 u, vec2 a, float w) {
  float l = length((u - L.xy) * vec2(R.x / R.y, 1.)), g = smoothstep(.08, .3, k.r - k.b) * smoothstep(-.02, .1, k.r - k.g * .95) * smoothstep(.3, .6, k.g);
  return k + vec3(1., .82, .42) * g * exp(-l * l * 9.) * (.35 + .6 * h(floor(gl_FragCoord.xy / 3.) + floor(T * 4.))) * tw * L.z;
}
