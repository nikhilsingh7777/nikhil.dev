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
assert.match(phase,/minimized=false;writeIntro\(\)/);
assert.doesNotMatch(phase,/writeIntro\(\);readStatus\(\)/,'the welcome must not start on page load');
assert.match(phase,/isPresent!==present/);
assert.match(css,/is-camera-moving .desktop-bar/);
assert.match(fs.readFileSync('dist/frame-worker.js','utf8'),/\[bitmap\]/);
console.log('PASS: transferable worker frame decoding, partial-worker recovery, pose-based terminal hysteresis, pose-triggered welcome, delayed wallpaper playback and on-demand typing assets.');

// Exercise the real terminal controller with a deterministic clock and a
// minimal DOM. The decorative welcome is independent of the laptop renderer.
function terminalHarness({reducedMotion=false}={}){
 const elements=new Map(),timers=new Map(),reduced={matches:reducedMotion};
 let clock=0,timerId=0;
 const welcome="Hi, I’m Nikhil! This is my interactive portfolio. Ask about the software I’ve shipped, my AI projects, or what I’m exploring in agentic AI.";
 function element(){
   const classes=new Set(),events=new Map();
   return {textContent:'',hidden:false,disabled:false,value:'',dataset:{},open:false,
     classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)},
     addEventListener:(name,fn)=>events.set(name,fn),emit:(name,event={})=>events.get(name)?.(event),
     getContext:()=>({clearRect(){}}),style:{setProperty(){}},blur(){},querySelectorAll:()=>[],
     append(){},setAttribute(){},childElementCount:0,scrollHeight:0,scrollTop:0,clientHeight:0};
 }
 function el(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)}
 el('ai-terminal').hidden=true;el('terminal-intro').textContent=welcome;
 const doc={getElementById:el,querySelector:()=>element(),body:element(),hidden:false,
   addEventListener(){},createElement:element};
 const context={window:{addEventListener(){}},document:doc,matchMedia:()=>reduced,innerWidth:1440,AbortSignal,
   fetch:url=>url==='/api/status'?Promise.resolve({ok:true,json:async()=>({mode:'local'})}):new Promise(()=>{}),
   setTimeout:(fn,ms)=>{const id=++timerId;timers.set(id,{fn,at:clock+ms});return id},
   clearTimeout:id=>timers.delete(id)};
 vm.createContext(context);vm.runInContext(phase,context);
 function tick(ms){
   const end=clock+ms;
   for(;;){let next=[...timers.entries()].sort((a,b)=>a[1].at-b[1].at)[0];
     if(!next||next[1].at>end)break;
     clock=next[1].at;timers.delete(next[0]);next[1].fn()}
   clock=end;
 }
 const controller=context.window.Phase6;
 return {welcome,el,doc,reduced,timers,tick,controller,
   open:()=>controller.advance(clock,false,true,true),
   leave:()=>controller.advance(clock,false,false,false)};
}
{
 const h=terminalHarness(),intro=h.el('terminal-intro');
 h.tick(2000);assert.equal(h.timers.size,0,'no welcome work while the laptop is closed');
 assert.equal(h.el('ai-terminal').hidden,true);
 h.open();assert.equal(h.el('ai-terminal').hidden,false);assert.equal(h.controller.isOpen,true);
 assert.ok(intro.textContent.length>0&&intro.textContent.length<h.welcome.length,'first visible pose reveals partial text immediately');
 assert.ok(intro.classList.contains('is-writing'));
 assert.equal(h.el('terminal-input').disabled,false,'input remains available during the greeting');
 const first=intro.textContent.length;h.tick(220);
 assert.ok(intro.textContent.length>first&&intro.textContent.length<h.welcome.length,'text advances progressively');
 h.tick(900);assert.equal(intro.textContent,h.welcome);assert.equal(h.timers.size,0);assert.ok(!intro.classList.contains('is-writing'));
 h.leave();h.open();assert.equal(intro.textContent,h.welcome,'no welcome restart on return from another section');assert.equal(h.timers.size,0);
 h.el('terminal-close').emit('click');h.el('terminal-dock').emit('click');
 assert.equal(intro.textContent,h.welcome,'manual close/reopen preserves the welcome');assert.equal(h.timers.size,0);
}
{
 const h=terminalHarness();h.open();h.el('terminal-input').value='AI projects';
 h.el('terminal-form').emit('submit',{preventDefault(){}});
 assert.equal(h.el('terminal-intro').textContent,h.welcome,'submitting early completes the greeting before the answer');
 assert.equal(h.timers.size,0,'no stray greeting timers after submitting');
}
{
 const h=terminalHarness();h.open();h.el('terminal-reset').emit('click');
 assert.equal(h.el('terminal-intro').textContent,h.welcome);assert.equal(h.timers.size,0,'clear cancels the greeting cleanly');
}
{
 const h=terminalHarness();h.open();h.leave();h.tick(22);h.open();
 assert.equal(h.el('terminal-intro').textContent,h.welcome);assert.equal(h.timers.size,0,'leaving mid-greeting finishes without replay');
}
{
 const h=terminalHarness({reducedMotion:true});h.open();
 assert.equal(h.el('terminal-intro').textContent,h.welcome);assert.equal(h.timers.size,0,'reduced motion receives the full greeting instantly');
}
console.log('PASS: first-open progressive greeting, immediate input, one-time reveal, early submit, clear and reduced-motion behavior.');
