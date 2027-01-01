// Paint for every Blender model of the kit. Vertex colour is the tone, alpha
// times ten the material: 0 metal, 1 wood, 2 brick, 3 plaster, 4 stone, 5 leaf,
// 6 lamp, 7 window glass, 8 cloth, 9 asphalt, 10 enamel.
// Magenta takes the tint of the instance, half magenta a darker shade of it.
global uniform float wet;
uniform float glow=.95;
// Set by witterung.gd: spring lets trees blossom, autumn colours the crowns, snow bares and covers them.
uniform float spring=0.;
uniform float autumn=0.;
uniform float snow=0.;
uniform sampler2D oak:filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D surface:filter_linear_mipmap_anisotropic,repeat_enable;
varying vec3 p;
varying vec3 norm;
varying flat vec3 tint;
varying flat float crown;
varying flat float blossom;
float hash(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}
float hollow(vec2 q){
 vec2 i=floor(q),f=fract(q);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
}
void vertex(){
 tint=INSTANCE_CUSTOM.rgb;
 crown=step(INSTANCE_CUSTOM.a,.75);
 blossom=step(.42,fract(floor(MODEL_MATRIX[3].x+.5)*.37+floor(MODEL_MATRIX[3].z+.5)*.23));
 if(abs(COLOR.a-.5)<.04){
  // Crown shading follows the whole tree, single leaves only flutter.
  NORMAL=normalize(NORMAL*.35+normalize(VERTEX-vec3(0.,3.2,0.)));
  vec3 at=MODEL_MATRIX[3].xyz;
#ifdef WIND
  VERTEX+=vec3(.022,.012,.018)*sin(TIME*1.7+at.x+VERTEX.yzx*2.6)*smoothstep(1.5,4.,VERTEX.y);
  if(crown>.5&&snow>0.)VERTEX=vec3(0.,1.,0.);
#endif
 }
 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 norm=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
void fragment(){
 vec3 c=COLOR.rgb;
 if(c.r>.97&&c.g<.03)c=c.b>.8?tint:tint*.68;
 int kind=int(round(COLOR.a*10.));
 vec3 n=abs(norm);
 vec2 uv=n.y>.65?p.xz:(n.z>n.x?p.xy:p.zy);
 vec3 tex=texture(surface,uv*1.42).rgb-.5;
 float rough=.62,shine=0.,spec=.5,light=0.;
 float ao=.6+.4*smoothstep(0.,.45,p.y);
 if(kind==0){
  rough=.32+.17*(texture(surface,uv*vec2(.6,21.)).g-.5);
  shine=.62;
 }else if(kind==1){
  vec2 along=n.y>.65?uv:uv.yx;
  float height=(texture(oak,along.yx*vec2(.55,1.28)).g-.55)*1.5+tex.r*.5;
  c*=1.+.43*height;
  rough=.46+.19*height;
  // Trodden boards scatter the sky instead of mirroring it.
  if(norm.y*norm.y>.5){rough=.74+.19*height;spec=.22;}
 }else if(kind==2){
  vec2 size=vec2(.25,.077);
  vec2 q=uv/size;
  q.x+=.5*mod(floor(q.y),2.);
  vec2 edge=(.5-abs(fract(q)-.5))*size;
  // Courses and butt joints fade on their own, see mauer.gdshader.
  vec2 px=max(fwidth(uv),vec2(.0001));
  vec2 near=1.-smoothstep(vec2(.05,.018),vec2(.17,.06),px);
  vec2 line=(1.-smoothstep(vec2(.004),vec2(.0075)+px*.7,edge))*min(vec2(1.),.011/px+.25)*near;
  c*=mix(1.,.78+.4*hash(floor(q)),near.x*near.y)*(1.+.2*tex.g);
  c=mix(c,vec3(.62,.55,.47),max(line.x,line.y)*.62);
  rough=.86;
 }else if(kind==3){
  c*=(.95+.1*hollow(uv*.7)+.05*hollow(uv*3.1))*(1.+.16*tex.g);
  rough=.88;
 }else if(kind==4){
  c*=1.+.36*tex.g+.07*tex.b;
  rough=.76+.2*tex.g;
 }else if(kind==5){
  rough=1.;spec=.06;ao=1.;
  if(crown>.5&&spring>0.){
   // Every other tree is in blossom, thickest at the tips.
   float bloom=smoothstep(.27,.33,hollow(p.xz*2.3+p.y*3.1))*blossom;
   vec3 petal=mix(vec3(.98,.6,.6),vec3(1.1,.88,.82),hollow(p.xz*9.+p.y*7.));
   c=mix(c,petal*(.72+.4*smoothstep(2.2,5.2,p.y)),spring*bloom);
  }
  // Window boxes and hanging baskets: fir twigs with red berries over the winter.
  if(crown<.5&&snow>0.&&p.y>2.2){
   if(c.r>c.g*1.05)c=hash(floor(p.xz*16.)+floor(p.y*16.))>.62?vec3(.5,.035,.03):vec3(.045,.13,.075);
   else c*=vec3(.62,.72,.95);
  }
  if(crown>.5&&autumn>0.){
   // Limes turn from the outside in, every tree at its own pace.
   float turn=hollow(p.xz*1.7+p.y*1.3)*.7+hollow(floor(p.xz*.18)*7.3)*.5;
   float light=dot(c,vec3(.3,.6,.1))*2.6;
   vec3 gold=mix(vec3(.56,.2,.04),vec3(.86,.55,.1),smoothstep(.3,.85,turn));
   c=mix(c,gold*light,autumn*smoothstep(.08,.3,turn));
  }
  c*=.62+.5*smoothstep(2.2,5.2,p.y);
 }else if(kind==6){
  light=glow;rough=.4;
 }else if(kind==7){
  rough=.07;spec=.8;shine=.25;
  c*=.8+.35*hollow(p.xy*.8+p.zz);
 }else if(kind==8){
  float fade=1.-smoothstep(.001,.006,fwidth(uv.x)+fwidth(uv.y));
  c*=1.+.085*fade*sin(uv.x*803.)*sin(uv.y*836.)+.12*tex.g;
  rough=.86;spec=.25;
 }else if(kind==9){
  float grit=texture(surface,uv*5.3).g-.5;
  c*=1.+.3*tex.g+.34*grit+.1*(hollow(uv*.35)-.5);
  rough=.9;ao=1.;
 }else{
  rough=.34+.07*tex.g;spec=.55;
 }
 bool street=(p.z>6.3&&p.z<37.)||(p.x>12.3&&p.x<34.&&p.z>-19.5&&p.z<=6.3);
 if(wet>0.&&street&&norm.y*norm.y>.5&&p.y<.25&&kind!=5){
  float level=hollow(p.xz*vec2(.31,.52))*.72+hollow(p.zx*1.35+7.)*.23+hollow(p.xz*4.7)*.05;
  float pool=wet*smoothstep(.6,.66,level);
  vec2 cell=p.xz*3.1;
  float chance=hash(floor(cell));
  float age=fract(TIME*1.3+chance*7.);
  vec2 away=fract(cell)-.5-.22*(vec2(chance,fract(chance*13.7))-.5);
  float ring=sin((length(away)-age*.42)*62.)*exp(-abs(length(away)-age*.42)*26.)*(1.-age);
  c*=mix(1.,.62,wet);
  c=mix(c,c*.5+vec3(.02,.026,.03),pool);
  rough=mix(mix(rough,.36,wet),.04,pool);
  spec=mix(spec,.85,pool);
  vec2 tilt=pool*ring*.2*normalize(away+.0001);
  NORMAL=normalize(mix(NORMAL,(VIEW_MATRIX*vec4(tilt.x,1.,tilt.y,0.)).xyz,pool));
 }
 if(snow>0.&&kind!=5&&kind!=6){
  // Open sky only: between the shop fronts, over the side road and on the roofs.
  bool open=(p.z>6.7&&p.z<21.6)||(p.x>13.&&p.x<33.4&&p.z>-19.&&p.z<=6.7)||(p.x>17.&&p.x<31.&&p.z>=21.6&&p.z<36.8)||p.y>12.;
  // Seen from below it is the underside, whatever way the mesh was wound.
  float up=smoothstep(.45,.8,p.y>12.?norm.y:abs(norm.y))*(p.y>12.||p.y<CAMERA_POSITION_WORLD.y?1.:0.);
  float lay=hollow(p.xz*.9)*.6+hollow(p.zx*3.3+5.)*.4;
  // Tyres keep two tracks per lane clear, shoes thin the pavement out.
  bool road=abs(p.z-14.)<4.1;
  float lane=abs(abs(abs(p.z-14.)-2.05)-.8);
  float need=p.y>.25?.12:(road?.93+.5*(1.-smoothstep(.2,.5,lane)):.66);
  // The wind sweeps the frozen fountain, blue ice shows between the drifts.
  if(distance(p.xz,vec2(24.,31.))<2.48&&p.y<.56)need=.93;
  float cover=open?up*smoothstep(need-.1,need+.1,lay+snow*.5):0.;
  c=mix(c,vec3(.55,.565,.585)*(1.+.12*tex.g),cover*.94);
  rough=mix(rough,.78,cover);
  shine*=1.-cover;
  spec=mix(spec,.35,cover);
  ao=mix(ao,.9,cover);
  // Snow throws the sky back, so its shade stays bright. AO only touches ambient light.
  AO=1.+1.1*cover;
 }
 // Only walls darken towards the ground, indoor floors stay evenly lit.
 if(!street&&n.y>.65)ao=1.;
 ALBEDO=c*(kind==6?1.:ao);
 ROUGHNESS=clamp(rough,.03,1.);
 METALLIC=shine;
 SPECULAR=spec;
 EMISSION=light*c;
}
