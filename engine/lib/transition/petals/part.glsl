vec3 turn(vec2 u, vec2 a, float t) {
  vec3 c=vor(a*6.);
  float q=t*1.9-h(c.yz)*.7-u.y*.25;
  vec2 d=a*6.-c.yz;
  float r=h(c.yz+2.)*6.28;
  d=mat2(cos(r),-sin(r),sin(r),cos(r))*d;
  float l=length(d*vec2(1.,1.7));
  float e=q*1.1-l;
  return e>0.?mix(tint,Y(u),smoothstep(.0,.22,e)):X(u);
}
