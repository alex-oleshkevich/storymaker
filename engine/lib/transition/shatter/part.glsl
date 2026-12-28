vec3 turn(vec2 u, vec2 a, float t) {
  vec3 c=vor(a*5.+2.);
  vec2 p=(c.yz-2.)/5./vec2(R.x/R.y,1.);
  float q=clamp((t-.12)*1.55-h(c.yz)*.42,0.,1.),z=max(1.-q*q,.02);
  vec2 o=p+(u-p)/z+vec2(0.,-q*q*.25);
  vec3 c2=vor(o*vec2(R.x/R.y,1.)*5.+2.);
  bool in_=distance(c2.yz,c.yz)<.01&&q<1.;
  float e=smoothstep(.05,.0,c2.x)*smoothstep(0.,.1,t);
  vec3 k=in_?X(o)*(1.+.5*q*(h(c.yz+4.)-.3)):Y(u);
  return in_?mix(k,vec3(.95),e*.8):k;
}
