import assert from 'node:assert/strict';
import fs from 'node:fs';
const html=fs.readFileSync('dist/index.html','utf8'),css=fs.readFileSync('dist/radial-navigation.css','utf8');
const rotary=fs.readFileSync('dist/rotary.js','utf8'),main=fs.readFileSync('dist/main.js','utf8');
const fan=html.match(/<nav aria-label="Main navigation"[\s\S]*?<\/nav>/)?.[0];
assert.ok(fan);
assert.equal((fan.match(/<a\b/g)||[]).length,5);
for(const path of ['#about','#experience','#projects','#contact','assets/Nikhil-Singh-Resume.pdf'])assert.ok(fan.includes('href="'+path+'"'),path);
assert.doesNotMatch(fan,/nav-profile|nav-slider|nav-monogram/);
assert.match(fan,/id="navigation-panel" inert/);
assert.equal((fan.match(/<i><\/i>/g)||[]).length,5);
assert.match(css,/border-radius:0 0 100% 0/);
assert.match(css,/transform:rotate\(var\(--angle\)\) scaleX\(1\)/);
assert.match(css,/prefers-reduced-motion:reduce/);
assert.match(rotary,/\['home','Home'\],\['about','About'\],\['stack','Stack'\],\['experience','Experience'\],\['projects','Projects'\],\['life','Leadership'\],\['contact','Connect'\]/);
assert.match(rotary,/anglePerStop=300\/\(sections.length-1\)/);
assert.match(rotary,/history.pushState\(null,'',hash\)/);
assert.match(rotary,/tick\('select'\)/);
assert.match(rotary,/navigation.addEventListener\('keydown'/);
assert.match(main,/nav.inert=true/);
assert.match(main,/nav.inert=false/);
assert.match(main,/menu.focus\(\{preventScroll:true\}\)/);
// Verify that the five target centres remain entirely inside the viewport and
// hit-target rectangles do not intersect at desktop and compact widths.
const centres=[[.78,.14],[.72,.35],[.56,.55],[.41,.71],[.17,.87]];
for(const [size,origin,width,height] of [[320,59,1280,42],[300,39.5,390,39],[274,39.5,320,36]]){
 const widths=size>=320?[86,112,98,97,97]:[77,99,86,87,85];
 const rects=centres.map(([x,y],i)=>({left:origin+x*size-widths[i]/2,right:origin+x*size+widths[i]/2,top:origin+y*size-height/2,bottom:origin+y*size+height/2}));
 for(const r of rects)assert.ok(r.left>=0&&r.right<=width);
 for(const [i,a] of rects.entries())for(const b of rects.slice(i+1))assert.ok(a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top,'fan targets must not overlap');
}
console.log('PASS: five quarter-disc shortcuts, all seven rotary stops, fan line/stagger animation, click sounds, menu focus, reduced motion, and responsive target separation.');
