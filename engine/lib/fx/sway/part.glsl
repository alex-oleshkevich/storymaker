vec2 uv(vec2 q, float z) {
  float a = power * 2. * z * (1.05 - q.y * .8), g = .7 + .5 * sin(T * .43 + q.x * 2.);
  return q + a * g * vec2(sin(T * 1.1 + q.x * 4. + z * 3.) + .35 * sin(T * 2.3 + q.y * 8. + q.x * 9.), .25 * sin(T * 1.4 + q.x * 6.)) * .011;
}
