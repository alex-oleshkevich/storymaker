vec3 turn(vec2 u, vec2 a, float t) {
  vec3 x=X(u),y=Y(u);
  float z=70.;
  vec2 p=mat2(.866,.5,-.5,.866)*a*z,c=fract(p)-.5;
  float w=smoothstep(.72,.10,lu(x))*.74;
  vec3 f=mix(vec3(.80,.13,.09),vec3(.06,.04,.04),smoothstep(w+.05,w-.05,length(c)));
  vec3 k=mix(x,f,smoothstep(0.,.3,t));
  return mix(k,y,step(0.,(t-.5)*3.2-(u.x+u.y*.35)));
}
