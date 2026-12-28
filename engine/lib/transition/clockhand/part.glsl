vec3 turn(vec2 u, vec2 a, float t) {
  vec2 v=(u-.5)*vec2(R.x/R.y,1.);
  float a0=atan(v.x,-v.y)/6.2832;
  a0=a0<0.?a0+1.:a0;
  float d=a0-t*1.06;
  vec3 k=d<0.?Y(u):X(u);
  float sh=smoothstep(.0,.10,d)*step(0.,d)+step(d,0.);
  return k*(d>0.&&d<.1?.35+.65*smoothstep(0.,.1,d):1.)+tint*.8*smoothstep(.004/max(length(v),.05),0.,abs(d))*step(.02,t)*step(t,.98);
}
