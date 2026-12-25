shader_type spatial;
render_mode cull_disabled;
uniform vec3 coat:source_color;
uniform vec3 skin:source_color;
uniform vec3 jeans:source_color;
uniform vec3 hair:source_color;
uniform vec2 stride;
uniform float look_yaw=0.;
uniform float seated;
uniform float impatience;
uniform vec4 reach;
uniform bool grip_tool=false;
uniform bool two_hands=false;
uniform float pointing=0.;
uniform float shoulder_height = 1.33;
// 0 plain knit, 1 breton stripes, 2 buttoned jacket, 3 dark yoke
uniform int style=0;
uniform vec3 shoe:source_color=vec3(.03,.025,.022);
varying vec3 local;
// Fold three fingers into the palm and leave the index finger extended.
vec3 fist(vec3 p,float amount,bool small,float side,inout vec3 normal){
 float knuckle=small?.765:.815;
 float down=knuckle-p.y;
 float index=small?.088+(.736-p.y)*.2:.1367+(.797-p.y)*.3;
 if(down<=0. || p.z>index) return p;
 float angle=amount*2.5*down/(small?.08:.098);
 float radius=down/max(angle,.0001);
 vec2 turn=vec2(cos(angle),sin(angle));
 float across=abs(p.x)-(small?.203-down*.38:.232-down*.35);
 float base=small?.203:.232;
 // Without a bend this returns the modelled, slightly slanted finger.
 vec2 bent=vec2(base-radius*(1.-turn.x),knuckle-radius*turn.y)+across*vec2(turn.x,-turn.y);
 float ease=smoothstep(0.,.25,amount);
 normal.xy=mix(normal.xy,vec2(side*(normal.x*side*turn.x-normal.y*turn.y),normal.y*turn.x-normal.x*side*turn.y),ease);
 return vec3(side*mix(abs(p.x),bent.x,ease),mix(p.y,bent.y,ease),p.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 vec4 h=fract(sin(vec4(dot(i,vec2(12.9,78.2)),dot(i+vec2(1.,0.),vec2(12.9,78.2)),dot(i+vec2(0.,1.),vec2(12.9,78.2)),dot(i+vec2(1.),vec2(12.9,78.2))))*43758.5);
 return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
void vertex(){
 local=VERTEX;
 float arm=1.-UV.y;
 float seed=fract(dot(coat,vec3(3.21,7.19,1.43))+dot(hair,vec3(1.6,2.4,6.1)));
 float eye_y=shoulder_height<1.28?1.498:1.64;
 int part=int(round(UV.x*12.));
 if(part==6 || part==7){
  float t=mod(TIME+seed*3.3,3.35+seed*1.78);
  float blink=smoothstep(.0,.069,t)*(1.-smoothstep(.102,.216,t));
  VERTEX.y=mix(VERTEX.y,eye_y-.002,.97*blink);
  VERTEX.z-=.006*blink;
  if(part==7)VERTEX.x+=(.0018+.0025*impatience)*sin((1.09+impatience)*TIME+seed*9.);
 }
 if(part==5){
  VERTEX.y-=impatience*.009*smoothstep(.006,.035,abs(local.x));
 }
 if(part==1 && arm<.01){
  float chest=1.-smoothstep(.0,.235,abs(local.y-shoulder_height+.086));
  VERTEX.z+=.0045*chest*sin(TIME*(1.59+.47*seed)+seed*6.)*smoothstep(.02,.13,local.z);
 }
 float side=sign(VERTEX.x);
 float swing=side*stride.x*(1.-seated);
 float leg=(1.-arm)*(1.-smoothstep(.68,.92,VERTEX.y));
 // Keep hands on the arm swing, including when a guest sits down.
 float wrist=arm*(1.-smoothstep(.79,.96,local.y));
 VERTEX.x+=side*wrist*(.034+.009*stride.y);
 VERTEX.y+=wrist*.039*abs(swing);
 VERTEX.z+=.021*side*stride.x*smoothstep(.95,1.22,local.y)*(1.-smoothstep(1.34,1.47,local.y));
 // The stance foot travels backwards at a steady speed. The other
 // foot swings forward with a soft knee bend and clears the floor.
 float amp=length(stride)*(1.-seated);
 float cycle=side*stride.x/max(length(stride),.0001);
 float plant=asin(clamp(cycle,-1.,1.))*.63661977;
 float lift=max(0.,side*stride.y);
 float arc=mix(plant,cycle,smoothstep(0.,.26,lift));
 float shin=1.-smoothstep(.06,.47,local.y);
 float knee=1.-smoothstep(.0,.32,abs(local.y-.46));
 VERTEX.z+=leg*(arc*amp*.32*clamp((.88-local.y)/.83,0.,1.)+lift*(.073*knee-.041*shin));
 VERTEX.z-=arm*swing*.36*(1.34-local.y);
 VERTEX.y+=leg*(lift*lift*(.092*shin+.031*knee)-.014*amp*cycle*cycle*shin);
 float seat=seated*clamp((.88-local.y)/.415,0.,1.)*(1.-arm);
 VERTEX.y+=seat*.312;
 VERTEX.z+=seat*.365;
 VERTEX.z+=arm*seated*max(0.,1.26-local.y)*.86;
 VERTEX.y+=arm*seated*max(0.,1.26-local.y)*.53;
 // Bend the two arm segments around the elbow, preserving sleeve thickness.
 if (reach.w>0. && arm>.5 && (side>0. || two_hands)) {
  float h=shoulder_height;
  vec3 grip=vec3(reach.x*side,reach.yz);
  // Stop bending at the palm so fingers rotate as one piece.
  vec3 palm=h<1.28?vec3(.195,.784,.061):vec3(.224,.846,.106);
  float t=clamp((h-local.y)/(h-palm.y),0.,1.);
  vec3 shoulder=vec3(.18*h,h,0.);
  palm.x*=side;
  shoulder.x*=side;
  vec3 axis=grip-shoulder;
  // Keep the elbow below the grip. Rotate each cross section instead of
  // shearing the forearm flat when it reaches forward.
  vec3 normal_axis=axis/max(.0001,length(axis));
  vec3 pole=vec3(.35*side,-1.,-.63);
  vec3 bend_dir=normalize(pole-normal_axis*dot(pole,normal_axis)+vec3(.0001,0.,0.));
  // Use the length of the modelled arm. Longer bones visibly stretch the sleeve.
  float bones=max(1.01*distance(shoulder,palm),1.004*length(axis));
  vec3 elbow=shoulder+.5*axis+bend_dir*sqrt(max(.0004,.25*(bones*bones-dot(axis,axis))));
  float fore=max(0.,2.*t-1.);
  vec3 center=mix(mix(shoulder,elbow,min(1.,2.*t)),grip,fore);
  vec3 rest=mix(shoulder,palm,t);
  rest.x+=side*.028*sin(3.14159*t);
  vec3 along=normalize(mix(elbow-shoulder,grip-elbow,smoothstep(.39,.61,t)));
  // Project the lateral axis instead of rolling over at horizontal reaches.
  vec3 lateral=vec3(1.,0.,0.);
  if(abs(along.x)>.995) lateral=vec3(0.,0.,1.);
  vec3 right=normalize(lateral-along*dot(lateral,along));
  mat3 frame=mat3(right,-along,cross(right,-along));
  float weight=reach.w*smoothstep(0.,.16,t);
  vec3 offset=(pointing>0. && arm>.99?fist(local,pointing,h<1.28,side,NORMAL):local)-rest;
  if(grip_tool){
   // Fold fingertips around the inside of the handle.
   float curl=smoothstep(.018,.096,-offset.y);
   offset.x-=.056*curl;
   offset.y+=.045*curl*curl;
  }
  VERTEX=mix(VERTEX,center+frame*offset,weight);
  NORMAL=normalize(mix(NORMAL,frame*NORMAL,weight));
 }
 // Blend from the collar into a rigid turn at the jaw.
 float yaw=look_yaw*smoothstep(eye_y-.23,eye_y-.154,local.y);
 mat2 turn=mat2(vec2(cos(yaw),-sin(yaw)),vec2(sin(yaw),cos(yaw)));
 VERTEX.xz=turn*VERTEX.xz;
 NORMAL.xz=turn*NORMAL.xz;
}
void fragment(){
 int id=int(round(UV.x*12.));
 bool small=shoulder_height<1.28;
 bool sleeve=UV.y<.5;
 // Straight garment edges, independent of the triangle layout.
 float hem=small?.815:.885;
 float cuff=small?.872:.918;
 float ankle=small?.092:.1;
 if(sleeve){ if(id==0||id==1||id==8) id=local.y>cuff?1:0; }
 else {
  if(id==0 && local.y<(small?1.36:1.499)) id=1;
  if(id==1||id==2||id==8) id=local.y>hem?1:2;
  if(id==2||id==3) id=local.y>ankle?2:3;
 }
 vec3 c=skin;
 if(id==1)c=coat;
 if(id==2)c=jeans;
 if(id==3)c=local.y<.019?mix(shoe,vec3(.62,.58,.52),.75):shoe;
 if(id==4)c=hair;
 if(abs(local.x)>.072 && local.z<.056 && local.z>-.008 && (abs(local.y-1.625)<.033 || abs(local.y-1.486)<.03) && id==4)c=skin;
 if(id==5)c=skin*vec3(.86,.61,.65);
 if(id==6)c=vec3(.74,.67,.59);
 if(id==7){
  vec2 eye=vec2(abs(local.x)-.03,local.y-(shoulder_height<1.28?1.498:1.64));
  c=mix(vec3(.015,.009,.006),vec3(.134,.075,.038),smoothstep(.003,.005,length(eye)));
  c+=vec3(.77,.85,.87)*(1.-smoothstep(.0008,.0022,length(eye-vec2(.002,.003))));
 }
 if(id==0){
  float cheek=length(vec2((abs(local.x)-.052)*1.3,local.y-(shoulder_height<1.28?1.466:1.605)));
  c*=mix(vec3(1.),vec3(1.06,.85,.82),smoothstep(.05,.1,local.z)*(1.-smoothstep(.008,.045,cheek)));
 }
 float detail=1.-smoothstep(.0015,.006,fwidth(local.y));
 if(id==1){
  float edge=sleeve?local.y-cuff:local.y-hem;
  bool band=edge<(sleeve?.042:.05);
  if(style==1 && local.y<(small?1.41:1.55) && !band && mod(local.y,.056)<.017) c=mix(coat,vec3(.86,.83,.76),.82);
  if(style==3 && local.y>shoulder_height-.1 && local.y<(small?1.41:1.55)) c=coat*.55;
  // Ribbed cuffs, hem and collar. Broad soft folds instead of a printed wave.
  bool roll=!sleeve && local.y>(small?1.335:1.478) && abs(local.x)<.125;
  float around=atan(local.x-(sleeve?sign(local.x)*.24:0.),local.z)*(sleeve?26.:70.);
  if(band||roll) c*=.8+.09*sin(around)*detail;
  else c*=.95+.1*noise(vec2(local.x*7.+local.z*4.,local.y*11.));
  if(style==2 && !sleeve && !roll && local.z>.06 && abs(local.x)<.0035) c*=.45;
 }
 if(id==2) c*=.92+.15*noise(vec2(local.x*9.,local.y*6.+local.z*5.));
 ALBEDO=c*(.74+.26*smoothstep(.0,.44,local.y));
 ROUGHNESS=id==7?.21:(id==4?.46:(id==0?.58:.81));
 if(id==1 || id==2){
  float seam=abs(abs(local.x)-.102);
  if(id==2 && local.y<.81 && local.z>.02) ALBEDO*=1.-.23*(1.-smoothstep(.0,.004,seam));
  if(id==1 && style==2 && local.z>.075 && abs(local.x)<.009 && local.y>1.01 && local.y<1.4){
   float d=length(vec2(local.x,mod(local.y,.081)-.0405));
   ALBEDO=mix(vec3(.56,.39,.2),ALBEDO,smoothstep(.005,.008,d));
  }
  float weave=sin(local.x*950.+local.y*220.)*sin(local.y*1050.-local.x*220.);
  float rim=1.-max(dot(NORMAL,VIEW),0.);
  ALBEDO+=coat*.125*rim*rim;
  SPECULAR=.24;
  ALBEDO*=1.+.055*weave*(1.-smoothstep(.001,.006,fwidth(local.y)));
 }
}
