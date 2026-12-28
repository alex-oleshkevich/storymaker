vec3 turn(vec2 u, vec2 a, float t) {
  float N=smoke(vec2(a.x*1.1,a.y*1.6),vec2(T*.09+t*1.1,0.)),e=t*2.1-(1.-u.x)*.6,q=smoothstep(0.,.6,e-(N-.2)*.6),r=smoothstep(.45,1.15,e-(N-.2)*.5);
  vec3 m=tint*(.82+.32*N);
  return mix(mix(X(u),m,q),Y(u),r);
}
