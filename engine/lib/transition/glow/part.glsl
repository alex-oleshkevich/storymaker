vec3 turn(vec2 u, vec2 a, float t) {
  vec3 x=X(u),y=Y(u);
  float d=length((u-vec2(.5,.52))*vec2(R.x/R.y,1.)),b=sin(3.1416*t);
  return mix(x,y,smoothstep(.35,.65,t+(.4-d)*.35))+tint*b*b*(1.25-d);
}
