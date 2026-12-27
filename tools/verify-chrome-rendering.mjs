import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const scope={window:{},AbortController,Date,setTimeout,clearTimeout,fetch:async url=>({ok:true,blob:async()=>({url})}),createImageBitmap:async b=>b};
vm.createContext(scope);
vm.runInContext(fs.readFileSync('dist/laptop-player.js','utf8'),scope);
const {decodeOpeningSequence,terminalPresence}=scope.window.LaptopPlayer;
assert.equal(terminalPresence(31,false,true),false);
assert.equal(terminalPresence(32,false,true),true);
assert.equal(terminalPresence(30,true,true),true,'small reverse scroll does not close terminal');
assert.equal(terminalPresence(27,true,true),false,'lid genuinely closing');
assert.equal(terminalPresence(44,true,true),true,'keep visible through hero exit');
assert.equal(terminalPresence(44,true,false),false,'only leave when hero no longer visible');
let terminated=0,seen=[];
scope.Worker=class {
 postMessage(data){
  assert.equal(data.urls[0],'frame-0');assert.equal(data.concurrency,2);
  for(const i of data.order){this.onmessage({data:{type:'frame',index:i,bitmap:{url:data.urls[i]}}});this.onmessage({data:{type:'progress',settled:i+1}})}
  this.onmessage({data:{type:'done'}});
 }
 terminate(){terminated++}
};
const result=await decodeOpeningSequence(5,i=>'frame-'+i,{order:[0,4,2,1,3],width:640,concurrency:2,onFrame(i){seen.push(i)}});
assert.equal(result.ready,5);assert.deepEqual(seen,[0,4,2,1,3]);assert.equal(terminated,1);
scope.Worker=class{postMessage(){this.onmessage({data:{type:'frame',index:0,bitmap:{url:'worker-0'}}});this.onerror()}terminate(){terminated++}};
const recovered=await decodeOpeningSequence(5,i=>'frame-'+i,{order:[0,4,2,1,3],width:640,concurrency:2});
assert.equal(recovered.ready,5);assert.equal(recovered.frames[0].url,'worker-0');assert.equal(recovered.frames[4].url,'frame-4');assert.equal(terminated,2);
const main=fs.readFileSync('dist/main.js','utf8'),phase=fs.readFileSync('dist/phase6.js','utf8'),css=fs.readFileSync('dist/performance.css','utf8');
assert.match(main,/terminalPresence\(currentFrame,terminalPresent,!offscreen&&sequenceReady/);
assert.match(main,/anchors\.every/);
assert.doesNotMatch(main,/heroTravel\+100/);
assert.match(main,/videoWarmTimer=setTimeout/);
assert.match(main,/setPrepareOnDemand/);
assert.match(phase,/writeIntro\(\);readStatus\(\)/);
assert.match(phase,/isPresent!==present/);
assert.match(css,/is-camera-moving .desktop-bar/);
assert.match(fs.readFileSync('dist/frame-worker.js','utf8'),/\[bitmap\]/);
console.log('PASS: transferable worker frame decoding, partial-worker recovery, pose-based terminal hysteresis, prefilled welcome, delayed wallpaper playback and on-demand typing assets.');
