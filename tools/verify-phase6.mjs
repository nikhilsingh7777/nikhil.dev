import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
const require=createRequire(import.meta.url);
const kb=require('../dist/portfolio-knowledge.js');
assert.match(kb.answer('AI projects'),/RAG pipeline/);
assert.match(kb.answer('Tell me about Nikhil’s work experience'),/25\+ REST APIs/);
assert.match(kb.answer('When does Nikhil graduate?'),/2027/);
assert.match(kb.answer('Where are whales migrating today?'),/don’t have a reliable answer/);
assert.match(kb.followUp('Tell me more','Agentic AI'),/Agentic AI/);
const g=JSON.parse(fs.readFileSync('dist/assets/typing/typing-geometry.json','utf8'));
assert.equal(g.length,13);
const ctx={window:{}};vm.createContext(ctx);
vm.runInContext(fs.readFileSync('dist/laptop-player.js','utf8'),ctx);
const dataCtx={window:{}};vm.createContext(dataCtx);vm.runInContext(fs.readFileSync('dist/laptop-data.js','utf8'),dataCtx);
const base=dataCtx.window.LAPTOP_FRAMES.at(-1);
for(let i=0;i<4;i++)for(let k=0;k<2;k++)assert.ok(Math.abs(g[0].corners[i][k]-base.corners[i][k])<.000004,'typing starts from identical projection');
function project(m,x,y){const w=m[3]*x+m[7]*y+m[15];return [(m[0]*x+m[4]*y+m[12])/w,(m[1]*x+m[5]*y+m[13])/w]}
let maxError=0;
for(const [i,f] of g.entries()){
 assert.equal(Object.keys(f.keys).length,78);
 for(const key of ['KeyA','KeyZ','Digit0','Backspace','ShiftLeft','ShiftRight','MetaLeft','MetaRight','ArrowDown','ArrowUp','Space','Enter'])assert.ok(f.keys[key],key);
 for(const v of [...f.corners,...Object.values(f.keys).flat()])assert.ok(v.every(x=>x>=0&&x<=1),'bounded physical geometry');
 for(const [w,h] of [[1024,648],[832,526],[1250,791],[480,304]]){
  const m=ctx.window.LaptopPlayer.quadTransform(f.corners,w,h);
  for(const [j,p] of [[0,[0,0]],[1,[1000,0]],[2,[1000,625]],[3,[0,625]]]){
   const xy=project(m,...p),c=f.corners[j];maxError=Math.max(maxError,Math.hypot(xy[0]-c[0]*w,xy[1]-c[1]*h))
  }
 }
 if(i){const path='dist/assets/typing/typing-'+String(i).padStart(2,'0')+'.webp';const b=fs.readFileSync(path);assert.equal(b.toString('ascii',8,12),'WEBP')}
}
assert.ok(maxError<1e-6);
const html=fs.readFileSync('dist/index.html','utf8'),js=fs.readFileSync('dist/main.js','utf8'),server=fs.readFileSync('server.mjs','utf8');
assert.doesNotMatch(html,/Where software meets real-world constraints/);
assert.match(html,/id="ai-terminal"/);assert.match(html,/id="keyboard-fx"/);assert.match(html,/terminal-popout/);
assert.match(js,/Phase6\?\.prepare\(sequenceWidth\)/);assert.match(js,/activeTypingGeometry=typingPose\?\.geometry/);
assert.match(server,/const MODEL='openrouter\/free'/);
assert.doesNotMatch(fs.readFileSync('dist/phase6.js','utf8'),/OPENROUTER_API_KEY|Authorization/);
const node=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'4197',HOST:'127.0.0.1',OPENROUTER_API_KEY:''},stdio:['ignore','pipe','pipe']});
try{
 await new Promise((resolve,reject)=>{node.once('error',reject);node.stdout.once('data',resolve);node.once('exit',code=>reject(Error('Server exited '+code)))});
 const url='http://127.0.0.1:4197';
 const status=await (await fetch(url+'/api/status')).json();assert.equal(status.mode,'local');
 const reply=await (await fetch(url+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:'What AI projects has Nikhil built?'})})).json();
 assert.equal(reply.mode,'local');assert.match(reply.answer,/RAG pipeline/);
 const bad=await fetch(url+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"question":""}'});assert.equal(bad.status,400);
 const secret=await fetch(url+'/.env');assert.equal(secret.status,404);
 assert.equal((await fetch(url+'/')).status,200);
}finally{node.kill()}
console.log('PASS: 13 synchronized camera poses, 78 physical key mappings per pose, '+maxError.toExponential(2)+' px projection error, grounded portfolio retrieval and secret-free local API.');
