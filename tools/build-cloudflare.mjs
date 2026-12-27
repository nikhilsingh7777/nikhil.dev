import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

// Produce a separate deterministic public deployment. No existing Blender
// frames, camera geometry, animation sources, or private Site build change.
const source='dist', output='.cloudflare-build', publicDir=path.join(output,'public');
const excluded=new Set(['client','server','.openai']);
function listFiles(dir,relative=''){
  return fs.readdirSync(dir,{withFileTypes:true})
    .filter(entry=>!entry.name.startsWith('.')&&!(relative===''&&excluded.has(entry.name)))
    .flatMap(entry=>{
      const rel=path.posix.join(relative,entry.name);
      return entry.isDirectory()?listFiles(path.join(dir,entry.name),rel):entry.isFile()?[rel]:[];
    }).sort();
}
const files=listFiles(source);
const hash=createHash('sha256');
for(const file of files){hash.update(file+'\0');hash.update(fs.readFileSync(path.join(source,file)));}
const release=hash.digest('hex').slice(0,16),assetDir='assets-'+release;
fs.rmSync(output,{recursive:true,force:true});
fs.mkdirSync(publicDir,{recursive:true});
for(const file of files){
  const isAsset=file.startsWith('assets/');
  const target=path.join(publicDir,isAsset?file.replace(/^assets\//,assetDir+'/'):file);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  if(!isAsset&&/\.(?:html|css|js)$/.test(file)){
    let body=fs.readFileSync(path.join(source,file),'utf8').replaceAll('assets/',assetDir+'/');
    if(file.endsWith('.html'))body=body.replace(/(src|href)="([^"\/?#]+\.(?:js|css))"/g,(m,attr,url)=>attr+'="'+url+'?v='+release+'"');
    body=body.replaceAll("'frame-worker.js'","'frame-worker.js?v="+release+"'")
      .replaceAll("'laptop-player.js'","'laptop-player.js?v="+release+"'");
    fs.writeFileSync(target,body);
  }else fs.copyFileSync(path.join(source,file),target);
}
fs.writeFileSync(path.join(publicDir,'_headers'),
  '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n\n/'+assetDir+'/*\n  Cache-Control: public, max-age=31536000, immutable\n');
fs.writeFileSync(path.join(output,'worker.mjs'),fs.readFileSync('dist/portfolio-knowledge.js','utf8')+'\n'+fs.readFileSync('worker/index.js','utf8'));
fs.writeFileSync(path.join(output,'release.json'),JSON.stringify({release,assetDir,files:files.length},null,2));
console.log('Cloudflare production bundle: '+files.length+' files, '+assetDir);
