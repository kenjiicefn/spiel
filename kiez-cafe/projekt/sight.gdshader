shader_type spatial;
render_mode cull_disabled;
uniform bool unlit;
uniform sampler2D oak:filter_linear_mipmap_anisotropic,repeat_enable;
uniform int venue;
uniform sampler2D surface:filter_linear_mipmap_anisotropic,repeat_enable;
varying vec3 p;
varying vec3 norm;
void vertex(){
 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 norm=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
void fragment(){
 vec3 c=COLOR.rgb;
 vec3 n=abs(norm);
 vec2 uv=n.y>.65?p.xz:(n.z>.65?p.xy:p.zy);
 bool brick=p.z<-4.81 && p.z>-5.2;
 bool floorboard=p.y<.01&&p.x<12.&&p.z<6.&&p.z> -5.;
 bool timber=!brick && (floorboard||(c.r>c.b*1.48&&c.r<.84));
 bool metal=!brick&&p.z< -3.85&&p.y>1.01&&p.y<1.88&&abs(c.r-c.b)<.08;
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
 float ao=.53+.47*smoothstep(.0,.45,p.y);
 if(p.y<.03&&p.z<6.&&p.x<12.&&p.z> -5.){
  ao=1.-.52*exp(-abs(p.z+1.)*1.85)*(1.-smoothstep(3.6,4.6,abs(p.x+.4)))-.39*exp(-abs(p.z+4.4)*2.)-.31*exp(-abs(abs(p.x)-6.)*3.);
 }
 if(brick)ao*=.79+.21*smoothstep(0.,.6,abs(p.y-2.36));
 float amount=timber?.43:(brick?.69:(p.z>6.?.39:.13));
 ALBEDO=unlit?vec3(0.):c*(1.+amount*height+.066*tex.b)*ao;
 ROUGHNESS=metal?.23:(timber?.43+tex.r*.29:.71+tex.g*.2);
 METALLIC=metal?.64:0.;
 if(depot && p.y<.03) ROUGHNESS=.29+.13*tex.g;
 if(timber) ROUGHNESS=.4+height*.19;
 if(brick||timber)NORMAL=normalize(NORMAL+vec3(dFdx(height),dFdy(height),0.)*(brick?.57:.18));
 EMISSION=unlit?c:vec3(0.);
}
