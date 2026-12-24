// node src/render.mjs out.mp4 [workers]   |   node src/render.mjs --stills 13.1,24 dir
import http from 'http';import fs from 'fs';import path from 'path';import {spawn} from 'child_process';import {createRequire} from 'module';
const {chromium}=createRequire(import.meta.url)('playwright');const root=path.resolve(import.meta.dirname,'..');
const mime={'.js':'text/javascript','.html':'text/html','.svg':'image/svg+xml','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(root)||!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(0);
const url=()=>`http://localhost:${srv.address().port}/src/index.html`;
const open=async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage();p.on('console',m=>{if(m.type()==='error'||/THREE/.test(m.text()))console.log(m.text().slice(0,1500))});p.on('pageerror',e=>console.log('ERR',e.message));await p.goto(url());await p.waitForFunction('window.ready',null,{timeout:60000});return[b,p]};
const buf=s=>Buffer.from(s.slice(23),'base64');const FPS=60,START=13,N=Math.round((45.66-START)*FPS);
if(process.argv[2]==='--stills'){const ts=process.argv[3].split(',').map(Number),d=process.argv[4];fs.mkdirSync(d,{recursive:true});const w=3;await Promise.all([...Array(w)].map(async(_,j)=>{const[b,p]=await open();for(let i=j;i<ts.length;i+=w){const x=await p.evaluate(i=>window.frame(i,.85),Math.round((ts[i]-START)*FPS));fs.writeFileSync(`${d}/${String(i).padStart(3,'0')}.jpg`,buf(x))}await b.close()}))}
else{const out=process.argv[2],w=+(process.argv[3]||4),dir=path.join(root,'out/frames');fs.mkdirSync(dir,{recursive:true});let next=0,done=0;const t0=Date.now();
 await Promise.all([...Array(w)].map(async()=>{const[b,p]=await open();while(next<N){const i=next++;fs.writeFileSync(`${dir}/${String(i).padStart(5,'0')}.jpg`,buf(await p.evaluate(i=>window.frame(i),i)));if(++done%200===0)console.log(done,'/',N,((Date.now()-t0)/1000|0)+'s')}await b.close()}));console.log('frames done',N)}
srv.close();process.exit(0);
