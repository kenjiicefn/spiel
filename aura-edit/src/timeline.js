// Music time in seconds of the original sound. Beat grid: 1/3 s, drop = beat 0.
export const START=13.0,END=45.66,DROP=23.66;const g=n=>DROP+n/3;
export const KICKS=[13,14.33,15.66,17,18.33,19.66,20.33,21,21.66,22.33,23.13,...[0,3,5,8,9.5,11,13,14,16,19,21,24,25.5,27,29,32,35,37,40,41.5,43,45,46,48,51,53,56,57.5,59,61,64].map(g)];
const cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,k)=>a+(b-a)*k,out=x=>1-Math.pow(1-cl(x),4),io=x=>{x=cl(x);return x*x*(3-2*x)},expo=x=>1-Math.pow(2,-10*cl(x));
const fmt=n=>Math.round(n).toLocaleString('en-US');
const W=1080,H=1920;
// beat hit: shake + zoom punch + colour split, decays on every kick
function punch(o,a=1){const{P,k,t,rnd}=o,f=Math.floor(t*60);P.zoom*=1+.13*k*a;P.off=[(rnd(f)-.5)*95*k*a,(rnd(f+500)-.5)*95*k*a];P.rot+=(rnd(f+900)-.5)*.07*k*a;P.zblur+=.2*k*k*a;P.ca+=.035*k*a;P.textCa+=.012*k*a;P.expo+=.22*k*a}
const flash=(o,a=.85,d=16)=>{o.P.flash=Math.max(o.P.flash,a*Math.exp(-o.s*d))};
const cool={colA:[.25,.45,1],colB:[.02,.035,.09],rimLc:[.35,.55,1],rimRc:[.8,.9,1],embCol:[.35,.5,1],tint:[.3,.5,1]};
const freeze=o=>{Object.assign(o.P,{bw:1,con:1,grain:.13,ca:0,god:.15,bloom:.45,vig:1});o.L.embers=.5};

function rivalIntro(name,label,score,col,side){return o=>{const{s,u,L,C,P,use,say,text,k}=o;Object.assign(L,cool,{colA:col,rimLc:col,glow:.9,rays:.5,embers:.35,embCol:col,key:2});
 use(name,{mood:'cool',look:[side*.4,-.2]},[0,0,0],[0,side*mix(.55,.12,out(u)),0]);
 C.p=[side*mix(13,5,out(s*1.6)),mix(3,5,u),mix(60,53,out(s*1.4))-u*4];C.l=[0,10.5,0];C.roll=side*.05;
 say(label,[0,25.5,-10],label.length>5?7.6:11,[col[0]*.8+.2,col[1]*.8+.2,col[2]*.8+.2]);punch(o,.45);P.dblur=[.14*Math.exp(-s*13)*side,0];
 text.cap('aura',1405,72,{a:cl(s*6)});text.hit('+'+fmt(score*out(s*1.7)),1530,170,{a:cl(s*6),skew:-.1})}}

function hero(o,x={}){const{L,use}=o;return use('claude',{power:1,bolt:1,glow:4,...x.c},x.pos,x.rot,x.sc)}
function line(o,m,look,z=0,ks=['gpt','gemini','grok','deepseek','meta','copilot']){const ps=[[0,0,8],[-11.5,0,0],[11.5,0,0],[-19,0,-20],[19,0,-20],[0,0,-26]];ks.forEach((n,i)=>o.use(n,{mood:m,look,t:o.t+i*.37,shiver:m==='scared'?.35:0},[ps[i][0],0,ps[i][2]+z],[0,-ps[i][0]*.02,0],.72))}

function face(name,col,lbl){return o=>{const{s,u,L,C,P,use,text,k}=o;// nose to nose, rival shrinks
 L.glow=.7;L.rimRc=col;L.rimR=9;L.key=1.4;hero(o,{pos:[-9.5+out(s*2)*1.5,0,0],rot:[0,1.05,0],c:{power:.9}});
 use(name,{mood:s<.25?'cool':'scared',look:[-.7,.35],shiver:.5},[10+out(s*2)*1.5,0,5],[0,-.7,-.06*out(s*3)],.72);
 C.p=[1,6.5,86-u*8];C.l=[0,9.5,0];C.roll=-.09;punch(o);text.hit(lbl,1500,150,{x:W/2,sc:1+.1*k})}}
