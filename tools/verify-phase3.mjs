import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync('dist/index.html','utf8');
const css=fs.readFileSync('dist/phase3.css','utf8');
const ctx={window:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('dist/laptop-data.js','utf8'),ctx);
const frames=ctx.window.LAPTOP_FRAMES;
assert.equal(frames.length,45);
for(const [i,f] of frames.entries()){
 assert.equal(f.i,i);
 assert.equal(f.corners.length,4);
 assert.ok(f.corners.flat().every(Number.isFinite));
 const name='dist/assets/laptop/laptop-'+String(i).padStart(3,'0')+'.webp';
 const b=fs.readFileSync(name);assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');
}
assert.ok(frames[0].visibility<0);
assert.ok(frames.at(-1).visibility>.96);
for(const m of html.matchAll(/(?:src|href|poster)="(assets\/[^"]+)"/g))assert.ok(fs.existsSync('dist/'+m[1]),m[1]);
for(const m of css.matchAll(/url\("(assets\/[^"]+)"\)/g))assert.ok(fs.existsSync('dist/'+m[1]),m[1]);
assert.equal((html.match(/class="stack-picture /g)||[]).length,4);
assert.equal((html.match(/class="experience-visual /g)||[]).length,2);
assert.equal((html.match(/class="project-card dossier reveal"/g)||[]).length,3);
assert.ok(!html.includes('detail-reveal')&&!html.includes('visual-overlay')&&!html.includes('desktop-notch'));
assert.ok(html.includes('id="navigation-panel" inert'));
assert.ok(html.includes('class="nav-slider"'));
console.log('PASS: all 45 physical render frames, projection metadata, file references, original toolkit/experience art, ticket artwork without overlays, and sliding menu markup.');
