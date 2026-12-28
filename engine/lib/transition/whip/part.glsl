vec3 turn(vec2 u, vec2 a, float t) {
  float e=t*t*(3.-2.*t),b=sin(3.1416*t)*.09;
  vec3 k=vec3(0.);
  for(int i=0;i<5;i++){float x=u.x+(float(i)-2.)*b*.5;
  k+=x>e?X(vec2(clamp(x-e,0.,1.),u.y)):Y(vec2(clamp(x+1.-e,0.,1.),u.y));
  }return k*.2;
}