function smash(name,dir,treat){return o=>{const{s,u,L,C,P,use,text}=o;L.glow=1.1;L.rays=1;
 const v=s<.12?s*2.2:.26+(s-.12)*.42;// velocity ramp: burst, then slow motion
 use(name,{shatter:v,dir,force:1.25},[0,0,14],[0,0,0]);hero(o,{pos:[0,0,-6],c:{glow:5}});
 C.p=[dir[0]*-7,5,74-out(s*2)*10];C.l=[0,10,0];C.roll=dir[0]*.12;punch(o,1.25);flash(o,.9,20);treat&&treat(o)}}

const S=[];const add=(a,b,f)=>S.push({a,b,f});
/* ---------- BUILD-UP ---------- */
add(13,g(-28),o=>{const{s,u,L,C,P,text,t}=o;Object.assign(L,{key:.05,env:.05,glow:.0,smoke:.5,rays:0,rimL:4,rimR:3,floorOn:false,embers:.6});
 hero(o,{c:{power:0,bolt:0,open:mix(.35,.8,out(u)),glow:3.5}});C.p=[0,9.6,mix(47,41,u)];C.l=[0,8.5,0];P.off=[0,0];P.zblur=.05+.25*Math.exp(-s*8);P.god=1.2;P.gc=[.5,.5];P.zoom=1+.06*Math.exp(-((t-g(-30))**2)*200);
 text.hit('AURA CHECK',1330,190,{a:s<.03?1:1,sc:mix(1.12,1,out(s*2.5)),max:900})});
add(g(-28),g(-24),rivalIntro('gpt','CHATGPT',9000,[.62,.85,.8],1));
add(g(-24),g(-20),rivalIntro('gemini','GEMINI',8700,[.4,.48,1],-1));
add(g(-20),g(-16),rivalIntro('grok','GROK',6900,[.75,.8,.9],1));
add(g(-16),g(-12),o=>{const{s,u,L,C,P,text}=o;Object.assign(L,cool,{glow:.8,rays:.6,embers:.3,key:2.2});line(o,'cool',[0,-.1]);C.p=[mix(-9,9,io(u)),5,mix(84,76,u)];C.l=[0,9,0];punch(o,.5);
 text.cap('they really thought',1390,104);text.cap('they had aura',1500,104,{a:cl((s-.35)*8)})});
add(g(-12),g(-7),o=>{const{s,u,L,C,P,text,k,t}=o;const w=io(u*1.4);const fl=(t>19.95&&t<20.05)||(t>20.18&&t<20.24)?.15:1;Object.assign(L,cool,{colA:[mix(.25,1,w),mix(.45,.2,w),mix(1,.03,w)],colB:[mix(.02,.12,w),mix(.035,.01,w),mix(.09,0,w)],glow:mix(.7,1.6,w)*fl,rays:w,key:mix(2.2,.7,w)*fl,rimLc:[1,.35,.1],rimRc:[1,.35,.1],rimL:mix(3,14,w),rimR:mix(3,14,w),embers:w,embCol:[1,.45,.12]});
 line(o,s<.33?'cool':'scared',[0,mix(0,.8,io(s*2))]);C.p=[0,4,84-u*14];C.l=[0,mix(10,13,u),0];const q=k*mix(.3,1,u);P.off=[Math.sin(t*90)*34*q,Math.cos(t*77)*46*q];P.zblur=.05*q;P.ca=.004+.02*q;
 // giant rises behind them
 hero(o,{pos:[0,mix(-46,20,io(u)),-130],sc:3,c:{power:.0,bolt:0,open:0,angry:0}});o.A.claude.mat.color.setRGB(.012,.006,.004);
 text.cap('december 21, 2026',1500,92,{a:cl(s*4)})});
add(g(-7),g(-2),o=>{const{s,u,L,C,P,k,t}=o;Object.assign(L,{key:.0,env:.06,rimL:11,rimR:11,rimRc:[1,.5,.2],glow:mix(.4,1.5,u),rays:1.3*u,burst:.55*io(u*1.3-.2),c:[.5,mix(.35,.62,io(u))],embers:1});
 hero(o,{c:{power:.35*u,bolt:0,open:0}});const e=io(u);C.p=[mix(6,0,e),mix(1,2.5,e),mix(20,60,e)];C.l=[0,mix(1,11,e),0];const q=k*.7+u*u*.45;P.off=[Math.sin(t*97)*26*q,Math.cos(t*83)*30*q];P.god=1.2;P.zblur=.06*u;P.glitch=u>.82?.5:0});
