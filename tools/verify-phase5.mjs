import fs from 'node:fs';
import assert from 'node:assert/strict';
const html=fs.readFileSync('dist/index.html','utf8');
const css=fs.readFileSync('dist/phase5.css','utf8');
const section=id=>html.match(new RegExp('<section[^>]*id="'+id+'"[^>]*>[\\s\\S]*?</section>'))?.[0]??'';
const stack=section('stack'),about=section('about'),life=section('life'),contact=section('contact'),projects=section('projects');
for(const word of ['RAG','LLMs','Agentic AI','PyTorch','Hugging Face','Gemma','BeautifulSoup','C++','Embeddings','Vector retrieval','Tool calling','Model inference','Evaluation','Transformers']) assert.ok(stack.includes(word),word);
assert.doesNotMatch(stack,/Claude|Gemini/i);
assert.doesNotMatch(html,/leetcode\.com|600\+ DSA|Explore more on GitHub|SELECTED PROJECTS|More than <em>just code/i);
assert.doesNotMatch(about,/data-count|3M\+|600\+|MY APPROACH/);
assert.match(about,/agentic AI/);
assert.match(life,/Leadership &amp; <em>Achievements/);
assert.equal((life.match(/class="leadership-entry"/g)||[]).length,4);
for(const file of ['organizations/cognizance.webp','organizations/eco.webp','organizations/gdsc.webp','organizations/iitr.png','stack-ai-core.webp','tech/cplusplus.png','tech/pytorch.png','tech/github.png','tech/linkedin.png']){
 assert.ok(fs.statSync('dist/assets/'+file).size>100);
 assert.ok(html.includes('assets/'+file),file);
}
assert.equal((projects.match(/class="project-card dossier/g)||[]).length,3);
assert.match(contact,/contact-stage/);
assert.match(contact,/contact-social-nav/);
assert.doesNotMatch(contact,/qr-|leetcode/i);
assert.match(html,/<canvas class="desktop-rain" id="desktop-drops"/);
assert.match(css,/canvas\.desktop-rain[^}]+animation:none!important/);
assert.match(css,/prefers-reduced-motion/);
console.log('PASS: AI toolkit, editorial intro, authentic organization marks, smaller ticket art, brand navigation, glass droplets and accessible closing motion.');
