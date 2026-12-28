vec3 turn(vec2 u, vec2 a, float t) {
  float N=fbm(a*4.+3.),g=clamp(t*2.-(u.x*.6+u.y*.25+(N-.5)*.3),0.,1.),c=abs(fract((a.x+a.y+(N-.5)*.02)*58.)-.5)*2.,q=abs(fract((a.x-a.y)*58.)-.5)*2.;
  return mix(X(u),Y(u),step(min(c,q+.3),g*1.35-.02));
}
