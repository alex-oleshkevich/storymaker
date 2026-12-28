vec3 turn(vec2 u, vec2 a, float t) {
  float q=t*2.;
  if(q<1.){float c=1.-q*q,v=.5+(u.x-.5)/max(c,.001);
  return v>0.&&v<1.?X(vec2(v,u.y))*(1.-.7*q*abs(v-.5)*2.):tint;
  }float c=1.-(2.-q)*(2.-q),v=.5+(u.x-.5)/max(c,.001);
  return v>0.&&v<1.?Y(vec2(v,u.y))*(1.-.7*(2.-q)*abs(v-.5)*2.):tint;
}
