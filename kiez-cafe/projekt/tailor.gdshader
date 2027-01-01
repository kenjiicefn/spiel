shader_type spatial;
render_mode cull_disabled;
uniform vec3 coat:source_color;
uniform vec3 skin:source_color;
uniform vec3 jeans:source_color;
uniform vec3 hair:source_color;
uniform vec2 stride;
uniform float look_yaw=0.;
// Nod and tilt of the head, and how far the eyes look aside, in metres.
uniform vec2 nod=vec2(0.);
uniform vec2 eyes=vec2(0.);
uniform float seated;
// The pelvis sinks by this much while both feet reach for the floor.
uniform float sink=0.;
// Remaining step while a figure comes to a halt.
uniform float settle=0.;
// How far the pelvis has come down, the forward lean of the whole figure and
// where idle hands rest while sitting. Negative and zero keep plain defaults.
uniform float lowered=-1.;
uniform float lean=0.;
uniform vec3 rest_hand=vec3(0.);
uniform float impatience;
uniform vec4 reach;
uniform bool grip_tool=false;
uniform bool two_hands=false;
uniform float pointing=0.;
// The face: -1 annoyed, 0 neutral, 1 delighted, and whether it is speaking.
uniform float mood=.3;
uniform float talk=0.;
uniform float shoulder_height = 1.33;
// Colour of the quilted vest, only for style 4.
uniform vec3 vest:source_color=vec3(.1,.16,.16);
// 0 plain knit, 1 breton stripes, 2 buttoned jacket, 3 dark yoke, 4 quilted
// vest, 5 wool coat with lapels over a jumper in the colour of the vest
uniform int style=0;
uniform vec3 shoe:source_color=vec3(.03,.025,.022);
// Warm days: short sleeves and an open neck instead of the rolled collar.
uniform bool summer=false;
// Skirts and dresses come with close fitting legs, see npc/garderobe.gd.
uniform bool slim=false;
uniform vec3 skirt:source_color=vec3(.1,.07,.05);
uniform vec3 leather:source_color=vec3(.05,.025,.012);
varying vec3 local;
varying float open_mouth;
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
// Idle fingers hang close together and slightly bent towards the palm.
vec3 loose(vec3 p,bool small,float side,inout vec3 normal){
 float knuckle=small?.765:.815;
 float down=knuckle-p.y;
 if(down<=0.) return p;
 float span=small?.08:.098;
 float angle=1.15*down/span;
 float radius=down/max(angle,.0001);
 vec2 turn=vec2(cos(angle),sin(angle));
 float across=abs(p.x)-(small?.203-down*.38:.232-down*.35);
 float base=small?.203:.232;
 vec2 bent=vec2(base-radius*(1.-turn.x),knuckle-radius*turn.y)+across*vec2(turn.x,-turn.y);
 normal.xy=vec2(side*(normal.x*side*turn.x-normal.y*turn.y),normal.y*turn.x-normal.x*side*turn.y);
 float middle=(small?.075:.115)+.25*down;
 float close=1.-.34*smoothstep(0.,span,down);
 return vec3(side*bent.x,bent.y,middle+(p.z-middle)*close);
}
// Rotate a (forward, up) pair. Positive angles bring a hanging limb forward.
mat2 spin(float a){
 return mat2(vec2(cos(a),sin(a)),vec2(-sin(a),cos(a)));
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 vec4 h=fract(sin(vec4(dot(i,vec2(12.9,78.2)),dot(i+vec2(1.,0.),vec2(12.9,78.2)),dot(i+vec2(0.,1.),vec2(12.9,78.2)),dot(i+vec2(1.),vec2(12.9,78.2))))*43758.5);
 return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
// How much of the vest covers a point of the torso, in metres from its edge.
// It stays open at the front and ends above the hem of the jumper.
float vest_edge(vec3 p,bool small){
 float low=p.y-(small?.855:.925);
 float high=(small?1.325:1.462)-p.y;
 float front=p.z>0.?abs(p.x)-(.034+.05*smoothstep(small?1.18:1.3,small?1.32:1.46,p.y)):1.;
 return min(min(low,high),front);
}
// Quilting: soft rolls between seams every 62 mm.
float quilt(float y){ return sqrt(abs(sin((y-.03)*50.67))); }
// Angles of thigh and shin from straight down, positive when they point
// forward. x and y for the stride of one side, the same bones as below.
vec2 stepping(float side,float hip_y,float knee_y,float amp){
 float cycle=side*stride.x/max(length(stride),.0001);
 float plant=asin(clamp(cycle,-1.,1.))*.63661977;
 float lift=max(0.,side*stride.y);
 float arc=mix(plant,cycle,smoothstep(0.,.26,lift));
 vec2 line=vec2(arc*amp*.32,.085+sink+.075*lift*lift+.16*settle*max(0.,-arc)-hip_y);
 float thigh=hip_y-knee_y,shin=knee_y-.085;
 float far=clamp(length(line),.2,thigh+shin-.0001);
 line=normalize(line);
 float along=(thigh*thigh-shin*shin+far*far)/(2.*far);
 vec2 knee=along*line+sqrt(max(0.,thigh*thigh-along*along))*vec2(-line.y,line.x);
 vec2 low=far*line-knee;
 return vec2(atan(knee.x,-knee.y),atan(low.x,-low.y));
}
vec2 sitting(float side,float hip_y,float knee_y){
 float down=lowered<0.?seated:lowered;
 float go=side>0.?smoothstep(0.,.3,seated):smoothstep(.18,.5,seated);
 vec2 line=spin(lean)*vec2(.365*go,.085+.312*down+.16*go*(1.-go))-vec2(0.,hip_y);
 float thigh=hip_y-knee_y,shin=knee_y-.085;
 float far=clamp(length(line),.2,thigh+shin-.0001);
 line=normalize(line);
 float along=(thigh*thigh-shin*shin+far*far)/(2.*far);
 vec2 knee=along*line+sqrt(max(0.,thigh*thigh-along*along))*vec2(-line.y,line.x);
 vec2 low=far*line-knee;
 return vec2(atan(knee.x,-knee.y),atan(low.x,-low.y));
}
// Cloth below the belt. In front it lies on the leg that goes ahead, behind on
// the one that trails, and on a seat it bends with hips and knees.
void drape(inout vec3 p,inout vec3 normal,bool small){
 float hip_y=small?.81:.86;
 float knee_y=small?.435:.47;
 float amp=length(stride)*(1.-seated);
 float right=smoothstep(-.13,.09,p.x),left=smoothstep(-.13,.09,-p.x);
 if(amp>.001){
  vec2 a=stepping(1.,hip_y,knee_y,amp),b=stepping(-1.,hip_y,knee_y,amp);
  float above=max(0.,hip_y+.06-max(p.y,knee_y)),under=max(0.,knee_y-p.y);
  float za=sin(a.x)*above+sin(a.y)*under,zb=sin(b.x)*above+sin(b.y)*under;
  float ahead=max(0.,max(za*right,zb*left)),behind=min(0.,min(za*right,zb*left));
  float front=smoothstep(-.11,.11,p.z);
  p.z+=mix(behind,ahead,front);
  normal=normalize(normal-vec3(0.,.8*mix(behind,ahead,front)/max(.2,above+under),0.));
 }
 if(seated>.0005){
  vec2 turn=mix(sitting(-1.,hip_y,knee_y),sitting(1.,hip_y,knee_y),smoothstep(-.09,.09,p.x));
  float at_hip=1.-smoothstep(hip_y-.11,hip_y+.1,p.y);
  float at_knee=1.-smoothstep(knee_y-.075,knee_y+.075,p.y);
  vec2 q=p.zy;
  q=vec2(0.,knee_y)+spin((turn.y-turn.x)*at_knee)*(q-vec2(0.,knee_y));
  q=vec2(0.,hip_y)+spin(turn.x*at_hip)*(q-vec2(0.,hip_y));
  p.zy=q;
  normal.zy=spin(turn.x*at_hip+(turn.y-turn.x)*at_knee)*normal.zy;
 }
}
// Short sleeves end a hand above the elbow, the neck is free from the collar on.
float sleeve_end(bool small){ return small?1.07:1.165; }
// Round neckline, in metres towards the neck. Caps further up keep their cloth.
float neckline(vec3 p,bool small){
 float base=small?1.318:1.458;
 if(p.y>base+.115) return -1.;
 // The wide collar of tall figures leaves a crew neck along its seam.
 if(!small) return min(p.y-1.452-.1*abs(p.x),.118-abs(p.x));
 return (small?.08:.09)-length(vec2(p.x,max(0.,base-p.y)*(p.z>0.?1.2:3.)));
}
// The lapels: distance in metres to their outer edge, positive on them.
float lapel(vec3 p,bool small){
 float low=small?1.1:1.2,high=small?1.325:1.465;
 float t=(p.y-low)/(high-low);
 float gap=.012+.048*t,wide=gap+.07*smoothstep(0.,.55,t)*(1.-.55*smoothstep(.72,.78,t)*(1.-smoothstep(.8,1.,t)));
 return min(min(min(abs(p.x)-gap,wide-abs(p.x)),p.y-low),min(high-p.y,p.z));
}
bool throat(vec3 p,bool small){
 float low=small?1.1:1.2,high=small?1.325:1.465;
 float t=(p.y-low)/(high-low);
 return t>0. && p.z>-.02 && abs(p.x)<.012+.048*min(t,1.);
}
void vertex(){
 local=VERTEX;
 if(style==4 && UV.y>.5){
  float cover=smoothstep(0.,.022,vest_edge(local,shoulder_height<1.28));
  VERTEX+=NORMAL*cover*(.009+.007*quilt(local.y))*smoothstep(.5,1.,UV.y);
 }
 float arm=1.-UV.y;
 bool petite=shoulder_height<1.28;
 int cloth=int(round(UV.x*12.));
 if(style==5 && cloth==1 && arm<.5) VERTEX+=NORMAL*.007*smoothstep(0.,.008,lapel(local,petite));
 if(cloth>=9) drape(VERTEX,NORMAL,petite);
 if(summer && cloth==1){
  // Cloth hangs looser than skin, so bare arms and the neck draw in.
  if(arm>.5) VERTEX-=NORMAL*.0115*(1.-smoothstep(sleeve_end(petite)-.012,sleeve_end(petite),local.y))*smoothstep(petite?.86:.908,petite?.9:.95,local.y);
  else {
   float open=smoothstep(0.,.02,neckline(local,petite));
   // The rolled collar slips inside the neck it surrounds.
   float roll=smoothstep(petite?1.33:1.435,petite?1.35:1.535,local.y);
   VERTEX-=NORMAL*.008*open*(1.-roll);
   VERTEX.xz=mix(VERTEX.xz,vec2(0.,.012)+(VERTEX.xz-vec2(0.,.012))*.66,open*roll);
  }
 }
 if(slim && arm<.5 && cloth==2 && local.y<.74){
  // Half the width of the trousers, centred on each leg.
  float calf=smoothstep(.1,.32,local.y)*(1.-smoothstep(.36,.47,local.y));
  vec2 axis=vec2(sign(local.x)*mix(.079,.09,smoothstep(.1,.5,local.y)),mix(-.004,.02,smoothstep(.1,.55,local.y)));
  float keep=mix(.56+.1*calf,1.,smoothstep(.6,.74,local.y));
  VERTEX.xz=axis+(VERTEX.xz-axis)*keep;
 }
 float seed=fract(dot(coat,vec3(3.21,7.19,1.43))+dot(hair,vec3(1.6,2.4,6.1)));
 float eye_y=shoulder_height<1.28?1.498:1.64;
 int part=int(round(UV.x*12.));
 if(part==6 || part==7){
  float t=mod(TIME+seed*3.3,3.35+seed*1.78);
  float blink=smoothstep(.0,.069,t)*(1.-smoothstep(.102,.216,t));
  // A real smile and a cross look both narrow the eyes.
  float narrow=.2*smoothstep(.55,1.,mood)+.24*smoothstep(.2,.8,-mood);
  VERTEX.y=mix(VERTEX.y,eye_y-.002,max(narrow,.97*blink));
  VERTEX.z-=.006*blink;
 }
 if(part==5){
  VERTEX.y-=impatience*.009*smoothstep(.006,.035,abs(local.x));
 }
 open_mouth=0.;
 if(arm<.01 && local.z>.05 && local.y>eye_y-.145 && local.y<eye_y+.02){
  bool woman=shoulder_height<1.28;
  float lips=eye_y-(woman?.0606:.0712);
  float below=lips-local.y;
  float across=abs(local.x);
  // Corners rise and widen, the cheeks above them follow.
  float corner=smoothstep(.007,.024,across)*(1.-smoothstep(.026,.052,across))*exp(-pow(below/(below<0.?.024:.015),2.));
  VERTEX.y+=(mood>0.?.0092:.0062)*mood*corner;
  VERTEX.x+=sign(local.x)*.0038*max(0.,mood)*corner;
  VERTEX.z-=.0016*abs(mood)*corner;
  // Syllables of uneven length, the chin moves with the lower lip.
  if(talk>.001){
   float beat=TIME*8.3+seed*17.;
   open_mouth=talk*clamp(.42+.5*sin(beat)+.38*sin(beat*1.73+1.1),0.,1.);
   // At the closed line only the direction tells upper from lower lip.
   float lower=abs(below)<.003?step(0.,NORMAL.y):step(0.,below);
   float jaw=lower*(1.-smoothstep(.02,.07,below))*(1.-smoothstep(.012,.05,across));
   VERTEX.y-=.0068*open_mouth*jaw;
   VERTEX.y+=.0012*open_mouth*(1.-smoothstep(.0,.009,-below))*(1.-lower)*(1.-smoothstep(.008,.024,across));
  }
 }
 if(part==1 && arm<.01){
  float chest=1.-smoothstep(.0,.235,abs(local.y-shoulder_height+.086));
  VERTEX.z+=.0045*chest*sin(TIME*(1.59+.47*seed)+seed*6.)*smoothstep(.02,.13,local.z);
 }
 float side=sign(VERTEX.x);
 float swing=side*stride.x*(1.-seated);
 // Swing the arm from the shoulder and flex the elbow, more so in front.
 float amp=length(stride)*(1.-seated);
 bool holding=reach.w>0. && (side>0. || two_hands);
 vec3 hang=vec3(0.);
 if(arm>.99){
  hang=(loose(local,shoulder_height<1.28,side,NORMAL)-local)*(1.-(holding?reach.w:0.));
  VERTEX+=hang;
 }
 float wrist=arm*(1.-smoothstep(.79,.96,local.y));
 VERTEX.x+=side*wrist*(.034+.009*stride.y);
 VERTEX.z+=.021*side*stride.x*smoothstep(.95,1.22,local.y)*(1.-smoothstep(1.34,1.47,local.y));
 if(arm>0. && amp>.001){
  float h=shoulder_height;
  // The seam at the shoulder only follows, otherwise it stands off the back.
  float upper=swing*.4*(1.-smoothstep(h-.13,h+.035,local.y));
  float bend=amp*(.17+.2*max(0.,-side*stride.x));
  float elbow=h-(h<1.28?.215:.235);
  float below=1.-smoothstep(elbow-.06,elbow+.06,local.y);
  // The arm hangs a little behind the middle of the body.
  vec2 joint=vec2(-.03,elbow);
  vec2 q=joint+spin(bend*below)*(VERTEX.zy-joint);
  joint=vec2(-.05,h-.03);
  q=joint+spin(-upper)*(q-joint);
  VERTEX.zy=mix(VERTEX.zy,q,arm);
  NORMAL.zy=mix(NORMAL.zy,spin(bend*below-upper)*NORMAL.zy,arm);
 }
 // Two bones per leg. The planted foot travels backwards at a steady speed
 // and rolls from the heel over the ball, so it never slides on the floor.
 if(amp>.001 && arm<.5 && local.y<.92 && cloth<9){
  bool small_leg=shoulder_height<1.28;
  float hip_y=small_leg?.81:.86;
  float knee_y=small_leg?.435:.47;
  const float ankle_y=.085;
  float cycle=side*stride.x/max(length(stride),.0001);
  float plant=asin(clamp(cycle,-1.,1.))*.63661977;
  float lift=max(0.,side*stride.y);
  float arc=mix(plant,cycle,smoothstep(0.,.26,lift));
  float pitch=amp*(.3*smoothstep(.45,1.,arc)-.42*smoothstep(.35,1.,-arc));
  vec2 pivot=pitch>0.?vec2(-.045,0.):vec2(.115,0.);
  vec2 step_to=vec2(arc*amp*.32,sink+.075*lift*lift+.16*settle*max(0.,-arc));
  vec2 ankle=step_to+pivot+spin(pitch)*(vec2(0.,ankle_y)-pivot);
  vec2 hip=vec2(0.,hip_y);
  float thigh=hip_y-knee_y,shin=knee_y-ankle_y;
  vec2 line=ankle-hip;
  float reach_leg=clamp(length(line),.2,thigh+shin-.0001);
  line=normalize(line);
  float along=(thigh*thigh-shin*shin+reach_leg*reach_leg)/(2.*reach_leg);
  vec2 knee=hip+along*line+sqrt(max(0.,thigh*thigh-along*along))*vec2(-line.y,line.x);
  vec2 a=normalize(knee-hip),b=normalize(ankle-knee);
  // Angles from straight down, positive when the segment points forward.
  float turn_a=atan(a.x,-a.y),turn_b=atan(b.x,-b.y);
  vec2 p=VERTEX.zy;
  vec2 top=hip+spin(turn_a)*(p-hip);
  vec2 low=knee+spin(turn_b)*(p-vec2(0.,knee_y));
  // Toes stay flat while the heel comes up.
  bool toes=pitch<0. && p.x>pivot.x;
  vec2 sole=step_to+(toes?p:pivot+spin(pitch)*(p-pivot));
  float calf=1.-smoothstep(knee_y-.075,knee_y+.075,local.y);
  float foot=1.-smoothstep(.075,.135,local.y);
  float free=(1.-arm)*(1.-smoothstep(hip_y-.15,hip_y+.05,local.y));
  VERTEX.zy=mix(p,mix(mix(top,low,calf),sole,foot),free);
  float angle=mix(mix(turn_a,turn_b,calf),toes?0.:pitch,foot)*free;
  NORMAL.zy=spin(angle)*NORMAL.zy;
 }
 // Sitting down: step in front of the seat, lean, bend hips and knees, lower.
 if(seated>.0005 && arm<.5 && local.y<1. && cloth<9){
  bool small_leg=shoulder_height<1.28;
  float hip_y=small_leg?.81:.86;
  float knee_y=small_leg?.435:.47;
  const float ankle_y=.085;
  float down=lowered<0.?seated:lowered;
  float go=side>0.?smoothstep(0.,.3,seated):smoothstep(.18,.5,seated);
  // Floor contact in the frame of the leaning figure.
  vec2 floor_point=vec2(.365*go,ankle_y+.312*down+.16*go*(1.-go));
  vec2 hip=vec2(0.,hip_y);
  float thigh=hip_y-knee_y,shin=knee_y-ankle_y;
  vec2 line=spin(lean)*floor_point-hip;
  float reach_leg=clamp(length(line),.2,thigh+shin-.0001);
  line=normalize(line);
  float along=(thigh*thigh-shin*shin+reach_leg*reach_leg)/(2.*reach_leg);
  vec2 knee=along*line+sqrt(max(0.,thigh*thigh-along*along))*vec2(-line.y,line.x);
  vec2 low=reach_leg*line-knee;
  float turn_a=atan(knee.x,-knee.y),turn_b=atan(low.x,-low.y);
  float at_hip=1.-smoothstep(hip_y-.11,hip_y+.1,local.y);
  float at_knee=1.-smoothstep(knee_y-.075,knee_y+.075,local.y);
  float at_foot=1.-smoothstep(.075,.135,local.y);
  vec2 p=VERTEX.zy;
  vec2 joint=vec2(0.,ankle_y);
  p=joint+spin((lean-turn_b)*at_foot)*(p-joint);
  joint=vec2(0.,knee_y);
  p=joint+spin((turn_b-turn_a)*at_knee)*(p-joint);
  p=hip+spin(turn_a*at_hip)*(p-hip);
  VERTEX.zy=mix(VERTEX.zy,p,1.-arm);
  NORMAL.zy=spin(turn_a*at_hip+(turn_b-turn_a)*at_knee+(lean-turn_b)*at_foot)*NORMAL.zy;
 }
 // The chest turns against the hips, so the shoulders walk along.
 if(amp>.001){
  float hip=shoulder_height<1.28?.81:.86;
  float twist=.085*stride.x*(1.-seated)*smoothstep(hip,hip+.34,local.y)*(1.-smoothstep(shoulder_height+.02,shoulder_height+.12,local.y));
  if(arm>.5) twist=.085*stride.x*(1.-seated)*(1.-smoothstep(shoulder_height+.02,shoulder_height+.12,local.y));
  mat2 round_hips=mat2(vec2(cos(twist),-sin(twist)),vec2(sin(twist),cos(twist)));
  VERTEX.xz=round_hips*VERTEX.xz;
  NORMAL.xz=round_hips*NORMAL.xz;
 }
 // Bend the two arm segments around the elbow, preserving sleeve thickness.
 bool active_hand=reach.w>0. && (side>0. || two_hands);
 if (arm>.5 && (active_hand || seated>0.)) {
  float h=shoulder_height;
  // Stop bending at the palm so fingers rotate as one piece.
  vec3 palm=h<1.28?vec3(.195,.784,.061):vec3(.224,.846,.106);
  vec3 idle=rest_hand.y>0.?rest_hand:palm+vec3(0.,.53,.86)*max(0.,1.26-palm.y);
  float busy=active_hand?reach.w:0.;
  vec3 grip=mix(idle,reach.xyz,busy);
  grip.x*=side;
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
  float weight=max(busy,seated)*smoothstep(0.,.16,t);
  vec3 offset=(pointing>0. && active_hand && arm>.99?fist(local,pointing,h<1.28,side,NORMAL):local+hang)-rest;
  if(grip_tool && active_hand){
   // Fold fingertips around the inside of the handle.
   float curl=smoothstep(.018,.096,-offset.y);
   offset.x-=.056*curl;
   offset.y+=.045*curl*curl;
  }
  VERTEX=mix(VERTEX,center+frame*offset,weight);
  NORMAL=normalize(mix(NORMAL,frame*NORMAL,weight));
 }
 // Blend from the collar into a rigid turn at the jaw.
 float neck=smoothstep(eye_y-.23,eye_y-.154,local.y);
 if(neck>0. && nod!=vec2(0.)){
  vec3 q=VERTEX-vec3(0.,eye_y-.2,0.);
  float a=nod.y*neck,b=nod.x*neck;
  mat3 tip=mat3(vec3(1.,0.,0.),vec3(0.,cos(b),sin(b)),vec3(0.,-sin(b),cos(b)))*mat3(vec3(cos(a),sin(a),0.),vec3(-sin(a),cos(a),0.),vec3(0.,0.,1.));
  VERTEX=vec3(0.,eye_y-.2,0.)+tip*q;
  NORMAL=tip*NORMAL;
 }
 float yaw=look_yaw*neck;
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
 float cuff=small?.859:.907;
 float ankle=small?.0865:.0905;
 if(sleeve){ if(id==8) id=local.y>cuff?1:0; }
 else {
  if(id==0 && local.y<(small?1.36:1.499)) id=1;
  if(id==1||id==2||id==8) id=local.y>hem?1:2;
  if(id==2||id==3) id=local.y>ankle?2:3;
 }
 if(summer && id==1 && (sleeve?local.y<sleeve_end(small):neckline(local,small)>0.)) id=0;
 bool hanging=id>=9;
 vec3 c=skin;
 if(id==1)c=coat;
 if(id==2)c=jeans;
 if(id==9)c=coat;
 if(id==10)c=skirt;
 if(id==11)c=leather;
 if(id==12)c=vec3(.55,.36,.16);
 if(id==3)c=local.y<.019?mix(shoe,vec3(.62,.58,.52),.75):shoe;
 // The brows are models of their own, the old painted ones become skin.
 if(id==4 && local.z>.068 && abs(local.x)<.0555 && abs(local.y-(shoulder_height<1.28?1.516:1.659))<.0245){id=0;c=skin;}
 if(id==4)c=hair;
 if(id==4 && abs(local.x)>.045){
  // Trimmed hairline: a sideburn that tapers in front of the ear and a clean
  // edge above the nape, both just inside the coloured triangles.
  float up=local.y-(small?1.498:1.64);
  float front=.054+(up>0.?.5*up:1.05*up)-local.z;
  float low=up+.041-.35*max(0.,-local.z);
  float edge=min(front,low);
  float soft=max(.0006,.7*fwidth(edge));
  // The ear keeps its skin down to the canal, deeper parts are darker.
  float ear=1.-length(vec2(up+.016,local.z-(small?.004:.013))/vec2(small?.036:.039,small?.025:.029));
  float bare=max(1.-smoothstep(-soft,soft,edge),abs(local.x)>.058?smoothstep(0.,.05,ear):0.);
  // Slightly darker, like the strands above it.
  c=mix(hair*.84,skin*(1.-.3*smoothstep(.1,.6,ear)*(1.-smoothstep(.066,.079,abs(local.x)))),bare);
 }
 if(id==6 || id==7){
  // Round iris on the eyeball, whatever the triangles below it look like.
  float who=fract(dot(coat,vec3(3.21,7.19,1.43))+dot(hair,vec3(1.6,2.4,6.1)));
  float look=(.0018+.0025*impatience)*sin((1.09+impatience)*TIME+who*9.);
  vec2 eye=vec2(local.x-sign(local.x)*(small?.0289:.0296)-look-eyes.x,local.y-(small?1.4985:1.6402)-eyes.y);
  float d=length(eye);
  float soft=clamp(fwidth(d),.0002,.002);
  float bright=dot(hair,vec3(.33));
  vec3 iris=bright>.32?vec3(.1,.17,.22):(who>.6?vec3(.11,.105,.04):vec3(.12,.058,.026));
  iris*=.65+.75*smoothstep(.0028,.0058,d)-.55*smoothstep(.0054,.0066,d);
  c=vec3(.76,.7,.63)*(1.-.35*smoothstep(.001,.008,eye.y));
  float inside=1.-smoothstep(.0066-soft,.0066+soft,d);
  id=inside>.5 && local.z>.09?7:6;
  if(local.z>.09){
   c=mix(c,iris,inside);
   c=mix(vec3(.008),c,smoothstep(.0029-soft,.0029+soft,d));
   c+=vec3(.77,.85,.87)*(1.-smoothstep(.0008,.0022,length(eye-vec2(.002,.0027))));
  }
 }
 if(id==5) id=0;
 if(id==0){
  // Lips follow the modelled mouth, darker towards the parting line.
  float line=local.y-(small?1.4374:1.5688);
  float width=1.-pow(abs(local.x)/(small?.0215:.0235),2.);
  if(width>0. && local.z>.09){
   float rim=line/(sqrt(width)*(line>0.?.0084:.0104));
   float red=(1.-smoothstep(.72,1.05,abs(rim)))*smoothstep(0.,.2,width);
   c=mix(c,skin*(small?vec3(.9,.62,.63):vec3(.92,.73,.71)),red);
   c*=1.-.45*(1.-smoothstep(.0004,.0018,abs(line)))*red;
  }
  float cheek=length(vec2((abs(local.x)-.052)*1.3,local.y-(shoulder_height<1.28?1.466:1.605)));
  c*=mix(vec3(1.),vec3(1.03,.9,.875),smoothstep(.05,.1,local.z)*(1.-smoothstep(.004,.05,cheek)));
 }
 float detail=1.-smoothstep(.0015,.006,fwidth(local.y));
 if(id==1){
  float edge=sleeve?local.y-(summer?sleeve_end(small):cuff):local.y-hem;
  bool band=edge<(sleeve?(summer?.014:.042):.05);
  if(style==5){
   // Smooth wool: dark turned edges, two rows of buttons, a jumper below.
   float turned=lapel(local,small);
   float soft=max(.0009,fwidth(turned));
   if(!sleeve && (throat(local,small) || local.y>(small?1.335:1.478))) c=vest;
   else {
    if(!sleeve) c*=1.-.5*(1.-smoothstep(.0016,.0016+2.*soft,abs(turned)))+.06*step(0.,turned);
    float front=abs(local.x+.075);
    if(!sleeve && local.z>.05 && local.y<(small?1.1:1.2)) c*=1.-.45*(1.-smoothstep(.0012,.0012+2.*soft,front));
    if(!sleeve && local.z>.05 && local.y<(small?1.16:1.26)){
     float d=length(vec2(abs(local.x)-.045,mod(local.y-(small?.97:1.05),.088)-.044));
     c=mix(leather*1.2,c,smoothstep(.0095,.0095+2.*soft,d));
    }
    if(sleeve) c*=1.-.4*(1.-smoothstep(.0014,.0014+2.*soft,abs(edge-.05)));
   }
   band=band && !sleeve;
  }
  if(style==1 && local.y<(small?1.41:1.55) && !band && mod(local.y,.056)<.017) c=mix(coat,vec3(.86,.83,.76),.82);
  if(style==3 && local.y>shoulder_height-.1 && local.y<(small?1.41:1.55)) c=coat*.55;
  if(style==4 && !sleeve){
   float inside=vest_edge(local,small);
   float soft=max(.0008,fwidth(inside));
   float on=smoothstep(-soft,soft,inside);
   // Dark seams, a light piping along the edge and two slanted pockets.
   float roll_=quilt(local.y);
   vec3 shell=vest*(.62+.5*roll_);
   shell=mix(shell,vest*1.45+.03,(1.-smoothstep(.006,.006+2.*soft,inside)));
   float pocket=abs(local.y-(small?.965:1.04)-.35*(abs(local.x)-.1));
   if(local.z>0. && abs(abs(local.x)-.1)<.034) shell*=mix(.45,1.,smoothstep(.002,.002+2.*soft,pocket));
   c=mix(c,shell,on);
   band=band && on<.5;
  }
  // Ribbed cuffs, hem and collar. Broad soft folds instead of a printed wave.
  bool roll=!sleeve && local.y>(small?1.335:1.478) && abs(local.x)<.125;
  float around=atan(local.x-(sleeve?sign(local.x)*.24:0.),local.z)*(sleeve?26.:70.);
  if(band||roll) c*=.8+.09*sin(around)*detail;
  // The band ends at the collar seam, that part lies in front of the jacket.
  if(style==2 && !sleeve && local.y<(small?1.317:1.453) && local.z>.02){
   // Overlapping button band. Its edge fades instead of breaking into steps.
   float soft=max(.0012,fwidth(local.x));
   float strip=1.-smoothstep(.015-soft,.015+soft,abs(local.x));
   float edge_line=1.-smoothstep(.0012,.0012+2.*soft,abs(local.x-.0155));
   c*=1.-.09*strip-.34*edge_line*min(1.,.003/soft);
  }
 }
 ALBEDO=c*(.74+.26*smoothstep(.0,.44,local.y));
 ROUGHNESS=id==7?.21:(id==4?.46:(id==0?.58:.81));
 if(id==9 && style==1 && mod(local.y,.056)<.017) ALBEDO=mix(coat,vec3(.86,.83,.76),.82);
 if(id==12){ METALLIC=.7; ROUGHNESS=.32; }
 if(id==11) ROUGHNESS=.5;
 if(id==1 || id==2 || id==9 || id==10){
  // Stitched trouser hem.
  if(id==2 && !slim) ALBEDO*=1.-.16*(1.-smoothstep(.0008,.0008+2.*fwidth(local.y),abs(local.y-ankle-.02)))*detail;
  if(id==1 && style==2 && local.z>.075 && abs(local.x)<.009 && local.y>1.01 && local.y<1.4){
   float d=length(vec2(local.x,mod(local.y,.081)-.0405));
   ALBEDO=mix(vec3(.56,.39,.2),ALBEDO,smoothstep(.005,.008,d));
  }
  float weave=sin(local.x*950.+local.y*220.)*sin(local.y*1050.-local.x*220.);
  float rim=1.-max(dot(NORMAL,VIEW),0.);
  ALBEDO+=(hanging?c:coat)*.125*rim*rim;
  SPECULAR=.24;
  ALBEDO*=1.+.055*weave*(1.-smoothstep(.001,.006,fwidth(local.y)));
 }
}
