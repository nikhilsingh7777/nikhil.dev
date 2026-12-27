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
assert.match(main,/typingAllowed=terminalPresent&&y<=heroTravel/);
assert.match(main,/setTypingViewRequest\(requestTypingView\)/);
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
 const winEvents=new Map();
 const context={performance:{now:()=>clock},window:{addEventListener:(name,fn)=>winEvents.set(name,fn),TYPING_FRAMES:Array.from({length:13},()=>({keys:{}}))},
   LaptopPlayer:{decodeOpeningSequence:async n=>({ready:n,frames:Array.from({length:n},()=>({}))})},
   document:doc,matchMedia:()=>reduced,innerWidth:1440,AbortSignal,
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
 const input=el('terminal-input');
 input.focus=()=>{doc.activeElement=input;input.emit('focus')};
 input.blur=()=>{doc.activeElement=null;input.emit('blur')};
 return {welcome,el,doc,reduced,timers,tick,controller,winEvents,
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

// An early terminal focus asks the main player to finish opening, even
// though the keyboard camera cannot yet be projected onto the opening pose.
{
 const h=terminalHarness();const ctl=h.controller,device=h.el('device-render');
 let requests=0,prepares=0;
 ctl.setTypingViewRequest(()=>{requests++;return true});
 ctl.setPrepareOnDemand(()=>prepares++);
 h.open();h.el('terminal-input').focus();
 await ctl.prepare(960);assert.equal(ctl.ready,true);
 assert.equal(requests,1,'early input requests the remaining opening sequence');
 assert.equal(prepares,1,'early input requests existing typing assets');
 assert.equal(ctl.getPose(),null,'never project a typing frame over a partly open lid');
 h.el('terminal-input').emit('input');
 assert.equal(requests,1,'typing does not repeatedly start scroll animations');
 ctl.advance(100,true,false,true,true);
 assert.equal(ctl.getPose().index,12,'focus automatically activates the keyboard when the existing opening finishes');
 assert.equal(device.dataset.typingPose,'12');
 // The terminal is still present while About enters the viewport. Reset
 // the keyboard and focus at this boundary, not at terminal disappearance.
 ctl.advance(110,true,true,true,false);
 assert.equal(h.doc.activeElement,null,'leaving the sticky hero releases input focus');
 assert.equal(ctl.isOpen,true);
 assert.equal(h.el('ai-terminal').hidden,false,'terminal remains visible during exit');
 for(let i=1;i<=12;i++)ctl.advance(110+i*50,true,true,true,false);
 assert.equal(ctl.getPose(),null);assert.equal(device.dataset.typingPose,'0');
 ctl.advance(750,true,false,true,true);
 assert.equal(ctl.getPose(),null,'returning does not accidentally reactivate stale typing focus');
 h.el('terminal-input').focus();ctl.advance(800,true,false,true,true);
 assert.equal(ctl.getPose().index,12,'explicitly focusing again works normally');
 h.el('terminal-input').blur();ctl.advance(850,true,false,true,true);
 assert.equal(ctl.getPose(),null,'existing blur behavior remains unchanged');
 // Screenshot regression: the laptop is fully open but the sticky hero
 // already released. A new focus must not be rejected by the old gate.
 ctl.advance(900,true,false,true,false);
 h.tick(900);
 h.el('terminal-input').focus();
 assert.equal(h.doc.activeElement,h.el('terminal-input'));
 ctl.advance(910,true,true,true,false);
 assert.equal(h.doc.activeElement,h.el('terminal-input'),'retain focus during return scroll');
 ctl.advance(1000,true,false,true,true);
 assert.equal(ctl.getPose().index,12,'new focus after sticky release activates typing');
 ctl.advance(1010,true,false,true,false);
 assert.equal(ctl.getPose(),null,'intentional release still resets keyboard');
 // Focus may also start with typing assets still streaming. A pointer and
 // subsequent keystroke should request once and hold through the return.
 h.tick(200);h.el('terminal-input').emit('pointerdown',{button:0});
 assert.equal(h.doc.activeElement,h.el('terminal-input'));
 h.el('terminal-input').emit('input');
 ctl.advance(1120,true,false,true,false);
 assert.equal(h.doc.activeElement,h.el('terminal-input'));
 h.winEvents.get('wheel')();ctl.advance(1130,true,false,true,false);
 assert.equal(h.doc.activeElement,null,'wheel cancels an explicit return and restores normal mode');
}
console.log('PASS: early focus hands off to existing opening, keyboard pose resets on hero exit without hiding terminal, and refocus works.');
