shader_type spatial;
// The uniform apron. It lies still on a standing figure and folds over the
// thigh that swings forward. Legs and chest match tailor.gdshader.
uniform vec2 stride=vec2(0.);
// Height of the figure against the model of the apron.
uniform float tall=1.;
// Colour of the cloth in shops of their own, green without one.
uniform vec3 dye:source_color=vec3(0.);
varying vec3 cloth;
varying vec3 local;
varying flat float finish;
float thigh(float side,float hip_y,float knee_y){
 const float ankle_y=.085;
 float amp=length(stride);
 if(amp<.001) return 0.;
 float cycle=side*stride.x/amp;
 float plant=asin(clamp(cycle,-1.,1.))*.63661977;
 float up=max(0.,side*stride.y);
 float arc=mix(plant,cycle,smoothstep(0.,.26,up));
 vec2 line=vec2(arc*amp*.32,ankle_y+.075*up*up-hip_y);
 float upper=hip_y-knee_y,shin=knee_y-ankle_y;
 float far=clamp(length(line),.2,upper+shin-.0001);
 line=normalize(line);
 float along=(upper*upper-shin*shin+far*far)/(2.*far);
 vec2 knee=along*line+sqrt(max(0.,upper*upper-along*along))*vec2(-line.y,line.x);
 return atan(knee.x,-knee.y);
}
void vertex(){
 local=VERTEX;
 finish=round(COLOR.a*10.);
 cloth=COLOR.rgb;
 // Only the green parts take the dye, straps and seams keep their leather.
 if(dye!=vec3(0.) && COLOR.g>COLOR.r*2.) cloth=dye*clamp(COLOR.g/.069,.9,1.35);
 bool small=tall<.96;
 float hip_y=small?.81:.86;
 float y=VERTEX.y*tall;
 // Smaller figures have a narrower back, the straps lie on it.
 if(small && VERTEX.z<0.) VERTEX.z*=.87;
 if(VERTEX.z>.0 && y<hip_y+.1){
  float knee_y=small?.435:.47;
  // Each half follows its own leg, the middle hangs from the one in front.
  float right=smoothstep(-.17,.03,VERTEX.x),left=smoothstep(-.17,.03,-VERTEX.x);
  float ahead=max(max(0.,thigh(1.,hip_y,knee_y))*right,max(0.,thigh(-1.,hip_y,knee_y))*left);
  float below=max(0.,hip_y+.1-y);
  VERTEX.z+=sin(ahead)*below*.95*smoothstep(0.,.09,below);
  VERTEX.y+=(1.-cos(ahead))*below/tall;
  NORMAL.y-=sin(ahead)*smoothstep(0.,.09,below)*.8;
  NORMAL=normalize(NORMAL);
 }
 // The shoulder above the trailing leg comes forward.
 VERTEX.z+=.024*max(0.,sign(VERTEX.x)*stride.x)*smoothstep(.07,.105,abs(VERTEX.x))*smoothstep(.95,1.2,y)*(1.-smoothstep(1.34,1.47,y));
 float top=(small?1.22:1.33)+.02;
 float twist=.085*stride.x*smoothstep(hip_y,hip_y+.34,y)*(1.-smoothstep(top,top+.1,y));
 mat2 turn=mat2(vec2(cos(twist),-sin(twist)),vec2(sin(twist),cos(twist)));
 VERTEX.xz=turn*VERTEX.xz;
 NORMAL.xz=turn*NORMAL.xz;
}
void fragment(){
 ALBEDO=cloth;
 if(finish==1.){
  METALLIC=.65;
  ROUGHNESS=.3;
 }else{
  // Heavy twill, only readable close up.
  float fade=1.-smoothstep(.0006,.004,fwidth(local.y));
  float twill=sin((local.x+local.y)*1500.)*.5+sin((local.x-local.y*.4)*420.)*.5;
  ALBEDO*=1.+.09*fade*twill;
  ROUGHNESS=.84;
  SPECULAR=.24;
 }
}
