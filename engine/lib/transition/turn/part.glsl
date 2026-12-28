vec3 turn(vec2 u, vec2 a, float t) {
  float q=t*2.;
  bool r=(u.x=1.-u.x)>.5;
  if(q<1.){float c=1.-q*q;
  if(!r)return X(vec2(1.-u.x,u.y));
  float v=.5+(u.x-.5)/max(c,.001);
  return v<1.?X(vec2(1.-v,u.y))*(1.-.45*q*(v-.5)*2.):Y(vec2(1.-u.x,u.y))*mix(.62,1.,clamp((u.x-.5-c*.5)*7.,0.,1.));
  }float c=q-1.;
  c=1.-(1.-c)*(1.-c);
  if(r)return Y(vec2(1.-u.x,u.y));
  float v=.5-(.5-u.x)/max(c,.001);
  return v>0.?Y(vec2(1.-v,u.y))*(1.-.4*(2.-q)*(.5-v)*2.):X(vec2(1.-u.x,u.y))*mix(.62,1.,clamp((.5-u.x-c*.5)*7.,0.,1.));
}
