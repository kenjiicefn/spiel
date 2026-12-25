shader_type spatial;
render_mode cull_back, depth_draw_never, shadows_disabled;
// One straight tube per jet, bent along its flight path.
// INSTANCE_CUSTOM: start radius, start height, reach, upward speed.
// COLOR: fall, thickness.
varying float along;
varying float seed;
void vertex() {
	float t = 0.5 - VERTEX.y;
	vec4 jet = INSTANCE_CUSTOM;
	float fall = COLOR.r;
	float slope = jet.w - 2.0 * fall * t;
	vec3 tangent = normalize(vec3(0.0, slope, jet.z));
	vec3 side = vec3(1.0, 0.0, 0.0);
	vec3 up = cross(tangent, side);
	seed = float(INSTANCE_ID) * 1.7;
	along = t;
	float pulse = 1.0 + 0.22 * sin(t * 34.0 - TIME * 15.0 + seed);
	vec2 ring = VERTEX.xz * COLOR.g * mix(0.7, 1.25, t) * pulse;
	NORMAL = normalize(side * NORMAL.x + up * NORMAL.z);
	VERTEX = vec3(0.0, jet.y + jet.w * t - fall * t * t, jet.x + jet.z * t) + side * ring.x + up * ring.y;
}
void fragment() {
	float rim = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 2.0);
	float streak = 0.5 + 0.5 * sin(along * 46.0 - TIME * 19.0 + seed);
	ALBEDO = mix(vec3(0.62, 0.8, 0.84), vec3(0.95, 0.98, 1.0), rim);
	ALPHA = clamp(0.2 + 0.4 * rim + 0.2 * streak * along, 0.0, 0.8);
	ROUGHNESS = 0.08;
	SPECULAR = 0.7;
}
