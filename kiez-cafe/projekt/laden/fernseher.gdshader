shader_type spatial;
render_mode unshaded;
void fragment() {
	vec2 uv=UV-.5;
	float edge=smoothstep(.39,.5,max(abs(uv.x),abs(uv.y)));
	float sheen=1.-smoothstep(.0,.32,abs(uv.x+uv.y*.39+.33+VIEW.x*.32));
	vec3 panel=mix(vec3(.006,.013,.022),vec3(.014,.036,.057),1.-UV.y);
	panel+=vec3(.012,.017,.021)*sheen*sheen;
	panel*=1.-edge*.22;
	ALBEDO=OUTPUT_IS_SRGB ? pow(panel,vec3(.4545)) : panel;
}
