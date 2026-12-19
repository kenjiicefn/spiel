shader_type spatial;
render_mode cull_disabled;
varying vec3 world;
void vertex(){
 world=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
void fragment(){
 vec2 p=world.xz-vec2(24.,31.);
 float r=length(p);
 float a=sin(23.*r-TIME*4.+sin(p.x*7.+TIME)*.8);
 float b=cos(p.y*27.+a*1.6+TIME*2.);
 float c=sin(p.x*31.-p.y*9.+b+TIME);
 float foam=exp(-abs(r-1.91)*12.)*.48+exp(-abs(r-.33)*15.)*.35;
 ALBEDO=mix(vec3(.035,.32,.36),vec3(.39,.8,.75),clamp(.24+.11*a+.09*c+foam,0.,1.));
 NORMAL=normalize(NORMAL+vec3(.12*c,.09*b,.08*a));
 ROUGHNESS=.14;
 METALLIC=.22;
 EMISSION=vec3(.005,.075,.105)+vec3(.27,.44,.49)*pow(max(0.,a*b*c),3.);
}
