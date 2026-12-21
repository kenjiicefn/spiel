shader_type spatial;
render_mode cull_back;

void vertex() {
	// All instances share the same local +Z arc, rotated at their nozzle.
	float t = fract(TIME * 1.9 + float(INSTANCE_ID) * 0.373);
	float slope = 0.74 - 3.58 * t;
	vec3 tangent = normalize(vec3(0.0, slope, 0.8));
	mat3 frame = mat3(vec3(1.,0.,0.), tangent, vec3(0.,-tangent.z,tangent.y));
	VERTEX = frame * VERTEX + vec3(0., 1.567 + t*(0.74 - 1.79*t), 1.11 + 0.8*t);
	NORMAL = frame * NORMAL;
}

void fragment() {
	float rim = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0);
	ALBEDO = mix(vec3(0.28,0.65,0.74),vec3(0.82,0.98,1.),rim);
	ROUGHNESS = 0.12;
	SPECULAR = 0.65;
}
