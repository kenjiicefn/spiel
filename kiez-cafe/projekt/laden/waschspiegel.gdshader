shader_type spatial;
render_mode unshaded;
uniform sampler2D reflection : source_color, filter_linear;
// Start and share of this pane in the common reflection.
uniform vec2 part=vec2(0.,1.);
void fragment(){
 ALBEDO=texture(reflection,vec2(part.x+(1.-UV.x)*part.y,UV.y)).rgb*vec3(.86,.94,.97)+vec3(.02,.035,.04);
}
