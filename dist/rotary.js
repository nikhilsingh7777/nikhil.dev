/* Standalone control. Never changes scroll-to-laptop calculations or render frames. */
(()=>{
 'use strict';
 const dial=document.getElementById('menu-btn'),label=dial.querySelector('.rotary-label');
 const navigation=document.getElementById('navigation-panel');
 const links=[...navigation.querySelectorAll('a')];
 // The compact fan deliberately contains five actions; the physical dial
 // retains every one of its seven original section detents.
 const destinations=[['home','Home'],['about','About'],['stack','Stack'],['experience','Experience'],['projects','Projects'],['life','Leadership'],['contact','Connect']];
 const sections=destinations.map(([id])=>document.getElementById(id));
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const anglePerStop=300/(sections.length-1);
 let current=-1, selected=0, pointer=null,raf=0,blockedClick=false,lastWheel=0, unlocked=false,audio=null;
 function unlock(){try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});unlocked=true}catch{}}
 function tick(kind='detent'){
   if(!unlocked||!audio)return;
   if(audio.state!=='running'){audio.resume().then(()=>{if(audio.state==='running')tick(kind)}).catch(()=>{});return}
   const at=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();
   const opening=kind==='open',closing=kind==='close',selection=kind==='select';
   // A tiny mechanical click, never music or autoplay. Preserve the existing
   // dial detent; use a slightly rounder transient for fan open/close/select.
   const start=opening?1050:closing?710:selection?880:950;
   osc.type='sine';osc.frequency.setValueAtTime(start,at);osc.frequency.exponentialRampToValueAtTime(430,at+.024);
   gain.gain.setValueAtTime(.025,at);gain.gain.exponentialRampToValueAtTime(.0001,at+.035);
   osc.connect(gain);gain.connect(audio.destination);osc.start(at);osc.stop(at+.04);
   if(opening||closing||selection){
     const duration=.026,buffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*duration),audio.sampleRate),data=buffer.getChannelData(0);
     for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.exp(-i/(data.length*.15));
     const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),level=audio.createGain();
     source.buffer=buffer;filter.type='bandpass';filter.frequency.value=opening?2700:1800;filter.Q.value=.9;level.gain.value=.028;
     source.connect(filter);filter.connect(level);level.connect(audio.destination);source.start(at);
   }
 }
 function display(i,rotation=-150+i*anglePerStop,makeSound=false){
   i=clamp(i,0,sections.length-1);
   dial.style.setProperty('--dial-rotation',rotation+'deg');
   if(i!==current){
     current=i;label.textContent=destinations[i][1];dial.dataset.section=sections[i].id;
     dial.title=label.textContent+' — drag to rotate, click to open navigation';
     if(makeSound)tick();
     for(const link of links){
       const selected=link.getAttribute('href')==='#'+sections[i].id;
       link.classList.toggle('active',selected);
       if(selected)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
     }
   }
 }
 function sync(){
   raf=0;if(pointer)return;let i=0;
   const focus=Math.max(innerHeight*.32,72);
   for(let j=1;j<sections.length;j++)if(sections[j].getBoundingClientRect().top<=focus)i=j;
   if(scrollY+innerHeight>=document.documentElement.scrollHeight-3)i=sections.length-1;
   display(i);
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(sync)}
 function navigate(i){
   selected=clamp(i,0,sections.length-1);display(selected);
   window.closeMenu?.();
   const hash='#'+sections[selected].id;
   if(location.hash!==hash)history.pushState(null,'',hash);
   sections[selected].scrollIntoView({behavior:reduced.matches?'auto':'smooth',block:'start'});
 }
 function polar(e){const r=dial.getBoundingClientRect();return Math.atan2(e.clientY-(r.top+r.height/2),e.clientX-(r.left+r.width/2))*180/Math.PI;}
 dial.addEventListener('pointerdown',e=>{
   if(e.button!==0||!e.isPrimary)return;
   unlock();pointer={id:e.pointerId,angle:polar(e),value:Math.max(0,current),x:e.clientX,y:e.clientY,moved:false};
   selected=Math.max(0,current);dial.setPointerCapture(e.pointerId);
 });
 dial.addEventListener('pointermove',e=>{
   if(!pointer||e.pointerId!==pointer.id)return;
   if(Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>5)pointer.moved=true;
   if(!pointer.moved)return;
   dial.classList.add('dial-dragging');
   const next=polar(e),delta=((next-pointer.angle+540)%360)-180;
   pointer.angle=next;pointer.value=clamp(pointer.value+delta/anglePerStop,0,sections.length-1);
   selected=Math.round(pointer.value);display(selected,-150+pointer.value*anglePerStop,true);
 });
 function finish(e,cancel=false){
   if(!pointer||e.pointerId!==pointer.id)return;const moved=pointer.moved;pointer=null;
   dial.classList.remove('dial-dragging');
   if(dial.hasPointerCapture(e.pointerId))dial.releasePointerCapture(e.pointerId);
   if(moved){blockedClick=true;if(!cancel)navigate(selected);else schedule();setTimeout(()=>{blockedClick=false},350)}
 }
 dial.addEventListener('pointerup',e=>finish(e));
 dial.addEventListener('pointercancel',e=>finish(e,true));
 dial.addEventListener('click',e=>{if(blockedClick){e.preventDefault();e.stopImmediatePropagation();}else{unlock();tick(dial.getAttribute('aria-expanded')==='true'?'close':'open')}},true);
 dial.addEventListener('wheel',e=>{e.preventDefault();if(performance.now()-lastWheel<160)return;lastWheel=performance.now();unlock();let i=clamp(current+Math.sign(e.deltaY||e.deltaX),0,sections.length-1);display(i,undefined,true);navigate(i)},{passive:false});
 dial.addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
   e.preventDefault();unlock();let i=e.key==='Home'?0:e.key==='End'?sections.length-1:clamp(current+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1),0,sections.length-1);display(i,undefined,true);navigate(i);
 });
 links.forEach(link=>link.addEventListener('click',()=>{
   unlock();tick('select');
   const index=destinations.findIndex(([id])=>link.getAttribute('href')==='#'+id);
   if(index>=0)display(index);
 }));
 navigation.addEventListener('keydown',e=>{
   const index=links.indexOf(document.activeElement);
   if(index<0||!['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Home','End'].includes(e.key))return;
   e.preventDefault();
   const next=e.key==='Home'?0:e.key==='End'?links.length-1:clamp(index+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1),0,links.length-1);
   links[next].focus({preventScroll:true});
 });
 addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});schedule();
 // Brand overlay follows the exact transform already committed by the original renderer.
 const source=document.getElementById('desktop-plane'),mark=document.querySelector('.bezel-brand-plane');
 function syncBrand(){mark.style.transform=source.style.transform;mark.style.visibility=source.classList.contains('is-interactive')?'visible':'hidden';mark.style.opacity=source.style.opacity;}
 new MutationObserver(syncBrand).observe(source,{attributes:true,attributeFilter:['style','class']});syncBrand();
 // Preserve the reference's concise terminal chrome without claiming a model is live
 // when this deployment is actually serving its offline knowledge base.
 const terminalStatus=document.getElementById('terminal-status');
 function conciseStatus(){
   const text=terminalStatus.textContent;
   if(text.startsWith('Local portfolio answers')){
     terminalStatus.title=text;
     terminalStatus.textContent='AI assistant · Local knowledge';
   }else if(text==='AI assistant · OpenRouter'){
     terminalStatus.title='Live OpenRouter model';
   }
 }
 new MutationObserver(conciseStatus).observe(terminalStatus,{childList:true,characterData:true,subtree:true});
 conciseStatus();
})();
