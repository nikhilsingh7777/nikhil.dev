/* Optional Phase-VI layer. No extra render-loop work unless the typing camera is moving. */
(()=>{
 'use strict';
 const el=id=>document.getElementById(id),terminal=el('ai-terminal'),plane=el('desktop-plane'),device=el('device-render'),wrap=document.querySelector('.hero-device-wrap'),fx=el('keyboard-fx'),fxctx=fx.getContext('2d');
 const content=el('terminal-content'),messages=el('terminal-messages'),input=el('terminal-input'),form=el('terminal-form'),send=el('terminal-send'),status=el('terminal-status'),announce=el('terminal-announcement'),intro=el('terminal-intro'),suggestions=el('terminal-suggestions'),pop=el('terminal-popout'),popBody=el('terminal-popout-body');
 const geom=window.TYPING_FRAMES||[],last=geom.length-1,reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const introText="Hi, I’m Nikhil! This is my interactive portfolio. Ask about the software I’ve shipped, my AI projects, or what I’m exploring in agentic AI.";
 let scheduler=()=>{},prepareOnDemand=()=>{},requestTypingView=()=>{},frames=[],ready=false,loading=false,full=false,present=false,typingAllowed=false,opened=false,minimized=false,mode='local',pose=0,poseTarget=0,poseStamp=0,poseIndex=0,typing=false,typingReturnUntil=0,fxRaf=0,animations=new Map(),generation=0,busy=false,introStarted=false,introTimer=0,messageTimer=0,previousQuestion='';
 const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),motionOn=()=>!reduced.matches&&!document.body.classList.contains('motion-paused');
 const setStatus=label=>{status.textContent=label};
 function scrollToEnd(){if(content.scrollHeight-content.scrollTop-content.clientHeight<200||busy)content.scrollTop=content.scrollHeight}
 function syncMode(value,reason=''){
   mode=value==='ai'?'ai':'local';
   setStatus(mode==='ai'?'AI assistant · OpenRouter':reason?'Local portfolio answers · '+reason:'Local portfolio answers · no API key');
 }
 async function readStatus(){try{const res=await fetch('/api/status',{cache:'no-store',signal:AbortSignal.timeout(5000)});if(!res.ok)throw Error('status');const j=await res.json();syncMode(j.mode)}catch{syncMode('local')}}
 function addMessage(role,text=''){
   const row=document.createElement('div');row.className='terminal-message '+role;
   const icon=document.createElement('span');icon.className='terminal-bot-mark';icon.setAttribute('aria-hidden','true');icon.textContent=role==='user'?'❯':'✦';
   const p=document.createElement('p');p.textContent=text;row.append(icon,p);messages.append(row);
   // Keep the rendered transcript bounded to avoid accumulating DOM in the projected screen.
   while(messages.childElementCount>18)messages.firstElementChild.remove();
   return {row,p};
 }
 function finishIntro(){
   if(introTimer){clearTimeout(introTimer);introTimer=0}
   introStarted=true;intro.textContent=introText;intro.classList.remove('is-writing');
 }
 function writeIntro(){
   if(introStarted)return;introStarted=true;
   if(!motionOn()||document.hidden){finishIntro();return}
   // Start on the first visible terminal pose, not at page load. The input
   // stays usable while this short, independent text animation runs.
   let i=0;intro.textContent='';intro.classList.add('is-writing');
   function step(){
     introTimer=0;
     if(terminal.hidden||document.hidden||!motionOn()){finishIntro();return}
     i=Math.min(i+3,introText.length);intro.textContent=introText.slice(0,i);
     if(i<introText.length)introTimer=setTimeout(step,22);else finishIntro();
   }
   step();
 }
 function openTerminal(auto=false){
   if(auto&&minimized)return;
   terminal.hidden=false;terminal.classList.add('is-open');opened=true;minimized=false;writeIntro();
   if(!auto)readStatus();
 }
 function closeTerminal(){minimized=true;opened=false;typing=false;input.blur();terminal.classList.remove('is-open');terminal.hidden=true;if(pop.open)pop.close();scheduler()}
 function togglePopout(){
   if(pop.open){pop.close();return}
   openTerminal();popBody.append(terminal);terminal.classList.add('is-open');pop.showModal();typing=false;scheduler();input.focus({preventScroll:true})
 }
 pop.addEventListener('close',()=>{plane.insertBefore(terminal,el('desktop-panel'));if(!opened)terminal.hidden=true;else terminal.classList.add('is-open');typing=false;scheduler()});
 el('terminal-close').addEventListener('click',closeTerminal);el('terminal-minimize').addEventListener('click',closeTerminal);el('terminal-expand').addEventListener('click',togglePopout);
 el('terminal-dock').addEventListener('click',()=>{if(innerWidth<721){togglePopout();return}if(opened&&!terminal.hidden)closeTerminal();else openTerminal()});
 async function prepare(width){
   if(loading||ready||last<1)return;loading=true;
   // Automatic warmup waits for opening assets; explicit input may start once drawable anchors are ready.
   try{
    const result=await LaptopPlayer.decodeOpeningSequence(last,i=>'assets/typing/typing-'+String(i+1).padStart(2,'0')+'.webp',{width:Math.min(width,1024),concurrency:2});
    if(result.ready===last){frames=[null,...result.frames];ready=true;device.dataset.typingReady='true';scheduler()}else{device.dataset.typingReady='partial';frames=[]}
   }catch{device.dataset.typingReady='false'}finally{loading=false}
 }
 function advance(now,isFullyOpen,motion,isPresent=isFullyOpen,allowTyping=isPresent){
   const wasTypingAllowed=typingAllowed;
   full=isFullyOpen;typingAllowed=isPresent&&allowTyping;
   if(typingAllowed&&full)typingReturnUntil=0;
   if(isPresent!==present){
     present=isPresent;
     if(present&&!minimized&&!opened)openTerminal(true);
     if(!present&&!pop.open){
       typing=false;if(document.activeElement===input)input.blur();
       terminal.classList.remove('is-open');terminal.hidden=true;opened=false;minimized=false;
     }
   }
   // Drop focus (and any pressed-key highlights) when leaving the sticky
   // hero, without closing the terminal or losing the transcript.
   if(!typingAllowed&&!pop.open&&now>=typingReturnUntil&&(typing||(wasTypingAllowed&&document.activeElement===input))){
     typing=false;if(document.activeElement===input)input.blur();
   }
   poseTarget=full&&typingAllowed&&typing&&ready&&!pop.open?1:0;
   if(!motion){pose=poseTarget}
   else{
     const dt=poseStamp?Math.min(50,now-poseStamp):16.67;
     pose+=clamp(poseTarget-pose,-dt/520,dt/520);
     if(Math.abs(poseTarget-pose)<.001)pose=poseTarget;
   }
   poseStamp=now;
   const eased=pose*pose*(3-2*pose),next=ready?Math.round(eased*last):0;
   if(next!==poseIndex){poseIndex=next;device.dataset.typingPose=String(poseIndex);wrap.style.setProperty('--typing-shift',(eased*23).toFixed(2)+'px')}
   return Math.abs(pose-poseTarget)>.001||(!typingAllowed&&typingReturnUntil>now);
 }
 function getPose(){return poseIndex>0&&frames[poseIndex]?{index:poseIndex,bitmap:frames[poseIndex],geometry:geom[poseIndex]}:null}
 function paintKeys(now){
   fxRaf=0;fxctx.clearRect(0,0,fx.width,fx.height);
   const g=geom[poseIndex];if(!g)return;
   for(const [code,k] of animations){
     const age=now-k.start;
     if(age>240&&!k.held){animations.delete(code);continue}
     const points=g.keys?.[code];if(!points)continue;
     const strength=k.held?1:Math.max(0,1-age/240);
     const cx=points.reduce((a,p)=>a+p[0],0)/4,cy=points.reduce((a,p)=>a+p[1],0)/4;
     fxctx.beginPath();
     points.forEach((p,i)=>{const x=(cx+(p[0]-cx)*.91)*fx.width,y=(cy+(p[1]-cy)*.89)*fx.height;i?fxctx.lineTo(x,y):fxctx.moveTo(x,y)});
     fxctx.closePath();
     fxctx.save();fxctx.clip();
     const base=el('laptop-canvas'),xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys),ww=Math.max(...xs)-x0,hh=Math.max(...ys)-y0;
     if(base.width>0&&base.height>0&&ww>0&&hh>0)fxctx.drawImage(base,x0*base.width,y0*base.height,ww*base.width,hh*base.height,x0*fx.width,y0*fx.height+strength*1.4,ww*fx.width,hh*fx.height);
     fxctx.restore();
     fxctx.fillStyle='rgba(4,10,18,'+(.30*strength)+')';fxctx.fill();
     fxctx.strokeStyle='rgba(127,222,232,'+(.85*strength)+')';fxctx.lineWidth=1.1;fxctx.stroke();
     const [a,b]=points;fxctx.beginPath();fxctx.moveTo(a[0]*fx.width,a[1]*fx.height+.7);fxctx.lineTo(b[0]*fx.width,b[1]*fx.height+.7);fxctx.strokeStyle='rgba(0,0,0,'+(.55*strength)+')';fxctx.lineWidth=2;fxctx.stroke();
   }
   if(animations.size&&motionOn()&&document.activeElement===input)fxRaf=requestAnimationFrame(paintKeys);
 }
 function renderKeys(){if(animations.size&&!fxRaf)fxRaf=requestAnimationFrame(paintKeys)}
 function pressKey(e){if(document.activeElement!==input||pop.open)return;activateTyping();if(!full||!typingAllowed||!motionOn())return;const code=e.code;if(!geom[0]?.keys?.[code])return;animations.set(code,{start:performance.now(),held:true});renderKeys()}
 function releaseKey(e){const k=animations.get(e.code);if(k){k.start=performance.now();k.held=false;renderKeys()}}
 function activateTyping(){
   // A visible terminal remains a valid input target even after the sticky
   // hero releases. A deliberate new interaction can return it to the hero.
   if(!present||!opened||terminal.hidden||pop.open)return;
   if(!ready)prepareOnDemand();
   if(typing&&typingReturnUntil>performance.now())return;
   const newlyTyping=!typing;typing=true;
   const returning=requestTypingView();
   if(returning)typingReturnUntil=performance.now()+1800;
   if(newlyTyping||returning)scheduler();
 }
 input.addEventListener('pointerdown',e=>{
   // Avoid the browser scrolling the transformed input into view on focus.
   // Do not suppress the normal pointer default (caret placement/selection).
   if(innerWidth>=721&&present&&!pop.open&&e.button===0){
     if(document.activeElement!==input)input.focus({preventScroll:true});
     activateTyping();
   }
 });
 input.addEventListener('focus',()=>{
   if(innerWidth<721&&!pop.open){togglePopout();return}
   activateTyping();
 });
 input.addEventListener('input',activateTyping);
 input.addEventListener('blur',()=>{typing=false;typingReturnUntil=0;animations.clear();fxctx.clearRect(0,0,fx.width,fx.height);scheduler()});
 // Intentional scrolling wins over the short focus handoff.
 const cancelTypingReturn=()=>{if(typingReturnUntil){typingReturnUntil=0;scheduler()}};
 window.addEventListener('wheel',cancelTypingReturn,{passive:true});
 window.addEventListener('touchmove',cancelTypingReturn,{passive:true});
 input.addEventListener('keydown',pressKey);input.addEventListener('keyup',releaseKey);
 window.addEventListener('blur',()=>{animations.clear();fxctx.clearRect(0,0,fx.width,fx.height)});
 function showAnswer(p,text,gen){
   const fullText=String(text);
   if(!motionOn()){p.textContent=fullText;announce.textContent=fullText;scrollToEnd();return Promise.resolve()}
   return new Promise(resolve=>{
     let i=0;
     function step(){if(gen!==generation){resolve();return}i=Math.min(i+8,fullText.length);p.textContent=fullText.slice(0,i);scrollToEnd();if(i<fullText.length&&motionOn())messageTimer=setTimeout(step,20);else{p.textContent=fullText;announce.textContent=fullText;resolve()}}
     step();
   });
 }
 async function ask(question){
   const q=String(question||'').trim().slice(0,600);if(!q||busy)return;
   finishIntro();const gen=++generation;busy=true;send.disabled=true;input.value='';suggestions.hidden=true;
   addMessage('user',q);const result=addMessage('assistant','Thinking');result.row.classList.add('thinking');scrollToEnd();announce.textContent='Preparing an answer';
   let answer;const context=previousQuestion;previousQuestion=q;
   try{
     const response=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:q,previousQuestion:context}),signal:AbortSignal.timeout(19000)});
     if(!response.ok)throw Error('request');
     answer=await response.json();if(typeof answer.answer!=='string')throw Error('answer');
   }catch{answer={answer:PortfolioKnowledge.answer(PortfolioKnowledge.followUp(q,context)),mode:'local',reason:'Preview mode'}}
   if(gen!==generation)return;
   result.row.classList.remove('thinking');syncMode(answer.mode,answer.mode==='local'&&answer.reason==='API key not configured'?'no API key':answer.reason);
   await showAnswer(result.p,answer.answer,gen);
   if(gen===generation){busy=false;send.disabled=false}
 }
 form.addEventListener('submit',e=>{e.preventDefault();ask(input.value)});
 suggestions.querySelectorAll('button[data-question]').forEach(b=>b.addEventListener('click',()=>ask(b.dataset.question)));
 el('terminal-reset').addEventListener('click',()=>{generation++;previousQuestion='';busy=false;send.disabled=false;messages.textContent='';suggestions.hidden=false;input.value='';finishIntro();announce.textContent='Conversation cleared';readStatus()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){animations.clear();fxctx.clearRect(0,0,fx.width,fx.height)}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.activeElement===input){input.blur();typing=false;scheduler()}});
 readStatus();
 window.Phase6={advance,getPose,prepare,renderKeys,setScheduler(fn){scheduler=fn},setPrepareOnDemand(fn){prepareOnDemand=fn},setTypingViewRequest(fn){requestTypingView=fn},get isOpen(){return opened},get ready(){return ready}};
})();