add(g(-2),23.46,o=>{const{t,s,L,C,P,rnd}=o;Object.assign(L,{key:.12,env:.08,rimL:5,rimR:5,floorOn:false,glow:.1,rays:0,embers:.8});const w=t-23.13;const op=w<0?0:out(w*7);
 hero(o,{c:{power:0,open:op,glow:7,angry:1}});C.p=[0,9.4,mix(44,39,out(w*4))];C.l=[0,10,0];P.black=w<0?1:0;P.god=2.2;P.zblur=.35*Math.exp(-Math.max(w,0)*9);P.ca=.05*Math.exp(-Math.max(w,0)*7);P.expo=1.2});
add(23.46,DROP,o=>{o.P.black=1;o.L.embers=0});
/* ---------- DROP ---------- */
add(g(0),g(3),o=>{const{s,u,L,C,P,k,say,text}=o;Object.assign(L,{glow:1.3,rays:1.4,burst:.9,und:10});hero(o,{c:{glow:5,power:1.15}});C.p=[mix(-8,6,u),2.2,mix(40,58,expo(u*1.2))];C.l=[0,12,0];C.roll=mix(-.16,.05,out(u));
 punch(o,1.6);flash(o,1,11);P.god=.5;text.hit('CLAUDE',360,400,{sc:1+.12*k,max:850});text.hit('OPUS 5.6',1560,230,{col:'#ff8a4c',sc:1+.12*k,max:760})});
add(g(3),g(5),o=>{const{s,u,L,C,P,say}=o;Object.assign(L,{glow:1,rays:.8,colA:[1,.2,.04]});hero(o,{rot:[0,mix(-1.15,-.6,out(u)),0],c:{glow:6}});C.p=[mix(3,-1,u),7,mix(46,37,out(u))];C.l=[-1,10,0];C.roll=.12;punch(o,1.2);P.inv=s<.1?1:0;P.bw=s<.1?1:0});
add(g(5),g(6),o=>{const{s,u,L,C,P}=o;L.floorOn=false;hero(o,{c:{glow:3.5}});C.p=[mix(-9,-6,u),9.5,25-u*5];C.l=[-4.6,10.2,3];C.roll=-.2;punch(o,1.3);P.red=.0;P.god=1.8});
add(g(6),g(8),o=>{const{s,u,L,C,P,use,text}=o;Object.assign(L,{glow:.55,rays:.2,burst:0,key:3});hero(o,{pos:[-1,0,-26],c:{power:.7,bolt:0,t:26,glow:4}});use('gpt',{mood:'scared',t:26,look:[-.4,1]},[5.6,0,12],[0,-.3,0],.36);C.p=[0,6,60-u*2.5];C.l=[0,6.5,0];freeze(o);flash(o,.8,14);text.cap('mogged.',1500,190,{a:s>.12?1:0})});
add(g(8),g(9.5),face('gpt',[.7,1,.9],'VS CHATGPT'));
add(g(9.5),g(11),o=>{const{s,u,L,C,P,use}=o;L.rimRc=[.7,1,.9];hero(o,{pos:[0,0,-14],c:{power:1}});use('gpt',{mood:'scared',look:[0,.9],shiver:.9},[0,0,14],[0,Math.PI*0,0],.8);C.p=[5,3,66-u*6];C.l=[0,10,0];C.roll=.1;punch(o,1.1);P.tone=1;P.inkA=[1,.42,.16];P.inkB=[.02,.01,.01]});
add(g(11),g(13),smash('gpt',[.3,.5,.4]));
add(g(13),g(14),face('gemini',[.45,.55,1],'VS GEMINI'));
add(g(14),g(16),smash('gemini',[-.6,.4,.5],o=>{if(o.s<.13){o.P.inv=1}}));
add(g(16),g(19),o=>{const n=(o.t-g(16))*3;(n<1.5?face('grok',[.8,.9,1],'VS GROK'):smash('grok',[.5,.3,.6]))({...o,s:n<1.5?o.s:o.s-.5,u:n<1.5?n/1.5:(n-1.5)/1.5});if(n>=1.5&&n<1.8)o.P.heat=1});
add(g(19),g(21),o=>{const{s,u,L,C,P,use}=o;L.glow=1.2;const v=s<.1?s*2.4:.24+(s-.1)*.5;['deepseek','meta','copilot'].forEach((n,i)=>use(n,{shatter:Math.max(0,v-i*.03),dir:[(i-1)*.9,.5,.4],force:1.3},[(i-1)*13,0,i==1?16:8]));hero(o,{pos:[0,0,-8],c:{glow:6}});C.p=[0,3,72-u*14];C.l=[0,11,0];punch(o,1.4);flash(o,.9,18);o.text.hit('NEXT.',1520,260,{sc:1+.2*o.k})});
add(g(21),g(22),o=>{const{s,u,L,C,P}=o;L.floorOn=false;hero(o,{c:{glow:4}});C.p=[8,9.5,26-u*5];C.l=[4.4,10.3,3];C.roll=.25;punch(o,1.4);P.edge=.95;P.inkA=[1,.45,.15]});
add(g(22),g(24),o=>{const{s,u,L,C,P,text}=o;Object.assign(L,{glow:1.0,rays:.8,burst:0,es:1.5,key:2});hero(o,{pos:[0,0,-46],sc:3.5,c:{power:.7,bolt:0,t:31.2,glow:3.5}});
 ['gpt','gemini','grok','deepseek','meta','copilot'].forEach((n,i)=>o.use(n,{mood:'scared',t:31.2+i*.2,look:[0,1.1]},[(i-2.5)*4.4,0,6+(i%2)*4],[0,0,0],.3));C.p=[0,3,70-u*3];C.l=[0,23,0];C.fov=52;freeze(o);flash(o,.8,14);text.cap('all beneath him.',330,150,{a:s>.12?1:0})});
