import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const build=()=>execFileSync(process.execPath,['tools/build-cloudflare.mjs'],{encoding:'utf8'});
build();
let root='.cloudflare-build/public';
const config=JSON.parse(fs.readFileSync('wrangler.jsonc','utf8'));
const manifest=JSON.parse(fs.readFileSync('.cloudflare-build/release.json','utf8'));
assert.equal(config.name,'nikhil-dev');
assert.deepEqual(config.assets.run_worker_first,['/api/*']);
assert.equal(config.assets.directory,root);
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.match(html,new RegExp(manifest.assetDir+'/shell/shell-000.webp'));
assert.match(html,new RegExp('main.js\\?v='+manifest.release));
assert.match(fs.readFileSync(path.join(root,'laptop-player.js'),'utf8'),new RegExp('frame-worker.js\\?v='+manifest.release));
const headers=fs.readFileSync(path.join(root,'_headers'),'utf8');
assert.match(headers,new RegExp('/'+manifest.assetDir+'/\\*'));
assert.match(headers,/max-age=31536000, immutable/);
assert.ok(!fs.existsSync(path.join(root,'.env'))&&!fs.existsSync(path.join(root,'assets')));
for(const dir of ['laptop','shell','typing','keyboard-detail']){
 for(const file of fs.readdirSync('dist/assets/'+dir)){
  assert.deepEqual(fs.readFileSync('dist/assets/'+dir+'/'+file),fs.readFileSync(path.join(root,manifest.assetDir,dir,file)),file);
 }
}
build();
assert.equal(JSON.parse(fs.readFileSync('.cloudflare-build/release.json','utf8')).release,manifest.release);
const {default:worker}=await import(pathToFileURL(path.resolve(config.main)).href);
const env={ASSETS:{fetch:req=>new Response('asset '+new URL(req.url).pathname)}};
const host='https://nikhil-dev.example';
let result=await worker.fetch(new Request(host+'/api/status'),env);
assert.equal((await result.json()).mode,'local');
result=await worker.fetch(new Request(host+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json','Origin':host},body:JSON.stringify({question:'tell me about your procts'})}),env);
const answer=await result.json();
assert.equal(answer.mode,'local');assert.ok(answer.answer.length>40);
result=await worker.fetch(new Request(host+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json','Origin':'https://other.example'},body:'{"question":"projects"}'}),env);
assert.equal(result.status,403);
result=await worker.fetch(new Request(host+'/'+manifest.assetDir+'/shell/shell-000.webp'),env);
assert.ok((await result.text()).includes(manifest.assetDir));
console.log('PASS: Cloudflare production build, deterministic versioned CDN assets, original Blender pixels, same-origin Worker routes, secret-free AI fallback.');
