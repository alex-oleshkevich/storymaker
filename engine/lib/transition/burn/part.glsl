vec3 turn(vec2 u, vec2 a, float t) {
  vec3 x=X(u),y=Y(u);
  float N=fbm(a*4.+3.),M=fbm(a*13.),e=t*1.55-(N*1.05+M*.18+length(u-vec2(.5,.45))*.35);
  vec3 k=mix(x,x*vec3(.13,.07,.04),smoothstep(-.17,-.02,e));
  k=mix(k,y,step(0.,e));
  return k+vec3(1.15,.38,.05)*smoothstep(-.028,0.,e)*(1.-smoothstep(0.,.007,e))*(.5+M*1.4);
}
