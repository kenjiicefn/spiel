shader_type spatial;
// One material for all plain paints of a merged city model.
uniform float glow=0.;
// Rear lamps of the cars after dark, they carry this one red.
uniform float tail=0.;
const vec3 REAR=vec3(.769,.188,.169);
void fragment(){
 // Keeps strong paints from burning out in direct sun.
 vec3 c=mix(vec3(dot(COLOR.rgb,vec3(.3,.59,.11))),COLOR.rgb,.93)*.86;
 ALBEDO=c;
 METALLIC=mix(.62,.04,COLOR.a);
 ROUGHNESS=mix(.3,.55,COLOR.a);
 EMISSION=glow*mix(c,vec3(1.,.57,.18),.1);
 if(tail>0.&&distance(COLOR.rgb,REAR)<.02)EMISSION=vec3(1.,.045,.03)*tail;
}
