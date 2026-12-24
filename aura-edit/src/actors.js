import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {SVGLoader} from 'three/addons/loaders/SVGLoader.js';
import {MV,AURA} from './shaders.js';
const rnd=s=>{const x=Math.sin(s*127.1+311.7)*43758.5453;return x-Math.floor(x)};
const box=(w,h,d,m,r=.4)=>new T.Mesh(new RoundedBoxGeometry(w,h,d,4,r),m);

let clay;function clayTex(){if(clay)return clay;const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');const im=x.createImageData(256,256);
 for(let i=0;i<65536;i++){const v=150+rnd(i)*105;im.data.set([v,v,v,255],i*4)}x.putImageData(im,0,0);clay=new T.CanvasTexture(c);clay.wrapS=clay.wrapT=T.RepeatWrapping;return clay}

// The Claude Code mascot, built to the exact proportions of its logo path
export function makeClawd(){
 const g=new T.Group(),body=new T.Group();g.add(body);
 const m=new T.MeshStandardMaterial({color:0xc9481f,roughness:.5,metalness:.05,bumpMap:clayTex(),bumpScale:.5});
 const eye=new T.MeshBasicMaterial({color:0xffffff}),sock=new T.MeshBasicMaterial({color:0x050201});
 const tor=box(18,12,9,m,.55);tor.position.y=9;body.add(tor);
 const arms=[-1,1].map(s=>{const p=new T.Group();p.position.set(s*8.8,7.5,0);const a=box(3.6,3,4,m,.45);a.position.x=s*1.4;p.add(a);body.add(p);return p});
 const legs=[-6.75,-3.75,3.75,6.75].map(x=>{const p=new T.Group();p.position.set(x,3.4,0);const a=box(1.6,3.6,4.5,m,.3);a.position.y=-1.7;p.add(a);g.add(p);return p});
 const eyes=[-1,1].map(s=>{const e=new T.Group();e.position.set(s*5.25,10.5,4.52);
  const so=box(1.9,3.3,.3,sock,.1),b=box(1.35,2.8,.5,eye,.12);const brow=box(4.2,1.7,1.5,m,.3);brow.position.set(s*.1,1.75,.45);brow.rotation.z=s*.38;
  e.add(so,b,brow);body.add(e);return {b,brow,so,s}});
 const am=new T.ShaderMaterial({vertexShader:MV,fragmentShader:AURA,transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:{value:0},power:{value:0},seed:{value:0},bolt:{value:0},colA:{value:new T.Color(1,.42,.12)},colB:{value:new T.Color(.9,.13,.02)}}});
 const aura=new T.Mesh(new T.PlaneGeometry(80,70),am);aura.position.set(0,23,-5.2);g.add(aura);
 const ag=new T.Group();
 return {g,body,arms,legs,mat:m,aura,
  set({t=0,power=0,bolt=0,open=1,angry=1,glow=3,eyeCol=[1,.62,.3],seed=0,walk=null,breathe=1,auraCol=null,auraCol2=null}={}){
   am.uniforms.t.value=t;am.uniforms.power.value=power;am.uniforms.bolt.value=bolt;am.uniforms.seed.value=seed;aura.visible=power>0||bolt>0;
   am.uniforms.colA.value.setRGB(...(auraCol||[1,.35,.08]));am.uniforms.colB.value.setRGB(...(auraCol2||[.9,.13,.02]));
   eye.color.setRGB(eyeCol[0]*glow,eyeCol[1]*glow,eyeCol[2]*glow);
   for(const e of eyes){e.b.scale.y=Math.max(.02,open);e.b.visible=open>.02;e.b.position.y=-(1-open)*1.0;e.so.scale.y=Math.max(.05,Math.min(1,open*1.05));e.so.position.y=-(1-open)*1.0;e.brow.visible=angry>.01;e.brow.position.y=2.6-angry*.95;e.brow.rotation.z=e.s*.38*angry}
   body.position.y=Math.sin(t*2.2)*.12*breathe;body.rotation.set(0,0,0);arms.forEach(a=>a.rotation.set(0,0,0));
   legs.forEach((l,i)=>{l.rotation.x=0;l.position.y=3.4});
   if(walk!==null){legs.forEach((l,i)=>{const p=walk*Math.PI*2+(i%2?Math.PI:0);l.rotation.x=Math.sin(p)*.5;l.position.y=3.4+Math.max(0,Math.cos(p))*1.1});body.position.y+=Math.abs(Math.sin(walk*Math.PI*2))*.5;body.rotation.z=Math.sin(walk*Math.PI*2)*.045;arms.forEach((a,i)=>a.rotation.x=Math.sin(walk*Math.PI*2+i*Math.PI)*.5)}
  }}}

