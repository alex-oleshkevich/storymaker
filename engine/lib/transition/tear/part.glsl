vec3 turn(vec2 u, vec2 a, float t) {
  float r=(fbm(vec2(u.y*7.,3.))-.5)*.10+(n(vec2(u.y*90.,1.))-.5)*.012,e=t*t*(3.-2.*t)*.72,d=u.x-.5-r;
  float side=d<0.?-1.:1.,c=abs(d)-e;
  if(c<0.)return Y(u)*(1.-.5*smoothstep(-.06,0.,c));
  if(c<.012+.01*n(u*vec2(60.,140.)))return vec3(.97,.95,.91)*(.9+.1*n(u*vec2(300.)));
  return X(vec2(u.x-side*e,u.y));
}
