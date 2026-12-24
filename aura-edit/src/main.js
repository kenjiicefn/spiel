import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {makeClawd,makeRival,rnd} from './actors.js';
import * as S from './shaders.js';
import {shots,START,KICKS} from './timeline.js';
T.ColorManagement.enabled=false;const W=1080,H=1920,FPS=60;
await Promise.all([document.fonts.load('100px Anton'),document.fonts.load('100px ISerif')]);
const R=new T.WebGLRenderer({canvas:document.getElementById('c'),preserveDrawingBuffer:true,antialias:false});R.setSize(W,H,false);R.toneMapping=T.NoToneMapping;R.outputColorSpace=T.LinearSRGBColorSpace;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(40,W/H,.5,900);
// studio reflections
{const e=new T.Scene();const add=(c,i,x,y,z,w,h)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);e.add(m)};
add(0xffffff,6,0,30,10,30,8);add(0xffa060,5,-30,8,-5,6,40);add(0xffffff,4,30,8,5,5,40);add(0x334466,1,0,0,40,50,20);const p=new T.PMREMGenerator(R);scene.environment=p.fromScene(e,.03).texture}
const key=new T.DirectionalLight(0xffffff,2),rimL=new T.DirectionalLight(0xff7733,6),rimR=new T.DirectionalLight(0xffffff,6),und=new T.PointLight(0xff5511,0,200,1);scene.add(key,rimL,rimR,und);
key.position.set(10,40,60);rimL.position.set(-50,30,-35);rimR.position.set(50,40,-35);und.position.set(0,2,18);
// logo texture
const svg=await(await fetch('/node_modules/@lobehub/icons-static-svg/icons/claude.svg')).text();
const lim=new Image();lim.src='data:image/svg+xml;base64,'+btoa(svg.replace('height="1em"','height="1024"').replace('width="1em"','width="1024"').replace('currentColor','#fff'));await lim.decode();
const lc=document.createElement('canvas');lc.width=lc.height=1024;const lx=lc.getContext('2d');lx.fillRect(0,0,1024,1024);lx.drawImage(lim,24,24,976,976);const logoTex=new T.CanvasTexture(lc);
const sky=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({vertexShader:S.MV,fragmentShader:S.SKY,depthWrite:false,uniforms:{t:{value:0},burst:{value:0},smoke:{value:1},glow:{value:1},rays:{value:0},c:{value:new T.Vector2(.5,.5)},colA:{value:new T.Color()},colB:{value:new T.Color()},logo:{value:logoTex}}}));sky.renderOrder=-10;cam.add(sky);scene.add(cam);
const floor=new Reflector(new T.PlaneGeometry(700,700),{textureWidth:540,textureHeight:960,clipBias:.01,multisample:0,shader:{name:'f',uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},gloss:{value:.6},tint:{value:new T.Color(1,.4,.2)}},vertexShader:S.FLOORV,fragmentShader:S.FLOOR}});floor.rotation.x=-Math.PI/2;scene.add(floor);
// embers
const EN=900,eg=new T.BufferGeometry(),ep=new Float32Array(EN*3),es=new Float32Array(EN);for(let i=0;i<EN;i++){ep.set([rnd(i),rnd(i+7e3),rnd(i+3e4)],i*3);es[i]=rnd(i+9e4)}eg.setAttribute('position',new T.BufferAttribute(ep,3));eg.setAttribute('s',new T.BufferAttribute(es,1));
const emb=new T.Points(eg,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:{value:0},amt:{value:1},col:{value:new T.Color(1,.45,.12)},sc:{value:1}},vertexShader:`attribute float s;uniform float t,sc,amt;varying float a;void main(){vec3 p=position;float y=fract(p.y+t*(.05+.16*s));vec3 w=vec3((p.x-.5)*130.+sin(t*(.6+s)+p.z*40.)*4.,y*75.,(p.z-.5)*110.)*sc;vec4 m=modelViewMatrix*vec4(w,1.);gl_Position=projectionMatrix*m;a=step(p.x*7.3-floor(p.x*7.3),amt)*(1.-y)*smoothstep(0.,.08,y)*(.4+.6*sin(t*9.*s+p.z*90.));gl_PointSize=min(26.,(.12+.35*s*s)*sc*2600./-m.z);}`,fragmentShader:`varying float a;uniform vec3 col;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4((col*2.5+.5*smoothstep(.2,0.,d))*smoothstep(.5,.05,d)*max(a,0.),1.);}`}));emb.frustumCulled=false;scene.add(emb);
// word standing behind the hero
const wordCache={};const word=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({transparent:true,depthWrite:false}));word.renderOrder=-5;scene.add(word);
function wordTex(s){if(wordCache[s])return wordCache[s];const c=document.createElement('canvas'),x=c.getContext('2d');x.font='400px Anton';const w=x.measureText(s).width;c.width=w+40;c.height=470;x.font='400px Anton';x.fillStyle='#fff';x.textBaseline='alphabetic';x.fillText(s,20,410);const t=new T.CanvasTexture(c);t.userData={a:c.width/c.height};return wordCache[s]=t}

