vec3 turn(vec2 u, vec2 a, float t) {
  float z=abs(2.*t-1.),e=1.-z,b=1.;
  for(int i=0;i<4;i++){float k=float(i),y=u.y*(4.+k*2.)+k*1.7,w=(n(vec2(y,k*7.))-.5)*.42+(n(vec2(y*4.,k+3.))-.5)*.10,p=u.x-.5+w*(1.-e*.3);
  b=min(b,smoothstep(0.,.02,abs(p-(k-1.5)*.24)-e*e*.21));
  }float side=smoothstep(e*.62,e*.62-.02,min(u.x,1.-u.x)+(fbm(a*8.)-.5)*.2*e);
  return mix(t<.5?X(u):Y(u),tint,max(1.-b,side)*step(.01,e));
}
