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
  async function decodeFrameSequence(count,url,{width=sourceWidth,concurrency=4,onProgress=()=>{}}={}){
    const height=Math.round(width*sourceHeight/sourceWidth),frames=new Array(count);
    let next=0,settled=0,ready=0;
    async function decode(i){
      const abort=new AbortController();
      const timeout=setTimeout(()=>abort.abort(),12000);
      try{
        const response=await fetch(url(i),{signal:abort.signal,cache:'force-cache'});
        if(!response.ok)throw Error('Frame HTTP '+response.status);
        const blob=await response.blob();
        if(typeof createImageBitmap==='function'){
          try{return await createImageBitmap(blob,{resizeWidth:width,resizeHeight:height,resizeQuality:'high'});}catch{}
        }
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
      while(next<count){
        const i=next++;
        for(let attempt=0;attempt<2;attempt++){
          try{frames[i]=await decode(i);ready++;break}catch{}
        }
        settled++;onProgress(settled,count,ready);
      }
    }
    await Promise.all(Array.from({length:Math.min(count,concurrency)},worker));
    return {frames,width,height,ready};
  }
  window.LaptopPlayer={quadTransform,decodeFrameSequence};
})();