/* ---------- the receipts ---------- */
const bar=(o,i,h,x,em)=>{const b=o.boxes[i];b.visible=h>.05;b.scale.set(13,Math.max(h,.1),11);b.position.set(x,h/2,0);b.material.emissive.setRGB(...em)};
add(g(24),g(30),o=>{const{s,L,C,P,use,text,t,k}=o;const r=n=>out((t-g(n))*4.5);const h1=22*r(24),h2=27*r(25.5),h3=46*r(27);Object.assign(L,{glow:.9,rays:.5,burst:t>g(27)?.7:0,c:[.5,.62],key:1.5});
 bar(o,0,h1,-15.5,[.03,.05,.2]);bar(o,1,h2,15.5,[.06,.1,.09]);bar(o,2,h3,0,[.42,.1,.02]);
 use('gemini',{mood:t>g(27)?'scared':'cool',look:t>g(27)?[.5,1]:[0,0]},[-15.5,h1,0],null,.62);if(t>g(25.5))use('gpt',{mood:t>g(27)?'scared':'cool',look:t>g(27)?[-.5,1]:[0,0]},[15.5,h2,0],null,.62);
 if(t>g(27)){const y=Math.max(h3,h3+26*(1-io((t-g(27))*3.2)));hero(o,{pos:[0,y,0],sc:.78,c:{glow:5}})}
 const z=io((t-g(27))*2.4);C.p=[mix(-10,4,s/2),mix(20,26,z),mix(108,112,z)];C.l=[0,mix(26,34,z),0];C.fov=42;punch(o,.9);
 // project labels
 const lab=(n,sc,x,col,nm)=>{if(t<g(n))return;const a=cl((t-g(n))*8);text.hit(sc,x===540?1150:1270,x===540?230:150,{x,col,a,skew:-.06});text.cap(nm,x===540?1300:1375,x===540?66:52,{x,a})};
 lab(24,'59',190,'#9db4ff','Gemini 4 Neon');lab(25.5,'61',890,'#d8f5ec','GPT-6.3 Astra');lab(27,'65',540,'#ff8a4c','Claude Opus 5.6');
 text.cap('Artificial Analysis Intelligence Index v5.1',1500,54,{a:.9})});
add(g(30),g(32),o=>{const{s,u,L,C,P,use,text}=o;Object.assign(L,{key:2.6,env:.12,rimL:1,rimR:1,glow:.0,rays:0,smoke:.35,embers:0});use('gpt',{mood:s<.3?'cool':'scared',look:s<.3?[0,0]:[.75*Math.sign(Math.sin(s*20)),.2]},[0,0,12],null,.55);
 const e=out((s-.28)*7);use('claude',{power:0,open:e,glow:e*5,breathe:0},[0,3,-26],null,2.1);o.A.claude.mat.color.setRGB(.004,.002,.001);o.A.claude.mat.envMapIntensity=.0;C.p=[0,8,66-u*3];C.l=[0,11.5,0];P.grain=.12;P.god=.8;text.cap('bro thought he was him',1480,112)});
