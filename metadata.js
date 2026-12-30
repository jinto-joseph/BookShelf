// Counts are edition-specific. See PAGE-SOURCES.md for the catalog records.
const pageCounts=new Map([
  ['9780007155415',384], // Moondust
  ['9781585427680',384], // The Power of Your Subconscious Mind
  ['9781258142896',164], // Scientific Hypnotism
  ['9780345540201',528], // Therapy
  ['9781668001226',336], // It Starts With Us
  ['9781501110368',384], // It Ends With Us
  ['9780439709101',576], // Inkheart
  ['9780671027032',320], // How to Win Friends and Influence People
  ['9789376881147',192], // Aarum Kaanatha Yudhangal
  ['9789364876100',308], // Rathri 12nu Shesham
  ['9780374530716',544], // Sophie's World
  ['9788196510565',216], // Ettavum Priyapetta Ennodu
  ['9780143130727',208], // Ikigai
  ['9780062315007',208], // The Alchemist
  ['9780553380163',240], // A Brief History of Time
  ['9789354821875',152], // Premanagaram
  ['9789357325073',208], // Ouija Board
  ['9783540157670',250], // Psychotherapy of Everyday Life
  ['9788171309344',70], // Orikkal
  ['9780063278714',176], // More Days at the Morisaki Bookshop
  ['9788199482463',297], // Ettavum Priyapetta Ninnodu
  ['9788126475568',320], // Ram C/O Anandhi
  ['9780552996198',448], // Human Croquet
  ['9789356433496',294], // Sneham Kamam Branthu
  ['9781582346991',304], // Whispering to Witches
  ['9780441000159',244], // Quantum Leap: The Wall
  ['9780393609394',224], // Astrophysics for People in a Hurry
  ['9780767908184',560], // A Short History of Nearly Everything
  ['9780735211292',320], // Atomic Habits
  ['9780857197689',256], // The Psychology of Money
  ['9781250041128',288], // Talk Like TED
  ['9780281090525',384], // Fresh From The Word 2025
]);

function bookISBN(b){
  return normalizeISBN(b.coverISBN)||normalizeISBN(b.title)||starterEdition(b.title,b.author)?.isbn||'';
}
function usePages(b,total,source){
  if(b.total||!Number.isSafeInteger(total)||total<Math.max(1,b.page))return false;
  b.total=total;
  b.pageSource=source;
  if(b.shelf===2&&!b.page)b.page=total;
  return true;
}
function fillKnownPages(b){
  return usePages(b,pageCounts.get(bookISBN(b)),'Print edition');
}
function pageLabel(b){
  return b.total?(b.pageSource==='Open Library estimate'?'≈ ':'')+b.total+' pages':'Pages unknown';
}
function needsArt(b){
  if(b.designed||b.image)return false;
  const urls=coverURLs(b);
  return !urls.length||failedCovers.has(urls.join('|'));
}
function needsInfo(b){
  return !b.total||needsArt(b)||!b.author||!!normalizeISBN(b.title);
}
function googleKey(){
  try{return localStorage.getItem('bookshelf.googleKey')||'';}catch{return '';}
}

async function fetchCatalog(url){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),8500);
  try{
    const response=await fetch(url,{signal:controller.signal,referrerPolicy:'strict-origin-when-cross-origin'});
    if(!response.ok)throw Error('Catalog unavailable');
    return await response.json();
  }finally{clearTimeout(timer);}
}
async function searchLibrary(title,author){
  const fields='title,author_name,subject,cover_i,number_of_pages_median,isbn';
  const isbn=normalizeISBN(title);
  const params=isbn?'isbn='+isbn:'title='+encodeURIComponent(title.trim())+(author.trim()?'&author='+encodeURIComponent(author.trim()):'');
  const data=await fetchCatalog('https://openlibrary.org/search.json?limit=6&fields='+fields+'&'+params);
  return data.docs||[];
}

function sameAuthor(author,writers){
  if(!author.trim())return true;
  const clean=name=>normalizeBookText(name).replace(/^(dr|edited by) /,'');
  const expected=clean(author);
  return [writers.join(', '),writers.join(' and '),...writers].some(a=>clean(a)===expected);
}
function matchesBook(b,record){
  const isbn=bookISBN(b);
  if(isbn)return record.isbns.includes(isbn);
  const title=normalizeBookText(b.title);
  if(!title||!sameAuthor(b.author,record.authors))return false;
  return normalizeBookText(record.title)===title||
    normalizeBookText(record.title.split(/[:：]/)[0])===title;
}
function openRecord(doc){
  return {
    title:doc.title||'',authors:doc.author_name||[],isbns:(doc.isbn||[]).map(normalizeISBN).filter(Boolean),
    coverId:doc.cover_i,total:doc.number_of_pages_median,source:'Open Library estimate',
    subjects:(doc.subject||[]).slice(0,20).join(', ')
  };
}
async function googleRecord(b,key){
  const isbn=bookISBN(b);
  const q=isbn?'isbn:'+isbn:'intitle:"'+b.title+'"'+(b.author?' inauthor:"'+b.author+'"':'');
  const data=await fetchCatalog('https://www.googleapis.com/books/v1/volumes?maxResults=6&q='+encodeURIComponent(q)+'&key='+encodeURIComponent(key));
  for(const {id,volumeInfo:v} of data.items||[]){
    if(!v)continue;
    const record={title:v.title||'',authors:v.authors||[],total:v.pageCount,source:'Google Books',
      isbns:(v.industryIdentifiers||[]).map(item=>normalizeISBN(item.identifier)).filter(Boolean),
      googleId:v.imageLinks?id:'',subjects:(v.categories||[]).join(', ')};
    if(matchesBook(b,record))return record;
  }
}
async function catalogRecord(b,key=googleKey()){
  const isbn=bookISBN(b);
  let record;
  if(key){
    try{record=await googleRecord(b,key);}catch{/* Open Library can still supply the details. */}
    if(record?.total&&record.googleId&&record.authors.length)return record;
  }
  if(isbn&&!b.total&&!record?.total){
    try{
      const edition=await fetchCatalog('https://openlibrary.org/isbn/'+isbn+'.json');
      if(edition.title&&edition.number_of_pages){
        record={title:edition.title,authors:[],isbns:[isbn],...record,
          total:edition.number_of_pages,source:'Open Library edition',coverId:edition.covers?.[0]};
        if(b.author&&!needsArt(b))return record;
      }
    }catch{/* A work-level record may still exist. */}
  }
  try{
    const docs=await searchLibrary(isbn||b.title,isbn?'':b.author);
    const ol=docs.map(openRecord).find(doc=>matchesBook(b,doc));
    if(!record)return ol;
    if(ol){
      if(!record.authors.length)record.authors=ol.authors;
      if(!record.total){record.total=ol.total;record.source=ol.source;}
      record.coverId ||= ol.coverId;
      record.subjects ||= ol.subjects;
    }
  }catch{/* Keep partial matches. */}
  return record;
}

