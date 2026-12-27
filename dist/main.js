document.documentElement.classList.add('js');
const root=document.documentElement,hero=document.querySelector('.hero'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const smooth=n=>{n=clamp(n);return n*n*(3-2*n)};
const frameData=window.LAPTOP_FRAMES||[], LAST_FRAME=frameData.length-1;
const laptop=document.getElementById('laptop-render'),device=document.getElementById('device-render'),plane=document.getElementById('desktop-plane'),video=document.getElementById('desktop-video');
const originalFrameUrl=i=>'assets/laptop/laptop-'+String(i).padStart(3,'0')+'.webp';
const frameUrl=i=>i<16?'assets/shell/shell-'+String(i).padStart(3,'0')+'.webp':originalFrameUrl(i);
function restoreOriginalPoster(){if(laptop.getAttribute?.('src')!==originalFrameUrl(0))laptop.setAttribute('src',originalFrameUrl(0))}
laptop.addEventListener('error',restoreOriginalPoster,{once:true});
if(laptop.complete&&!laptop.naturalWidth)restoreOriginalPoster();
const canvas=document.getElementById('laptop-canvas'),modelCtx=canvas.getContext('2d',{alpha:true});
const loader=document.getElementById('sequence-loader'),loaderFill=document.getElementById('sequence-fill'),loaderPercent=document.getElementById('sequence-percent'),cue=document.getElementById('open-laptop');
let frameImages=new Array(frameData.length),sequenceReady=false,sequenceFailed=false,sequenceSettled=false,currentFrame=-1,frameRaf=0,scrollCurrent=0,lastFrameTime=0,desktopVisible=false,desktopInteractive=false;
let activeTypingGeometry=null,activeTypingIndex=0;
let renderWidth=0,renderHeight=0,heroTravel=1,pageTravel=1,heroHeight=0,layoutDirty=true,lastCopy=-1,lastCue='';
const decodeProfile=LaptopPlayer.chooseDecodeProfile({
 cssWidth:device.clientWidth,dpr:devicePixelRatio||1,viewportWidth:innerWidth,
 memory:navigator.deviceMemory,cores:navigator.hardwareConcurrency,saveData:!!navigator.connection?.saveData,count:frameData.length
});
const sequenceWidth=decodeProfile.width;
const progressTrack=document.getElementById('sequence-track');
let reportedPercent=-1,heroOffscreen=false,lastPageProgress=-1,terminalPresent=false,typingWarmTimer=0;
const anchors=Array.from({length:Math.floor(LAST_FRAME/2)+1},(_,i)=>i*2);
if(!anchors.includes(LAST_FRAME))anchors.push(LAST_FRAME);
if(modelCtx){canvas.width=sequenceWidth;canvas.height=Math.round(sequenceWidth*810/1280);modelCtx.imageSmoothingEnabled=true;modelCtx.imageSmoothingQuality='high'}
device.dataset.decodeWidth=String(sequenceWidth);
device.dataset.decodeConcurrency=String(decodeProfile.concurrency);
loader.hidden=false;cue.hidden=true;
function markLayout(){layoutDirty=true;schedulePaint()}
function measureLayout(){
 const {width,height}=device.getBoundingClientRect();renderWidth=width;renderHeight=height;
 heroHeight=hero.offsetHeight;heroTravel=Math.max(1,heroHeight-innerHeight);pageTravel=Math.max(1,root.scrollHeight-innerHeight);
 layoutDirty=false;
 if(currentFrame>=0)projectScreen(currentFrame);
}
function projectScreen(i){
 const f=activeTypingGeometry||frameData[i];if(!f||!renderWidth||!renderHeight)return;
 const matrix=f.visibility>.035?LaptopPlayer.quadTransform(f.corners,renderWidth,renderHeight):null;
 const opacity=matrix?smooth((f.visibility-.10)/.40):0;
 if(matrix)plane.style.transform='matrix3d('+matrix.join(',')+')';
 plane.style.opacity=opacity;plane.style.visibility=opacity>0?'visible':'hidden';plane.dataset.frame=String(i);
 desktopVisible=opacity>.12;
 const interactive=opacity>.99&&f.visibility>.92&&i>=Math.floor(LAST_FRAME*.66);
 if(interactive!==desktopInteractive){desktopInteractive=interactive;plane.inert=!interactive;plane.classList.toggle('is-interactive',interactive);if(!interactive)closeDesktopPanel()}
}
function drawFrame(i,force=false){
 if(!sequenceReady||!modelCtx)return;
 let chosen=i;
 if(!frameImages[chosen]){
  chosen=-1;
  for(let offset=1;offset<=LAST_FRAME;offset++){
   const candidate=[i-offset,i+offset].find(j=>j>=0&&j<=LAST_FRAME&&frameImages[j]);
   if(candidate!==undefined){chosen=candidate;break}
  }
 }
 if(chosen<0)return;
 const typingPose=window.Phase6?.getPose();
 if(typingPose)chosen=LAST_FRAME;
 const typingIndex=typingPose?.index||0;
 if(chosen!==currentFrame||typingIndex!==activeTypingIndex){
  // A single synchronous RAF commits pixels and their matching optical projection.
  modelCtx.clearRect(0,0,canvas.width,canvas.height);
  if(typingPose)modelCtx.drawImage(typingPose.bitmap,0,0,canvas.width,canvas.height);
  else modelCtx.drawImage(frameImages[chosen],0,0,canvas.width,canvas.height);
  activeTypingGeometry=typingPose?.geometry||null;activeTypingIndex=typingIndex;
  currentFrame=chosen;device.dataset.frame=String(chosen);projectScreen(chosen);
  device.classList.add('sequence-ready');window.Phase6?.renderKeys();
 }else if(force)projectScreen(chosen);
}
const sequencePromise=(modelCtx?LaptopPlayer.decodeOpeningSequence(frameData.length,frameUrl,{
 width:sequenceWidth,concurrency:decodeProfile.concurrency,order:LaptopPlayer.framePriority(frameData.length),deadlineMs:18000,fallbackUrl:originalFrameUrl,
 onFrame(i,bitmap){
  frameImages[i]=bitmap;
  // Do not hold an early scroll behind a slow tail request. A usable set of
  // evenly spaced poses is enough to begin; the remaining frames fill in.
  if(!sequenceReady&&anchors.every(index=>frameImages[index])){sequenceReady=true;device.dataset.loadState='streaming';schedulePaint()}
  else if(sequenceReady&&scrollY<heroHeight)schedulePaint();
 },onProgress(done,total){
  const percent=Math.round(done/total*100);
  // Progress represents settled frame requests, not an artificial timer.
  if(percent<=reportedPercent)return;reportedPercent=percent;
  loaderPercent.textContent=percent+'%';loaderFill.style.transform='scaleX('+done/total+')';
  progressTrack?.setAttribute('aria-valuenow',String(percent));
 }
}):Promise.resolve({ready:0})).then(result=>{
 sequenceSettled=true;frameImages=result.frames||[];
 sequenceReady=result.ready===frameData.length||anchors.every(i=>frameImages[i])||(result.ready>=Math.ceil(frameData.length*.6)&&!!frameImages[0]&&!!frameImages[LAST_FRAME]);
 sequenceFailed=!sequenceReady;
 if(sequenceFailed){for(const bitmap of frameImages)bitmap?.close?.();frameImages=[];device.classList.remove('sequence-ready');plane.style.visibility='hidden';plane.inert=true;currentFrame=-1;}
 device.dataset.decodedFrames=String(result.ready);
 if(sequenceReady&&canvas.width!==result.width){canvas.width=result.width;canvas.height=result.height;currentFrame=-1}
 loader.hidden=true;cue.hidden=false;
 device.dataset.loadState=sequenceFailed?'fallback':result.ready===frameData.length?'ready':'partial';
 if(scrollY>=heroTravel)scrollCurrent=1;
 markLayout();
 if(sequenceReady)scheduleTypingWarmup();
}).catch(()=>{sequenceSettled=true;sequenceFailed=true;loader.hidden=true;cue.hidden=false;device.dataset.loadState='fallback';schedulePaint()});
function scheduleTypingWarmup(){
 if(typingWarmTimer||!sequenceSettled||!sequenceReady||heroOffscreen||window.Phase6?.ready)return;
 typingWarmTimer=setTimeout(()=>{typingWarmTimer=0;
  if(!heroOffscreen&&(!frameRaf||currentFrame===LAST_FRAME))window.Phase6?.prepare(sequenceWidth);
 },450);
}
function paint(now){
 frameRaf=0;if(layoutDirty)measureLayout();
 const y=scrollY,p=clamp(y/heroTravel),dt=Math.max(1,Math.min(34,now-(lastFrameTime||now-16.67)));lastFrameTime=now;
 const offscreen=y>=heroHeight;
 if(offscreen!==heroOffscreen){heroOffscreen=offscreen;document.body.classList.toggle('hero-offscreen',offscreen)}
 if(offscreen){scrollCurrent=1}
 else if(sequenceReady||sequenceFailed){
  const change=(p-scrollCurrent)*(1-Math.exp(-dt/64));
  const maxDelta=(2.6/LAST_FRAME)*dt/16.67*.79;
  scrollCurrent+=clamp(change,-maxDelta,maxDelta);
  if(Math.abs(p-scrollCurrent)<.001)scrollCurrent=p;
 }else if(p>=1){scrollCurrent=p}
 const x=reduced.matches?1:scrollCurrent;
 const requestedFrame=Math.round(clamp(x/.79)*LAST_FRAME);
 // Paint and project the *actual* decoded frame first. Never open or hide
 // the terminal from a requested frame which hasn't been displayed yet.
 if(sequenceReady&&!offscreen)drawFrame(requestedFrame);
 const fullyOpen=sequenceReady&&currentFrame===LAST_FRAME&&requestedFrame===LAST_FRAME&&!offscreen;
 terminalPresent=LaptopPlayer.terminalPresence(currentFrame,terminalPresent,!offscreen&&sequenceReady,LAST_FRAME);
 // The terminal can remain visible during the sticky hero's exit, but
 // the typing camera must relax as soon as the next section scrolls in.
 const typingAllowed=terminalPresent&&y<=heroTravel;
 const typingAnimating=window.Phase6?.advance(now,fullyOpen,sceneState.motion&&!reduced.matches&&!offscreen,terminalPresent,typingAllowed);
 if(sequenceReady&&!offscreen&&(window.Phase6?.getPose()?.index||0)!==activeTypingIndex)drawFrame(requestedFrame);
 if(!offscreen&&sequenceSettled&&sequenceReady&&(fullyOpen||Math.abs(p-scrollCurrent)<.001))scheduleTypingWarmup();
 const moving=!offscreen&&(requestedFrame!==LAST_FRAME||Math.abs(p-scrollCurrent)>.004||!!typingAnimating);
 device.classList.toggle('is-camera-moving',moving);
 if(x!==lastCopy){
  const title=smooth((x-.105)/.21),name=smooth((x-.16)/.19),lift=smooth((x-.23)/.51),role=smooth((x-.27)/.26);
  hero.style.setProperty('--copy-opacity',String(title));hero.style.setProperty('--copy-y',(32-69*lift)+'px');
  hero.style.setProperty('--name-opacity',String(name));hero.style.setProperty('--name-y',((1-name)*17)+'px');
  hero.style.setProperty('--role-opacity',String(role));hero.style.setProperty('--role-y',((1-role)*15)+'px');
  lastCopy=x;
 }
 const pageProgress=clamp(y/pageTravel);
 if(pageProgress!==lastPageProgress){lastPageProgress=pageProgress;document.getElementById('progress').style.transform='scaleX('+pageProgress+')'}
 const cueLabel=sequenceFailed?'Explore portfolio':(requestedFrame===LAST_FRAME||reduced.matches)?'Keep exploring':'Scroll to open';
 if(cueLabel!==lastCue){document.querySelector('.scroll-label').textContent=cueLabel;lastCue=cueLabel}
 updateVideo();
 if(sceneState.weather==='rain'&&!sceneState.motion&&desktopVisible)drawRain();
 if(typingAnimating||((sequenceReady||sequenceFailed)&&!reduced.matches&&Math.abs(p-scrollCurrent)>.001))frameRaf=requestAnimationFrame(paint);
 else lastFrameTime=0;
}
function schedulePaint(){if(!frameRaf)frameRaf=requestAnimationFrame(paint)}
window.Phase6?.setScheduler(schedulePaint);
// A real input interaction may occur while the final opening assets are
// still settling. The drawable opening anchors are already available.
window.Phase6?.setPrepareOnDemand(()=>{if(sequenceReady)window.Phase6?.prepare(sequenceWidth)});
function requestTypingView(){
 // An early input focus completes the existing scroll-driven opening before
 // the separately rendered typing camera takes over, with no skipped poses.
 if(terminalPresent&&sequenceReady&&scrollY<heroHeight&&
    ((!reduced.matches&&scrollY<heroTravel*.79)||scrollY>heroTravel)){
  scrollTo({top:heroTravel*.82,behavior:sceneState.motion&&!reduced.matches?'smooth':'instant'});
  return true;
 }
 return false;
}
window.Phase6?.setTypingViewRequest(requestTypingView);
window.addEventListener('scroll',schedulePaint,{passive:true});window.addEventListener('resize',markLayout,{passive:true});reduced.addEventListener?.('change',schedulePaint);
if(typeof ResizeObserver==='function'){const resize=new ResizeObserver(markLayout);resize.observe(device);resize.observe(hero);resize.observe(document.body)}
document.fonts?.ready.then(markLayout);
cue.addEventListener('click',()=>{
 if(!sequenceFailed&&currentFrame!==LAST_FRAME&&!reduced.matches)scrollTo({top:heroTravel*.82,behavior:'smooth'});
 else document.getElementById('about').scrollIntoView({behavior:reduced.matches?'auto':'smooth'});
});
/* Floating navigation and atmosphere menus. */
const nav=document.querySelector('.nav-links'),menu=document.getElementById('menu-btn'),weatherBtn=document.getElementById('weather-btn'),weatherPanel=document.getElementById('weather-panel'),desktopPanel=document.getElementById('desktop-panel'),desktopWeather=document.getElementById('desktop-weather-toggle');
function closeMenu(){nav.classList.remove('is-open');nav.inert=true;menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open navigation')}
function closeWeather(){weatherPanel.hidden=true;weatherBtn.setAttribute('aria-expanded','false')}
function closeDesktopPanel(){desktopPanel.hidden=true;desktopWeather.setAttribute('aria-expanded','false')}
menu.addEventListener('click',()=>{const opening=!nav.classList.contains('is-open');closeWeather();closeMenu();if(opening){nav.classList.add('is-open');nav.inert=false;menu.setAttribute('aria-expanded','true');menu.setAttribute('aria-label','Close navigation')}});
nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{if(a.getAttribute('href')?.startsWith('#'))activateNav(a);closeMenu()}));
function activateNav(active){nav.querySelectorAll('a').forEach(a=>{a.classList.toggle('active',a===active);if(a===active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})}

weatherBtn.addEventListener('click',()=>{const opening=weatherPanel.hidden;closeMenu();closeWeather();if(opening){weatherPanel.hidden=false;weatherBtn.setAttribute('aria-expanded','true')}});
document.querySelector('.weather-close').addEventListener('click',closeWeather);
function toggleDesktopPanel(){desktopPanel.hidden=!desktopPanel.hidden;desktopWeather.setAttribute('aria-expanded',String(!desktopPanel.hidden))}
desktopWeather.addEventListener('click',toggleDesktopPanel);document.getElementById('desktop-settings').addEventListener('click',toggleDesktopPanel);document.getElementById('desktop-panel-close').addEventListener('click',closeDesktopPanel);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.weather-controls'))closeWeather();if(!e.target.closest('#menu-btn,#navigation-panel'))closeMenu();if(!e.target.closest('.desktop-panel,#desktop-weather-toggle,#desktop-settings'))closeDesktopPanel()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const returnToDial=nav.contains(document.activeElement);closeMenu();closeWeather();closeDesktopPanel();if(returnToDial)menu.focus({preventScroll:true})}});
/* Atmosphere state: every control updates the page and the desktop, with simulated weather. */
// Keep the clear morning palette on entry. The clock is real
// local time independently; users can still explicitly opt into live lighting.
const sceneState={time:480,weather:'clear',motion:!reduced.matches,audio:false,live:false};
let clockMinute=-1;
const stops=[
 [0,'#162842','#263b59','#5b5d80',0,.90,.43,.72],
 [270,'#203250','#465576','#9d92a7',.08,.7,.52,.8],
 [360,'#6b92b4','#c6b7be','#ffd5a5',.47,.1,.88,.91],
 [480,'#85b4d9','#bbd6e9','#e9e9d6',.65,0,1.02,1.02],
 [720,'#78add7','#bdd9e9','#dbe9ef',.58,0,1.04,1.05],
 [900,'#94b9d9','#c5dbe8','#f2d3b1',.50,0,1,1.0],
 [1080,'#798fb6','#c7b4b8','#f5b988',.6,.02,.83,.95],
 [1200,'#273956','#5d6680','#9284a0',.18,.62,.54,.78],
 [1439,'#162842','#263b59','#5b5d80',0,.90,.43,.72]
];
function rgb(hex){return hex.match(/[a-f\d]{2}/gi).map(x=>parseInt(x,16))}
function colorMix(a,b,t){const x=rgb(a),y=rgb(b);return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('')}
function palette(t){let hi=stops.findIndex(v=>v[0]>=t);if(hi<=0)hi=1;const a=stops[hi-1],b=stops[hi],p=smooth((t-a[0])/(b[0]-a[0]));return [colorMix(a[1],b[1],p),colorMix(a[2],b[2],p),colorMix(a[3],b[3],p),...a.slice(4).map((x,i)=>x+(b[i+4]-x)*p)]}
function timeText(minutes){const h=Math.floor(minutes/60),m=minutes%60;return (h%12||12)+':'+String(m).padStart(2,'0')+' '+(h>=12?'PM':'AM')}
function phase(t){return t<330||t>=1200?'Night':t<440?'Sunrise':t<720?'Morning':t<1020?'Afternoon':t<1150?'Golden hour':'Blue hour'}
function setVar(n,v){root.style.setProperty(n,v)}
function applySky(){
 const t=sceneState.time,w=sceneState.weather;let [top,mid,bottom,sun,stars,brightness,sat]=palette(t);
 if(w==='clouds'){top=colorMix(top,'#92a7b8',.40);mid=colorMix(mid,'#c2ced7',.42);bottom=colorMix(bottom,'#d8dcde',.35);sun*=.38;brightness*=.85;sat*=.83}
 if(w==='rain'){top=colorMix(top,'#536d8a',.49);mid=colorMix(mid,'#8098ad',.48);bottom=colorMix(bottom,'#b0bac7',.55);sun*=.12;brightness*=.98;sat*=.95}
 setVar('--sky-top',top);setVar('--sky-mid',mid);setVar('--sky-bottom',bottom);setVar('--sun-x',(12+(t/1440)*79)+'%');setVar('--sun-y',(18+Math.abs(t-720)/1440*53)+'%');setVar('--sun-alpha',sun);setVar('--night-stars',w==='clear'?stars:0);setVar('--cloud-opacity',w==='rain'?.88:w==='clouds'?.77:.31);
 setVar('--desktop-brightness',brightness);setVar('--desktop-saturation',sat);setVar('--desktop-wash',w==='rain'?'rgba(34,59,85,.035)':w==='clouds'?'rgba(148,165,179,.15)':phase(t)==='Golden hour'?'rgba(214,122,57,.18)':phase(t)==='Night'?'rgba(10,29,67,.27)':'rgba(0,0,0,0)');
 document.body.classList.toggle('night',t<325||t>=1190);document.body.dataset.weather=w;
 renderLocalClock();
 document.querySelectorAll('.scene-time-display').forEach(e=>e.textContent=timeText(t));
 for(const lightingButton of [document.getElementById('use-current-time'),document.getElementById('desktop-live-time')].filter(Boolean)){
  lightingButton.setAttribute('aria-pressed',String(sceneState.live));
  lightingButton.textContent=sceneState.live?'Live lighting':'Use current time';
 }
 document.querySelector('.dial-phase').textContent=phase(t);setVar('--dial-angle',(t/1440*360)+'deg');
 document.querySelectorAll('.weather-symbol').forEach(e=>e.textContent=w==='rain'?'☂':w==='clouds'?'☁':phase(t)==='Night'?'☾':'☀');
 document.querySelectorAll('button[data-weather]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.weather===w)));
 document.querySelectorAll('#time-slider,#desktop-time').forEach(e=>{if(Number(e.value)!==t)e.value=t});
 document.querySelector('meta[name="theme-color"]').content=top;
 adjustAudio();drawRain();
}
function setTime(t,live=false){sceneState.time=clamp(Math.round(t),0,1439);sceneState.live=live;applySky()}
document.querySelectorAll('#time-slider,#desktop-time').forEach(e=>e.addEventListener('input',()=>setTime(Number(e.value))));
document.querySelectorAll('button[data-weather]').forEach(b=>b.addEventListener('click',()=>{sceneState.weather=b.dataset.weather;applySky()}));
function localMinute(){const d=new Date();return d.getHours()*60+d.getMinutes()}
function renderLocalClock(now=localMinute()){
 if(clockMinute===now)return;clockMinute=now;
 document.querySelectorAll('.time-display').forEach(e=>e.textContent=timeText(now));
}
function syncLocalTime(){
 const now=localMinute();
 renderLocalClock(now);
 if(sceneState.live&&sceneState.time!==now){sceneState.time=now;applySky()}
}
// Real local clock never changes when the separate scene-lighting slider is used.
// Check at one-second resolution, but update the DOM and sky only on a minute
// change. Resync immediately after an inactive tab resumes or the page returns.
document.getElementById('use-current-time').addEventListener('click',()=>setTime(localMinute(),true));
document.getElementById('desktop-live-time')?.addEventListener('click',()=>setTime(localMinute(),true));
setInterval(syncLocalTime,1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncLocalTime()});
window.addEventListener('focus',syncLocalTime);
window.addEventListener('pageshow',syncLocalTime);
let videoRequested=false,videoWarmTimer=0;
function updateVideo(){
 if(!video)return;
 // Use the sharp poster during all camera movement, then play once the
 // fully open composition has settled. The terminal never waits for video.
 const play=sceneState.motion&&desktopVisible&&desktopInteractive&&currentFrame===LAST_FRAME&&
   !device.classList.contains('is-camera-moving')&&scrollY<heroHeight-100&&!document.hidden;
 if(!play){
  if(videoWarmTimer){clearTimeout(videoWarmTimer);videoWarmTimer=0}
  if(videoRequested){videoRequested=false;video.pause()}
  return;
 }
 if(videoRequested||videoWarmTimer)return;
 videoWarmTimer=setTimeout(()=>{
  videoWarmTimer=0;videoRequested=true;
  video.play().then(()=>{if(!videoRequested)video.pause();else device.classList.add('wallpaper-playing')}).catch(()=>{videoRequested=false});
 },350);
}
document.addEventListener('visibilitychange',updateVideo);
function setMotion(motion){sceneState.motion=motion;document.body.classList.toggle('motion-paused',!motion);document.querySelectorAll('.motion-switch').forEach(b=>b.setAttribute('aria-checked',String(motion)));updateVideo();drawRain()}
document.querySelectorAll('.motion-switch').forEach(b=>b.addEventListener('click',()=>setMotion(!sceneState.motion)));
/* Low-volume, user-enabled procedural nature ambience, no music and no autoplay. */
let audioCtx=null,noise=null,gain=null,filter=null;
function adjustAudio(){if(!audioCtx||!gain||!filter)return;const rain=sceneState.weather==='rain';filter.frequency.setTargetAtTime(rain?2300:430,audioCtx.currentTime,.20);gain.gain.setTargetAtTime(sceneState.audio?(rain?.045:.023):0,audioCtx.currentTime,.12)}
async function toggleAudio(){
 if(!audioCtx){try{audioCtx=new (window.AudioContext||window.webkitAudioContext)();const len=audioCtx.sampleRate*3,buffer=audioCtx.createBuffer(1,len,audioCtx.sampleRate),arr=buffer.getChannelData(0);let p=0;for(let i=0;i<len;i++){p=(p+.02*(Math.random()*2-1))/1.02;arr[i]=p*9}noise=audioCtx.createBufferSource();noise.buffer=buffer;noise.loop=true;filter=audioCtx.createBiquadFilter();filter.type='lowpass';gain=audioCtx.createGain();gain.gain.value=0;noise.connect(filter).connect(gain).connect(audioCtx.destination);noise.start()}catch{return}}
 if(audioCtx.state==='suspended')await audioCtx.resume().catch(()=>{});
 sceneState.audio=!sceneState.audio;document.querySelectorAll('.audio-switch').forEach(b=>b.setAttribute('aria-checked',String(sceneState.audio)));const btn=document.getElementById('sound-btn');btn.setAttribute('aria-pressed',String(sceneState.audio));btn.setAttribute('aria-label',sceneState.audio?'Mute ambient audio':'Enable ambient audio');adjustAudio();
}
document.querySelectorAll('.audio-switch,#sound-btn').forEach(b=>b.addEventListener('click',toggleAudio));
/* Wide ambient rain remains outside; subtle beads of water cling to the desktop glass. */
const rainCanvas=document.getElementById('sky-rain'),ctx=rainCanvas.getContext('2d');
const glassCanvas=document.getElementById('desktop-drops'),glassCtx=glassCanvas.getContext('2d');
let rainFrame=0,drops=[],rw=0,rh=0,glassBeads=[],glassSprite=null,lastGlass=0,lastRain=0,glassPainted=false;
function sizeRain(){rw=rainCanvas.clientWidth;rh=rainCanvas.clientHeight;const dpr=Math.min(devicePixelRatio||1,1.5);rainCanvas.width=rw*dpr;rainCanvas.height=rh*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);drops=Array.from({length:Math.min(145,Math.round(rw*.115))},()=>({x:Math.random()*rw,y:Math.random()*rh,len:11+Math.random()*23,s:3+Math.random()*8,a:.17+Math.random()*.20}))}
function makeWaterSprite(){
 const sprite=document.createElement('canvas');sprite.width=42;sprite.height=48;
 const c=sprite.getContext('2d');
 // Refractive dark rim, transparent body, lower caustic and upper specular highlight.
 const shadow=c.createRadialGradient(21,25,5,21,25,20);shadow.addColorStop(0,'rgba(26,42,57,0)');shadow.addColorStop(.78,'rgba(19,38,52,.40)');shadow.addColorStop(.91,'rgba(14,30,45,.35)');shadow.addColorStop(1,'rgba(15,29,40,0)');c.fillStyle=shadow;c.beginPath();c.ellipse(21,25,20,22,0,0,Math.PI*2);c.fill();
 const lens=c.createLinearGradient(11,8,28,42);lens.addColorStop(0,'rgba(233,247,255,.60)');lens.addColorStop(.23,'rgba(204,231,250,.12)');lens.addColorStop(.62,'rgba(20,40,58,.06)');lens.addColorStop(.91,'rgba(230,247,255,.40)');lens.addColorStop(1,'rgba(205,232,255,.12)');c.fillStyle=lens;c.beginPath();c.ellipse(21,24,16,18,0,0,Math.PI*2);c.fill();
 c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=2.2;c.beginPath();c.ellipse(20,23,13,15,0,3.6,4.55);c.stroke();
 c.fillStyle='rgba(255,255,255,.75)';c.beginPath();c.ellipse(12,14,2.4,1.4,-.5,0,Math.PI*2);c.fill();return sprite;
}
function resetGlass(){glassBeads=Array.from({length:116},(_,i)=>({x:Math.random()*1000,y:Math.random()*625,r:.7+Math.pow(Math.random(),1.8)*3.6,v:i<13?.08+Math.random()*.48:0,a:.35+Math.random()*.48,stretch:.94+Math.random()*.36}));glassPainted=false;lastGlass=0}
function paintGlass(now,dt){
 if(!glassCtx)return;
 const visible=desktopVisible&&scrollY<heroHeight-70&&!document.hidden;
 if(!visible){if(glassPainted){glassCtx.clearRect(0,0,1000,625);glassPainted=false}return}
 if(sceneState.motion&&glassPainted&&now-lastGlass<30)return;
 if(!sceneState.motion&&glassPainted)return;
 if(!glassSprite)glassSprite=makeWaterSprite();if(!glassBeads.length)resetGlass();
 const delta=lastGlass?Math.min(65,now-lastGlass):dt;lastGlass=now;
 glassCtx.clearRect(0,0,1000,625);
 for(const b of glassBeads){
  if(sceneState.motion&&b.v){b.y+=b.v*delta/16.67;b.x+=Math.sin(b.y*.026)*.075;if(b.y>635){b.y=-8;b.x=Math.random()*1000}}
  glassCtx.globalAlpha=b.a;
  const w=b.r*2.5,h=w*1.14*b.stretch;
  glassCtx.drawImage(glassSprite,b.x-w/2,b.y-h/2,w,h);
 }
 glassCtx.globalAlpha=1;glassPainted=true;
}
function clearRain(){ctx.clearRect(0,0,rw,rh);if(glassCtx)glassCtx.clearRect(0,0,1000,625);glassPainted=false;glassBeads=[];lastGlass=0;lastRain=0}
function drawRain(){if(sceneState.weather!=='rain'){clearRain();return}if(rainFrame)return;rainFrame=requestAnimationFrame(rainTick)}
function rainTick(now){
 rainFrame=0;if(sceneState.weather!=='rain'){clearRain();return}
 if(!rw||!rh)sizeRain();const dt=lastRain?Math.min(50,now-lastRain):16.67;lastRain=now;
 ctx.clearRect(0,0,rw,rh);ctx.lineWidth=.9;
 for(const r of drops){ctx.strokeStyle='rgba(222,238,250,'+r.a+')';ctx.beginPath();ctx.moveTo(r.x,r.y);ctx.lineTo(r.x-r.len*.14,r.y+r.len);ctx.stroke();if(sceneState.motion){r.y+=r.s*dt/16.67;r.x-=r.s*.14*dt/16.67;if(r.y>rh+20){r.y=-30;r.x=Math.random()*rw}if(r.x<0)r.x=rw+10}}
 paintGlass(now,dt);
 if(sceneState.motion&&!document.hidden)rainFrame=requestAnimationFrame(rainTick)
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)drawRain()});
window.addEventListener('resize',()=>{sizeRain();drawRain()},{passive:true});sizeRain();applySky();setMotion(sceneState.motion);schedulePaint();
const reveal = new IntersectionObserver(entries=>{
 for(const entry of entries){
  if(entry.isIntersecting){
    entry.target.classList.add('visible'); reveal.unobserve(entry.target);
    const metric=entry.target.querySelector('[data-count]');
    if(metric&&!reduced.matches){
      const n=Number(metric.dataset.count),suffix=metric.dataset.suffix, start=performance.now();
      function tick(t){const p=clamp((t-start)/1000); metric.textContent=String(Math.round(n*(1-Math.pow(1-p,3))))+suffix;if(p<1)requestAnimationFrame(tick)}
      requestAnimationFrame(tick);
    }
  }
 }
},{threshold:.01,rootMargin:'0px 0px 12% 0px'});
document.querySelectorAll('.reveal').forEach(x=>reveal.observe(x));
const sectionObs=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){const a=nav.querySelector('a[href="#'+entry.target.id+'"]');activateNav(a);}}},{rootMargin:'-35% 0px -45% 0px',threshold:0});
document.querySelectorAll('main > section').forEach(s=>sectionObs.observe(s));
const scrollCards=[...document.querySelectorAll('.scroll-card')],chapters=[...document.querySelectorAll('.exp-chapter')],rail=document.querySelector('.experience-rail'),leadershipEntries=[...document.querySelectorAll('.leadership-entry')],contactStage=document.querySelector('.contact-stage');let motionRaf=0;
let closingTarget=1,closingProgress=1,closingRaf=0,closingStamp=0,closingRendered=-1;
const motionValues=new WeakMap();let railActive=-1,cardMotionInitialized=false;
function motionVar(el,key,value){
 const next=Number(value.toFixed(3));let values=motionValues.get(el);
 if(!values){values=new Map();motionValues.set(el,values)}
 if(values.get(key)===next)return;values.set(key,next);el.style.setProperty(key,String(next));
}
function renderClosing(now){
 closingRaf=0;const dt=closingStamp?Math.min(50,now-closingStamp):16.67;closingStamp=now;
 closingProgress+=(closingTarget-closingProgress)*(1-Math.exp(-dt/85));
 if(Math.abs(closingTarget-closingProgress)<.002)closingProgress=closingTarget;
 const p=closingProgress;
 if(Math.round(p*1000)!==closingRendered){
  closingRendered=Math.round(p*1000);
  motionVar(contactStage,'--close-progress',smooth(p));
  motionVar(contactStage,'--close-headline',smooth((p-.14)/.66));
  motionVar(contactStage,'--close-copy',smooth((p-.31)/.58));
  motionVar(contactStage,'--close-actions',smooth((p-.43)/.50));
  motionVar(contactStage,'--close-social',smooth((p-.55)/.45));
  contactStage.dataset.openProgress=p.toFixed(3);
 }
 if(p!==closingTarget)closingRaf=requestAnimationFrame(renderClosing);else closingStamp=0;
}
function updateClosing(motion,view,r=contactStage?.getBoundingClientRect(),atBottom=scrollY>=root.scrollHeight-view-5){
 if(!contactStage||!r)return;
 const target=!motion||atBottom?1:clamp((view*.99-r.top)/Math.min(view*.67,Math.max(300,r.height*.87)));
 if(!motion||r.top>view+80||r.bottom<0){
  if(closingRaf&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(closingRaf);
  closingRaf=0;closingProgress=target;closingTarget=target;renderClosing(performance.now());return
 }
 closingTarget=target;if(!closingRaf&&Math.abs(closingProgress-target)>.001)closingRaf=requestAnimationFrame(renderClosing);
}
function updateCardMotion(){
 motionRaf=0;const motion=sceneState.motion&&!reduced.matches,view=innerHeight;
 if(cardMotionInitialized&&motion&&scrollY<heroTravel-80)return;
 cardMotionInitialized=true;
 // Read layout together BEFORE any style/class writes. Avoid forcing repeated
 // style and layout work between every card; only actual value changes are written.
 const cardRects=scrollCards.map(card=>card.getBoundingClientRect());
 const leaderRects=leadershipEntries.map(entry=>entry.getBoundingClientRect());
 const chapterRects=chapters.map(chapter=>chapter.getBoundingClientRect());
 const closingRect=contactStage?.getBoundingClientRect();
 const atBottom=scrollY>=root.scrollHeight-view-5;
 for(const [i,card] of scrollCards.entries()){
  const r=cardRects[i],entrance=motion?1-smooth((view-r.top)/(Math.min(view*.56,r.height*.72)+90)):0;
  motionVar(card,'--motion-entry',entrance);
 }
 for(const [i,entry] of leadershipEntries.entries()){
  const r=leaderRects[i],p=motion?smooth((view*.99-r.top-(i%2)*30)/Math.min(view*.54,Math.max(220,r.height))):1;
  motionVar(entry,'--leader-entry',1-p);
 }
 updateClosing(motion,view,closingRect,atBottom);
 let active=0,nearest=Infinity;
 for(const [i,chapter] of chapters.entries()){
  const r=chapterRects[i],center=r.top+r.height*.25,distance=Math.abs(center-view*.38);
  if(distance<nearest){nearest=distance;active=i}
  const progress=motion?smooth((view*.98-r.top)/Math.min(view*.72,Math.max(260,r.height))):1;
  motionVar(chapter,'--chapter-entry',1-progress);
  motionVar(chapter,'--chapter-progress',progress);
 }
 if(rail&&chapters.length){
  const first=chapterRects[0],last=chapterRects.at(-1);
  motionVar(rail,'--rail-progress',clamp((view*.42-first.top)/Math.max(1,last.top-first.top)));
  if(railActive!==active){
   railActive=active;
   rail.querySelectorAll('a').forEach((a,i)=>{a.classList.toggle('active',i===active);if(i===active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})
  }
 }
}
function scheduleCardMotion(){if(!motionRaf)motionRaf=requestAnimationFrame(updateCardMotion)}
window.addEventListener('scroll',scheduleCardMotion,{passive:true});window.addEventListener('resize',scheduleCardMotion,{passive:true});reduced.addEventListener?.('change',scheduleCardMotion);scheduleCardMotion();
document.querySelectorAll('.motion-switch').forEach(b=>b.addEventListener('click',scheduleCardMotion));
if(matchMedia('(pointer:fine)').matches&&!reduced.matches){
 document.querySelectorAll('.tilt').forEach(card=>{
  card.addEventListener('pointermove',e=>{const r=card.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;card.style.setProperty('--tilt-x',(-y*3.5)+'deg');card.style.setProperty('--tilt-y',(x*3.5)+'deg');card.style.setProperty('--hover-x',((x+.5)*100)+'%');card.style.setProperty('--hover-y',((y+.5)*100)+'%')});
  card.addEventListener('pointerleave',()=>{card.style.setProperty('--tilt-x','0deg');card.style.setProperty('--tilt-y','0deg')})
 });
 document.querySelectorAll('.project-card.dossier').forEach(card=>{
  card.addEventListener('pointermove',e=>{const r=card.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;card.style.setProperty('--dossier-rx',(-y*3)+'deg');card.style.setProperty('--dossier-ry',(x*3)+'deg');card.style.setProperty('--dossier-lift','-3px');card.style.setProperty('--hover-x',((x+.5)*100)+'%');card.style.setProperty('--hover-y',((y+.5)*100)+'%')});
  card.addEventListener('pointerleave',()=>{card.style.setProperty('--dossier-rx','0deg');card.style.setProperty('--dossier-ry','0deg');card.style.setProperty('--dossier-lift','0px')});
 });
}
const data={
 festival:{tag:'COGNIZANCE · IIT ROORKEE',title:'Ticketing & room allocation',description:'A festival operations system for thousands of attendees, with reliable entry validation and automated accommodation allocation.',points:['Designed QR ticketing for 3,000+ participants and used MongoDB transactions to prevent duplicate entry during concurrent scans.','Allocated 2,000+ rooms across 15+ hostels, enforcing capacity and prioritizing teams with special space requirements.','Deployed via GitHub Actions to AWS EC2, maintaining 99.9% uptime during the festival month.'],stack:'React, Node.js, MongoDB, PostgreSQL, AWS EC2, CloudFront, Nginx, GitHub Actions',url:'https://cognizance.org.in',label:'Visit Cognizance'},
 search:{tag:'GDSC · AI SEARCH',title:'AI Search Engine for Authentic Blogs',description:'A search and summarization pipeline designed to remove low-quality results before sending them to a generative model.',points:['Narrowed approximately 30 results down to 10 candidates per query using site filters.','Classified pages using DistilBERT and summarized accepted articles using quantized Gemma.','Connected React through Express to Flask and added JWT authentication and MongoDB bookmarks.'],stack:'Python, Flask, Serper, BeautifulSoup, DistilBERT, Gemma, React, Node.js, MongoDB',url:'https://github.com/gk10092004/search-engine',label:'View GitHub'},
 extension:{tag:'GDSC · FIREFOX EXTENSION',title:'Input-Box Everywhere',description:'A floating AI-powered editor bringing useful actions to inputs in web applications.',points:['Created a floating editor that works with React input elements.','Integrated Gemini commands for text summarization and page styling.','Improved state handling with focus locks and debounced event binding to avoid stale updates.'],stack:'JavaScript, WebExtensions API, DOM APIs, Gemini API',url:'https://github.com/nikhilsingh7777/GoogleDeveloper_Student_club-FirefoxExtension',label:'View GitHub'}
};
const techAssets={"PyTorch":"pytorch","C++":"cplusplus","Hugging Face":"huggingface","React":"react","Next.js":"nextjs","React Native":"reactnative","Vue.js":"vuejs","Tailwind CSS":"tailwindcss","TypeScript":"typescript","Node.js":"nodejs","Express":"express","Python":"python","Flask":"flask","PostgreSQL":"postgresql","MongoDB":"mongodb","Prisma":"prisma","JWT":"jwt","Claude":"claude","Claude API":"claude","Gemini":"gemini","Gemini API":"gemini","DistilBERT":"huggingface","AWS EC2":"ec2","AWS Lambda":"lambda","Lambda":"lambda","SQS":"sqs","SNS":"sns","CloudFront":"cloudfront","Docker":"docker","GitHub Actions":"githubactions","Nginx":"nginx","Amazon Cognito":"cognito","Amazon Polly":"polly","AWS":"amazonwebservices","JavaScript":"javascript","Git":"git","Firefox":"firefox"};
function projectTech(names){
 return '<ul class="tech-grid dialog-tech" aria-label="Technologies">'+names.split(', ').map(name=>{
   const asset=techAssets[name];
   return '<li class="tech-tile '+(asset?'':'text-tool')+'" tabindex="0" aria-label="'+name+'" data-label="'+name+'">'+(asset?'<img src="assets/tech/'+asset+'.png" alt="" width="30" height="30" decoding="async">':'<span>'+name+'</span>')+'</li>';
 }).join('')+'</ul>';
}
const dialog=document.getElementById('project-dialog');let lastFocus=null;
document.querySelectorAll('.case-btn').forEach(button=>button.addEventListener('click',()=>{
 const info=data[button.dataset.detail];if(!info)return;lastFocus=button;
 document.getElementById('dialog-content').innerHTML='<div class="section-kicker"><span class="kicker-dot"></span>'+info.tag+'</div><h2 id="dialog-title">'+info.title+'</h2><p>'+info.description+'</p><ul>'+info.points.map(x=>'<li>'+x+'</li>').join('')+'</ul><h3 class="dialog-stack-heading">Technologies</h3>'+projectTech(info.stack)+'<a class="primary-btn" href="'+info.url+'" target="_blank" rel="noopener noreferrer">'+info.label+'</a>';
 dialog.setAttribute('aria-labelledby','dialog-title');dialog.showModal();document.querySelector('.dialog-close').focus();
}));
document.querySelector('.dialog-close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
dialog.addEventListener('close',()=>{lastFocus?.focus()});
document.getElementById('copy-email').addEventListener('click',async()=>{
 const notice=document.getElementById('copy-notice');
 try{await navigator.clipboard.writeText('nikhil_s@es.iitr.ac.in');notice.textContent='Email copied to clipboard.'}
 catch{notice.textContent='Email: nikhil_s@es.iitr.ac.in'}
});
