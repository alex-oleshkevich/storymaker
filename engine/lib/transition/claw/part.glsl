vec3 turn(vec2 u, vec2 a, float t) {
  float y=u.y+u.x*.35,k0=0.;
  for(int i=0;i<4;i++){float k=float(i),c=.22+k*.24+(n(vec2(u.x*7.,k*5.))-.5)*.05,w=.15*smoothstep(k*.07,.55+k*.07,t-(1.-u.x)*.32);
  k0=max(k0,step(abs(y-c),w)*step(.001,w));
  }float e=smoothstep(.7,.95,t);
  return mix(mix(X(u),Y(u),k0),Y(u),e);
}
