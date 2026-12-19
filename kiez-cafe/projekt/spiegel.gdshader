shader_type spatial;
render_mode unshaded;
uniform sampler2D reflection : source_color, filter_linear;
uniform bool round_edge;
void fragment() {
	if (round_edge && distance(UV,vec2(0.5))>0.5) discard;
	ALBEDO = texture(reflection,vec2(1.0-UV.x,UV.y)).rgb * vec3(0.82,0.94,1.0) + vec3(0.035,0.065,0.075);
}
