shader_type spatial;
render_mode unshaded,cull_disabled,fog_disabled;
// The world outside the windows of the branches, see tests/stadt/aussichten.py.
// It is drawn without lamps, so the light of the room never reaches the street.
uniform vec3 sky_top:source_color=vec3(.22,.46,.68);
uniform vec3 sky_low:source_color=vec3(.73,.85,.91);
uniform vec3 daylight:source_color=vec3(1.);
uniform float night=0.;
uniform int season=0;
varying vec3 p;
varying vec3 n;
void vertex(){p=VERTEX;n=NORMAL;}
void fragment(){
 int kind=int(round(COLOR.a*10.));
 vec3 c=pow(COLOR.rgb,vec3(1.3));
 vec3 up=normalize(n);
 if(kind==0){
  c=mix(sky_low,sky_top,smoothstep(-2.,20.,p.y));
  // Stars over the glass roofs once it is dark.
  vec2 cell=floor(p.xz*1.6);
  float twist=fract(sin(dot(cell,vec2(12.9,78.2)))*43758.5);
  float point=length(fract(p.xz*1.6)-.5-.3*vec2(twist-.5,fract(twist*7.)-.5));
  c+=vec3(.9,.92,1.)*step(.9,twist)*smoothstep(.07,.03,point)*smoothstep(25.,26.,p.y)*smoothstep(.7,1.,night);
 }else if(kind==8){
  // Warm panes light up after dark, the others keep the last of the sky.
  vec3 pane=mix(vec3(.2,.29,.34),sky_low,.15+.45*smoothstep(0.,8.,p.y));
  c=mix(pane,COLOR.r>.9?vec3(1.,.68,.3):pane*.3,night);
 }else{
  if(kind==3){
   if(season==3)discard;
   float turn=fract(sin(dot(floor(p*7.),vec3(12.9,78.2,37.7)))*43758.5);
   if(season==2)c=mix(vec3(.5,.12,.03),vec3(.75,.38,.05),turn)*(.55+c.g*2.2);
   if(season==0&&turn>.72)c=vec3(.86,.55,.58);
  }else if(season==3&&kind!=4)c=mix(c,vec3(.82,.87,.94),smoothstep(.55,.9,abs(up.y)));
  // Lanterns warm the ground, the roofs fade into the blue.
  vec3 dark=mix(vec3(.46,.37,.33),vec3(.22,.25,.4),smoothstep(0.,5.5,p.y));
  float light=.76+.2*up.y+.1*dot(up,normalize(vec3(.6,0.,.35)));
  if(kind==2&&p.y>14.){c=vec3(1.);light=.93+.07*up.y;}
  c*=light*daylight*mix(vec3(1.),dark,night);
 }
 ALBEDO=c;
}
