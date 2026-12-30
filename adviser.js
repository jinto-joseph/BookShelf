'use strict';
// Prompt and catalog text share the same intent vocabulary. Only local entries
// can become recommendations. The last column is a concrete reading exercise.
const readingTopics=[
  ['Communication','communication|communicate|conversation|soft skills?|people skills?|networking|social skills?|interpersonal|listening|speaking|confidence|friends|talk like ted|talking|shy|english|interviews?|teamwork|connect with people|make friends|talk to people|talking to people|social anxiety','Try one idea in a conversation with a teammate.'],
  ['Presentations','presentations?|presenting|public speaking|talk like ted|stage fright|speeches|pitching|speaking in public|give a talk|speaking on stage','Explain a project out loud in one minute.'],
  ['Focus & habits','habits?|productivity|consistency|procrastination|procrastinating|discipline|routines?|time management|focus|study skills?|motivation|motivated|self improvement|goals?|organized','Pick one small routine to try tomorrow.'],
  ['Technology','programming|coding|code|software|computer science|computers?|tech|technology|engineering|web development|python|javascript|java|algorithms?|data structures?|machine learning|ai|react|sql|cybersecurity|developer','Try a small example before starting the next section.'],
  ['Work & leadership','career|leadership|team management|workplace|business|internships?|management|entrepreneurship|job search','Write down a question to ask your mentor.'],
  ['Money','money|investing|budgeting|saving|finance|financial|salary|paycheck|wealth','Note one idea you want to revisit.'],
  ['Personal growth','self help|self development|personal growth|mindset|personal development|self esteem','Choose a single idea to practice this week.'],
  ['Mind & behavior','psychology|psychotherapy|hypnotism|subconscious|human behavior|human behaviour|mind','Look for one example in everyday life.'],
  ['Quiet & comfort','cozy|cosy|calm|gentle|stress|stressed|stressful|anxious|anxiety|burnout|burnt out|overwhelmed|peaceful|tired|sad|comfort|comforting|relax|relaxing|light read|light novel|lighthearted|rough week|long day|difficult day|happy|wholesome|morisaki|ikigai|feel good|healing|uplifting|wind down','Settle in for a few quiet pages.'],
  ['Fiction','fiction|novels?|stories|story|leisure|escape|fun|free time|spare time|unwind|for pleasure|after work|entertainment|fictional','Take a break with a story.'],
  ['Fantasy','fantasy|magic|magical|adventure|witches|wizard|dragons?|inkheart','Step into a different world.'],
  ['Romance','romance|romantic|love story|love stories|rom com','Start with a chapter and meet the characters.'],
  ['Suspense','thrillers?|mystery|crime|detective|suspense|exciting|page turner|bored','See which clues you notice first.'],
  ['Horror','horror|scary|ghosts?|spooky|dracula|ouija|frightening','Save this for when you want something eerie.'],
  ['Science fiction','science fiction|sci fi|time travel|dystopian|space opera','Explore a speculative world.'],
  ['Science','science|physics|cosmos|space|universe|astronomy|astrophysics|planets?|moon|curious|black holes?','Follow one question that interests you.'],
  ['History & lives','history|biography|memoir|autobiography|historical|true stories','Find a life experience you can relate to.'],
  ['Meaning & purpose','philosophy|purpose|meaning|direction|inspiration|inspiring|hope|lost|ikigai|alchemist','Pause to reflect on one passage.'],
  ['Faith','bible|faith|religion|christian|spirituality|spiritual|devotional|prayer|scripture|god','Set aside a few minutes for reflection.'],
  ['Relationships','relationships?|family|friendship|heartbreak|breakup|lonely','Notice how the author describes connection.'],
  ['Poetry','poetry|poems?|verse','Read a few lines aloud.']
].map(([name,terms,tip])=>({name,test:new RegExp('\\b(?:'+terms+')\\b'),tip}));
const readingExamples=[
  ['Internship + novels','My internship starts in January. I want better communication skills and work habits, plus a relaxing novel for my free time.'],
  ['Unwind','I am tired after classes and want a cozy novel, no horror or thrillers.'],
  ['Study break','I have 20 minutes to learn programming and would also enjoy a fantasy story.']
];
function readingText(value){
  return normalizeBookText(value).replace(/\bnon ?fiction\b/g,'nonfiction');
}
const readingHints=new Map([
  ['talk like ted','For a project demo, practice explaining your work as a short story. Start with the problem, then show what you changed.'],
  ['how to win friends and influence people','Practice listening and asking follow-up questions. Try one technique when you meet a new teammate.'],
  ['atomic habits','Choose one tiny habit you can repeat after a daily task, such as reviewing one concept after lunch.'],
  ['more days at the morisaki bookshop','A quiet story set around a Tokyo bookshop makes a gentle change of pace after a busy day.'],
  ['inkheart','Escape into a fantasy about stories coming to life. Try a chapter after your study session.'],
  ['the psychology of money','Explore how emotions shape money choices before deciding what to do with your first paycheck.'],
  ['ikigai','Use a quiet break to think about which activities give your day a sense of purpose.']
]);
function readingPlan(prompt,items,includeWishlist=false){
  const all=readingText(prompt),excluded=new Set();
  const intents=text=>readingTopics.filter(topic=>topic.test.test(text));
  const positive=readingText(prompt.toLowerCase().replace(/\b(?:avoid|no|without|except|not|don['’]?t want|don['’]?t like|nothing)\s+([^.,;!?\n]*?)(?=\s+(?:but|and i|instead|just|only|please|give me|with|also)\b|[.,;!?\n]|$)/g,(_,negative)=>{
    for(const t of intents(readingText(negative)))excluded.add(t.name);
    return ' ';
  }));
  const work=/\b(internships?|job|career|upskill|interviews?|placement|office|professional|new role)\b/.test(positive);
  const short=/\b(short|quick|busy|minutes?|mins?|commute|little time)\b/.test(positive);
  const minutes=positive.match(/\b(\d{1,3})\s*(?:mins?|minutes?)\b/)?.[1];
  const words=new Set(positive.split(' ').filter(w=>w.length>2&&!/^(?:the|have|would|like|read|reading|what|your|you|going|book|books|ebook|ebooks|about|need|want|for|and|some|from|something|please|this|with|that|can|recommend|how|time|more|free|not|one|but|also|any|which|very|into|after|before|next|best|now|start|year)$/.test(w)));
  const requested=intents(positive).map(t=>t.name);
  const leisure=['Fiction','Fantasy','Romance','Suspense','Horror','Science fiction'];
  const relax=requested.includes('Quiet & comfort');
  const technical=requested.includes('Technology');
  const goals=requested.filter(name=>!(name==='Science'&&(technical||requested.includes('Science fiction'))));
  const specific=leisure.slice(1).filter(n=>requested.includes(n));
  const techTerms=positive.match(/\b(python|javascript|java|react|sql|machine learning|data structures|algorithms?|cybersecurity)\b/g)||[];
  if(work){
    for(const name of ['Communication','Focus & habits'])if(!goals.includes(name))goals.push(name);
  }
  if(relax&&!goals.some(g=>leisure.includes(g))&&!/nonfiction/.test(positive))goals.push('Fiction');
  if(/\bnonfiction\b/.test(positive))excluded.add('Fiction');
  const reread=/\b(reread|re read|read again|finished books)\b/.test(positive);
  const candidates=[];
  for(const item of items){
    const b=item.book;
    if(b&&!item.file&&((b.shelf===1&&!includeWishlist)||b.shelf===5))continue;
    if(b&&b.shelf===2&&!reread)continue;
    const title=readingText([b?.title,b?.author,item.file?.name].join(' '));
    const fields=readingText([title,b?.genre,b?.subjects,item.file?.topics].join(' '));
    const meta=intents(fields).map(t=>t.name);
    const sampleText=readingText(item.sample||'');
    const sample=intents(sampleText).map(t=>t.name);
    if(meta.some(name=>excluded.has(name))||(!meta.length&&sample.some(name=>excluded.has(name))))continue;
    const isStory=leisure.some(name=>meta.includes(name))||(!meta.length&&sample.includes('Fiction'));
    if(positive.includes('malayalam')&&!/malayalam|[ഀ-ൿ]|nimna vijay|joseph annamkutty|akhil p dharmajan|binish puthuppanam|n mohanan/.test(fields))continue;
    if(specific.length&&isStory&&!specific.some(g=>meta.includes(g)||sample.includes(g)))continue;
    if(techTerms.length&&!techTerms.some(term=>(' '+fields+' '+sampleText+' ').includes(' '+term+' '))){
      if(meta.includes('Technology')||sample.includes('Technology'))continue;
    }
    if(!meta.includes('Fiction')&&isStory)meta.push('Fiction');
    if(excluded.has('Fiction')&&isStory)continue;
    if(relax&&meta.some(n=>['Horror','Suspense'].includes(n)&&!goals.includes(n)))continue;
    const shared=[...new Set(fields.split(' ').filter(w=>words.has(w)))];
    const remaining=b?.total?Math.max(0,b.total-b.page):0;
    const weight=(isStory&&readingHints.has(readingText(b?.title||''))?1.6:0)+
      (b?.favorite?1:0)+(b?.shelf===0?1:0)+(b?.rating||0)*.12+
      (short&&remaining?Math.max(0,2-remaining/150):0);
    const hits=goals.filter(n=>meta.includes(n)||sample.includes(n));
    candidates.push({...item,meta,sample,shared,hits,weight});
  }
  const chosen=[],used=new Set();
  function pick(goal,source){
    const rank=candidates.filter(c=>!used.has(c)&&(!source||!!c.file===(source==='file'))).map(c=>{
      if(goal&&!c.hits.includes(goal))return null;
      if(!goal&&!c.hits.length&&(goals.length||(!c.shared.length&&!short&&words.size)))return null;
      const isStory=c.meta.includes('Fiction');
      const score=c.weight+c.shared.length*3+c.hits.length*2+(c.meta.includes(goal)?5:0)+
        (relax&&isStory&&c.meta.includes('Quiet & comfort')?5:0)+
        (work&&goal==='Communication'&&c.meta.includes('Presentations')?1:0);
      return {c,score};
    }).filter(Boolean).sort((a,b)=>b.score-a.score);
    if(!rank.length)return;
    const c=rank[0].c;
    used.add(c);
    const reason=goal||c.hits[0],topic=readingTopics.find(t=>t.name===reason);
    const label=reason||(c.shared.length?'Matches “'+c.shared.slice(0,3).join(' ')+'”':short?'Short session':'From your library');
    const evidence=c.meta.includes(reason)?'':c.sample.includes(reason)?'Found in the text preview. ':'';
    const hint=readingHints.get(readingText(c.book?.title||''));
    chosen.push({...c,label,tip:evidence+(hint||topic?.tip||'Try the opening pages to see if it fits.')});
  }
  // Reserve space for different needs before adding alternatives or formats.
  const priority=goals.filter(g=>g!=='Fiction'&&g!=='Quiet & comfort');
  if(goals.includes('Fiction'))priority.push('Fiction');
  if(relax)priority.push('Quiet & comfort');
  for(const g of priority){
    if(chosen.length>=4)break;
    if(g==='Fiction'&&chosen.some(c=>c.meta.includes('Fiction')))continue;
    if(chosen.some(c=>c.meta.includes(g))&&g!=='Focus & habits')continue;
    pick(g);
  }
  if(!chosen.some(c=>c.file))pick(null,'file');
  if(!chosen.some(c=>!c.file))pick(null,'book');
  while(chosen.length<5){
    const before=chosen.length;pick(null);if(before===chosen.length)break;
  }
  const missing=goals.filter(g=>requested.includes(g)&&!candidates.some(c=>c.hits.includes(g))&&!excluded.has(g)&&
    !(work&&g==='Work & leadership')&&!(relax&&g==='Fiction'&&!requested.includes(g)));
  return {chosen,missing,minutes,work};
}

