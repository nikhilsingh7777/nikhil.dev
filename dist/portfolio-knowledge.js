/* Public portfolio facts; shared by the deterministic demo and the server retrieval layer. */
(function(root,factory){const knowledge=factory();if(typeof module==='object'&&module.exports)module.exports=knowledge;else root.PortfolioKnowledge=knowledge})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const docs=[
  {id:'intro',title:'About Nikhil',terms:'nikhil who tell introduce about background profile bio summary yourself student year engineer',text:'Nikhil Singh is a final-year Integrated M.Tech (Dual Degree) student in Geological Technology at IIT Roorkee (2022–2027 expected), with over one year of hands-on full-stack and backend engineering experience. He has shipped web, mobile and AI-powered software at growing startups, and is now exploring agentic AI and reliable intelligent systems.'},
  {id:'uv',title:'UV Stacks Logistics',terms:'uv stacks vayulogi logistics work experience company internship job startup full stack mobile backend api node performance postgres payments react native ios android stripe razorpay',text:'At UV Stacks Logistics (Apr–Aug 2026), Nikhil worked as a Full-Stack & Mobile Developer, intern to full-time. He launched booking, tracking and sign-in across web, iOS and Android from one TypeScript codebase; built 25+ REST APIs with four access roles; cut p95 latency 40% with PostgreSQL indexes; added idempotent payment webhook handling and shipped two production mobile releases.'},
  {id:'pathos',title:'PathosStory',terms:'pathos story pathosstory company startup experience internship job work ai rag slides presentation llm aws lambda sqs sns claude haiku cognition',text:'At PathosStory (Aug 2025–Feb 2026), Nikhil was a Software Development Engineer Intern. He built a RAG pipeline that reduced slide generation from hours to under two minutes using contributor notes and Claude Haiku. He moved two workflows to retryable AWS Lambda/SQS/SNS background jobs, and integrated Amazon Cognito authentication and live job status across React and Vue apps.'},
  {id:'festival',title:'Ticketing & room allocation',terms:'project ticket ticketing room accommodation allocation cognizance festival aws qr mongodb scalability uptime leadership',text:'For Cognizance at IIT Roorkee (Oct 2024–Mar 2026), Nikhil developed QR ticketing for 3,000+ participants with transactional duplicate-entry prevention and allocated 2,000+ rooms across 15+ hostels, cutting manual effort by 95%. The site used AWS EC2, CloudFront, Nginx and GitHub Actions and maintained 99.9% uptime during the festival month.'},
  {id:'search',title:'Authentic blog search',terms:'ai project search engine authentic blogs rag retrieval gemma distilbert huggingface classifier classify classification model python flask serper beautifulsoup summarize',text:'Nikhil built an AI search engine for authentic blogs in the GDSC community (Jun–Jul 2025). Site filters narrowed roughly 30 results to 10, DistilBERT classified pages, and quantized Gemma summarized articles that passed filtering. The stack included Python, Flask, BeautifulSoup, Serper, React, Express and MongoDB for JWT login and bookmarks.'},
  {id:'extension',title:'Input-Box Everywhere',terms:'ai project input box everywhere firefox browser extension webextensions javascript gemini summarization ai editor gdsc',text:'Input-Box Everywhere is a Firefox extension from Jun–Jul 2025. The floating text editor supported summarization and page-style changes through two Gemini commands. Focus locks and debounced event binding kept the editor stable on React re-renders.'},
  {id:'focus',title:'AI engineering focus',terms:'agentic ai agent agents current now future focus exploring learn learning langchain tools tool calling orchestration evaluation agents rag llm transformers embeddings vector store vector retrieval inference pytorch hugging face prompt engineering',text:'Nikhil is now focused on agentic AI: how language models retrieve knowledge, call tools and coordinate multi-step tasks. His portfolio highlights RAG, LLMs, PyTorch, Gemma, Hugging Face, DistilBERT and BeautifulSoup. He lists embeddings, vector retrieval, model inference, transformers, orchestration, tool calling, prompt engineering and evaluation as current focus areas. The résumé documents RAG and AI search projects, but not a completed multi-agent product.'},
  {id:'stack',title:'Engineering stack',terms:'skills stack language technologies tools code coding programming c++ cplusplus python typescript javascript react next vue frontend back end backend APIs sql postgres mongodb prisma docker aws ci cd cloud devops',text:'Nikhil works with Python, TypeScript, JavaScript, SQL and C++; React, Next.js, Vue, React Native and Tailwind; Node.js, Express, Flask, PostgreSQL, MongoDB, Prisma and JWT; and AWS EC2, Lambda, SQS, SNS, CloudFront, Docker, GitHub Actions CI/CD and Nginx.'},
  {id:'education',title:'Education',terms:'college university institute education degree iit iitr roorkee geology geological mtech graduation graduating graduate grad',text:'Nikhil studies Integrated M.Tech (Dual Degree) in Geological Technology at the Indian Institute of Technology Roorkee. His expected graduation is May 2027.'},
  {id:'leadership',title:'Leadership',terms:'leadership head club cognizance eco group ecogroup sustainability gdsc developer student club team achievement achievements',text:'Nikhil leads Cognizance web development (Dec 2025–present), overseeing a six-person team on ticketing and accommodation systems. He led Eco Group web development (Jun 2024–Jun 2025) and published two GDSC community projects in summer 2025.'},
  {id:'contact',title:'Contact',terms:'contact email connect linkedin github resume résumé hire hiring recruiter portfolio website link reach',text:'Visitors can contact Nikhil using Email me or Copy email at the bottom of the portfolio. GitHub: https://github.com/nikhilsingh7777 and LinkedIn: https://linkedin.com/in/nikhilsinghiitr. The résumé is available directly from the portfolio.'}
 ];
 const stop=new Set('a an and are about at by can could did do does for from has have how i in is it me of on or please show tell that the their this to was were what when where which who will with would you your his nikhil built made worked'.split(' '));
 const normalize=s=>String(s).toLowerCase()
   .replace(/प्रोजेक्ट(?:्स)?|परियोजन(?:ा|ाएँ|ाएं)|\b(procts|projcts|projets|projecs|projetcs|projet|projs|projectss)\b/g,'projects')
   .replace(/अनुभव|इंटर्नशिप|\b(experiance|expereince|internshps|kaam)\b/g,'experience')
   .replace(/कौशल|स्किल्स|\b(skils|skillset|techstack)\b/g,'skills')
   .replace(/पढ़ाई|शिक्षा|कॉलेज/g,'education').replace(/संपर्क|ईमेल/g,'contact')
   .replace(/कृत्रिम बुद्धिमत्ता|एआई/g,'ai').replace(/\b(batao|btao|bataiye|kya|kaun|kaise|ke|ki|ke baare mein|bare me|baare|mein|me|hai|hain|aapke|tumhare|apne)\b/g,' ');
 const tokens=s=>normalize(s).replace(/c\+\+/g,'cplusplus').match(/[a-z0-9]+/g)||[];
 function editDistance(a,b){
   let last=Array.from({length:b.length+1},(_,i)=>i);
   for(let i=1;i<=a.length;i++){let row=[i];for(let j=1;j<=b.length;j++)row[j]=Math.min(row[j-1]+1,last[j]+1,last[j-1]+(a[i-1]!==b[j-1]));last=row}
   return last[b.length];
 }
 function fuzzyMatch(t,terms){return t.length>=5&&[...terms].some(w=>w.length>=5&&Math.abs(w.length-t.length)<=1&&editDistance(t,w)===1)}
 function retrieve(query,limit=4){
   query=normalize(query);
   const q=tokens(query).filter(t=>!stop.has(t));
   const ranked=docs.map(d=>{const title=new Set(tokens(d.title)),terms=new Set(tokens(d.terms)),body=new Set(tokens(d.text));return {d,score:q.reduce((n,t)=>n+(title.has(t)?4:0)+(terms.has(t)?3:0)+(body.has(t)?1:0)+(!terms.has(t)&&fuzzyMatch(t,terms)?2:0),0)}}).sort((a,b)=>b.score-a.score);
   const specific=ranked.filter(r=>r.score>=3);
   if(!q.length||/^(hello|hi)[!. ]*$|introduce (yourself|nikhil)|about (you|him|nikhil)[.!? ]*$|^who is nikhil[.!? ]*$/i.test(query))return [docs[0],docs[6]];
   if(/work experience|internships|companies|previous roles/i.test(query))return [docs[1],docs[2]];
   if(/ai projects|ai work|artificial intelligence projects/i.test(query))return [docs[2],docs[4],docs[5],docs[6]];
   if(/projects?|what did .*build/i.test(query)&&!specific.some(r=>r.score>8))return [docs[3],docs[4],docs[5]];
   return specific.slice(0,limit).map(r=>r.d);
 }
 function answer(query){
   const matches=retrieve(query);
   if(!matches.length)return "I can help with Nikhil’s portfolio, experience, projects, AI focus, skills, education or contact information. I don’t have a reliable answer to that question in the portfolio.";
   const best=matches.slice(0,(/experience|ai projects|projects?|background/i.test(normalize(query))?4:1));
   return best.map(d=>d.text).join('\n\n');
 }
 function followUp(question,previous=''){return previous&&/^(and |what about (that|it|there)|what did (he|you) do (there|with it)|how (did|does) (he|it|that)|tell me more|more details|can you explain|aur batao|aur details|iske baare|uske baare|और बताओ|इसके बारे)/i.test(question)?previous.slice(0,300)+' — '+question:question}
 return {docs,retrieve,answer,followUp};
});
