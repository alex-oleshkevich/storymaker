vec3 turn(vec2 u, vec2 a, float t) {
  vec3 x=X(u),y=Y(u);
  float N=fbm(a*4.+3.),w=t*1.9-(u.x*.35+N*.35),l=lu(y);
  vec3 k=mix(x,tint,smoothstep(0.,.5,w*1.6));
  return mix(k,y,smoothstep(l-.12,l+.06,w*1.15-.15));
}