const A={claude:makeClawd(),c2:makeClawd(),c3:makeClawd(),c4:makeClawd(),c5:makeClawd(),
 gpt:await makeRival('openai',['#f2f2f2','#cfd6d4'],.3,.1),gemini:await makeRival('gemini',['#3b6cff','#b48cff'],.25,.2,0,2.4),grok:await makeRival('grok',['#8d949e','#e8edf2'],.18,.85),
 deepseek:await makeRival('deepseek',['#4d6bfe','#7f95ff'],.3,.15,-.5),meta:await makeRival('meta',['#0a6cff','#33a1ff'],.25,.2),copilot:await makeRival('copilot',['#19b88a','#8a5cf0'],.3,.15)};
for(const k in A)scene.add(A[k].g);
const boxes=[];const pm=()=>new T.MeshStandardMaterial({color:0x15110f,roughness:.35,metalness:.4});for(let i=0;i<3;i++){const b=new T.Mesh(new T.BoxGeometry(1,1,1),pm());scene.add(b);boxes.push(b)}

const HF={type:T.HalfFloatType};const rt=new T.WebGLRenderTarget(W,H,{...HF,samples:4});const q=(d)=>new T.WebGLRenderTarget(W/d|0,H/d|0,{...HF,depthBuffer:false});const a1=q(4),a2=q(4),d1=q(16),d2=q(16);
const fs=new T.Scene(),fc=new T.OrthographicCamera(-1,1,1,-1,0,1),fq=new T.Mesh(new T.PlaneGeometry(2,2));fq.frustumCulled=false;fs.add(fq);
const bm=new T.ShaderMaterial({vertexShader:S.QUAD,fragmentShader:S.BLUR,depthTest:false,uniforms:{tex:{value:null},dir:{value:new T.Vector2()},th:{value:0}}});
const pass=(m,to)=>{fq.material=m;R.setRenderTarget(to);R.render(fs,fc)};const blur=(s,d,x,y,th=0)=>{bm.uniforms.tex.value=s.texture;bm.uniforms.dir.value.set(x,y);bm.uniforms.th.value=th;pass(bm,d)};
const tc=document.createElement('canvas');tc.width=W;tc.height=H;const X=tc.getContext('2d');const tt=new T.CanvasTexture(tc);tt.premultiplyAlpha=true;tt.minFilter=T.LinearFilter;tt.generateMipmaps=false;
const PD={zoom:1,rot:0,zblur:0,ca:.004,inv:0,bw:0,con:.35,flash:0,black:0,glitch:0,tone:0,edge:0,heat:0,grain:.07,vig:.75,bloom:.5,god:.35,mirror:0,expo:1,red:0,scan:0,textCa:0};
const pu={t:{value:0},scene:{value:rt.texture},b1:{value:a1.texture},b2:{value:d1.texture},text:{value:tt},off:{value:new T.Vector2()},dblur:{value:new T.Vector2()},gc:{value:new T.Vector2(.5,.5)},inkA:{value:new T.Color(1,1,1)},inkB:{value:new T.Color(0,0,0)}};for(const k in PD)pu[k]={value:PD[k]};
const post=new T.ShaderMaterial({vertexShader:S.QUAD,fragmentShader:S.POST,uniforms:pu,depthTest:false});

// ---- text helpers
const text={X,
 hit(s,y,size,{x=W/2,col='#fff',skew=-.12,sc=1,a=1,stroke=0,max=1000,align='center',glow=null}={}){X.save();X.globalAlpha=a;X.font=size+'px Anton';const w=X.measureText(s).width;const f=Math.min(1,max/w)*sc;X.translate(x,y);X.transform(1,0,skew,1,0,0);X.scale(f,f);X.textAlign=align;X.textBaseline='middle';if(glow){X.shadowColor=glow;X.shadowBlur=60}
  if(stroke){X.lineWidth=stroke;X.strokeStyle=col;X.strokeText(s,0,0)}else{if(!glow){X.shadowColor='rgba(0,0,0,.75)';X.shadowBlur=28;X.shadowOffsetY=8}X.fillStyle=col;X.fillText(s,0,0)}X.restore()},
 cap(s,y,size=84,{a=1,col='#fff',x=W/2,align='center'}={}){X.save();X.globalAlpha=a;X.font=size+'px ISerif';X.textAlign=align;X.textBaseline='middle';X.shadowColor='rgba(0,0,0,.9)';X.shadowBlur=26;X.fillStyle=col;X.fillText(s,x,y);X.fillText(s,x,y);X.restore()},
 bars(h){X.fillStyle='#000';X.fillRect(0,0,W,h);X.fillRect(0,H-h,W,h)}};

