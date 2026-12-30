'use strict';
// Standard identifiers for https://bible-api.com/data/web and /data/kjv.
const bibleBooks=[
  ["GEN","Genesis",50],
  ["EXO","Exodus",40],
  ["LEV","Leviticus",27],
  ["NUM","Numbers",36],
  ["DEU","Deuteronomy",34],
  ["JOS","Joshua",24],
  ["JDG","Judges",21],
  ["RUT","Ruth",4],
  ["1SA","1 Samuel",31],
  ["2SA","2 Samuel",24],
  ["1KI","1 Kings",22],
  ["2KI","2 Kings",25],
  ["1CH","1 Chronicles",29],
  ["2CH","2 Chronicles",36],
  ["EZR","Ezra",10],
  ["NEH","Nehemiah",13],
  ["EST","Esther",10],
  ["JOB","Job",42],
  ["PSA","Psalms",150],
  ["PRO","Proverbs",31],
  ["ECC","Ecclesiastes",12],
  ["SNG","Song of Solomon",8],
  ["ISA","Isaiah",66],
  ["JER","Jeremiah",52],
  ["LAM","Lamentations",5],
  ["EZK","Ezekiel",48],
  ["DAN","Daniel",12],
  ["HOS","Hosea",14],
  ["JOL","Joel",3],
  ["AMO","Amos",9],
  ["OBA","Obadiah",1],
  ["JON","Jonah",4],
  ["MIC","Micah",7],
  ["NAM","Nahum",3],
  ["HAB","Habakkuk",3],
  ["ZEP","Zephaniah",3],
  ["HAG","Haggai",2],
  ["ZEC","Zechariah",14],
  ["MAL","Malachi",4],
  ["MAT","Matthew",28],
  ["MRK","Mark",16],
  ["LUK","Luke",24],
  ["JHN","John",21],
  ["ACT","Acts",28],
  ["ROM","Romans",16],
  ["1CO","1 Corinthians",16],
  ["2CO","2 Corinthians",13],
  ["GAL","Galatians",6],
  ["EPH","Ephesians",6],
  ["PHP","Philippians",4],
  ["COL","Colossians",4],
  ["1TH","1 Thessalonians",5],
  ["2TH","2 Thessalonians",3],
  ["1TI","1 Timothy",6],
  ["2TI","2 Timothy",4],
  ["TIT","Titus",3],
  ["PHM","Philemon",1],
  ["HEB","Hebrews",13],
  ["JAS","James",5],
  ["1PE","1 Peter",5],
  ["2PE","2 Peter",3],
  ["1JN","1 John",5],
  ["2JN","2 John",1],
  ["3JN","3 John",1],
  ["JUD","Jude",1],
  ["REV","Revelation",22]
];
function validPassage(ref){
  return !!ref&&['web','kjv'].includes(ref.version)&&Number.isInteger(ref.book)&&
    Number.isInteger(ref.chapter)&&ref.chapter>0&&ref.chapter<=bibleBooks[ref.book]?.[2];
}
function chapterStep({version,book,chapter},direction){
  chapter+=direction;
  if(chapter<1){book--;chapter=bibleBooks[book]?.[2];}
  else if(chapter>bibleBooks[book][2]){book++;chapter=1;}
  return validPassage({version,book,chapter})?{version,book,chapter}:null;
}
async function scriptureWords(ref,signal){
  const code=bibleBooks[ref.book][0];
  const url='https://bible-api.com/data/'+ref.version+'/'+code+'/'+ref.chapter;
  let cache,response;
  try{
    cache=await caches.open('inkwood-bible-chapters-v1');
    response=await cache.match(url);
  }catch{}
  const cached=!!response;
  response??=await fetch(url,{signal,referrerPolicy:'no-referrer',credentials:'omit'});
  if(!response.ok)throw Error(response.status===429?'Wait a moment before opening another chapter.':'Could not load this chapter.');
  const data=await response.json();
  if(!Array.isArray(data.verses)||!data.verses.length||data.verses.some(v=>
    v.book_id!==code||Number(v.chapter)!==ref.chapter||!Number.isInteger(v.verse)||typeof v.text!=='string')){
    throw Error('This chapter was unavailable.');
  }
  const words=[];
  for(const v of data.verses){
    const line=v.text.trim();
    if(line)line.split(/\s+/).forEach((text,i)=>words.push({text,verse:v.verse,first:i===0}));
  }
  if(!words.length)throw Error('This chapter is empty.');
  if(cache&&!cached)try{await cache.put(url,new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}}));}catch{}
  return words;
}
// Find a page boundary by measuring real lines, including verse numbers. A
// long verse can span pages. The saved word index survives font/size changes.
function scripturePages(words,fits){
  const pages=[];
  for(let start=0;start<words.length;){
    let low=start+1,high=Math.min(start+96,words.length);
    while(high<words.length&&fits(start,high)){
      low=high;high=Math.min(start+2*(high-start),words.length);
    }
    while(low<high){
      const mid=Math.ceil((low+high)/2);
      if(fits(start,mid))low=mid;else high=mid-1;
    }
    pages.push({start,end:low});start=low;
  }
  return pages;
}
function scriptureLines(words,start,end){
  const result=[];
  for(let i=start;i<end;i++){
    const w=words[i];
    if(w.first)result.push('<sup>'+w.verse+'</sup>');
    result.push(esc(w.text));
  }
  return result.join(' ');
}
function bibleReader(){
  if(!window.libraryReady)return;
  const last=preference('passage',null);
  let marker=preference('bibleBookmark',null);
  if(!validPassage(marker))marker=null;
  let ref=validPassage(last)?last:{version:'web',book:0,chapter:1};
  let words=[],pages=[],index=0,columns=1,loading=false,active=true,turn=null,controller;
  const sizes=[16,18,21,24,27];
  let size=sizes.indexOf(preference('bibleSize',18));if(size<0)size=1;
  popup('The Holy Bible',`
    <form id="passageForm">
      <select id="translation" aria-label="Translation"><option value="web">World English Bible</option><option value="kjv">King James Version</option></select>
      <select id="scriptBook" aria-label="Book">${bibleBooks.map((b,i)=>`<option value="${i}">${esc(b[1])}</option>`).join('')}</select>
      <select id="scriptChapter" aria-label="Chapter"></select><button class="save">Go</button>
    </form>
    <div class="bibleBar">
      <button id="smallerText" aria-label="Smaller text">A−</button><button id="largerText" aria-label="Larger text">A+</button>
      <button id="saveMark">Bookmark</button><button id="readMark" hidden></button>
    </div>
    <div id="scriptStatus" role="status"></div>
    <div id="binding">
      <div id="scriptPages"></div>
      <div class="scriptLeaf measureLeaf" aria-hidden="true"><div class="scriptText" id="scriptMeasure"></div></div>
    </div>
    <div class="bibleNav"><button id="earlier">← Prev</button><span id="pageCount" aria-live="polite"></span><button id="later">Next →</button></div>
    <div class="bibleFoot">Swipe or use ← → to turn pages · <a href="https://bible-api.com/" target="_blank" rel="noopener noreferrer">Bible API</a></div>`,'scripture');
  const book=$('#scriptBook'),chapter=$('#scriptChapter'),version=$('#translation');
  const binding=$('#binding'),surface=$('#scriptPages'),measure=$('#scriptMeasure');
  const status=$('#scriptStatus'),counter=$('#pageCount'),prev=$('#earlier'),next=$('#later');
  const label=r=>bibleBooks[r.book][1]+' '+r.chapter;
  function choose(number){
    chapter.innerHTML=Array.from({length:bibleBooks[Number(book.value)][2]},(_,i)=>`<option value="${i+1}">${i+1}</option>`).join('');
    chapter.value=String(number);
  }
  function selectRef(){
    version.value=ref.version;book.value=String(ref.book);choose(ref.chapter);
  }
  function markButton(){
    const button=$('#readMark');
    button.hidden=!marker;
    if(marker)button.textContent='↗ '+label(marker)+':'+marker.verse+' · '+marker.version.toUpperCase();
  }
  function position(){
    const word=pages[index].start;
    return {...ref,word,verse:words[word].verse};
  }
  function controls(){
    const blocked=loading||!pages.length;
    prev.disabled=blocked||(index===0&&!chapterStep(ref,-1));
    next.disabled=blocked||(index+columns>=pages.length&&!chapterStep(ref,1));
    $('#saveMark').disabled=blocked;
    $('#smallerText').disabled=!size;
    $('#largerText').disabled=size===sizes.length-1;
  }
  function leaf(n){
    const p=pages[n];
    if(!p)return '<div class="scriptLeaf endLeaf" aria-hidden="true">❦</div>';
    return `<div class="scriptLeaf"><div class="leafTitle">${label(ref)} <span>${ref.version.toUpperCase()}</span></div>
      <div class="scriptText">${scriptureLines(words,p.start,p.end)}</div>
      <div class="folio">— ${n+1} —</div></div>`;
  }
  function paintSpread(direction=0){
    if(turn){turn.cancel();turn=null;}
    const old=Array.from(surface.children,el=>el.outerHTML);
    const fresh=Array.from({length:columns},(_,n)=>leaf(index+n));
    const final=fresh.join('');
    surface.innerHTML=final;
    const flip=direction&&old.length===columns&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if(flip&&surface.animate){
      const forward=direction>0,side=forward?columns-1:0,other=columns-1-side;
      if(columns===2)surface.children[other].outerHTML=old[other];
      const flap=document.createElement('div');
      flap.className='turningLeaf '+(forward?'forward':'backward');
      flap.setAttribute('aria-hidden','true');
      flap.innerHTML=old[side]+(columns===2?fresh[other]:'<div class="scriptLeaf endLeaf">❦</div>');
      surface.append(flap);
      const sign=forward?-1:1;
      turn=flap.animate([{transform:'rotateY(0deg)'},{transform:'rotateY('+sign*75+'deg) translateZ(12px)'},{transform:'rotateY('+sign*180+'deg)'}],
        {duration:540,easing:'cubic-bezier(.27,.58,.32,1)',fill:'forwards'});
      turn.onfinish=()=>{surface.innerHTML=final;turn=null;};
    }
    counter.textContent=label(ref)+' · '+(index+1)+(columns===2&&index+1<pages.length?'–'+(index+2):'')+' / '+pages.length;
    try{localStorage.setItem('inkwood.passage',JSON.stringify(position()));}catch{}
    controls();
  }
  function paginate(anchor,direction=0){
    if(!active||!words.length)return;
    columns=binding.clientWidth>=690?2:1;
    binding.dataset.columns=columns;
    binding.style.setProperty('--columns',columns);
    binding.style.setProperty('--type',sizes[size]+'px');
    pages=scripturePages(words,(start,end)=>{
      measure.innerHTML=scriptureLines(words,start,end);
      return measure.scrollHeight<=measure.clientHeight;
    });
    measure.innerHTML='';
    const target=pages.findIndex(p=>p.end>anchor);
    index=Math.floor((target<0?pages.length-1:target)/columns)*columns;
    paintSpread(direction);
  }
  async function load(to,direction=0){
    if(!validPassage(to))return;
    controller?.abort();
    const request=controller=new AbortController();
    const timeout=setTimeout(()=>request.abort(),13000);
    loading=true;controls();status.textContent='Opening '+label(to)+'…';
    try{
      const lines=await scriptureWords(to,request.signal);
      if(!active||controller!==request||!window.libraryReady)return;
      words=lines;ref=to;selectRef();
      status.textContent='';
      paginate(direction<0?Infinity:to.word||0,direction);
    }catch(error){
      if(!active||controller!==request)return;
      status.textContent=(error.message?.startsWith('Wait')?error.message:'Cannot open '+label(to)+'. Check your connection or try a chapter you have opened before.')+' ';
      const retry=document.createElement('button');retry.textContent='Retry';retry.onclick=()=>load(to,direction);status.append(retry);
    }finally{
      clearTimeout(timeout);
      if(active&&controller===request){loading=false;controls();}
    }
  }
  function move(by){
    if(loading||turn||!pages.length)return;
    const n=index+by*columns;
    if(n<0||n>=pages.length){
      const to=chapterStep(ref,by);
      if(to)load(to,by);
    }else{index=n;paintSpread(by);}
  }
  book.onchange=()=>choose(1);
  $('#passageForm').onsubmit=e=>{
    e.preventDefault();
    load({version:version.value,book:Number(book.value),chapter:Number(chapter.value)});
  };
  $('#saveMark').onclick=()=>{
    marker=position();if(remember('bibleBookmark',marker))markButton();
  };
  $('#readMark').onclick=()=>load(marker);
  function resizeType(by){
    size=Math.min(sizes.length-1,Math.max(0,size+by));
    remember('bibleSize',sizes[size]);controls();paginate(pages[index]?.start||0);
  }
  $('#smallerText').onclick=()=>resizeType(-1);$('#largerText').onclick=()=>resizeType(1);
  prev.onclick=()=>move(-1);next.onclick=()=>move(1);
  panel.onkeydown=e=>{
    if(e.target.tagName==='SELECT'||e.altKey||e.metaKey||e.ctrlKey)return;
    if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();move(e.key==='ArrowRight'?1:-1);}
  };
  let start;
  binding.onpointerdown=e=>{
    if(e.isPrimary){start={x:e.clientX,y:e.clientY};binding.setPointerCapture(e.pointerId);}
  };
  binding.onpointercancel=()=>{start=null;};
  binding.onpointerup=e=>{
    if(!start||!e.isPrimary)return;
    const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;
    if(Math.abs(dx)>Math.max(42,Math.abs(dy)*1.45))move(dx<0?1:-1);
  };
  const observer=new ResizeObserver(()=>paginate(pages[index]?.start||0));
  observer.observe(binding);
  panelCleanup=()=>{active=false;controller?.abort();turn?.cancel();observer.disconnect();panel.onkeydown=null;};
  markButton();selectRef();load(ref);
}
