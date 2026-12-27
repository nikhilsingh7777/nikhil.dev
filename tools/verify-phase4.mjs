import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const ctx={window:{},AbortController,setTimeout,clearTimeout,fetch:null,createImageBitmap:null};vm.createContext(ctx);
vm.runInContext(fs.readFileSync('dist/laptop-data.js','utf8'),ctx);
vm.runInContext(fs.readFileSync('dist/laptop-player.js','utf8'),ctx);
const {quadTransform,decodeFrameSequence}=ctx.window.LaptopPlayer;
const frames=ctx.window.LAPTOP_FRAMES;
let checked=0,maxError=0;
for(const width of [360,832,1280]){
 const height=width*810/1280;
 for(const f of frames){
  if(f.visibility<=.035)continue;
  const m=quadTransform(f.corners,width,height);
  assert.ok(m?.every(Number.isFinite),f.i);
  for(const [i,[u,v]] of [[0,0],[1000,0],[1000,625],[0,625]].entries()){
   const scale=m[3]*u+m[7]*v+m[15],x=(m[0]*u+m[4]*v+m[12])/scale,y=(m[1]*u+m[5]*v+m[13])/scale;
   const err=Math.hypot(x-f.corners[i][0]*width,y-f.corners[i][1]*height);maxError=Math.max(maxError,err);assert.ok(err<.01);
  }
  checked++;
 }
}
let active=0,peak=0,decoded=0,progress=0;
ctx.fetch=async url=>{active++;peak=Math.max(peak,active);await new Promise(resolve=>setTimeout(resolve,1));return {ok:true,blob:async()=>({url})}};
ctx.createImageBitmap=async blob=>{await new Promise(resolve=>setTimeout(resolve,1));active--;decoded++;return {url:blob.url}};
const result=await decodeFrameSequence(45,i=>'frame-'+i,{width:832,concurrency:4,onProgress(d,t,r){assert.equal(d,++progress);assert.equal(r,d);assert.equal(t,45)}});
assert.equal(result.ready,45);assert.equal(decoded,45);assert.equal(peak,4);assert.equal(result.frames[44].url,'frame-44');
const html=fs.readFileSync('dist/index.html','utf8'),js=fs.readFileSync('dist/main.js','utf8'),css=fs.readFileSync('dist/phase4.css','utf8');
assert.ok(html.includes('id="laptop-canvas"')&&html.includes('id="sequence-loader"')&&html.includes('preload="none"'));
assert.ok(js.includes('modelCtx.drawImage(frameImages[chosen]')&&js.includes('projectScreen(chosen)')&&!js.includes('laptop.src='));
assert.ok(css.includes('transition:none!important')&&css.includes('experience-rail')&&css.includes('chapter-entry'));
const icons=new Set([...html.matchAll(/assets\/tech\/([^"]+\.png)/g)].map(m=>m[1]));
assert.ok(icons.size>=26);
for(const icon of icons){const b=fs.readFileSync('dist/assets/tech/'+icon);assert.equal(b.toString('hex',0,8),'89504e470d0a1a0a')}
for(const phrase of ['25+ REST APIs','40%','Stripe and Razorpay','30+ Xcode','under 2 minutes','Amazon Polly','Amazon Cognito','2 applications'])assert.ok(html.includes(phrase),phrase);
assert.equal((html.match(/class="exp-chapter"/g)||[]).length,2);
console.log('PASS: '+checked+' four-corner projections (max residual '+maxError.toExponential(2)+' px), 45 decoded frames with bounded concurrency, '+icons.size+' local PNG technology marks, résumé detail, compact layout and experience chapters.');