function applyRecord(b,record){
  if(!record||!matchesBook(b,record))return false;
  let changed=usePages(b,record.total,record.source);
  if(normalizeISBN(b.title)&&record.title){
    b.coverISBN=normalizeISBN(b.title);
    b.title=record.title;
    changed=true;
  }
  if(!b.author&&record.authors.length){b.author=record.authors.join(', ');changed=true;}
  if(needsArt(b)||(!b.image&&!b.designed&&b.coverISBN&&!b.coverId&&!b.googleId)){
    if(Number.isSafeInteger(record.coverId)&&record.coverId>0&&b.coverId!==record.coverId){
      b.coverId=record.coverId;
      changed=true;
    }
    if(record.googleId&&/^[\w-]{1,64}$/.test(record.googleId)&&record.googleId!==b.googleId){
      b.googleId=record.googleId;
      changed=true;
    }
    if(!coverURLs(b).length&&record.isbns.length){
      b.coverISBN=record.isbns[0];
      changed=true;
    }
  }
  if((!b.genre||b.genre==='Uncategorized')&&record.subjects){
    b.subjects=record.subjects;
    b.genre=classify(b.title,b.subjects);
    changed=true;
  }
  return changed;
}

// Process missing metadata in the background, with newly added books first.
// A stale response must never replace details edited while a search was running.
const jobs=[];
const attempts=new WeakMap();
let runningInfo=false;
let currentDetail=null,editingBook=null;
function infoKey(b){
  return JSON.stringify([b.title,b.author,b.coverISBN,b.coverId,b.googleId,b.designed,!!b.image]);
}
function queueInfo(b,priority=false){
  if(window.libraryReady===false||typeof fetch!=='function'||navigator.onLine===false||!needsInfo(b))return;
  const key=infoKey(b);
  if(attempts.get(b)===key)return;
  attempts.set(b,key);
  const job={b,key};
  if(priority)jobs.unshift(job);
  else jobs.push(job);
  processInfo();
}
function loadLibrary(){
  for(const b of state.books)fillKnownPages(b);
  render();
  for(const b of state.books)queueInfo(b);
}
function syncDetail(b){
  if(currentDetail!==b||!dialog.open)return;
  $('#heading').textContent=b.title;
  $('.by').textContent=(b.author||'Unknown author')+' · '+shelves[b.shelf][0];
  $('.stage').outerHTML=bookStage(b);
  wireRotation();
  $('#rotate').oninput();
  loadJackets(dialog);
  $('.chips').innerHTML=tags(b.genre).map(t=>'<span>'+esc(t)+'</span>').join('');
  $('#progressInfo').innerHTML=progressInfo(b);
  if(!$('#total').value&&document.activeElement!==$('#total'))$('#total').value=b.total||'';
  if(b.shelf===2&&$('#page').value==='0'&&document.activeElement!==$('#page'))$('#page').value=b.page;
}
async function processInfo(){
  if(runningInfo)return;
  runningInfo=true;
  try{
    while(jobs.length&&window.libraryReady!==false){
      const {b,key}=jobs.shift();
      if(!state.books.includes(b)||infoKey(b)!==key||!needsInfo(b))continue;
      const record=await catalogRecord({...b});
      if(window.libraryReady!==false&&state.books.includes(b)&&infoKey(b)===key&&!(dialog.open&&editingBook===b)){
        const changed=applyRecord(b,record);
        attempts.set(b,infoKey(b));
        if(changed){
          await save('',view<3);
          syncDetail(b);
        }
        if(currentDetail===b&&dialog.open)$('#lookupInfo').textContent=b.total?'':'Page count unavailable. You can enter it below.';
      }
      if(jobs.length)await new Promise(resolve=>setTimeout(resolve,1100));
    }
  }finally{
    runningInfo=false;
    if(view===4&&$('#scan')){
      $('#scan').disabled=false;
      $('#scan').textContent='Find missing details';
    }
  }
}
function findMissing(){
  if(!state)return;
  for(const b of state.books){
    if(!needsInfo(b))continue;
    attempts.delete(b);
    queueInfo(b);
  }
  failedCovers.clear();
  if(view===4){
    if(!runningInfo)toast(navigator.onLine===false?'Offline. Try again when connected.':'No missing details to look up.');
    $('#scan').disabled=runningInfo;
    $('#scan').textContent=runningInfo?'Searching…':'Find missing details';
  }
}
window.addEventListener('online',findMissing);
