vec3 turn(vec2 u, vec2 a, float t) {
  float f=step(.16,t)*step(t,.23)+step(.36,t)*step(t,.44),g=smoothstep(.46,.56,t),x0=.62+(fbm(vec2(u.y*9.,2.))-.5)*.32,l=smoothstep(.007,0.,abs(u.x-x0))+.35*smoothstep(.06,0.,abs(u.x-x0));
  vec3 k=mix(X(u),Y(u),g);
  k=mix(k,vec3(1.-lu(k))*tint*1.3,f);
  return k+l*f*vec3(.9,.95,1.)+tint*.9*smoothstep(.40,.47,t)*(1.-smoothstep(.47,.8,t));
}
