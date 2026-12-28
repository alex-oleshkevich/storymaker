vec3 turn(vec2 u, vec2 a, float t) {
  float z=depthY(u);
  float e=t*1.5-z*.85-u.x*.2;
  vec3 k=mix(X(u),Y(u),smoothstep(0.,.03,e));
  return k*(1.-.45*smoothstep(-.09,0.,e)*(1.-smoothstep(0.,.02,e)));
}
