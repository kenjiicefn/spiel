uniform bool unlit;
// 0 dry, 1 raining. Set by the weather, only affects ground under open sky.
global uniform float wet;
uniform sampler2D oak:filter_linear_mipmap_anisotropic,repeat_enable;
uniform int venue;
// Paint for the plain café walls, negative keeps the style. Floor patterns below.
uniform vec3 wall_paint=vec3(-1.);
uniform int floor_style=0;
uniform int paper_style=0;
uniform sampler2D surface:filter_linear_mipmap_anisotropic,repeat_enable;
varying vec3 p;
varying vec3 norm;
varying flat float finish_id;
// Wallpaper motif on q in metres: 1 is the lighter print, -1 the darker line.
float wallpaper(vec2 q,int style){
 float w=fwidth(q.x)+fwidth(q.y)+.0008;
 if(style==1){
  // Broad stripes with a fine line on both sides.
  float x=abs(fract(q.x/.24)-.5)*.24;
  return smoothstep(-w,w,.052-x)-.8*(1.-smoothstep(.0018,.0018+w,abs(x-.064)));
 }
 if(style==2){
  // Diamond lattice with a small lozenge in every field.
  vec2 d=vec2(q.x/.2+q.y/.3,q.x/.2-q.y/.3);
  vec2 f=abs(fract(d)-.5);
  float line=1.-smoothstep(.011,.011+w*5.,.5-max(f.x,f.y));
  float gem=1.-smoothstep(.1,.1+w*5.,max(f.x,f.y));
  return gem-.8*line;
 }
 // Climbing leaves on gently waving stems, every second row shifted.
 float column=floor(q.x/.3);
 vec2 g=vec2((fract(q.x/.3)-.5)*.3,q.y+mod(column,2.)*.11);
 float stem=.026*sin(g.y*14.28);
 float v=-.8*(1.-smoothstep(.0022,.0022+w,abs(g.x-stem)));
 for(int side=-1;side<=1;side+=2){
  float shift=side>0?0.:.11;
  float row=floor((g.y+shift)/.22);
  float cy=(row+.5)*.22-shift;
  vec2 l=vec2((g.x-.026*sin(cy*14.28))*float(side),g.y-cy);
  l=mat2(vec2(.819,-.574),vec2(.574,.819))*l;
  l.x-=.07;
  float leaf=abs(l.y)-.036*(1.-l.x*l.x/.0045)*(1.-l.x*4.);
  float blade=step(abs(l.x),.067)*(1.-smoothstep(-w,w,leaf));
  v=mix(v,1.,blade);
  v=mix(v,-.6,blade*(1.-smoothstep(.0012,.0012+w,abs(l.y))));
 }
 return v;
}
// Colour of a laid floor. Returns the joint darkness in w.
vec4 flooring(vec2 q,int style){
 if(style==3){
  // Herringbone, four by one planks laid at 45 degrees.
  q=mat2(vec2(.7071,.7071),vec2(-.7071,.7071))*q/.115;
  vec2 cell=floor(q);
  float r=mod(cell.x-cell.y,8.);
  bool flat_plank=r<4.;
  vec2 start=flat_plank?vec2(cell.x-r,cell.y):vec2(cell.x,cell.y-(7.-r));
  vec2 size=flat_plank?vec2(4.,1.):vec2(1.,4.);
  vec2 edge=min(q-start,start+size-q);
  float tone=fract(sin(dot(start,vec2(12.9898,78.233)))*43758.5453);
  return vec4(mix(vec3(.49,.32,.19),vec3(.66,.46,.29),tone),smoothstep(.05,.0,min(edge.x,edge.y)));
 }
 if(style==4){
  vec2 cell=floor(q/.4);
  vec2 edge=.5-abs(fract(q/.4)-.5);
  bool odd=mod(cell.x+cell.y,2.)>.5;
  float tone=.94+.12*fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
  return vec4((odd?vec3(.13,.21,.19):vec3(.83,.79,.7))*tone,smoothstep(.012,.004,min(edge.x,edge.y)));
 }
 // Terrazzo with chips in three sizes.
 vec3 c=vec3(.76,.72,.65);
 float near=1.-smoothstep(.012,.04,max(fwidth(q.x),fwidth(q.y)));
 for(int k=0;k<3;k++){
  float scale=.05+.032*float(k);
  vec2 cell=floor(q/scale+float(k)*7.3);
  vec2 f=fract(q/scale+float(k)*7.3)-.5;
  vec4 h=fract(sin(vec4(dot(cell,vec2(12.9,78.2)),dot(cell,vec2(39.3,11.1)),dot(cell,vec2(73.1,52.2)),dot(cell,vec2(9.7,61.3))))*43758.5);
  float a=h.x*6.28;
  f=mat2(vec2(cos(a),sin(a)),vec2(-sin(a),cos(a)))*(f-.3*(h.yz-.5));
  float chip=max(abs(f.x)*(1.+h.w),abs(f.y)*1.5+.35*abs(f.x));
  vec3 stone=h.w<.3?vec3(.62,.37,.27):(h.w<.55?vec3(.32,.43,.39):(h.w<.8?vec3(.9,.87,.8):vec3(.42,.4,.38)));
  c=mix(c,stone,step(.55,h.y)*smoothstep(.29,.26,chip)*near);
 }
 return vec4(c,0.);
}
float hollow(vec2 q){
 vec2 i=floor(q),f=fract(q);
 f=f*f*(3.-2.*f);
 vec4 h=fract(sin(vec4(dot(i,vec2(12.9,78.2)),dot(i+vec2(1.,0.),vec2(12.9,78.2)),dot(i+vec2(0.,1.),vec2(12.9,78.2)),dot(i+vec2(1.),vec2(12.9,78.2))))*43758.5);
 return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
// Running bond in real size, blends to its mean tone before it can shimmer.
vec3 bricks(vec3 c,vec2 q,out float relief){
 q.y/=.077;
 q.x=q.x/.25+.5*mod(floor(q.y),2.);
 vec2 cell=floor(q);
 vec2 edge=(.5-abs(fract(q)-.5))*vec2(.25,.077);
 float near=1.-smoothstep(.012,.05,max(fwidth(q.x)*.25,fwidth(q.y)*.077));
 float tone=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
 float joint=smoothstep(.0075,.004,min(edge.x,edge.y))*near;
 relief=-joint;
 vec3 stone=c*mix(1.,.78+.4*tone,near);
 return mix(stone,vec3(.62,.55,.47),joint*.62);
}
// House walls are single large blocks, unlike furniture and trim.
varying flat float masonry;
void vertex(){
 vec3 extent=vec3(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz),length(MODEL_MATRIX[2].xyz));
 vec3 spot=MODEL_MATRIX[3].xyz;
 bool store=spot.z>22.5&&spot.z<34.6&&spot.x>6.&&spot.x<42.;
 masonry=!store&&extent.y>2.8&&max(extent.x,extent.z)>5.9&&min(extent.x,extent.z)>.7&&(abs(spot.z)>4.7||spot.x>12.2||spot.x<-6.2||spot.y>5.)?1.:0.;
 // Blender fittings carry the finish in the vertex alpha: 0 guess, .1 metal, .2 enamel,
 // .3 cloth, .4 wood, .5 stone, .6 plain, .8 lamp. Code shapes use the instance data.
 finish_id=COLOR.a<.95?round(COLOR.a*10.):round(INSTANCE_CUSTOM.r*4.);
#ifdef ROUNDED
 if(UV2.x>1.5){
  vec3 dims=max(vec3(.0001),vec3(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz),length(MODEL_MATRIX[2].xyz)));
  float r=min(.018,.19*min(dims.x,min(dims.y,dims.z)));
  VERTEX=sign(VERTEX)*(.5-r/dims)+NORMAL*r/dims;
  NORMAL=normalize(NORMAL*dims);
 }
