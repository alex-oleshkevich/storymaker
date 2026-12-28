vec3 turn(vec2 u, vec2 a, float t) {
  vec2 v=(u-vec2(.5,.58))*vec2(R.x/R.y,1.);
  v.y*=v.y<0.?.72:1.25;
  float o=abs(1.-2.*t),fl=.012*sin(T*11.)+.01*sin(T*17.),r=o*o*1.25+.035+fl,d=length(v)-r;
  vec3 k=t<.5?X(u):Y(u);
  k*=mix(vec3(1.),vec3(1.15,.86,.55),1.-o);
  return mix(k,tint*.12,smoothstep(-.10,.05,d))+vec3(1.,.6,.2)*.35*(1.-o)*exp(-abs(d)*9.);
}