/* ---------- walk ---------- */
add(g(32),g(35),o=>{const{s,u,L,C,P,use,text,t}=o;Object.assign(L,{glow:1.5,rays:1.5,und:12,burst:.6});const v=s<.15?s*2.2:.33+(s-.15)*.7;[['c4',-34,-34],['c5',34,-34],['c2',-19,-16],['c3',19,-16]].forEach(([n,x,z],i)=>use(n,{power:.55,glow:4,walk:v*1.2+i*.2,seed:i*7},[x,0,z+v*14]));hero(o,{pos:[0,0,v*16],c:{walk:v*1.2,glow:6}});C.p=[mix(-5,4,u),2,72];C.l=[0,11,0];C.roll=-.06;punch(o,1.5);flash(o,1,12);text.hit('HIM',330,430,{sc:1+.2*o.k})});
add(g(35),g(37),o=>{const{s,u,L,C,P}=o;L.colA=[.2,.45,1];L.colB=[.01,.03,.12];L.glow=1.2;L.rays=1;L.rimLc=[.2,.5,1];L.embCol=[.3,.6,1];hero(o,{rot:[0,mix(.9,.35,out(u)),0],c:{auraCol:[.25,.6,1],auraCol2:[.03,.12,.9],eyeCol:[.5,.8,1],glow:6}});C.p=[-4,4,mix(54,40,out(u))];C.l=[1,10,0];C.roll=-.14;punch(o,1.3);if(s<.1)P.inv=1});
add(g(37),g(38),o=>{const{s,u,L,C,P}=o;hero(o,{c:{glow:7}});C.p=[0,3,58-u*8];C.l=[0,11,0];punch(o,1.5);P.zblur*=.4;P.red=.9});
add(g(38),g(40),o=>{const{s,u,L,C,P,text}=o;Object.assign(L,{key:0,env:0,rimL:.5,rimR:.5,glow:0,rays:0,smoke:.2,embers:.25,floorOn:false});const bl=s>.24&&s<.36?.05:.75;hero(o,{c:{power:0,bolt:0,open:bl,glow:5}});C.p=[0,9.5,43-u*2];C.l=[0,10,0];P.god=1.4;text.cap('aura: calculating'+'.'.repeat(1+Math.floor(s*6)%3),1330,96)});
/* ---------- montage ---------- */
const count=o=>{const q=(o.t-g(40))*3/8;const n=Math.pow(10,mix(4,12,cl(q)))*(.9+.1*o.rnd(Math.floor(o.t*60)));o.text.cap('aura',1365,72);o.text.hit('+'+fmt(n),1505,150,{max:880,sc:1+.08*o.k,col:'#fff'})};
const M=[[40,o=>{o.C.p=[0,2,62-o.u*8];o.C.l=[0,12,0];o.L.burst=1;o.L.glow=1.4;flash(o,1,13)}],
[41,o=>{o.C.p=[-12,16,46];o.C.l=[-1,10,0];o.C.roll=.25;o.P.edge=1;o.P.inkA=[1,.5,.2]}],
[41.5,o=>{o.C.p=[18,2,48-o.u*6];o.C.l=[0,11,0];o.C.roll=-.2;o.P.tone=1;o.P.inkA=[1,1,1];o.P.inkB=[.75,.13,.02]}],
[42.25,o=>{o.C.p=[-8,9.5,24];o.C.l=[-4.6,10.3,3];o.L.floorOn=false}],
[43,o=>{o.C.p=[0,1,52+o.u*10];o.C.l=[0,12,0];o.P.heat=1}],
[44,o=>{o.C.p=[-24,6,48];o.C.l=[0,10,0];o.C.roll=.15;o.P.inv=1;o.P.bw=1}],
[45,o=>{o.C.p=[0,3,58-o.u*7];o.C.l=[0,11,0];o.P.mirror=1;o.L.colA=[1,.1,.02];o.P.glitch=.5}],
[46,o=>{o.C.p=[14,3,48-o.u*6];o.C.l=[0,11,0];o.C.roll=-.18;o.P.tone=1;o.P.inkA=[1,.55,.25];o.P.inkB=[.05,.0,.02]}],
[47,o=>{o.C.p=[0,10,46-o.u*24];o.C.l=[0,10.5,0];o.P.zblur+=.3*o.u;o.P.glitch=o.u;o.P.flash=Math.pow(o.u,5)}]];
M.forEach(([b,f],i)=>add(g(b),g(M[i+1]?.[0]??48),o=>{Object.assign(o.L,{glow:1.1,rays:1});hero(o,{c:{glow:6,seed:i*3,power:1.15}});f(o);punch(o,1.3);if(![40,43,45,46].includes(b))o.P.zoom*=1+.12*Math.exp(-o.s*14);count(o)}));
/* ---------- throne ---------- */
const pile=(o,t)=>{[['gpt',-9,2.5,8,1.2,.5],['gemini',9.5,2,9,-1.3,-.4],['grok',0,.5,14,1.55,.1],['deepseek',-17,2,0,1.4,.8],['meta',17,2,0,-1.45,-.7],['copilot',0,3,-9,1.2,0]].forEach(([n,x,y,z,rz,ry])=>o.use(n,{mood:'dead',t:0},[x+Math.sign(rz)*6*.8,y+2,z],[-.25,ry,rz],.8));
 const b=o.boxes[2];b.visible=true;b.scale.set(20,11,13);b.position.set(0,5.5,-3);b.material.emissive.setRGB(.03,.008,.002)};
