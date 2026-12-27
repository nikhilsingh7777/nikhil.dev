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

// Exercise the same Durable Object SQL against real SQLite locally, with
// the production routing and synchronous transaction contract.
const {DatabaseSync}=await import('node:sqlite');
const {VisitorCounter}=await import(pathToFileURL(path.resolve(config.main)).href);
assert.deepEqual(config.durable_objects.bindings,[{name:'VISITORS',class_name:'VisitorCounter'}]);
assert.deepEqual(config.migrations,[{tag:'visitors-v1',new_sqlite_classes:['VisitorCounter']}]);
const db=new DatabaseSync(':memory:');
const storage={sql:{exec(query,...args){
 const statement=db.prepare(query);
 const rows=statement.all(...args);
 return {toArray:()=>rows,one:()=>{assert.equal(rows.length,1);return rows[0]}};
}},transactionSync(fn){db.exec('BEGIN');try{const value=fn();db.exec('COMMIT');return value}catch(error){db.exec('ROLLBACK');throw error}}};
let counter=new VisitorCounter({storage});
env.VISITORS={idFromName(name){assert.equal(name,'portfolio-visitors-v1');return name},get(){return {fetch:req=>counter.fetch(req)}}};
const get=()=>worker.fetch(new Request(host+'/api/visitors'),env);
const register=id=>worker.fetch(new Request(host+'/api/visitors',{method:'POST',headers:{'Content-Type':'text/plain',Origin:host},body:id}),env);
assert.deepEqual(await (await get()).json(),{total:500,uniqueBrowsers:0,baseline:500});
const id='00000000-0000-4000-8000-000000000001',second='00000000-0000-4000-8000-000000000002';
const duplicate=await Promise.all(Array.from({length:8},()=>register(id)));
for(const res of duplicate)assert.equal((await res.json()).total,501);
assert.equal((await (await register(second)).json()).total,502);
counter=new VisitorCounter({storage}); // Reinstantiation/redeploy keeps data.
assert.equal((await (await register(id)).json()).total,502);
assert.equal((await (await get()).json()).uniqueBrowsers,2);
assert.equal((await register('bogus')).status,400);
assert.equal((await register('x'.repeat(100))).status,413);
assert.equal((await worker.fetch(new Request(host+'/api/visitors',{method:'POST',headers:{'Content-Type':'text/plain',Origin:'https://other.example'},body:id}),env)).status,403);
assert.equal((await get()).headers.get('Cache-Control'),'no-store');
assert.equal((await worker.fetch(new Request(host+'/api/visitors'),{ASSETS:env.ASSETS})).status,503);
assert.match(html,/id="visitor-eye".*id="visitor-count".*hidden/);
assert.match(html,new RegExp('visitors.js\\?v='+manifest.release));
assert.deepEqual(fs.readFileSync('dist/assets/Nikhil-Singh-Resume.pdf'),fs.readFileSync(path.join(root,manifest.assetDir,'Nikhil-Singh-Resume.pdf')));
console.log('PASS: seeded persistent visitor count, atomic duplicate registration, cross-origin and malformed request rejection, updated résumé in production assets.');
