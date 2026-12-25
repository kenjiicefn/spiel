shader_type spatial;
// One material for all plain paints of a merged city model.
uniform float glow=0.;
void fragment(){
 vec3 c=COLOR.rgb;
 ALBEDO=c;
 METALLIC=mix(.62,.04,COLOR.a);
 ROUGHNESS=mix(.3,.55,COLOR.a);
 EMISSION=glow*mix(c,vec3(1.,.57,.18),.1);
}
