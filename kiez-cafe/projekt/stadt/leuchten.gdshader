shader_type spatial;
render_mode unshaded,shadows_disabled;
// Everything that glows in the gaming corner, see tests/stadt/zockerecke.py.
// Takes the colour the player picked, `wave` lets all colours run through it.
uniform vec3 tone:source_color=vec3(.64,.36,1.);
uniform float wave=0.;
// The dance floor lights every half metre on its own, twice a second.
uniform float tiles=0.;
varying vec3 p;
vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
void vertex(){p=VERTEX;}
void fragment(){
 vec3 run=pow(hue(p.x*.32+p.y*.22-TIME*.13),vec3(1.4))+.03;
 vec3 c=mix(tone,run,wave);
 vec2 cell=floor(p.xz*2.+.01);
 float beat=floor(TIME*2.);
 float luck=fract(sin(dot(cell,vec2(12.9898,78.233))+beat*3.7)*43758.5453);
 c=mix(c,pow(hue(luck),vec3(1.5))*(.25+.75*step(.35,fract(luck*7.))),tiles);
 float core=pow(clamp(dot(NORMAL,VIEW),0.,1.),3.);
 ALBEDO=mix(c,vec3(1.),(.14+.34*core)*(1.-tiles*.8));
}
