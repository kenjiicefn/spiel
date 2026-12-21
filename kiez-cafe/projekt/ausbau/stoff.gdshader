shader_type spatial;
uniform vec3 finish_color : source_color;
uniform float fabric_roughness;

// The original Blender upholstery stores folds and seams in vertex colors.
// Preserve very dark trim and bright accents. Metal has a separate surface.
void fragment() {
	vec3 base = COLOR.rgb;
	float value = max(base.r, max(base.g, base.b));
	float weight = smoothstep(0.018, 0.065, value) * (1.0 - smoothstep(0.72, 0.96, value));
	float shade = 0.55 + 0.55 * sqrt(value);
	ALBEDO = mix(base, finish_color * shade, 0.84 * weight);
	ROUGHNESS = fabric_roughness;
}
