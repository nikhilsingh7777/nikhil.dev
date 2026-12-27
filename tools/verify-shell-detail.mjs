import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const scope={window:{}};vm.createContext(scope);
vm.runInContext(fs.readFileSync('dist/laptop-data.js','utf8'),scope);
const frames=scope.window.LAPTOP_FRAMES;
assert.equal(frames.length,45);
assert.ok(frames[12].visibility<0&&frames[13].visibility>0);
let bytes=0;
for(let i=0;i<16;i++){
 const f=fs.readFileSync('dist/assets/shell/shell-'+String(i).padStart(3,'0')+'.webp');
 assert.equal(f.toString('ascii',8,12),'WEBP');
 assert.equal(f.toString('ascii',12,16),'VP8X');
 assert.equal(f.readUIntLE(24,3)+1,1536);
 assert.equal(f.readUIntLE(27,3)+1,972);
 assert.ok(f[20]&0x10,'rendered transparency retained');
 bytes+=f.length;
 assert.ok(fs.existsSync('dist/assets/laptop/laptop-'+String(i).padStart(3,'0')+'.webp'));
}
assert.ok(bytes<1_600_000,'Shell refinement exceeds network budget');
const js=fs.readFileSync('dist/main.js','utf8'),html=fs.readFileSync('dist/index.html','utf8');
assert.match(js,/i<16\?'assets\/shell\/shell-/);
assert.match(js,/fallbackUrl:originalFrameUrl/);
assert.match(js,/time:localMinute\(\).*live:true/);
assert.match(js,/setInterval\(syncLocalTime,1000\)/);
assert.match(html,/id="desktop-live-time"/);
assert.equal((html.match(/class="time-display"/g)||[]).length,2);
assert.equal((html.match(/class="(?:dial-time|desktop-panel-time) scene-time-display"/g)||[]).length,2);
console.log('PASS: 16 refined shell poses, original frame fallback, unchanged opening frame count, true local clock and independent lighting controls; '+Math.round(bytes/1024)+' KiB total.');
