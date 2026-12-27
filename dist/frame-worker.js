/* Worker-only decoder for unchanged, camera-registered Blender WebP frames. */
importScripts('laptop-player.js');
self.onmessage=async ({data})=>{
  const {count,urls,fallbackUrls,order,width,concurrency,deadlineMs}=data;
  try{
    if(typeof createImageBitmap!=='function')throw Error('ImageBitmap unsupported');
    await self.LaptopPlayer.decodeFrameSequence(count,i=>urls[i],{
      width,concurrency,order,deadlineMs,fallbackUrl:fallbackUrls?i=>fallbackUrls[i]:undefined,
      onFrame(index,bitmap){self.postMessage({type:'frame',index,bitmap},[bitmap])},
      onProgress(settled){self.postMessage({type:'progress',settled})}
    });
    self.postMessage({type:'done'});
  }catch{self.postMessage({type:'error'})}
};
