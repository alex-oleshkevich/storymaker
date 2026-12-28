vec3 turn(vec2 u, vec2 a, float t) {
  float o=1.-abs(1.-2.*t);
  o=o*o*(3.-2.*o);
  float hw=.5*(1.-o)+.0,x=abs(u.x-.5),top=.52-.5*sqrt(max(0.,1.-pow(x/.5,2.)))*(1.-o*.2);
  bool in_=x<hw&&true;
  vec3 k=t<.5?X(u):Y(u);
  float pl=abs(fract(x*11.)-.5),iron=step(fract(u.y*3.5),.05);
  vec3 door=tint*(.42+.5*n(vec2(x*60.,u.y*5.)))*(.55+.45*smoothstep(.0,.08,pl))*(1.-.6*iron);
  door*=1.-.5*smoothstep(.06,0.,x-hw);
  return in_?k:door;
}
