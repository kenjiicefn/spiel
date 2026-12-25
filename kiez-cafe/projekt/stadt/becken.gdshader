shader_type spatial;
render_mode cull_disabled;
varying vec3 world;
void vertex() {
	world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}
// Rings run outward from the line where the jets land.
float height(vec2 p) {
	float r = length(p);
	float ring = sin(abs(r - 1.91) * 30.0 - TIME * 5.0) * exp(-abs(r - 1.91) * 3.0);
	float swell = sin(p.x * 7.0 + TIME * 1.1) * sin(p.y * 6.0 - TIME * 0.9);
	return ring * 0.6 + swell * 0.4;
}
void fragment() {
	vec2 p = world.xz - vec2(24.0, 31.0);
	float r = length(p);
	float h = height(p);
	vec2 slope = vec2(height(p + vec2(0.02, 0.0)) - h, height(p + vec2(0.0, 0.02)) - h) / 0.02;
	float foam = exp(-abs(r - 1.91) * 14.0) * (0.35 + 0.3 * h);
	ALBEDO = mix(vec3(0.07, 0.2, 0.21), vec3(0.17, 0.36, 0.36), 0.5 + 0.4 * h);
	ALBEDO = mix(ALBEDO, vec3(0.8, 0.9, 0.9), clamp(foam, 0.0, 0.6));
	NORMAL = normalize(NORMAL + (VIEW_MATRIX * vec4(-slope.x * 0.014, 0.0, -slope.y * 0.014, 0.0)).xyz);
	ROUGHNESS = 0.2;
	SPECULAR = 0.6;
}
