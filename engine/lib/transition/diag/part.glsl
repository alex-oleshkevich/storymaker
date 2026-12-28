vec3 turn(vec2 u, vec2 a, float t) {
  float e=t*1.5-(u.x+u.y*.28);
  return abs(e+.012)<.012?tint:e>0.?Y(u):X(u);
}
