vec3 turn(vec2 u, vec2 a, float t) {
  vec2 G=vec2(R.x/R.y,1.)*62.,c=floor(u*G),f=fract(u*G);
  float e=t*1.5-(h(c)*.35+u.y*.7+.05*sin(c.x*.6));
  if(e>.09)return Y(u);
  if(e<0.)return X(u);
  float d=min(abs(f.x-f.y),abs(f.x+f.y-1.));
  return mix(X(u),tint,smoothstep(.2,.12,d));
}