async function readingItems(books){
  let docs=[],unavailable=false;
  try{docs=await ebookStore();}catch{unavailable=true;}
  const links=new Map();
  for(const b of books){
    const id=preference('copy.'+b.index+'.'+bookKey(b.title,b.author),null);
    if(id)links.set(id,b);
  }
  const items=[],matched=new Set();
  for(const file of docs){
    const title=readingText(file.name.replace(/\.(pdf|txt)$/i,''));
    const book=links.get(file.id)||books.find(b=>readingText(b.title)===title);
    if(book)matched.add(book);
    let sample='';
    if(file.text)try{sample=await file.blob.slice(0,4096).text();}catch{}
    items.push({file,book,sample});
  }
  for(const book of books)if(!matched.has(book))items.push({book});
  return {items,unavailable};
}

function readingAdviser(previous='',wishlist=false){
  if(!window.libraryReady)return;
  popup('What should I read next?',`
    <form id="adviceForm">
      <label for="readPrompt">Tell me about your mood, plans or a skill you’d like to build.</label>
      <textarea id="readPrompt" rows="3" maxlength="1200" required placeholder="My internship starts in January. I want to communicate better and relax with a novel after work."></textarea>
      <div class="ideaRow">${readingExamples.map(([name],i)=>`<button type="button" data-idea="${i}">${name}</button>`).join('')}</div>
      <label class="wishOption"><input type="checkbox" id="suggestWish"> Include my wishlist</label>
      <div class="adviceGo"><span class="fine">Local matching · Your prompt stays here</span><button class="save">Recommend books</button></div>
    </form>
    <div id="readPicks" aria-live="polite"></div>
    <p class="fine">Uses shelf details, e-book names, topics and the opening of text files. Add topics in My e-books to help match PDFs. Finished titles appear only when you ask to reread.</p>`,'adviser');
  const input=$('#readPrompt'),output=$('#readPicks'),form=$('#adviceForm');
  const include=$('#suggestWish');include.checked=wishlist;
  let sequence=0;
  async function recommend(){
    const request=++sequence,prompt=input.value.trim();
    if(!prompt){output.textContent='Describe a goal or try one of the examples.';return;}
    output.textContent='Checking your shelves and e-books…';
    const {items,unavailable}=await readingItems(state.books);
    if(!output.isConnected||!window.libraryReady||request!==sequence)return;
    const {chosen,missing,minutes,work}=readingPlan(prompt,items,include.checked);
    const count=items.filter(i=>i.file).length;
    output.innerHTML=`<div class="adviceSummary">${work?'Internship & career picks':'Your reading list'}${minutes?' · '+minutes+' min available':''}
      <small>${state.books.length} shelf records · ${unavailable?'E-book storage unavailable':count+' imported e-books'}</small></div>`+
      (missing.length?`<p class="fine">No direct matches for ${esc(missing.join(', '))}.</p>`:'')+
      (chosen.length?chosen.map(({book:b,file,label,tip},i)=>{
        const title=b?.title||file.name.replace(/\.(pdf|txt)$/i,'');
        return `<article class="pick">
          <div class="pickArt" ${b?'style="'+paint(b)+'"':''}>${b?jacket(b):'<span>'+ (file.text?'TXT':'PDF')+'</span>'}</div>
          <div><small>${esc(label)} · ${file?(b?'Shelf + e-book':'E-book'):esc(shelves[b.shelf][0])}</small>
          <h3>${esc(title)}</h3>
          ${b?`<span class="fine">${esc(b.author)} · ${esc(pageLabel(b))}${b.page?' · On page '+b.page:''}</span>`:''}
          <p>${esc(tip)}</p><div class="ideaRow">
          ${file?`<button data-readfile="${i}">Read e-book</button>`:''}
          ${b?`<button data-record="${i}">Book details</button>`:''}
          ${b&&world&&!home.hidden?`<button data-walkto="${i}">Walk to rack</button>`:''}
          </div></div></article>`;
      }).join(''):'<p>No matching unread titles here yet. Try another interest, ask to reread or import a file.</p>')+
      '<button id="browseFiles">My e-books →</button>';
    loadJackets(output);
    $('#browseFiles').onclick=digitalDesk;
    output.onclick=e=>{
      const {record,walkto,readfile}=e.target.dataset;
      if(record!==undefined){dismiss();detail(chosen[record].book);}
      if(walkto!==undefined)walkToTitle(chosen[walkto].book);
      if(readfile!==undefined)readLocalFile(chosen[readfile].file,output,()=>readingAdviser(prompt,include.checked));
    };
  }
  include.onchange=()=>{if(input.value.trim())recommend();};
  form.onsubmit=e=>{e.preventDefault();recommend();};
  form.querySelectorAll('[data-idea]').forEach(btn=>btn.onclick=()=>{
    input.value=readingExamples[btn.dataset.idea][1];recommend();
  });
  if(previous){input.value=previous;recommend();}
}
