shader_type spatial;
uniform float offset;
void fragment(){
 vec2 uv=UV;
 vec3 c=vec3(.83,.75,.61);
 if(length((uv-vec2(.5+offset*.046,.31))*vec2(.815,1.))<.171)c=vec3(.82,.31,.14);
 for(int i=0;i<5;i++){
  float t=float(i);
  float x=uv.x*5.+offset+t*1.74;
  if(uv.y>.48+t*.104+.069*sin(x)+.037*sin(x*2.7)+.008*sin(x*13.))c=mix(vec3(.64,.39,.22),vec3(.043,.19,.16),t*.25);
 }
 ALBEDO=c;
}
