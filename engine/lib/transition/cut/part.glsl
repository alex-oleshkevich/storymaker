vec3 turn(vec2 u, vec2 a, float t) {
  return t<.5?X(u):Y(u);
}
