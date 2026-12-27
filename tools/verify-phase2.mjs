import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

class El {
 constructor(id=''){this.id=id;this.style={vars:{},setProperty(k,v){this.vars[k]=v}};this.attrs={};this.events={};this.dataset={};this.value='480';this.hidden=['weather-panel','desktop-panel'].includes(id);this.clientWidth=800;this.clientHeight=600;this.offsetHeight=1800;this.scrollHeight=6000;this.drawCount=0;this.paused=true;const c=new Set();this.classList={add:x=>c.add(x),remove:x=>c.delete(x),contains:x=>c.has(x),toggle:(x,v)=>{let n=v===undefined?!c.has(x):v;n?c.add(x):c.delete(x);return n}}}
 setAttribute(k,v){this.attrs[k]=v}
 addEventListener(k,v){(this.events[k]||=[]).push(v)}
 querySelector(){return new El()}
 querySelectorAll(){return []}
 getBoundingClientRect(){return {width:940,height:940*810/1280,left:0,top:0}}
 getContext(){const owner=this;return {setTransform(){},clearRect(){},drawImage(){owner.drawCount++},beginPath(){},moveTo(){},lineTo(){},stroke(){},ellipse(){},fill(){},createRadialGradient(){return {addColorStop(){}}},createLinearGradient(){return {addColorStop(){}}}}}
 play(){this.paused=false;return Promise.resolve()}
 pause(){this.paused=true}
 scrollIntoView(){}
}
const els=new Map(),get=id=>{if(!els.has(id))els.set(id,new El(id));return els.get(id)};
const weatherButtons=['clear','clouds','rain'].map(x=>{let e=new El(x);e.dataset.weather=x;return e});
const timeDisplays=[new El(),new El(),new El()];const sceneDisplays=[new El(),new El()];const sliders=[get('time-slider'),get('desktop-time')];const symbols=[new El(),new El()];
const document={
 documentElement:get('root'),body:get('body'),
 querySelector:s=>get(s),getElementById:get,createElement:s=>new El(s),
 querySelectorAll:s=>s==='button[data-weather]'?weatherButtons:s==='.time-display'?timeDisplays:s==='.scene-time-display'?sceneDisplays:s==='.weather-symbol'?symbols:s==='#time-slider,#desktop-time'?sliders:[],
 addEventListener(){}
};
const pending=[],scrollRequests=[];const ctx={document,console,scrollY:0,innerHeight:900,devicePixelRatio:1,performance:{now:()=>100},matchMedia:()=>({matches:false,addEventListener(){}}),
 innerWidth:1440,AbortController,fetch:async()=>({ok:true,blob:async()=>({})}),createImageBitmap:async()=>({}),clearTimeout(){},requestAnimationFrame:f=>{pending.push(f);return pending.length},setTimeout:()=>0,setInterval:()=>0,scrollTo(request){scrollRequests.push(request)},IntersectionObserver:class{observe(){}unobserve(){}},
 Image:class{constructor(){this.complete=true;this.naturalWidth=1020}},addEventListener(){},navigator:{},Math,Date,Intl};
ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(fs.readFileSync('dist/laptop-data.js','utf8'),ctx);
vm.runInContext(fs.readFileSync('dist/laptop-player.js','utf8'),ctx);
vm.runInContext(fs.readFileSync('dist/main.js','utf8'),ctx);
await vm.runInContext('sequencePromise',ctx);
vm.runInContext('measureLayout()',ctx);
assert.equal(timeDisplays[0].textContent,vm.runInContext('timeText(localMinute())',ctx));
assert.equal(vm.runInContext('sceneState.live',ctx),false);
assert.equal(sceneDisplays[0].textContent,'8:00 AM');
assert.equal(get('root').style.vars['--sky-top'],'#85b4d9');
assert.equal(get('root').style.vars['--sky-bottom'],'#e9e9d6');
assert.equal(get('root').style.vars['--sky-mid'],'#bbd6e9');
assert.equal(document.body.dataset.weather,'clear');
assert.equal(weatherButtons[0].attrs['aria-pressed'],'true');
assert.equal(symbols[0].textContent,'☀');
assert.equal(get('use-current-time').attrs['aria-pressed'],'false');
vm.runInContext('localMinute=()=>723;syncLocalTime()',ctx);
assert.equal(timeDisplays[0].textContent,'12:03 PM');
assert.equal(sceneDisplays[0].textContent,'8:00 AM','the real clock must not change the startup palette');
assert.equal(get('root').style.vars['--sky-bottom'],'#e9e9d6');
assert.equal(timeDisplays[1].textContent,'12:03 PM');
vm.runInContext('setTime(360);sceneState.weather="rain";applySky()',ctx);
assert.equal(timeDisplays[0].textContent,'12:03 PM');
assert.equal(timeDisplays[1].textContent,'12:03 PM');
assert.equal(sceneDisplays[0].textContent,'6:00 AM');
vm.runInContext('localMinute=()=>724;syncLocalTime()',ctx);
assert.equal(timeDisplays[0].textContent,'12:04 PM');
assert.equal(sceneDisplays[0].textContent,'6:00 AM');
assert.equal(sliders[0].value,360);
assert.equal(sliders[1].value,360);
assert.equal(document.body.dataset.weather,'rain');
assert.equal(weatherButtons[2].attrs['aria-pressed'],'true');
// Resume live scene lighting, including exact minutes and midnight rollover.
vm.runInContext('localMinute=()=>1439;setTime(localMinute(),true);syncLocalTime()',ctx);
assert.equal(timeDisplays[0].textContent,'11:59 PM');
assert.equal(sceneDisplays[1].textContent,'11:59 PM');
assert.equal(sliders[0].value,1439);
vm.runInContext('localMinute=()=>0;syncLocalTime()',ctx);
assert.equal(timeDisplays[0].textContent,'12:00 AM');
assert.equal(sceneDisplays[0].textContent,'12:00 AM');
// Explicit input finishes the opening, and can return from the visible
// post-sticky hero; no request is accepted once the hero is offscreen.
vm.runInContext('terminalPresent=true;scrollY=heroTravel*.62;requestTypingView()',ctx);
assert.equal(scrollRequests.length,1);
assert.equal(scrollRequests[0].top,vm.runInContext('heroTravel*.82',ctx));
assert.equal(scrollRequests[0].behavior,'smooth');
vm.runInContext('scrollY=heroTravel*.9;requestTypingView();scrollY=heroTravel+180;requestTypingView()',ctx);
assert.equal(scrollRequests.length,2);
assert.equal(scrollRequests[1].top,vm.runInContext('heroTravel*.82',ctx));
vm.runInContext('scrollY=heroHeight;requestTypingView()',ctx);
assert.equal(scrollRequests.length,2);
vm.runInContext('scrollY=0;terminalPresent=false',ctx);
vm.runInContext('drawFrame(0,true)',ctx);
assert.equal(get('desktop-plane').style.opacity,0);
vm.runInContext('drawFrame(LAST_FRAME,true)',ctx);
assert.equal(get('desktop-plane').style.opacity,1);
assert.equal(get('desktop-plane').inert,false);
vm.runInContext('paintGlass(100,16.67)',ctx);
assert.equal(get('desktop-drops').drawCount,116);
vm.runInContext('paintGlass(108,8)',ctx);
assert.equal(get('desktop-drops').drawCount,116,'droplet frame rate capped');
vm.runInContext('paintGlass(150,42)',ctx);
assert.equal(get('desktop-drops').drawCount,232);
vm.runInContext('sceneState.weather="clear";applySky()',ctx);
assert.equal(vm.runInContext('glassBeads.length',ctx),0);
vm.runInContext('closingProgress=0;closingTarget=1;renderClosing(200)',ctx);
assert.ok(Number(get('.contact-stage').dataset.openProgress)>0);
assert.ok(Number(get('.contact-stage').dataset.openProgress)<1);
vm.runInContext('updateClosing(false,900)',ctx);
assert.equal(get('.contact-stage').dataset.openProgress,'1.000');
assert.match(get('desktop-plane').style.transform,/^matrix3d\(/);
vm.runInContext('setMotion(false)',ctx);
assert.equal(get('desktop-video').paused,true);
console.log('PASS: startup, weather/time state synchronization, screen projection, open/closed interactivity and motion pause.');