const loader=new SVGLoader();
export async function makeRival(id,colors,rough=.35,metal=.2,eyeY=0,eyeX=3){
 const svg=await(await fetch(`/node_modules/@lobehub/icons-static-svg/icons/${id}.svg`)).text();
 const shapes=loader.parse(svg).paths.flatMap(p=>SVGLoader.createShapes(p));
 const geo=new T.ExtrudeGeometry(shapes,{depth:5,bevelEnabled:true,bevelThickness:.35,bevelSize:.22,bevelSegments:3,curveSegments:10});
 geo.translate(-12,-12,-2.5);geo.rotateX(Math.PI);geo.scale(.66,.66,.8);
 const c1=new T.Color(colors[0]),c2=new T.Color(colors[1]||colors[0]);const pos=geo.attributes.position,col=new Float32Array(pos.count*3);
 for(let i=0;i<pos.count;i++){const k=T.MathUtils.clamp((pos.getX(i)+pos.getY(i))/16+.5,0,1);const c=c1.clone().lerp(c2,k);col.set([c.r,c.g,c.b],i*3)}
 geo.setAttribute('color',new T.BufferAttribute(col,3));
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:rough,metalness:metal});
 const g=new T.Group(),solid=new T.Group();g.add(solid);const logo=new T.Mesh(geo,m);logo.position.y=11.2;solid.add(logo);
 const lm=new T.MeshStandardMaterial({color:c1,roughness:rough,metalness:metal});
 const legs=[-2.6,2.6].map(x=>{const l=box(1.5,4.4,2,lm,.3);l.position.set(x,2.2,0);solid.add(l);return l});
 const wm=new T.MeshStandardMaterial({color:0xffffff,roughness:.2,emissive:0x777777}),bm=new T.MeshBasicMaterial({color:0x030303});
 const eyes=[-1,1].map(s=>{const e=new T.Group();e.position.set(s*eyeX,11.6+eyeY,2.7);const w=new T.Mesh(new T.SphereGeometry(2.1,28,20),wm);w.scale.set(1,1.2,.45);const p=new T.Mesh(new T.SphereGeometry(1,20,16),bm);const lid=box(4.6,1.9,2.4,lm,.35);
  const x1=box(4,.95,.8,bm,.2),x2=box(4,.95,.8,bm,.2);x1.rotation.z=.78;x2.rotation.z=-.78;x1.position.z=x2.position.z=1.1;e.add(w,p,lid,x1,x2);solid.add(e);return{e,w,p,lid,x1,x2,s}});
 const sweat=new T.Mesh(new T.SphereGeometry(.8,16,12),new T.MeshStandardMaterial({color:0x8fd4ff,roughness:.05,emissive:0x2a6fa8}));sweat.scale.set(.8,1.5,.8);solid.add(sweat);
 // voxel twin used for the shatter
 const cv=document.createElement('canvas');cv.width=cv.height=26;const x=cv.getContext('2d',{willReadFrequently:true});const im=new Image();im.src='data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(svg.replace(/height="1em"/,'height="26"').replace(/width="1em"/,'width="26"'))));await im.decode();x.drawImage(im,0,0,26,26);
 const d=x.getImageData(0,0,26,26).data,pts=[];for(let j=0;j<26;j++)for(let i=0;i<26;i++)if(d[(j*26+i)*4+3]>90)for(let k=-1;k<=1;k++)pts.push([(i-12.5)*.61,(12.5-j)*.61+11.2,k*1.35]);
 const vox=new T.InstancedMesh(new T.BoxGeometry(.62,.62,1.3),new T.MeshStandardMaterial({roughness:rough,metalness:metal}),pts.length);vox.frustumCulled=false;
 pts.forEach((p,i)=>vox.setColorAt(i,c1.clone().lerp(c2,T.MathUtils.clamp((p[0]+p[1]-11.2)/16+.5,0,1))));g.add(vox);
 const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),V=new T.Vector3(),One=new T.Vector3();
 return {g,solid,mat:m,set({t=0,mood='cool',look=[0,0],shatter=-1,dir=[0,0,0],force=1,shiver=0}={}){
  solid.visible=shatter<0;vox.visible=shatter>=0;solid.position.set(shiver*(rnd(Math.floor(t*30))-.5),Math.abs(Math.sin(t*4.7))*(mood==='cool'?.5:0),0);solid.rotation.set(0,0,mood==='cool'?Math.sin(t*4.7)*.05:0);
  const dead=mood==='dead',sc=mood==='scared';
  for(const e of eyes){e.w.visible=true;e.p.visible=!dead;e.lid.visible=mood==='cool';e.lid.position.set(0,2.0,.3);e.lid.rotation.z=e.s*.12;e.x1.visible=e.x2.visible=dead;e.w.scale.set(sc?1.15:1,sc?1.45:1.2,.45);const ps=sc?.5:1.05;e.p.scale.set(ps,ps*1.15,.45);e.p.position.set(look[0]*.9,look[1]*1.1-(mood==='cool'?.5:0),.85)}
  sweat.visible=sc;const sw=(t*.9)%1;sweat.position.set(6.4,16-sw*5,2.5);
  if(shatter>=0){const s=shatter;for(let i=0;i<pts.length;i++){const p=pts[i],a=rnd(i),b=rnd(i+999),c=rnd(i+5555);const sp=(14+46*a*a)*force,e=(1-Math.exp(-s*2.6))/2.6*1.6;
    const ox=p[0]*3.2+dir[0]*30+(b-.5)*26,oy=(p[1]-9)*3+dir[1]*30+(c-.3)*26,oz=p[2]*6+dir[2]*16+(a-.5)*34;const L=sp/30;
    V.set(p[0]+ox*e*L,Math.max(.3,p[1]+oy*e*L-15*s*s),p[2]+oz*e*L);E.set(s*9*(a-.5),s*9*(b-.5),s*9*(c-.5));Q.setFromEuler(E);const z=.75+a*.6;One.set(z,z,z);M.compose(V,Q,One);vox.setMatrixAt(i,M)}vox.instanceMatrix.needsUpdate=true}
 }}}
export {rnd};
