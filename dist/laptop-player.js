/* Geometry and bounded decoding for the physical Blender frame sequence. */
(() => {
  const sourceWidth=1280,sourceHeight=810;
  function quadTransform(corners,w,h,sw=1000,sh=625){
    const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=corners.map(([x,y])=>[x*w,y*h]);
    const dx1=x1-x2,dx2=x3-x2,dx3=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,dy3=y0-y1+y2-y3;
    const det=dx1*dy2-dx2*dy1;
    if(Math.abs(det)<1e-6)return null;
    const g=(dx3*dy2-dx2*dy3)/det,j=(dx1*dy3-dx3*dy1)/det;
    return [(x1-x0+g*x1)/sw,(y1-y0+g*y1)/sw,0,g/sw,(x3-x0+j*x3)/sh,(y3-y0+j*y3)/sh,0,j/sh,0,0,1,0,x0,y0,0,1];
  }
  // Keep decoded frame memory proportional to the screen and device capability.
  // RGBA estimates include the 45 opener frames; source artwork is never altered.
  function chooseDecodeProfile({cssWidth,dpr=1,viewportWidth=cssWidth,memory,cores,saveData=false,count=45}){
    const compact=viewportWidth<721||memory<=4||cores<=4||saveData;
    const budget=compact?52:memory>=8?138:104; // MiB; excludes small auxiliary typing pass
    const budgetWidth=Math.floor(Math.sqrt(budget*1024*1024/(count*4*sourceHeight/sourceWidth))/64)*64;
    const requested=Math.ceil(cssWidth*Math.min(dpr,compact?1.5:2)/64)*64;
    const width=Math.min(sourceWidth,budgetWidth,Math.max(compact?512:832,requested));
    return {width,concurrency:saveData?2:compact?2:4,budget};
  }
  // Decode coarse anchors first, then fill every intervening frame. On a slow
  // or failed connection this yields a usable, spatially distributed fallback.
  function framePriority(count){
    if(count<=2)return Array.from({length:count},(_,i)=>i);
    const order=[0,count-1];
    for(let stride=8;stride>=1;stride/=2)for(let i=stride;i<count-1;i+=stride)if(!order.includes(i))order.push(i);
    return order;
  }
  async function decodeFrameSequence(count,url,{width=sourceWidth,concurrency=4,onProgress=()=>{},onFrame=()=>{},order,deadlineMs=Infinity,fallbackUrl}={}){
    const height=Math.round(width*sourceHeight/sourceWidth),frames=new Array(count);
    let next=0,settled=0,ready=0;
    const queue=order||Array.from({length:count},(_,i)=>i);
    const deadline=Date.now()+deadlineMs;
    async function decode(i,attempt){
      const abort=new AbortController();
      const remaining=deadline-Date.now();
      if(remaining<=0)throw Error('Frame loading deadline reached');
      const timeout=setTimeout(()=>abort.abort(),Math.min(12000,remaining));
      try{
        const source=attempt&&fallbackUrl?fallbackUrl(i):url(i);
        const response=await fetch(source,{signal:abort.signal,cache:'force-cache',priority:i===0?'high':'auto'});
        if(!response.ok)throw Error('Frame HTTP '+response.status);
        const blob=await response.blob();
        if(typeof createImageBitmap==='function'){
          try{return await createImageBitmap(blob,{resizeWidth:width,resizeHeight:height,resizeQuality:'high'});}catch{}
        }
        if(typeof document==='undefined')throw Error('Worker bitmap decode unavailable');
        const objectUrl=URL.createObjectURL(blob);
        try{
          const image=new Image();image.decoding='async';image.src=objectUrl;
          await image.decode();
          // Keep an already-decoded, size-limited bitmap when the browser supports canvas.
          const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
          const context=canvas.getContext('2d');if(!context)return image;context.drawImage(image,0,0,width,height);return canvas;
        }finally{URL.revokeObjectURL(objectUrl)}
      }finally{clearTimeout(timeout)}
    }
    async function worker(){
      while(next<queue.length&&Date.now()<deadline){
        const i=queue[next++];
        for(let attempt=0;attempt<2;attempt++){
          try{frames[i]=await decode(i,attempt);ready++;onFrame(i,frames[i]);break}catch{}
        }
        settled++;onProgress(settled,count,ready);
      }
    }
    await Promise.all(Array.from({length:Math.min(count,concurrency)},worker));
    return {frames,width,height,ready};
  }
  // Transfer resized ImageBitmaps from a worker, so Chrome's fetch/decode and
  // resizing cannot stall the page's input / projected DOM. Fall back on the
  // identical decoder if worker startup, CSP, or native bitmap support fails.
  async function decodeOpeningSequence(count,url,options={}){
    if(typeof Worker!=='function'||typeof createImageBitmap!=='function')
      return decodeFrameSequence(count,url,options);
    const {onFrame=()=>{},onProgress=()=>{},fallbackUrl,order=framePriority(count),
      width=sourceWidth,concurrency=4,deadlineMs=18000}=options;
    const frames=new Array(count),height=Math.round(width*sourceHeight/sourceWidth),start=Date.now();
    let worker,ready=0,settled=0,watchdog;
    try{
      worker=new Worker('frame-worker.js');
      const result=await new Promise((resolve,reject)=>{
        watchdog=setTimeout(()=>resolve(false),deadlineMs);
        worker.onerror=()=>reject(Error('Frame worker unavailable'));
        worker.onmessageerror=()=>reject(Error('Frame transfer unavailable'));
        worker.onmessage=({data})=>{
          if(data.type==='frame'){
            if(!frames[data.index]){frames[data.index]=data.bitmap;ready++;onFrame(data.index,data.bitmap)}
            else data.bitmap?.close?.();
          }else if(data.type==='progress'){
            settled=data.settled;onProgress(settled,count,ready);
          }else if(data.type==='done')resolve(true);
          else if(data.type==='error')reject(Error('Frame worker decode failed'));
        };
        worker.postMessage({count,urls:Array.from({length:count},(_,i)=>url(i)),
          fallbackUrls:fallbackUrl?Array.from({length:count},(_,i)=>fallbackUrl(i)):null,
          order,width,concurrency,deadlineMs});
      });
      if(result&&ready===count)return {frames,width,height,ready};
    }catch{/* Main-thread fallback below. */}
    finally{clearTimeout(watchdog);worker?.terminate()}
    const remaining=order.filter(i=>!frames[i]),timeLeft=Math.max(0,deadlineMs-(Date.now()-start));
    if(remaining.length&&timeLeft>0){
      await decodeFrameSequence(count,url,{...options,order:remaining,deadlineMs:timeLeft,
        onFrame(i,bitmap){if(!frames[i]){frames[i]=bitmap;ready++;onFrame(i,bitmap)}},
        onProgress(done){onProgress(Math.min(count,settled+done),count,ready)}});
    }
    return {frames,width,height,ready};
  }
  // Terminal presence follows actually displayed physical poses, not requested
  // scroll progress; a small hysteresis prevents flicker on trackpad reversals.
  function terminalPresence(frame,wasVisible,inHero,last=44){
    return inHero&&frame>=Math.round(last*(wasVisible ? .64 : .73));
  }
  (typeof window!=='undefined'?window:self).LaptopPlayer={quadTransform,decodeFrameSequence,decodeOpeningSequence,chooseDecodeProfile,framePriority,terminalPresence};
})();
