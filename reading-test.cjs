'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const files=[],local=new Map(),cache=new Map(),nodes={};
let requests=0,offline=false,turns=0,resize;
const $=key=>nodes[key]??={
  style:{setProperty(){}},dataset:{},value:'',clientWidth:800,clientHeight:130,
  children:[],isConnected:true,querySelectorAll(){return [];},append(node){this.children.push(node);},
  set innerHTML(text){
    this.html=text;
    if(key==='#scriptPages')this.children=text.split(/(?=<div class="scriptLeaf)/).filter(Boolean).map(outerHTML=>({outerHTML}));
  },
  get innerHTML(){return this.html||'';},
  get scrollHeight(){return Math.ceil(this.innerHTML.length/40)*18;},
  animate(){
    turns++;
    const effect={cancel(){effect.onfinish=null;}};
    queueMicrotask(()=>effect.onfinish?.());return effect;
  }
};
const ctx=vm.createContext({
  Blob,Response,AbortController,console,setTimeout,clearTimeout,$,assert,
  window:{libraryReady:true,addEventListener(){}},panel:$('#panel'),world:{},home:{},panelCleanup:null,
  document:{createElement:()=>({setAttribute(){},animate:$('#scriptPages').animate})},
  popup(title,html){$('#panel').innerHTML=html;},ResizeObserver:class{constructor(cb){resize=cb;}observe(){}disconnect(){}},
  localStorage:{setItem:(key,v)=>local.set(key,JSON.parse(v))},
  remember(k,v){local.set('inkwood.'+k,v);return true;},preference:(k,v)=>local.get('inkwood.'+k)??v,
  caches:{open:async()=>({match:async url=>cache.get(url)?.clone(),put:async (url,r)=>cache.set(url,r)})},
  digitalDesk(){},ebookStore:async()=>files,
  fetch:async url=>{
    requests++;
    if(offline)throw Error('offline');
    const [,book,chapter]=url.match(/([A-Z0-9]{3})\/(\d+)$/);
    return Response.json({verses:Array.from({length:27},(_,i)=>({
      book_id:book,chapter:Number(chapter),verse:i+1,text:'Test '+(i+1)+' <em> words for a mock verse on a printed page.'
    }))});
  }
});
const run=code=>vm.runInContext(code,ctx);
for(const file of ['books','model','editions','covers','adviser','bible'])run(fs.readFileSync(file+'.js','utf8'));
const settle=()=>new Promise(r=>setImmediate(r));
(async()=>{
  run('const state=seed();function pageLabel(b){return String(b.total);} loadJackets=()=>{};');
  files.push({id:1,name:'Team_Communication.pdf'},{id:2,name:'reading.txt',text:true,blob:new Blob(['A guide to Python programming'])},
    {id:3,name:'notes.pdf',topics:'cozy novel'},{id:4,name:'copy.pdf'});
  run("remember('copy.7.'+bookKey('Inkheart','Cornelia Funke'),4)");
  const {items}=await run('readingItems(state.books)');
  ctx.items=items;
  assert.equal(items.length,37);
  const plan=prompt=>run('readingPlan('+JSON.stringify(prompt)+',items)');
  const result=plan('My internship starts in January. I want to work on communication skills and read novels in my free time.');
  assert(result.chosen.some(c=>c.book?.title==='Talk Like TED'));
  assert(result.chosen.some(c=>c.file?.id===1));
  assert(result.chosen.some(c=>c.meta.includes('Fiction')));
  assert(!result.chosen.some(c=>c.book?.shelf===1));
  assert(!plan('fantasy novels, no horror').chosen.some(c=>c.meta.includes('Horror')));
  assert(plan('20 minutes for Python').chosen.some(c=>c.file?.id===2));
  assert(plan('a calming cozy novel').chosen.some(c=>c.file?.id===3));
  assert(plan('fantasy').chosen.some(c=>c.file?.id===4&&c.book.title==='Inkheart'));
  assert(plan('science fiction only').chosen.every(c=>c.meta.includes('Science fiction')));
  assert(plan('public speaking').chosen.length);
  assert(plan('organic gardening').chosen.length===0);
  assert(run("readingPlan('work habits',items,true).chosen.some(c=>c.book?.title==='Atomic Habits')"));
  run("readingAdviser('communication skills and novels')");
  await settle();
  assert.match($('#readPicks').innerHTML,/Walk to rack/);
  assert.match($('#readPicks').innerHTML,/Read e-book/);
  assert.equal(requests,0);
  run(`
    assert.equal(bibleBooks.length,66);
    assert.equal(bibleBooks.reduce((n,b)=>n+b[2],0),1189);
    const first={version:'web',book:0,chapter:1};
    assert.equal(chapterStep(first,-1),null);
    assert.equal(chapterStep({...first,book:65,chapter:22},1),null);
    assert.equal(chapterStep({...first,book:1},-1).chapter,50);
    assert.equal(chapterStep({...first,book:38,chapter:4},1).book,39);
    const line=Array.from({length:431},(_,i)=>({verse:i,text:'word'}));
    for(const count of [1,3,6,112,231,900]){
      const pages=scripturePages(line,(s,e)=>e-s<=count);
      assert.equal(pages.length,Math.ceil(line.length/count));
      assert.equal(pages.at(-1).end,line.length);
      pages.forEach((p,i)=>assert.equal(p.start,i*count));
    }
    bibleReader();
  `);
  await settle();
  assert.match($('#pageCount').textContent,/Genesis 1 · 1–2/);
  assert.match($('#scriptPages').innerHTML,/&lt;em&gt;/);
  $('#later').onclick();await settle();
  assert.equal(turns,1);
  assert.match($('#pageCount').textContent,/3–4/);
  $('#saveMark').onclick();
  const saved=local.get('inkwood.bibleBookmark');
  assert(saved.word>0);
  $('#binding').clientWidth=360;resize();
  assert.match($('#pageCount').textContent,/ · 3 \//);
  $('#earlier').onclick();await settle();
  assert.equal(turns,2);
  $('#translation').value='kjv';$('#scriptBook').value='42';$('#scriptBook').onchange();$('#scriptChapter').value='3';
  $('#passageForm').onsubmit({preventDefault(){}});await settle();
  assert.match($('#pageCount').textContent,/John 3/);
  assert.equal(local.get('inkwood.passage').version,'kjv');
  offline=true;
  $('#readMark').onclick();await settle();
  assert.equal(requests,2);
  assert.equal(local.get('inkwood.passage').word,saved.word);
  $('#scriptChapter').value='2';$('#passageForm').onsubmit({preventDefault(){}});await settle();
  assert.match($('#scriptStatus').textContent,/Cannot open Genesis 2/);
  assert.equal(local.get('inkwood.passage').chapter,1);
  run('panelCleanup()');
  assert.equal($('#panel').onkeydown,null);
  console.log('Passed local reading plans, linked files, Bible navigation, page turns, bookmarks and offline chapter tests.');
})().catch(e=>{console.error(e);process.exitCode=1;});
