shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,shadows_disabled,depth_draw_never;
// The soft light around it on wall and floor. The vertices hold the strength.
uniform vec3 tone:source_color=vec3(.64,.36,1.);
uniform float wave=0.;
uniform float power=1.;
varying vec3 p;
vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
void vertex(){p=VERTEX;}
void fragment(){
 vec3 run=pow(hue(p.x*.32+p.y*.22-TIME*.13),vec3(1.4));
 ALBEDO=mix(tone,run,wave)*COLOR.r*power;
}
