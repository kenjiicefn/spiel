export const NOISE=`
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
`;
export const QUAD=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export const MV=`varying vec2 vP;varying vec2 vUv;void main(){vUv=uv;vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

// Sky: smoke, glow behind the hero, optional rotating Claude burst
export const SKY=NOISE+`
varying vec2 vUv;uniform float t,burst,smoke,glow,rays;uniform vec2 c;uniform vec3 colA,colB;uniform sampler2D logo;
void main(){vec2 p=(vUv-c)*vec2(1.,1.7778);float r=length(p);
 float n=fbm(p*3.+vec2(t*.15,-t*.35)+fbm(p*2.-t*.1)*1.5);
 vec3 o=colB*(.25+.9*n*smoke)*smoothstep(1.4,.1,r);
 o+=colA*glow*(exp(-r*4.2)*1.3+exp(-r*11.)*1.2)*(.75+.5*n);
 float a=atan(p.y,p.x);float ray=pow(vn(vec2(a*7.+t*.3,t*.4))*vn(vec2(a*17.-t*.5,3.)),1.5);
 o+=colA*rays*ray*exp(-r*1.3)*2.6;
 if(burst>0.){float cs=cos(t*.35),sn=sin(t*.35);vec2 q=mat2(cs,-sn,sn,cs)*p*1.12+.5;
  float m=(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)?texture2D(logo,q).r:0.;o+=colA*m*burst*(.7+.8*n);}
 gl_FragColor=vec4(o,1.);}`;

// Aura: body SDF advected upward by noise, plus lightning filaments
export const AURA=NOISE+`
varying vec2 vP;uniform float t,power,seed,bolt;uniform vec3 colA,colB;
float bx(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
void main(){vec2 p=vP+vec2(0.,14.5);float up=smoothstep(-8.,26.,p.y);
 float w=fbm(vec2(p.x*.15,p.y*.07-t*2.4)+seed);float w2=fbm(vec2(p.x*.38+9.,p.y*.13-t*4.4)+seed);
 vec2 q=p;q.x+=(w-.47)*(3.+up*22.);if(q.y>0.)q.y*=.30;
 float d=max(min(bx(q,vec2(8.5,5.)),bx(q-vec2(0.,-1.),vec2(11.6,1.4))),0.);
 float reach=(1.2+11.*pow(w2,1.6)*1.7)*(.55+.45*power);reach*=mix(1.,.45,smoothstep(4.,34.,p.y));float f=smoothstep(1.,0.,d/reach);f*=smoothstep(.12,.62,w2+.35-smoothstep(4.,36.,p.y)*.42);
 float core=pow(f,5.)*smoothstep(3.2,0.,d);f*=.45+.9*w2;
 float li=0.;if(bolt>0.){float tk=floor(t*14.);for(int i=0;i<3;i++){float k=h1(vec2(tk,float(i)+seed));float x=(k-.5)*30.;
  float l=abs(p.x-x-(fbm(vec2(p.y*.22,k*90.))-.5)*17.-(vn(vec2(p.y*1.3,k*40.))-.5)*2.);
  li+=step(.45,h1(vec2(k,tk)))*(.10/(l+.03)+exp(-l*1.6)*.35)*smoothstep(-9.,-4.,p.y)*smoothstep(22.*k+9.,4.,p.y);}}
 float edge=smoothstep(38.,24.,abs(p.x))*smoothstep(46.,28.,p.y)*smoothstep(-12.,-8.,p.y);
 vec3 o=(colB*f*.55+colA*f*f*1.0+vec3(1.,.8,.5)*core*.55)*power+(colA+.6)*li*bolt;
 gl_FragColor=vec4(o*edge,1.);}`;

export const FLOOR=NOISE+`
uniform vec3 color;uniform sampler2D tDiffuse;uniform float gloss;uniform vec3 tint;varying vec4 vUvR;varying vec3 vW;
void main(){vec2 n=vec2(fbm(vW.xz*.35),fbm(vW.xz*.35+40.))-.47;vec2 uv=vUvR.xy/vUvR.w+n*.05;vec3 c=vec3(0.);
 for(int i=-3;i<=3;i++)c+=min(texture2D(tDiffuse,uv+vec2(float(i)*.0015,float(i)*.007)).rgb,vec3(3.));c/=7.;
 float wet=smoothstep(.3,.62,fbm(vW.xz*.06+5.));float fall=exp(-length(vW.xz)*.012);
 gl_FragColor=vec4((c*gloss*(.35+.65*wet)+tint*.05*(.5+n.x))*fall,1.);}`;
export const FLOORV=`uniform mat4 textureMatrix;varying vec4 vUvR;varying vec3 vW;void main(){vUvR=textureMatrix*vec4(position,1.);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

export const BLUR=`varying vec2 vUv;uniform sampler2D tex;uniform vec2 dir;uniform float th;
void main(){vec3 s=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/14.);vec3 c=min(texture2D(tex,vUv+dir*float(i)).rgb,vec3(6.));
 if(th>0.)c*=smoothstep(th,th+.7,max(c.r,max(c.g,c.b)));s+=c*g;w+=g;}gl_FragColor=vec4(s/w,1.);}`;

export const POST=NOISE+`
varying vec2 vUv;uniform sampler2D scene,b1,b2,text;
uniform float t,zoom,rot,zblur,ca,inv,bw,con,flash,black,glitch,tone,edge,heat,grain,vig,bloom,god,mirror,expo,red,scan,textCa;
uniform vec2 off,dblur,gc;uniform vec3 inkA,inkB;
vec2 warp(vec2 u){vec2 p=(u-.5)*vec2(1080.,1920.);float c=cos(rot),s=sin(rot);p=mat2(c,-s,s,c)*p/zoom;p+=off;
 u=p/vec2(1080.,1920.)+.5;if(mirror>.5)u.x=u.x>.5?1.-u.x:u.x;return 1.-abs(1.-abs(u));}
vec3 sam(vec2 u){vec3 o=vec3(0.);vec2 d=u-gc;float j=h1(vUv*991.+t);
 if(zblur>.002||length(dblur)>.001){for(int i=0;i<14;i++){float k=(float(i)+j)/14.;o+=min(texture2D(scene,u-d*zblur*k+dblur*(k-.5)).rgb,vec3(5.));}return o/14.;}
 return texture2D(scene,u).rgb;}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
void main(){vec2 v=vUv;
 if(glitch>0.){float tk=floor(t*30.);float r=floor(v.y*26.+h1(vec2(tk,1.))*9.);float k=h1(vec2(r,tk));v.x+=step(1.-glitch*.55,k)*(h1(vec2(r,tk+7.))-.5)*.35*glitch;}
 vec2 u=warp(v);vec2 cv=(u-.5)*ca;vec3 c;
 if(ca>.002){c=vec3(sam(u+cv).r,sam(u).g,sam(u-cv).b);}else c=sam(u);
 vec3 bl=texture2D(b1,u).rgb*.55+texture2D(b2,u).rgb*.75;c+=bl*bloom;
 if(god>0.){vec3 g=vec3(0.);vec2 d=(u-gc)/20.;float j=h1(v*733.+t);for(int i=0;i<20;i++)g+=texture2D(b1,u-d*(float(i)+j)*.92).rgb*(1.-float(i)/20.);c+=g/20.*god;}
 c=aces(c*expo);
 if(edge>0.){vec2 e=vec2(2.2/1080.,2.2/1920.);float a=0.;vec3 q=texture2D(scene,u).rgb;
  a+=length(aces(texture2D(scene,u+vec2(e.x,0.)).rgb)-aces(texture2D(scene,u-vec2(e.x,0.)).rgb));a+=length(aces(texture2D(scene,u+vec2(0.,e.y)).rgb)-aces(texture2D(scene,u-vec2(0.,e.y)).rgb));
  c=mix(c,inkA*smoothstep(.10,.4,a)*1.7+c*.2,edge);}
 if(tone>0.){float l=pow(lum(c),.75)*1.15;vec2 g=mat2(.7071,-.7071,.7071,.7071)*(v*vec2(1080.,1920.))/11.;float dts=length(fract(g)-.5);
  float m=smoothstep(dts-.06,dts+.06,l*.78);c=mix(c,mix(inkB,inkA,m),tone);}
 if(heat>0.){float l=lum(c);vec3 k=mix(vec3(.02,0.,.15),vec3(.6,0.,.65),smoothstep(0.,.25,l));k=mix(k,vec3(1.,.35,.05),smoothstep(.2,.5,l));k=mix(k,vec3(1.,.95,.4),smoothstep(.45,.75,l));k=mix(k,vec3(1.),smoothstep(.75,1.,l));c=mix(c,k,heat);}
 float l=lum(c);c=mix(c,vec3(smoothstep(.02,.85,l)),bw);c=mix(c,vec3(1.,.06,.03)*pow(l,.8)*1.5,red);
 c=mix(c,smoothstep(0.,1.,c),con);
 c=mix(c,1.-c,inv);
 c*=1.-scan*.35*step(.5,fract(v.y*480.));
 c*=mix(1.,smoothstep(1.05,.25,length((v-.5)*vec2(1.,1.15))),vig);
 vec2 tv=v;vec4 tx=texture2D(text,tv);if(textCa>0.){tx.r=texture2D(text,tv+vec2(textCa,0.)).r;tx.b=texture2D(text,tv-vec2(textCa,0.)).b;tx.a=max(tx.a,max(tx.r,tx.b));}
 c=c*(1.-tx.a)+tx.rgb;
 c+=(h1(v*vec2(1080.,1920.)*.5+fract(t)*77.)-.5)*grain;
 c=mix(c,vec3(1.),flash);c*=1.-black;
 gl_FragColor=vec4(c,1.);}`;
