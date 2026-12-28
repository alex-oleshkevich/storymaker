vec3 turn(vec2 u, vec2 a, float t) {
  return t<.5?mix(X(u),tint,smoothstep(0.,.45,t)):mix(tint,Y(u),smoothstep(.55,1.,t));
}
