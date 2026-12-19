shader_type spatial;
render_mode cull_disabled;
uniform vec3 coat:source_color;
uniform vec3 skin:source_color;
uniform vec3 jeans:source_color;
uniform vec3 hair:source_color;
uniform vec2 stride;
uniform float seated;
varying vec3 local;
void vertex(){
 local=VERTEX;
 float arm=1.-UV.y;
 float side=sign(VERTEX.x);
 float swing=side*stride.x*(1.-seated);
 float leg=(1.-arm)*(1.-smoothstep(.68,.92,VERTEX.y));
 // Keep hands on the arm swing, including when a guest sits down.
 float wrist=arm*(1.-smoothstep(.79,.96,local.y));
 VERTEX.x+=side*wrist*.012*stride.y;
 VERTEX.y+=wrist*.039*abs(swing);
 VERTEX.z+=.021*side*stride.x*smoothstep(.95,1.22,local.y)*(1.-smoothstep(1.34,1.47,local.y));
 float bend=max(0.,stride.y*side)*max(0.,.46-VERTEX.y);
 VERTEX.z+=leg*(swing*.32*(.88-VERTEX.y)-bend*.43)-arm*swing*.31*(1.34-VERTEX.y);
 VERTEX.y+=bend*.18*(1.-arm)+leg*abs(swing)*.022;
 float seat=seated*clamp((.88-local.y)/.415,0.,1.)*(1.-arm);
 VERTEX.y+=seat*.312;
 VERTEX.z+=seat*.365;
 VERTEX.z+=arm*seated*max(0.,1.26-local.y)*.86;
 VERTEX.y+=arm*seated*max(0.,1.26-local.y)*.53;
}
void fragment(){
 int id=int(round(UV.x*12.));
 vec3 c=skin;
 if(id==1)c=coat;
 if(id==2)c=jeans;
 if(id==3)c=vec3(.115,.092,.084);
 if(id==4)c=hair;
 if(abs(local.x)>.072 && local.z<.056 && local.z>-.008 && (abs(local.y-1.625)<.033 || abs(local.y-1.486)<.03) && id==4)c=skin;
 if(id==5)c=skin*vec3(.86,.61,.65);
 if(id==6)c=vec3(.74,.67,.59);
 if(id==7)c=vec3(.095,.064,.045);
 if(id==8)c=coat*.56;
 if(id==1||id==2){
  c*=.93+.031*sin(local.y*128.+sin(local.x*32.+local.z*15.)*2.)+.028*sin(local.x*78.);
  if(id==1&&local.z>.06&&abs(local.x)<.004)c*=.33;
 }
 ALBEDO=c*(.74+.26*smoothstep(.0,.44,local.y));
 ROUGHNESS=id==7?.21:(id==4?.46:(id==0?.58:.81));
 if(id==1 || id==2){
  float seam=abs(abs(local.x)-.102);
  if(id==2 && local.y<.81 && local.z>.02) ALBEDO*=1.-.23*(1.-smoothstep(.0,.004,seam));
  if(id==1 && local.z>.075 && abs(local.x)<.009 && local.y>1.01 && local.y<1.4){
   float d=length(vec2(local.x,mod(local.y,.081)-.0405));
   ALBEDO=mix(vec3(.56,.39,.2),ALBEDO,smoothstep(.005,.008,d));
  }
  float weave=sin(local.x*950.)*sin(local.y*1050.);
  ALBEDO*=1.+.055*weave*(1.-smoothstep(.001,.006,fwidth(local.y)));
 }
}
