vec3 turn(vec2 u, vec2 a, float t) {
  vec2 v=(u-.5)*vec2(R.x/R.y,1.);
  float d=length(v),w=t*1.35,r=(d-w);
  vec2 o=normalize(v+1e-4)*sin(r*46.)*exp(-abs(r)*7.)*.035*(1.-t*.7);
  return mix(X(clamp(u+o,0.,1.)),Y(clamp(u+o,0.,1.)),smoothstep(.12,-.12,r))+.12*exp(-r*r*900.)*(1.-t);
}
