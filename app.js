const $=s=>document.querySelector(s);
const main=$('main'), dialog=$('dialog'), query=$('#query'), order=$('#order');
let state,db,view=0,installEvent,notice,rackFilter=null;
const collapsed=new Set();
function toast(message){
  $('#toast').textContent=message;
  clearTimeout(notice);
  notice=setTimeout(()=>$('#toast').textContent='',3400);
}
function database(){
  return new Promise((resolve,reject)=>{
    const r=indexedDB.open('personal-bookshelf',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('library');
    r.onerror=()=>reject(r.error);
    r.onsuccess=()=>resolve(r.result);
  });
}
function storage(value){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('library',value?'readwrite':'readonly');
    const store=tx.objectStore('library');
    const req=value?store.put(value,'data'):store.get('data');
    tx.oncomplete=()=>resolve(req.result);
    tx.onabort=()=>reject(tx.error);
  });
}
async function start(){
  try{
    db=await database();
    state=await storage();
  }catch{ db=null; }
  if(!state){
    let old={};
    try{
      old=JSON.parse(localStorage.getItem('bookshelf.v1'))||{};
      state=JSON.parse(localStorage.getItem('bookshelf.v2'));
    }catch{}
    state??=seed(old);
  }
  loadLibrary();
}
async function save(message,redraw=true){
  if(redraw)render();
  try{
    if(db) await storage(state);
    else localStorage.setItem('bookshelf.v2',JSON.stringify(state));
    if(message)toast(message);
  }catch{alert('Unable to save on this device. Export a backup from More before closing.');}
}
function duration(s){
  return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(v=>String(v).padStart(2,'0')).join(':');
}
function active(){return state.books.find(b=>b.timer);}
function tick(){
  const b=active();
  if(b) document.querySelectorAll('.clock').forEach(el=>el.textContent=duration(elapsed(b)));
}
setInterval(()=>{if(state)tick()},1000);
function section(name,items,color,path){
  if(!items.length)return '';
  const count=main.clientWidth<300?3:Math.max(4,Math.min(8,Math.floor(main.clientWidth/112)));
  let rows='';
  for(let i=0;i<items.length;i+=count){
    rows+='<div class="row" style="--columns:'+count+'">'+items.slice(i,i+count).map(cover).join('')+'</div>';
  }
  return `<details data-name="${esc(name)}" ${query.value||!collapsed.has(name)?'open':''}>
    <summary style="--accent:${color}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="${path}"/></svg>${esc(name)}<span>${items.length}</span></summary>${rows}</details>`;
}
function render(){
  if(!state||window.libraryReady===false)return;
  document.querySelectorAll('nav button').forEach((el,i)=>el.setAttribute('aria-pressed',view===i));
  const running=active();
  $('#active').innerHTML=running?`<button data-id="${running.index}">● <span class="clock"></span> · ${esc(running.title)}</button>`:'';
  tick();
  $('#rackName').hidden=!rackFilter;
  if(view===3){insights();loadJackets(main);return;}
  if(view===4)return more();
  const term=query.value.trim().toLowerCase();
  const list=state.books.filter(b=>(!rackFilter||tags(b.genre).includes(rackFilter))&&(b.title+' '+b.author+' '+b.genre).toLowerCase().includes(term));
  const sort=[null,(a,b)=>a.title.localeCompare(b.title),(a,b)=>a.author.localeCompare(b.author),(a,b)=>b.rating-a.rating,(a,b)=>b.index-a.index][order.selectedIndex];
  if(sort)list.sort(sort);
  let html='';
  $('#rackName').hidden=!rackFilter;
  if(rackFilter){
    $('#rackName').innerHTML='<button id="allRacks">All shelves ×</button>';
    $('#allRacks').onclick=()=>{rackFilter=null;render();};
    html=section(rackFilter,list,'#ecaf6e',shelves[3][2]);
  }else if(view===0) html=shelves.map(([name,color,path],id)=>section(name,list.filter(b=>b.shelf===id),color,path)).join('');
  if(view===1){
    const names=[...new Set(list.flatMap(b=>tags(b.genre)))].sort();
    html=names.map((name,i)=>section(name,list.filter(b=>tags(b.genre).includes(name)),shelves[i%6][1],shelves[3][2])).join('');
  }
  if(view===2)html=section('Favorites',list.filter(b=>b.favorite),'#ff7392',shelves[1][2]);
  main.innerHTML=html||'<p>'+(term?'No matching books.':view===2?'Open a book and tap the heart to save it here.':'Add a book to start your library.')+'</p>';
  loadJackets(main);
}
main.addEventListener('toggle',e=>{
  if(query.value||!e.target.dataset.name)return;
  if(e.target.open)collapsed.delete(e.target.dataset.name);
  else collapsed.add(e.target.dataset.name);
},true);
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-id]');
  if(el&&window.libraryReady!==false) detail(state.books.find(b=>b.index===Number(el.dataset.id)));
});
document.querySelectorAll('nav button').forEach((el,i)=>el.onclick=()=>{
  view=i;rackFilter=null;
  if(i>2){query.value='';query.hidden=order.hidden=true;}
  render();
});
for(const [button,field] of [['#search',query],['#sort',order]]){
  $(button).onclick=()=>{
    if(view>2)view=0;
    field.hidden=!field.hidden;
    if(field.hidden && field===query)query.value='';
    if(!field.hidden)field.focus();
    render();
  };
}
query.oninput=order.onchange=render;
window.addEventListener('resize',()=>{if(view<4)render()});
$('#add').onclick=()=>editor(fresh(Math.max(-1,...state.books.map(b=>b.index))+1),true);
function modal(title,html){
  dialog.innerHTML=`<button class="close" aria-label="Close">×</button><h2 id="heading">${esc(title)}</h2>${html}`;
  $('.close').onclick=()=>dialog.close();
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function wireRotation(){
  const stage=$('.stage'),slider=$('#rotate');
  let origin;
  slider.oninput=()=>$('.volume').style.setProperty('--yaw',slider.value+'deg');
  stage.onpointerdown=e=>{
    stage.setPointerCapture(e.pointerId);
    origin=e.clientX-Number(slider.value);
  };
  stage.onpointermove=e=>{
    if(!stage.hasPointerCapture(e.pointerId))return;
    slider.value=((e.clientX-origin+1980)%360)-180;
    slider.oninput();
  };
}
function refreshDetail(b){
  const draft=$('textarea').value;
  const scroll=dialog.scrollTop;
  const inputs=['#page','#total','#minutes'].map(id=>[id,$(id)?.value]);
  detail(b);
  $('textarea').value=draft;
  for(const [id,val] of inputs)if($(id)&&val!==undefined)$(id).value=val;
  dialog.scrollTop=scroll;
}
function progressInfo(b){
  const pct=b.total?Math.floor(b.page/b.total*100):0;
  const source=b.total&&b.pageSource&&b.pageSource!=='manual'?esc(b.pageSource):'';
  return `<p>Page ${b.page}${b.total?' of '+b.total+' · '+pct+'%':' · Pages unknown'}</p>
    ${b.total?'<progress max="100" value="'+pct+'"></progress>':''}
    ${source?'<small class="catalogSource">'+source+'</small>':''}`;
}
function detail(b){
  currentDetail=b;
  editingBook=null;
  const {pages,seconds,speed}=measures([b]);
  modal(b.title,`
    <p class="by">${esc(b.author||'Unknown author')} · ${esc(shelves[b.shelf][0])}</p>
    <div class="spread"><section>${scene(b)}
    <div class="bookActions"><button id="openJournal">Open book</button><button id="expandBook">⛶ Full screen 3D</button></div>
    <div class="chips">${tags(b.genre).map(t=>'<span>'+esc(t)+'</span>').join('')}</div>
    <div class="line"><button id="heart" aria-label="Favorite" aria-pressed="${b.favorite}">${b.favorite?'♥':'♡'}</button>
    <button id="edit">Edit book</button><button class="danger" id="remove">Remove</button></div>
    </section><section>
    <label>Reading status<select id="move" ${b.timer?'disabled':''}>${shelves.map(([name],i)=>'<option '+(b.shelf===i?'selected':'')+'>'+name+'</option>').join('')}</select></label>
    <h3>Reading progress</h3>
    <div id="progressInfo">${progressInfo(b)}</div>
    <p id="lookupInfo" role="status"></p>
    <form id="track">
    <div class="line"><label>Current page<input id="page" type="number" min="0" required value="${b.page}"></label>
    <label>Total pages<input id="total" type="number" min="1" placeholder="Unknown" value="${b.total||''}"></label></div>
    <div class="line">${b.timer?'<b class="clock"></b>':'<label>Minutes read<input id="minutes" type="number" min="0" placeholder="Optional"></label>'}
    <button type="button" id="timer">${b.timer?'Discard timer':'▶ Start timer'}</button></div>
    <button class="save">${b.timer?'Stop & log session':'Save progress'}</button></form>
    <p>${pages} pages logged · ${duration(seconds)}${speed?' · '+speed+' pages/h':''}
    ${speed&&b.total>b.page?' · About '+Math.ceil(60*(b.total-b.page)/speed)+' min left':''}</p>
    <button id="mark">＋ Bookmark page</button>
    <div id="marks">${b.marks.map((m,i)=>`<p><button data-drop="${i}" aria-label="Delete bookmark">×</button>p. ${m.page} · ${esc(m.note)}</p>`).join('')}</div>
    </section></div>
    <form id="opinion"><h3>My rating & review</h3>
    <div id="stars">${[1,2,3,4,5].map(i=>`<button type="button" aria-label="${i} stars">${i<=b.rating?'★':'☆'}</button>`).join('')}</div>
    <textarea aria-label="Review" placeholder="Notes, quotes or a private review…">${esc(b.review)}</textarea>
    <button id="reviewSave">Save review</button></form>
    <details><summary>Reading history <span>${b.logs.length}</span></summary>
    ${b.logs.slice().reverse().map(l=>`<p>${esc(l.date)} · ${l.pages} pages · ${duration(l.seconds)}</p>`).join('')}</details>`);
  loadJackets(dialog);
  wireRotation();
  tick();
  $('#move').onchange=e=>{
    b.shelf=e.target.selectedIndex;
    b.finished=b.shelf===2?today():'';
    if(b.shelf===2&&b.total)b.page=b.total;
    save();detail(b);
  };
  $('#heart').onclick=()=>{
    b.favorite=!b.favorite;
    $('#heart').textContent=b.favorite?'♥':'♡';
    $('#heart').setAttribute('aria-pressed',b.favorite);
    save();
  };
  $('#openJournal').onclick=()=>openBook(b);
  $('#expandBook').onclick=()=>showVolume(b);
  $('#edit').onclick=()=>editor(b,false);
  $('#remove').onclick=()=>{
    if(!confirm('Remove '+b.title+' and its reading history?'))return;
    state.books=state.books.filter(x=>x!==b);
    dialog.close();
    save('Book removed');
  };
  $('#timer').onclick=()=>{
    if(b.timer){
      if(!confirm('Discard this timed session?'))return;
      b.timer=0;
    }else{
      if(active())return alert('Stop the timer for '+active().title+' first.');
      b.timer=Date.now();
    }
    save();refreshDetail(b);
  };
  $('#track').onsubmit=e=>{
    e.preventDefault();
    const page=Number($('#page').value),total=Number($('#total').value);
    if(total&&page>total)return alert('Current page exceeds the book length.');
    if(b.total!==total)b.pageSource=total?'manual':'';
    b.total=total;
    fillKnownPages(b);
    logProgress(b,page,b.timer?elapsed(b):Number($('#minutes').value)*60);
    if(b.shelf===2&&b.total&&page<b.total){b.shelf=0;b.finished='';}
    const draft=$('textarea').value;
    save();detail(b);$('textarea').value=draft;
    if(!b.total){attempts.delete(b);queueInfo(b,true);}
  };
  $('#mark').onclick=()=>{
    if(!$('#page').reportValidity())return;
    const page=Number($('#page').value);
    if(Number($('#total').value)&&page>Number($('#total').value))return alert('Page exceeds the book length.');
    const note=prompt('Bookmark page '+page+' · Optional note','');
    if(note===null)return;
    b.marks.push({page,note});save();refreshDetail(b);
  };
  $('#marks').onclick=e=>{
    if(e.target.dataset.drop===undefined)return;
    b.marks.splice(Number(e.target.dataset.drop),1);save();refreshDetail(b);
  };
  document.querySelectorAll('#stars button').forEach((el,i)=>el.onclick=()=>{
    b.rating=b.rating===i+1?0:i+1;
    document.querySelectorAll('#stars button').forEach((star,j)=>star.textContent=j<b.rating?'★':'☆');
    save();
  });
  $('textarea').oninput=()=>$('#reviewSave').textContent='Save review';
  $('#opinion').onsubmit=e=>{
    e.preventDefault();
    b.review=$('textarea').value;
    save();
    $('#reviewSave').textContent='Review saved ✓';
  };
}
async function thumbnail(blob){
  const image=await createImageBitmap(blob);
  const canvas=document.createElement('canvas');
  canvas.width=360;canvas.height=540;
  canvas.getContext('2d').drawImage(image,0,0,360,540);
  image.close();
  return canvas.toDataURL('image/jpeg',0.84);
}
async function matchingCoverId({title,author}){
  const matches=await searchLibrary(title,author);
  const match=matches.find(doc=>Number.isSafeInteger(doc.cover_i)&&doc.cover_i>0&&
    normalizeBookText(doc.title)===normalizeBookText(title)&&
    (!author||doc.author_name?.some(a=>normalizeBookText(a)===normalizeBookText(author))));
  return match?.cover_i||0;
}
function editor(b,adding){
  editingBook=b;
  currentDetail=null;
  let image=b.image,subjects=b.subjects,coverId=b.coverId,googleId=b.googleId,designed=b.designed===true;
  let pagesEdited=false,selectedSource=b.pageSource;
  const initialISBN=normalizeISBN(b.coverISBN);
  let previewVersion=0;
  modal(adding?'Add book':'Edit book',`
    <form id="editor">
    <label>Title or ISBN<input id="name" maxlength="240" required value="${esc(b.title)}"></label>
    <p>Missing covers and page counts are looked up automatically when you save. Add the author or ISBN for a closer match.</p>
    <button type="button" id="lookup">Search Open Library ↗</button>
    <div id="matches" role="status"></div>
    <label>Author<input id="writer" maxlength="200" value="${esc(b.author)}"></label>
    <label>Genres · separate with commas<input id="genre" value="${esc(b.genre)}" placeholder="Automatic"></label>
    <button type="button" id="auto">Suggest genres</button>
    <div class="line"><label>Shelf<select id="shelf">${shelves.map(([name],i)=>'<option '+(i===b.shelf?'selected':'')+'>'+name+'</option>').join('')}</select></label>
    <label>Total pages<input id="length" type="number" placeholder="Automatic" min="1" value="${b.total||''}"></label></div>
    <label>Current page<input id="position" type="number" min="0" value="${b.page}"></label>
    <label id="dateLabel">Finished on<input type="date" id="date" max="${today()}" value="${esc(b.finished)}"></label>
    <h3>Cover art</h3>
    <div class="line"><span id="previewDesign" hidden></span><img id="preview" alt="Cover preview" width="72" referrerpolicy="no-referrer" hidden>
    <label>Edition ISBN<input id="coverISBN" value="${initialISBN}" placeholder="ISBN-10 or ISBN-13" maxlength="24"></label></div>
    <p id="artStatus" role="status"></p>
    <button type="button" id="findArt">Find cover</button>
    <button type="button" id="clear">Use designed cover</button>
    <label>Upload your own cover<input id="upload" type="file" accept="image/*"></label>
    <button class="save">${adding?'Add to library':'Save changes'}</button></form>`);
  const title=$('#name'),author=$('#writer'),genre=$('#genre'),length=$('#length'),shelf=$('#shelf'),date=$('#date'),results=$('#matches'),preview=$('#preview'),submit=$('#editor .save');
  const isbnField=$('#coverISBN'),artStatus=$('#artStatus');
  const position=$('#position');
  length.oninput=()=>{pagesEdited=true;selectedSource=length.value?'manual':'';};
  function selection(){
    return {title:title.value.trim(),author:author.value.trim(),coverISBN:normalizeISBN(isbnField.value),coverId,googleId,designed,image};
  }
  async function showImage(){
    const version=++previewVersion;
    const book=selection();
    const edition=starterEdition(book.title,book.author);
    isbnField.placeholder=edition?.isbn||'ISBN-10 or ISBN-13';
    const fallback=$('#previewDesign');
    fallback.hidden=!book.title;
    if(book.title){
      const sample={...book,index:b.index,image:'',designed:true};
      fallback.setAttribute('style',paint(sample));
      fallback.innerHTML=jacket(sample);
    }
    preview.hidden=true;
    if(image){
      fallback.hidden=true;
      preview.src=image;
      preview.hidden=false;
      artStatus.textContent='Using your saved image.';
      return;
    }
    const urls=coverURLs(book);
    if(!urls.length){
      artStatus.textContent=designed?'Using the designed cover.':'Find a cover by ISBN or search Open Library by title and author.';
      return;
    }
    artStatus.textContent='Loading cover…';
    const url=await resolveArtwork(urls);
    if(version!==previewVersion)return;
    if(url){fallback.hidden=true;preview.src=url;preview.hidden=false;}
    artStatus.textContent=url?'Check the cover against your edition.':'No cover loaded. Try another ISBN or upload a photo.';
  }
  showImage();
  isbnField.oninput=()=>isbnField.setCustomValidity('');
  isbnField.onchange=()=>{
    if(isbnField.value.trim()&&!normalizeISBN(isbnField.value)){
      isbnField.setCustomValidity('Enter a valid ISBN-10 or ISBN-13.');
      return;
    }
    if(!pagesEdited&&initialISBN!==normalizeISBN(isbnField.value)&&selectedSource&&selectedSource!=='manual'){
      length.value='';selectedSource='';
    }
    coverId=0;googleId='';
    showImage();
  };
  $('#findArt').onclick=async()=>{
    if(!isbnField.reportValidity())return;
    if(!title.value.trim()&&!isbnField.value.trim())return title.focus();
    const book={...selection(),image:'',designed:false,coverId:0,googleId:''};
    const urls=coverURLs(book);
    const version=++previewVersion;
    artStatus.textContent='Looking for cover art…';
    let id=0;
    if(!urls.length){
      try{
        id=await matchingCoverId(book);
        if(id)urls.push(...libraryURLs(id));
      }catch{/* Keep the previous image when search is unavailable. */}
    }
    if(urls.length)failedCovers.delete(urls.join('|'));
    const url=urls.length&&await resolveArtwork(urls);
    if(version!==previewVersion)return;
    if(!url){
      artStatus.textContent='No matching cover loaded. Try another ISBN or upload a photo.';
      return;
    }
    image='';designed=false;coverId=id;googleId='';
    showImage();
  };
  shelf.onchange=()=>{
    $('#dateLabel').hidden=shelf.selectedIndex!==2;
    if(shelf.selectedIndex===2&&!date.value&&b.shelf!==2)date.value=today();
  };
  shelf.onchange();
  $('#auto').onclick=()=>genre.value=classify(title.value,subjects);
  title.oninput=()=>{subjects='';genre.placeholder=classify(title.value);};
  title.onchange=author.onchange=()=>{
    if(!initialISBN&&bookKey(title.value,author.value)!==bookKey(b.title,b.author)){
      coverId=0;googleId='';
      if(!pagesEdited&&selectedSource&&selectedSource!=='manual'){
        length.value='';selectedSource='';
      }
    }
    showImage();
  };
  $('#clear').onclick=()=>{
    image='';coverId=0;googleId='';designed=true;$('#upload').value='';showImage();
  };
  $('#upload').onchange=async e=>{
    if(!e.target.files[0])return;
    submit.disabled=true;
    try{image=await thumbnail(e.target.files[0]);coverId=0;googleId='';designed=false;showImage();}
    catch{alert('Choose a readable image file.');}
    finally{submit.disabled=false;}
  };
  $('#lookup').onclick=async()=>{
    if(!title.value.trim())return title.focus();
    results.textContent='Searching…';
    try{
      const requestedISBN=normalizeISBN(title.value);
      const docs=await searchLibrary(title.value,author.value);
      results.textContent=docs.length?'Choose a match':'No matches. Enter details manually.';
      docs.forEach(doc=>{
        const button=document.createElement('button');
        button.type='button';
        const writer=(doc.author_name||[]).join(', ');
        button.textContent=doc.title+' · '+writer;
        results.append(button);
        button.onclick=async()=>{
          title.value=doc.title;author.value=writer;
          subjects=(doc.subject||[]).slice(0,25).join(', ');
          genre.value=classify(title.value,subjects);
          if(!pagesEdited&&(!length.value||selectedSource&&selectedSource!=='manual')&&doc.number_of_pages_median>=Math.max(1,Number(position.value))){
            length.value=doc.number_of_pages_median;
            selectedSource='Open Library estimate';
          }
          results.textContent='Check the suggested genres and page count for your edition.';
          if(!image&&!designed){
            googleId='';coverId=Number.isSafeInteger(doc.cover_i)?doc.cover_i:0;
          }
          isbnField.value=requestedISBN;isbnField.setCustomValidity('');
          showImage();
        };
      });
    }catch{results.textContent='Search unavailable. You can still enter the book manually.';}
  };
  $('#editor').onsubmit=e=>{
    e.preventDefault();
    const name=title.value.trim();
    if(!name)return title.focus();
    if(b.timer&&shelf.selectedIndex!==b.shelf)return alert('Log or discard the active timer before changing shelves.');
    if(state.books.some(x=>x!==b&&x.title.toLowerCase()===name.toLowerCase())&&!confirm('This title is already in your library. Keep another copy?'))return;
    const page=Number(position.value),total=Number(length.value);
    if(total&&page>total&&shelf.selectedIndex!==2)return alert('Adjust the current page to fit the total page count.');
    if(!pagesEdited&&total!==b.total&&!selectedSource)selectedSource=total?'manual':'';
    Object.assign(b,{...selection(),page,pageSource:selectedSource||'',genre:tags(genre.value).join(', ')||classify(name,subjects),
      total,shelf:shelf.selectedIndex,finished:shelf.selectedIndex===2?date.value:'',subjects});
    fillKnownPages(b);
    if(b.shelf===2&&b.total)b.page=b.total;
    if(adding){state.books.push(b);view=0;rackFilter=null;query.value='';}
    collapsed.delete(shelves[b.shelf][0]);
    save();detail(b);
    if(needsInfo(b)){
      attempts.delete(b);
      queueInfo(b,true);
      $('#lookupInfo').textContent=navigator.onLine===false?'Offline. Lookup will retry when connected.':'Looking for book details…';
    }
  };
}
function insights(){
  const {books,goal}=state;
  const {pages,seconds,speed,streak}=measures(books);
  const year=today().slice(0,4);
  const finished=books.filter(b=>b.shelf===2);
  const done=finished.filter(b=>b.finished.startsWith(year)).length;
  const rated=books.filter(b=>b.rating);
  const scores=new Map();
  books.filter(b=>b.favorite||b.rating>=4).forEach(b=>tags(b.genre).forEach(g=>scores.set(g,(scores.get(g)||0)+1)));
  const score=b=>tags(b.genre).reduce((s,g)=>s+(scores.get(g)||0),0);
  const picks=books.filter(b=>[1,3].includes(b.shelf)).sort((a,b)=>score(b)-score(a)).slice(0,4);
  const logs=books.flatMap(b=>b.logs.map(l=>({...l,book:b}))).sort((a,b)=>b.date.localeCompare(a.date));
  const week=Array.from({length:7},(_,i)=>{
    const d=new Date();
    d.setDate(d.getDate()-6+i);
    const pages=logs.filter(l=>l.date===today(d)).reduce((sum,l)=>sum+l.pages,0);
    return [d.toLocaleDateString('en',{weekday:'short'}),pages];
  });
  const peak=Math.max(1,...week.map(item=>item[1]));
  main.innerHTML=`<section class="panel"><h2>${year} reading challenge</h2>
    <p>${done} of ${goal} books · Based on finish dates</p><progress max="${goal}" value="${done}"></progress>
    <form class="line"><label>Annual goal<input type="number" min="1" required value="${goal}"></label><button>Set goal</button></form></section>
    <h3>All time</h3><div class="metrics">${[[books.length,'Books'],[finished.length,'Finished'],[pages,'Pages logged'],[duration(seconds),'Time logged'],[speed||'—','Pages / hour'],[streak,'Day streak'],[rated.length?(rated.reduce((n,b)=>n+b.rating,0)/rated.length).toFixed(1):'—','Average rating'],[logs.length,'Sessions']].map(([v,k])=>'<div><b>'+v+'</b>'+k+'</div>').join('')}</div>
    ${section(scores.size?'Based on your favorites & ratings':'Up next',picks,'#ffac60',shelves[0][2])}
    <h3>Pages this week</h3><div class="chart">${week.map(([day,n])=>`<div><small>${n}</small><div style="height:${Math.max(2,100*n/peak)}px"></div>${day}</div>`).join('')}</div>
    <h3>Recent sessions</h3>${logs.slice(0,15).map(l=>`<button class="session" data-id="${l.book.index}">${esc(l.book.title)}<small>${l.date} · ${l.pages} pages · ${duration(l.seconds)}</small></button>`).join('')||'<p>Save reading progress to start your log.</p>'}`;
  $('main form').onsubmit=e=>{e.preventDefault();state.goal=Number($('main input').value);save('Goal updated');};
}
function valid(data){
  const integer=n=>Number.isSafeInteger(n)&&n>=0;
  const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s);
  return data&&integer(data.goal)&&data.goal>0&&Array.isArray(data.books)&&new Set(data.books.map(b=>b.index)).size===data.books.length&&data.books.every(b=>
    ['index','page','total','timer','rating','shelf'].every(k=>integer(b[k]))&&b.shelf<shelves.length&&b.rating<=5&&
    ['title','author','genre','review','subjects','image','finished'].every(k=>typeof b[k]==='string')&&
    (b.googleId===undefined||typeof b.googleId==='string'&&/^[\w-]{0,64}$/.test(b.googleId))&&
    (b.pageSource===undefined||typeof b.pageSource==='string')&&
    (b.coverISBN===undefined||b.coverISBN===''||!!normalizeISBN(b.coverISBN))&&
    (b.coverId===undefined||integer(b.coverId))&&(b.designed===undefined||typeof b.designed==='boolean')&&
    (!b.image||b.image.startsWith('data:image/jpeg;base64,'))&&(!b.finished||date(b.finished))&&
    Array.isArray(b.logs)&&b.logs.every(l=>date(l.date)&&integer(l.pages)&&integer(l.seconds))&&
    Array.isArray(b.marks)&&b.marks.every(m=>integer(m.page)&&typeof m.note==='string'));
}
function more(){
  main.innerHTML=`<section class="panel"><h2>Your library</h2><p>${state.books.length} books saved in this browser. Export a backup before clearing browser data or moving devices.</p>
    <button id="export">Export backup ↓</button><label>Restore a backup<input id="restore" type="file" accept=".json"></label></section>
    <section class="panel"><h2>Book details</h2>
    <p>Bookshelf checks Open Library for missing details using the title and author or ISBN. Your edits take priority.</p>
    <button id="scan" ${runningInfo?'disabled':''}>${runningInfo?'Searching…':'Find missing details'}</button>
    <details><summary>Google Books</summary>
    <p>Optional. Use a browser key restricted to the Books API and this website. It stays in this browser and is excluded from backups.</p>
    <form id="catalogKey"><label>Google Books API key<input type="password" autocomplete="off" id="apiKey" placeholder="${googleKey()?'Key saved · enter a replacement':'Optional'}"></label>
    <button>Save key</button> <button type="button" id="forgetKey">Remove key</button></form></details></section>
    <section class="panel"><h2>Install Bookshelf</h2><p id="offline">Checking offline access…</p>
    <button id="install" ${installEvent?'':'hidden'}>Install app</button>
    <p>On mobile, use your browser’s Install app or Share → Add to Home Screen option.</p></section>`;
  $('#scan').onclick=findMissing;
  $('#catalogKey').onsubmit=e=>{
    e.preventDefault();
    const key=$('#apiKey').value.trim();
    if(!key)return;
    try{localStorage.setItem('bookshelf.googleKey',key);}catch{return toast('Browser storage unavailable.');}
    more();findMissing();toast('Google Books enabled.');
  };
  $('#forgetKey').onclick=()=>{
    try{localStorage.removeItem('bookshelf.googleKey');}catch{return toast('Browser storage unavailable.');}
    more();toast('Key removed.');
  };
  const offline=$('#offline');
  offline.textContent='Offline installation needs HTTPS or localhost and a supported browser.';
  if(navigator.serviceWorker&&location.protocol!=='file:'){
    offline.textContent='Preparing offline access…';
    navigator.serviceWorker.ready.then(()=>offline.textContent='Offline access is ready.');
    if(workerFailed)offline.textContent='Offline setup failed. Reload while online.';
  }
  $('#install').onclick=async()=>{await installEvent.prompt();installEvent=null;if(view===4)more();};
  $('#export').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));
    a.download='bookshelf-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  };
  $('#restore').onchange=async e=>{
    if(!e.target.files[0])return;
    try{
      const data=JSON.parse(await e.target.files[0].text());
      if(!valid(data))throw Error();
      if(confirm('Replace this library with '+data.books.length+' books from the backup?')){
        state=data;view=0;loadLibrary();save('Library restored',false);
      }
    }catch{alert('Invalid Bookshelf backup.');}
  };
}
let workerFailed=false;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;if(view===4)more();});
if(navigator.serviceWorker&&location.protocol!=='file:'){
  navigator.serviceWorker.register('./sw.js').catch(()=>{workerFailed=true;if(view===4)more();});
}
if(!document.getElementById?.('world'))start();