#endif
 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 norm=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
void fragment(){
 bool lit=unlit||finish_id==8.;
 vec3 c=COLOR.rgb;
 vec3 n=abs(norm);
 vec2 uv=n.y>.65?p.xz:(n.z>.65?p.xy:p.zy);
 // The branches lie far out on the map, none of the rules for places here apply.
 bool branch=p.x>500.;
 bool brick=!branch && p.y<4. && p.z<-4.81 && p.z>-5.2 && (finish_id==0.||finish_id==6.);
 bool floorboard=(p.y<.01||abs(p.y-4.6)<.008)&&p.x> -6.&&p.x<12.&&p.z<6.&&p.z> -5.;
 bool house=masonry>.5&&!lit;
 bool timber=!house && (finish_id==0.||finish_id==4.) && !brick && (finish_id==4.||floorboard||(c.r>c.b*1.48&&c.r<.84));
 // Planks share one hue (be8558, only darkened), mats and trims differ.
 bool laid=floorboard && !lit && (n.y>.65||(floor_style>3&&p.y<0.)) && floor_style>0 && c.r>.5 && abs(c.r-c.b*2.159)<.05;
 vec4 cover=vec4(0.);
 // Underlay in the gaps between planks: dark joints for wood, hidden by tiles.
 bool gap=floorboard && !lit && n.y>.65 && p.y<-.003 && p.y>-.01 && abs(c.r-c.b*2.159)<.05;
 if(gap && floor_style<4){c*=.22;laid=false;}
 if(laid && floor_style>2){
  cover=flooring(p.xz,floor_style);
  c=cover.rgb;
  if(floor_style>3)timber=false;
 }else if(laid)c=floor_style==1?vec3(.72,.53,.34)*(.72+c.g*.95):vec3(.25,.18,.14)*(.6+c.g*1.5);
 bool metal=finish_id==1.;
 if(timber&&n.y<.65&&p.y>1.8)uv=uv.yx;
 vec3 tex=texture(surface,uv*(timber?.78:1.42)).rgb-.5;
 if(venue>0 && p.x>=-6.15 && p.x<12.15 && p.z<6.24 && p.z>-5.15 && p.y>0.02 && p.y<4.76){
  bool green=!laid && c.g>c.r*1.3 && c.b>c.r && c.g<.43;
  if(green) c=(venue==1?vec3(.39,.18,.15):vec3(.09,.19,.32))*(.5+c.g*1.8);
  if(timber&&!lit) c*=venue==1?vec3(1.09,.84,.83):vec3(.77,.91,1.12);
  if(brick) c=mix(c,vec3(dot(c,vec3(.6,.28,.12)))*(venue==1?vec3(1.49,1.32,1.08):vec3(.57,.69,.79)),.79);
 }
 // Plain wall areas above the wainscot on both side walls.
 bool plain=n.x>.65 && !lit && p.y>1.07 && p.y<4.2 && p.z>-5. && p.z<6.1 && ((p.x>-6.12&&p.x<-5.8)||(p.x>11.7&&p.x<12.2));
 if(plain && wall_paint.r>=0.) c=wall_paint;
 // Boards and frames on the wall keep a plain face.
 if(plain && paper_style>0 && (p.x<-5.9||p.x>0.)){
  float motif=wallpaper(p.zy,paper_style);
  // Light walls get a darker print, dark walls a lighter one.
  vec3 print_tone=dot(c,vec3(.33))>.42?c*vec3(.74,.77,.7):c*1.28+.045;
  c=motif>0.?mix(c,print_tone,motif):c*(1.+.42*motif);
 }
 float height=tex.g;
 float relief=0.;
 if(house&&n.y<.65){
  bool red=c.r>c.b*1.5;
  c=red?bricks(c,uv,relief):c*(.96+.1*hollow(uv*.7)+.05*hollow(uv*3.1));
 }
 if(timber){
  vec2 grain=uv.yx*vec2(.55,1.28);
  if(floorboard) grain+=fract(floor((p.x+6.)*5.)*vec2(.618,.377));
  height=(texture(oak,grain).g-.55)*1.5+tex.r*.5;
 }
 if(laid){
  c*=1.-.6*cover.w;
 }
 bool depot=p.z< -20. && p.x>18. && p.x<30.;
 if(depot && p.y<.03){
  vec2 grout=abs(fract(p.xz)-.5);
  c*=.98+.13*tex.g-.28*smoothstep(.48,.5,max(grout.x,grout.y));
 }
 // Department stores and market stalls are rooms, not weathered street masonry.
 bool room=(p.z>23.1&&p.z<33.95&&(abs(p.x-11.6)<4.6||abs(p.x-36.4)<4.6))||(p.z>37.&&p.z<47.&&p.x>8.&&p.x<40.&&p.y<4.2);
 float ao=.53+.47*smoothstep(.0,.45,p.y);
 if((room||branch)&&n.y>.65) ao=.94;
 else if(branch) ao=.7+.3*ao;
 if(p.y<.03&&p.z<6.&&p.x<12.&&p.z> -5.){
  ao=1.-.52*exp(-abs(p.z+1.)*1.85)*(1.-smoothstep(3.6,4.6,abs(p.x+.4)))-.39*exp(-abs(p.z+4.4)*2.)-.31*exp(-abs(abs(p.x)-6.)*3.);
 }
 if(brick)ao*=.79+.21*smoothstep(0.,.6,abs(p.y-2.36));
 float amount=timber?.43:(brick?.69:(p.z>6.&&!room?.39:.13));
 ALBEDO=lit?vec3(0.):c*(1.+amount*height+.066*tex.b)*ao;
 ROUGHNESS=metal?.23:(timber?.43+tex.r*.29:.71+tex.g*.2);
 METALLIC=metal?.64:0.;
 if(depot && p.y<.03) ROUGHNESS=.29+.13*tex.g;
 if(timber) ROUGHNESS=.4+height*.19;
 if(laid && floor_style>3) ROUGHNESS=.24+.1*tex.g+.4*cover.w;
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
 if(finish_id==5.){
  float vein=abs(hollow(p.xz*3.1+p.yy*2.+2.*hollow(p.zx*5.3+p.yy))-.5);
  ALBEDO*=.93+.09*smoothstep(0.,.09,vein)+.05*tex.g;
  ROUGHNESS=.3+.12*tex.g;
  SPECULAR=.45;
 }
 bool street=(p.z>6.3&&p.z<37.&&!room)||(p.x>12.3&&p.x<22.&&p.z>-19.5&&p.z<=6.3);
 if(wet>0. && street && !lit && norm.y*norm.y>.5 && p.y<.25){
  // Water gathers in shallow hollows and mirrors the sky.
  float level=hollow(p.xz*vec2(.31,.52))*.72+hollow(p.zx*1.35+7.)*.23+hollow(p.xz*4.7)*.05;
  float pool=wet*smoothstep(.6,.66,level);
  vec2 cell=p.xz*3.1;
  vec2 id=floor(cell);
  float chance=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453);
  float age=fract(TIME*1.3+chance*7.);
  vec2 away=fract(cell)-.5-.22*(vec2(chance,fract(chance*13.7))-.5);
  float ring=sin((length(away)-age*.42)*62.)*exp(-abs(length(away)-age*.42)*26.)*(1.-age);
  ALBEDO*=mix(1.,.62,wet);
  ALBEDO=mix(ALBEDO,ALBEDO*.5+vec3(.02,.026,.03),pool);
  ROUGHNESS=mix(mix(ROUGHNESS,.36,wet),.04,pool);
  SPECULAR=mix(.5,.85,pool);
  vec2 tilt=pool*ring*.2*normalize(away+.0001);
  NORMAL=normalize(mix(NORMAL,(VIEW_MATRIX*vec4(tilt.x,1.,tilt.y,0.)).xyz,pool));
 }
 // No open sky to mirror in there.
 if(branch) SPECULAR*=.3;
 EMISSION=lit?c:vec3(0.);
}
