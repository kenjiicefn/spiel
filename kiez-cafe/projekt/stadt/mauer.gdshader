shader_type spatial;
// Brickwork in real size for the imported gate and railway, also under the mural.
uniform vec3 tint:source_color=vec3(.57,.32,.24);
uniform sampler2D motif:source_color,filter_linear_mipmap_anisotropic,hint_default_white;
uniform bool painted=false;
varying vec3 p;
varying vec3 norm;
void vertex(){
 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 norm=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
void fragment(){
 vec3 n=abs(norm);
 vec2 q=n.y>.7?p.xz:(n.z>n.x?p.xy:p.zy);
 q.y/=.077;
 q.x=q.x/.25+.5*mod(floor(q.y),2.);
 vec2 edge=(.5-abs(fract(q)-.5))*vec2(.25,.077);
 // Blend to the mean tone before single bricks get smaller than a pixel.
 float near=1.-smoothstep(.012,.05,max(fwidth(q.x)*.25,fwidth(q.y)*.077));
 float tone=fract(sin(dot(floor(q),vec2(12.9898,78.233)))*43758.5453);
 float joint=smoothstep(.0075,.004,min(edge.x,edge.y))*near;
 vec3 c=painted?texture(motif,UV).rgb:tint;
 c*=mix(1.,painted?.93+.1*tone:.78+.4*tone,near);
 ALBEDO=mix(c,painted?c*.8:vec3(.62,.55,.47),joint*.62)*(.62+.38*smoothstep(0.,.5,p.y));
 ROUGHNESS=.86;
}
