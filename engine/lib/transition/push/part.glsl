vec3 turn(vec2 u, vec2 a, float t) {
  float g=.02,e=t*(1.+g);
  return u.y<1.-e?X(vec2(u.x,u.y+e)):u.y<1.-e+g?tint*.6:Y(vec2(u.x,u.y-1.-g+e));
}