function kickEnv(t,k=8){let l=-99;for(const x of KICKS)if(x<=t+.004)l=x;return Math.exp(-(t-l)*k)}
const st={};
function render(i){const t=START+i/FPS;let sh=shots[0];for(const s of shots)if(t>=s.a-1e-4)sh=s;
 for(const k in A){const o=A[k];o.g.visible=false;o.g.position.set(0,0,0);o.g.rotation.set(0,0,0);o.g.scale.setScalar(1);if(o.aura){o.mat.color.set(0xc9481f);o.mat.envMapIntensity=1}else o.mat.envMapIntensity=1}
 boxes.forEach(b=>{b.visible=false;b.rotation.set(0,0,0);b.material.emissive.set(0)});word.visible=false;X.setTransform(1,0,0,1,0,0);X.clearRect(0,0,W,H);
 const L={key:1.05,env:.25,rimL:7,rimR:6,rimLc:[1,.4,.12],rimRc:[1,.85,.7],keyc:[1,1,1],und:0,undc:[1,.35,.08],burst:0,smoke:1,glow:.8,rays:.4,colA:[1,.36,.08],colB:[.16,.035,.01],c:[.5,.52],embers:1,embCol:[1,.45,.12],floor:.7,floorOn:true,tint:[1,.4,.2],es:1};
 const P={...PD,off:[0,0],dblur:[0,0],gc:[.5,.52],inkA:[1,1,1],inkB:[0,0,0]};
 const C={p:[0,8,62],l:[0,9,0],fov:40,roll:0};
 const k=kickEnv(t);const u=(t-sh.a)/(sh.b-sh.a),s=t-sh.a;
 const use=(n,o={},pos,rot,sc)=>{const a=A[n];a.g.visible=true;a.set({t,...o});if(pos)a.g.position.set(...pos);if(rot)a.g.rotation.set(...rot);if(sc)a.g.scale.setScalar(sc);return a};
 const say=(txt,pos,h,col=[1,1,1],op=1,rot=0)=>{const x=wordTex(txt);word.visible=true;word.material.map=x;word.material.needsUpdate=true;word.scale.set(h*x.userData.a,h,1);word.position.set(...pos);word.rotation.set(0,rot,0);word.material.color.setRGB(...col);word.material.opacity=op};
 sh.f({t,u,s,k,L,P,C,A,use,say,text,boxes,rnd,kickEnv,dur:sh.b-sh.a});
 key.intensity=L.key;key.color.setRGB(...L.keyc);rimL.intensity=L.rimL;rimL.color.setRGB(...L.rimLc);rimR.intensity=L.rimR;rimR.color.setRGB(...L.rimRc);und.intensity=L.und;und.color.setRGB(...L.undc);scene.environmentIntensity=L.env;
 cam.fov=C.fov;cam.position.set(...C.p);cam.up.set(Math.sin(C.roll),Math.cos(C.roll),0);cam.lookAt(...C.l);cam.updateProjectionMatrix();
 const D=600,vh=2*D*Math.tan(C.fov*Math.PI/360);sky.position.set(0,0,-D);sky.scale.set(vh*W/H*1.02,vh*1.02,1);const U=sky.material.uniforms;U.t.value=t;U.burst.value=L.burst;U.smoke.value=L.smoke;U.glow.value=L.glow;U.rays.value=L.rays;U.c.value.set(...L.c);U.colA.value.setRGB(...L.colA);U.colB.value.setRGB(...L.colB);
 floor.visible=L.floorOn;floor.material.uniforms.gloss.value=L.floor;floor.material.uniforms.tint.value.setRGB(...L.tint);
 emb.material.uniforms.t.value=t;emb.material.uniforms.amt.value=L.embers;emb.material.uniforms.col.value.setRGB(...L.embCol);emb.material.uniforms.sc.value=L.es;emb.visible=L.embers>0;
 R.setRenderTarget(rt);R.clear();R.render(scene,cam);
 blur(rt,a1,1.6/270,0,.75);blur(a1,a2,0,1.6/480);blur(a2,a1,2.4/270,0);blur(a1,a2,0,2.4/480);blur(a2,a1,.7/270,0);blur(a1,d1,1.5/68,0);blur(d1,d2,0,1.5/120);blur(d2,d1,1.8/68,0);blur(d1,d2,0,1.8/120);pu.b2.value=d2.texture;
 tt.needsUpdate=true;pu.t.value=t;for(const k2 in PD)pu[k2].value=P[k2];pu.off.value.set(...P.off);pu.dblur.value.set(...P.dblur);pu.gc.value.set(...P.gc);pu.inkA.value.setRGB(...P.inkA);pu.inkB.value.setRGB(...P.inkB);
 pass(post,null)}
window.frame=(i,qy=.96)=>{render(i);return R.domElement.toDataURL('image/jpeg',qy)};window.ready=true;