add(g(48),g(54),o=>{const{s,u,L,C,P,text,k}=o;Object.assign(L,{glow:1.5,rays:1.6,burst:1,und:10,c:[.5,.6],key:1.8});pile(o);hero(o,{pos:[0,11,-3],c:{glow:5}});const a=mix(-.75,.55,expo(u*1.1)*.75+u*.25);const d=mix(70,86,out(u));C.p=[Math.sin(a)*d,mix(3,7,u),Math.cos(a)*d];C.l=[0,16,0];punch(o,1.4);flash(o,1,11);P.god=.5;
 text.hit('THE NEW KING',1520,220,{max:900,sc:1+.1*k})});
add(g(54),g(56),o=>{const{s,u,L,C,P,text}=o;Object.assign(L,{glow:.8,rays:.6,burst:.5,c:[.5,.6],key:3});pile(o);hero(o,{pos:[0,11,-3],c:{glow:5,t:41.7,power:.6,bolt:0}});C.p=[7,3,70-u*3];C.l=[0,17,0];freeze(o);flash(o,.8,14);if(s>.1)text.hit('MOGGED',1500,340,{max:940,skew:-.12})});
add(g(56),g(62),o=>{const{s,t,u,L,C,P,text,k}=o;Object.assign(L,{glow:1.4,rays:1.5,burst:1,und:10});hero(o,{c:{glow:5,power:1.2}});const n=(t-g(56))*3;const seg=n<1.5?0:n<3?1:n<5?2:3;C.p=[[-14,2,54],[15,5,50],[0,1.5,66],[0,9,46]][seg].map((v,i)=>i==2?v-((n*.9)%3):v);C.l=[0,[12,10,13,10.5][seg],0];C.roll=[-.15,.18,0,0][seg];punch(o,1.35);if(seg==1){P.edge=.9;P.inkA=[1,.45,.15]}if(seg==0)flash(o,.9,13);if(seg==2)P.god=.6;
 text.hit('CLAUDE',350,380,{max:850,sc:1+.1*k});text.hit('OPUS 5.6',1560,220,{col:'#ff8a4c',max:740,sc:1+.1*k})});
add(g(62),g(64),o=>{const{s,u,L,C,P,text}=o;Object.assign(L,{glow:.35,rays:.1,key:.6,rimL:9,rimR:9});hero(o,{rot:[0,Math.PI,0],c:{power:.0,bolt:0}});C.p=[0,4,58+u*5];C.l=[0,11,0];freeze(o);P.bw=.85;text.cap('who’s next?',1545,150,{a:cl((s-.1)*8)})});
add(g(64),END+.1,o=>{const{s,u,L,C,P}=o;Object.assign(L,{key:.05,env:.05,glow:0,rays:0,smoke:.5,floorOn:false,embers:.6,rimL:4,rimR:3});hero(o,{c:{power:0,bolt:0,open:s<.12?.8:mix(.8,.35,out((s-.12)*4)),glow:4}});C.p=[0,9.6,mix(41,47,u)];C.l=[0,10,0];punch(o,1);P.god=1.2;P.black=io((s-.45)*6)});
export const shots=S;
