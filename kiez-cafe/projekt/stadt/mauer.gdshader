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
 vec2 size=vec2(.25,.077);
 vec2 edge=(.5-abs(fract(q)-.5))*size;
 // Each direction blends to the mean tone on its own, so that courses stay
 // visible on walls seen at a flat angle.
 vec2 px=fwidth(q-vec2(.5*mod(floor(q.y),2.),0.))*size;
 vec2 clear=1.-smoothstep(vec2(.05,.018),vec2(.17,.06),px);
 float near=clear.x*clear.y;
 float tone=fract(sin(dot(floor(q),vec2(12.9898,78.233)))*43758.5453);
 vec2 line=(1.-smoothstep(vec2(.004),vec2(.0075)+px*.7,edge))*min(vec2(1.),.011/max(px,.0001)+.25)*clear;
 float joint=max(line.x,line.y);
 vec3 c=painted?texture(motif,UV).rgb:tint;
 c*=mix(1.,painted?.93+.1*tone:.78+.4*tone,near);
 ALBEDO=mix(c,painted?c*.8:vec3(.62,.55,.47),joint*.62)*(.62+.38*smoothstep(0.,.5,p.y));
 ROUGHNESS=.86;
}
