shader_type spatial;
render_mode cull_disabled;
uniform bool unlit;
uniform sampler2D oak:filter_linear_mipmap_anisotropic,repeat_enable;
uniform int venue;
uniform sampler2D surface:filter_linear_mipmap_anisotropic,repeat_enable;
varying vec3 p;
varying vec3 norm;
varying flat float finish_id;
void vertex(){
 finish_id=round(INSTANCE_CUSTOM.r*4.);
 if(UV2.x>1.5){
  vec3 dims=max(vec3(.0001),vec3(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz),length(MODEL_MATRIX[2].xyz)));
  float r=min(.018,.19*min(dims.x,min(dims.y,dims.z)));
  VERTEX=sign(VERTEX)*(.5-r/dims)+NORMAL*r/dims;
  NORMAL=normalize(NORMAL*dims);
 }
 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 norm=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
void fragment(){
 vec3 c=COLOR.rgb;
 vec3 n=abs(norm);
 vec2 uv=n.y>.65?p.xz:(n.z>.65?p.xy:p.zy);
 bool brick=p.y<4. && p.z<-4.81 && p.z>-5.2;
 bool floorboard=(p.y<.01||abs(p.y-4.6)<.008)&&p.x> -6.&&p.x<12.&&p.z<6.&&p.z> -5.;
 bool timber=(finish_id==0.||finish_id==4.) && !brick && (finish_id==4.||floorboard||(c.r>c.b*1.48&&c.r<.84));
 bool metal=finish_id==1.;
 if(timber&&n.y<.65&&p.y>1.8)uv=uv.yx;
 vec3 tex=texture(surface,uv*(timber?.78:1.42)).rgb-.5;
 if(venue>0 && p.x>=-6.15 && p.x<12.15 && p.z<6.24 && p.z>-5.15 && p.y>0.02 && p.y<4.76){
  bool green=c.g>c.r*1.3 && c.b>c.r && c.g<.43;
  if(green) c=(venue==1?vec3(.39,.18,.15):vec3(.09,.19,.32))*(.5+c.g*1.8);
  if(timber&&!unlit) c*=venue==1?vec3(1.09,.84,.83):vec3(.77,.91,1.12);
  if(brick) c=mix(c,vec3(dot(c,vec3(.6,.28,.12)))*(venue==1?vec3(1.49,1.32,1.08):vec3(.57,.69,.79)),.79);
 }
 float height=tex.g;
 if(timber){
  vec2 grain=uv.yx*vec2(.55,1.28);
  if(floorboard) grain+=fract(floor((p.x+6.)*5.)*vec2(.618,.377));
  height=(texture(oak,grain).g-.55)*1.5+tex.r*.5;
 }
 bool depot=p.z< -20. && p.x>18. && p.x<30.;
 if(depot && p.y<.03){
  vec2 grout=abs(fract(p.xz)-.5);
  c*=.98+.13*tex.g-.28*smoothstep(.48,.5,max(grout.x,grout.y));
 }
 // Department stores and market stalls are rooms, not weathered street masonry.
 bool room=(p.z>23.1&&p.z<33.95&&(abs(p.x-11.6)<4.6||abs(p.x-36.4)<4.6))||(p.z>37.&&p.z<47.&&p.x>8.&&p.x<40.&&p.y<4.2);
 float ao=.53+.47*smoothstep(.0,.45,p.y);
 if(room&&n.y>.65) ao=.92;
 if(p.y<.03&&p.z<6.&&p.x<12.&&p.z> -5.){
  ao=1.-.52*exp(-abs(p.z+1.)*1.85)*(1.-smoothstep(3.6,4.6,abs(p.x+.4)))-.39*exp(-abs(p.z+4.4)*2.)-.31*exp(-abs(abs(p.x)-6.)*3.);
 }
 if(brick)ao*=.79+.21*smoothstep(0.,.6,abs(p.y-2.36));
 float amount=timber?.43:(brick?.69:(p.z>6.&&!room?.39:.13));
 ALBEDO=unlit?vec3(0.):c*(1.+amount*height+.066*tex.b)*ao;
 ROUGHNESS=metal?.23:(timber?.43+tex.r*.29:.71+tex.g*.2);
 METALLIC=metal?.64:0.;
 if(depot && p.y<.03) ROUGHNESS=.29+.13*tex.g;
 if(timber) ROUGHNESS=.4+height*.19;
 if(brick||timber)NORMAL=normalize(NORMAL+vec3(dFdx(height),dFdy(height),0.)*(brick?.57:.18));
 if(metal){
  float brush=texture(surface,uv*vec2(.6,21.)).g-.5;
  float detail=1.-smoothstep(.002,.012,fwidth(uv.y));
  float machining=sin(uv.y*1360.+tex.g*4.)*detail;
  ROUGHNESS=.275+.17*brush+.034*machining;
  SPECULAR=.63;
  METALLIC=.69;
  ALBEDO*=1.+brush*.18;
 }else if(finish_id==2.){
  float edge=1.-clamp(dot(NORMAL,VIEW),0.,1.);
  ALBEDO+=vec3(.024,.029,.032)*edge*edge;
  ROUGHNESS=.24+.075*tex.g;
  SPECULAR=.61;
  METALLIC=.16;
 }else if(finish_id==3.){
  float thread=sin(uv.x*803.)*sin(uv.y*836.);
  float fade=1.-smoothstep(.001,.006,max(fwidth(uv.x),fwidth(uv.y)));
  ALBEDO*=1.+.085*fade*thread;
  ROUGHNESS=.86+.047*tex.r;
  SPECULAR=.22;
  ALBEDO*=1.+.15*(texture(surface,uv*vec2(12.,2.)).r-.5);
 }else if(finish_id==4.){
  ROUGHNESS=.415+.145*height;
  SPECULAR=.41;
  ALBEDO*=1.+.085*(texture(surface,uv*7.).r-.5);
 }
 EMISSION=unlit?c:vec3(0.);
}
