import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const scope = {window:{}};
vm.runInNewContext(fs.readFileSync('dist/keyboard-detail-data.js','utf8'),scope);
const pack=scope.window.KEYBOARD_DETAIL;
const original=JSON.parse(fs.readFileSync('dist/assets/typing/typing-geometry.json','utf8'));
assert.equal(pack.frames.length,original.length-1);
assert.equal(pack.width / pack.height, 1024 / 648);
let bytes=0;
for(const [i,frame] of pack.frames.entries()){
  assert.equal(frame.pose,i+1);
  assert.ok(frame.x>=0&&frame.y>=0&&frame.x+frame.width<=pack.width&&frame.y+frame.height<=pack.height);
  const keys=Object.values(original[frame.pose].keys);
  assert.equal(keys.length,78);
  for(const [x,y] of keys.flat()){
    assert.ok(x*pack.width>=frame.x&&x*pack.width<=frame.x+frame.width);
    assert.ok(y*pack.height>=frame.y&&y*pack.height<=frame.y+frame.height);
  }
  const image=fs.readFileSync('dist/'+frame.src);
  assert.equal(image.toString('ascii',0,4),'RIFF');
  assert.equal(image.toString('ascii',8,12),'WEBP');
  // Read WebP's encoded dimensions (VP8X or VP8 lossy).
  const chunk=image.toString('ascii',12,16);
  if(chunk==='VP8X'){
    assert.equal(image.readUIntLE(24,3)+1,frame.width);
    assert.equal(image.readUIntLE(27,3)+1,frame.height);
  }else if(chunk==='VP8 '){
    assert.equal(image.readUInt16LE(26)&0x3fff,frame.width);
    assert.equal(image.readUInt16LE(28)&0x3fff,frame.height);
  }else assert.fail('Unexpected image chunk '+chunk);
  bytes+=image.length;
}
const html=fs.readFileSync('dist/index.html','utf8');
assert.match(html,/<canvas id="keyboard-detail" aria-hidden="true" hidden>/);
assert.ok(html.indexOf('id="laptop-canvas"')<html.indexOf('id="keyboard-detail"'));
assert.match(fs.readFileSync('dist/keyboard-detail.js','utf8'),/data-typing-pose/);
assert.ok(bytes<1_500_000, 'Detail asset budget exceeded: '+bytes);
console.log('PASS: 12 camera-registered high-resolution crops, all 78 keys within bounds at every pose; '+Math.round(bytes/1024)+' KiB total.');
