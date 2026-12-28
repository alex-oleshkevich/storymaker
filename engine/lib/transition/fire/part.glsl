vec3 turn(vec2 u, vec2 a, float t) {
  vec3 x=X(u),y=Y(u);
  float N=fbm(a*4.+3.),M=fbm(a*13.),L=fbm(vec2(a.x*9.,a.y*3.5+t*3.)),e=t*1.7-(abs(u.y-.52)*.95+N*.45+L*.5);
  vec3 k=mix(x,y,smoothstep(0.,.09,e));
  float g=smoothstep(-.035,.005,e)*(1.-smoothstep(.005,.075,e));
  return mix(k,mix(vec3(.62,.10,.02),vec3(1.,.72,.25),smoothstep(.35,.7,M)),g*(.35+M*.8));
}
