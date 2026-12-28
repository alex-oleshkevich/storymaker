vec3 turn(vec2 u, vec2 a, float t) {
  float c=.5+.06*sin(u.x*6.+.6)+.03*sin(u.x*15.),q=clamp(t/.42,0.,1.),e=smoothstep(.4,1.,t);
  e*=e*.8;
  float up=u.y+e*(.75+.25*u.x),dn=u.y-e*(1.-.25*u.x);
  if(up<c){float w=c-up;
  return X(vec2(u.x,up))*(1.-.6*step(u.x,q)*smoothstep(.004,0.,w));
  }if(dn>c)return X(vec2(u.x,dn));
  return Y(u)*(1.-.45*smoothstep(.05,0.,min(up-c,c-dn)));
}
