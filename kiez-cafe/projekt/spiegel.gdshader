shader_type spatial;
render_mode unshaded;
uniform sampler2D reflection : source_color, filter_linear;
uniform bool round_edge;
// The reflection already went through the filmic curve of the scene and passes
// it again as part of the picture. Undone here, or mirrors look overexposed.
vec3 before_curve(vec3 seen){
 const float ka=.88,kb=.6,kc=.1,kd=.2,ke=.01,kf=.3;
 const float top=1.9,exposure=1.16; // as in laden/city.gd
 const float white=(top*(ka*top+kc*kb)+kd*ke)/(top*(ka*top+kb)+kd*kf)-ke/kf;
 vec3 y=min(seen,vec3(1.))*white+ke/kf;
 vec3 a=ka*(y-1.);
 vec3 b=kb*(y-kc);
 vec3 c=kd*(y*kf-ke);
 return max((-b-sqrt(max(b*b-4.*a*c,vec3(0.))))/(2.*a),vec3(0.))/exposure;
}
void fragment() {
	if (round_edge && distance(UV,vec2(0.5))>0.5) discard;
	ALBEDO = before_curve(texture(reflection,vec2(1.0-UV.x,UV.y)).rgb) * vec3(0.9,0.97,1.0) + vec3(0.006,0.011,0.013);
}
