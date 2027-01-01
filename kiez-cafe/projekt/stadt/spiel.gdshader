shader_type spatial;
render_mode unshaded,cull_disabled,shadows_disabled;
// Look of Kiezkurier: strong colours, a light from the left, and a road that bends away.
uniform vec2 bend=vec2(0.);
uniform vec3 haze:source_color=vec3(.32,.13,.42);
uniform float far=1.;
varying vec3 n;
varying float deep;
void vertex(){
 vec4 v=MODELVIEW_MATRIX*vec4(VERTEX,1.);
 deep=-v.z;
 v.xy+=bend*deep*deep*far;
 POSITION=PROJECTION_MATRIX*v;
 n=mat3(MODEL_MATRIX)*NORMAL;
}
void fragment(){
 vec3 c=pow(COLOR.rgb,vec3(2.2));
 if(COLOR.a<.75){
  c=pow(COLOR.rgb,vec3(1.75));
  vec3 up=normalize(n);
  c*=.62+.3*max(dot(up,normalize(vec3(-.5,.8,.45))),0.)+.14*up.y;
  c+=vec3(.1,.02,.09)*max(up.x,0.)+vec3(0.,.04,.08)*max(-up.x,0.);
 }
 ALBEDO=mix(c,haze,smoothstep(28.,105.,deep)*far);
}
