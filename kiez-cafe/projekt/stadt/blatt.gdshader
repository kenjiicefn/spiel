shader_type spatial;
render_mode cull_disabled;
// Single leaves and petals sailing down from the crowns, see witterung.gd.
// Each one tumbles at its own pace and picks a tone between the two colours.
uniform vec3 tone0:source_color;
uniform vec3 tone1:source_color;
varying flat vec3 tone;
mat3 turn(vec3 axis,float a){
 float c=cos(a),s=sin(a),t=1.-c;
 return mat3(
  vec3(t*axis.x*axis.x+c,t*axis.x*axis.y+s*axis.z,t*axis.x*axis.z-s*axis.y),
  vec3(t*axis.x*axis.y-s*axis.z,t*axis.y*axis.y+c,t*axis.y*axis.z+s*axis.x),
  vec3(t*axis.x*axis.z+s*axis.y,t*axis.y*axis.z-s*axis.x,t*axis.z*axis.z+c));
}
void vertex(){
 float k=fract(float(INSTANCE_ID)*.618);
 vec3 axis=normalize(vec3(cos(k*39.),.35,sin(k*39.)));
 mat3 pose=turn(axis,TIME*(1.1+k*1.7)+k*57.);
 // Swinging from side to side, wider the lighter it falls.
 vec3 way=axis.zyx*2.2*sin(TIME*(.9+k)+k*31.);
 // Right in front of the eyes a leaf would cover the view, so it shrinks away.
 float near=distance((MODEL_MATRIX*vec4(way,1.)).xyz,CAMERA_POSITION_WORLD);
 VERTEX=pose*VERTEX*smoothstep(.45,1.5,near)+way;
 NORMAL=pose*NORMAL;
 tone=mix(tone0,tone1,fract(k*7.3));
}
void fragment(){
 ALBEDO=tone;
 ROUGHNESS=.9;
 SPECULAR=.1;
}
