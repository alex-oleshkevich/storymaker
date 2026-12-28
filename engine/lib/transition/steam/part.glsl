vec3 turn(vec2 u, vec2 a, float t) {
  vec3 x=X(u),y=Y(u);
  float N=smoke(a*1.7+3.,vec2(T*.03,-t*.6)),q=smoke(a*1.4,vec2(0.,-T*.12-t)),d=length((u-vec2(.80,.34))*vec2(1.,.85)),e=t*3.4-(d+(N-.5)*1.3),g=(t-.45)*3.2-(1.1-d+(N-.5)*1.3);
  vec3 v=tint*(.84+.28*q);
  return mix(mix(x,v,smoothstep(0.,.5,e)),y,smoothstep(0.,.6,g));
}
