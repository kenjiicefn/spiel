shader_type spatial;
render_mode unshaded,blend_mix,depth_draw_never;
void fragment(){
 ALBEDO=vec3(.052,.026,.015);
 ALPHA=.70*pow(max(0.,1.-length(UV*2.-1.)),1.6);
}
