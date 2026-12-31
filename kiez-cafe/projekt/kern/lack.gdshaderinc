// One surface for every plain tone of a model. The vertex holds what used to be
// a material of its own: colour in rgb, roughness in alpha, metal in UV.x.
// UV.y only keeps the tones apart while the detail levels are built.
uniform vec3 finish=vec3(1.);
uniform float strength=0.;

void vertex(){
	vec3 tone=COLOR.rgb;
	float light=max(tone.r,max(tone.g,tone.b));
	// Furniture painted by the player, same rule as bauen.gd tinted().
	if(strength>0. && light>=.16 && light<=.92 && UV.x<=.4) tone=mix(tone,finish*(.55+.45*light),strength);
	// The Compatibility renderer lights in sRGB and wants the tone as it is.
	if(!OUTPUT_IS_SRGB) tone=mix(pow((tone+vec3(.055))/1.055,vec3(2.4)),tone/12.92,lessThan(tone,vec3(.04045)));
	COLOR.rgb=tone;
}

void fragment(){
	ALBEDO=COLOR.rgb;
	ROUGHNESS=COLOR.a;
	METALLIC=UV.x;
}
