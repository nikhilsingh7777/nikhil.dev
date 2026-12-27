// A first-party anonymous browser ID, not an IP address or fingerprint.
// Register once per page load; storage makes repeated visits idempotent.
(()=>{
 const eye=document.getElementById('visitor-eye'),display=document.getElementById('visitor-count');
 if(!eye||!display)return;
 const key='nikhil-portfolio-visitor-v1';
 let registration=null;
 function show(data){
   if(!Number.isSafeInteger(data?.total)||data.total<500)throw Error('Invalid counter');
   display.textContent=data.total.toLocaleString('en-US');
   display.title=Number(data.uniqueBrowsers).toLocaleString('en-US')+' tracked unique browsers + 500 starting count';
   display.setAttribute('aria-label',display.title);
 }
 async function count(register){
   let id;
   if(register){
     try{
       id=localStorage.getItem(key);
       if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id||'')){
         id=crypto.randomUUID();localStorage.setItem(key,id);
       }
     }catch{ id=null; } // Never inflate the count if browser storage is blocked.
   }
   const res=await fetch('/api/visitors',{method:id?'POST':'GET',...(id?{headers:{'Content-Type':'text/plain'},body:id}:{}),cache:'no-store',signal:AbortSignal.timeout(8000)});
   if(!res.ok)throw Error('Counter unavailable');
   const data=await res.json();show(data);
 }
 function register(){return registration??=(count(true).catch(()=>{registration=null;}));}
 // Do not compete with the critical Blender opening frames.
 setTimeout(register,1500);
 eye.addEventListener('click',async()=>{
   const opening=display.hidden;
   display.hidden=!opening;eye.setAttribute('aria-expanded',String(opening));
   eye.setAttribute('aria-label',opening?'Hide visitor counter':'Show visitor counter');
   if(!opening)return;
   try{
     await register();
     await count(false);
   }catch{display.textContent='—';display.title='Visitor count temporarily unavailable';display.setAttribute('aria-label',display.title);}
 });
})();
