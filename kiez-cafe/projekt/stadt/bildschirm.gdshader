shader_type spatial;
render_mode unshaded,shadows_disabled;
// A screen of the gaming corner. `area` is left, top, width and height of the picture
// in metres, curved and folded panels share one picture.
uniform sampler2D picture:source_color,filter_linear,repeat_disable;
uniform vec4 area=vec4(-.5,.5,1.,1.);
uniform float lines=0.;
uniform float dark=0.;
varying vec3 p;
void vertex(){p=VERTEX;}
void fragment(){
 vec2 uv=vec2((p.x-area.x)/area.z,(area.y-p.y)/area.w);
 vec3 c=texture(picture,uv).rgb;
 // The old tube draws lines and darkens towards its corners.
 vec2 q=uv*2.-1.;
 c*=1.-lines*(.22+.22*sin(uv.y*620.)+.35*pow(length(q)*.72,4.));
 ALBEDO=mix(c+.012,vec3(.015,.018,.022),dark);
}
