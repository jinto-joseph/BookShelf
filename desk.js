'use strict';
function ebookStore(mode='readonly',operation=store=>store.getAll()){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('inkwood-documents',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('ebooks',{keyPath:'id',autoIncrement:true});
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result,tx=db.transaction('ebooks',mode),result=operation(tx.objectStore('ebooks'));
      tx.oncomplete=()=>{db.close();resolve(result.result);};
      tx.onabort=()=>{db.close();reject(tx.error);};
    };
  });
}
function digitalDesk(){
  if(!window.libraryReady)return;
  popup('Library computer',`
    <div class="computer">
      <div class="deskTabs"><button id="localDocs">My e-books</button><button id="onlineDocs">Find books & PDFs</button><button id="deskAdvice">Next read</button></div>
      <div id="desktop"></div>
    </div><div class="computerFoot"></div>`,'terminal');
  $('#deskAdvice').onclick=()=>readingAdviser();
  $('#localDocs').onclick=localDocs;
  $('#onlineDocs').onclick=onlineDocs;
  localDocs();
}
function switchDesk(local){
  $('#localDocs').setAttribute('aria-pressed',local);
  $('#onlineDocs').setAttribute('aria-pressed',!local);
  const desktop=$('#desktop');
  desktop.innerHTML='<div class="screen"></div>';
  return desktop.firstElementChild;
}
async function localDocs(){
  const screen=switchDesk(true);
  screen.innerHTML=`<div class="line"><h3>Saved on this device</h3>
    <button id="importPDF">＋ Import</button><input id="pdfFile" type="file" accept=".pdf,.txt,application/pdf,text/plain" hidden multiple></div>
    <p>PDF and plain text files stay in this browser. Keep your original files separately.</p>
    <div class="docRows" role="status">Opening files…</div>`;
  const input=$('#pdfFile'),list=screen.querySelector('.docRows');
  $('#importPDF').onclick=()=>input.click();
  input.onchange=async()=>{
    try{
      for(const file of input.files){
        const text=/\.txt$/i.test(file.name);
        if(!text&&!/\.pdf$/i.test(file.name))continue;
        if(!text&&!(await file.slice(0,1024).text()).includes('%PDF-')){alert('This file does not contain a PDF.');continue;}
        const blob=file.slice(0,file.size,text?'text/plain':'application/pdf');
        await ebookStore('readwrite',s=>s.add({name:file.name,blob,text}));
      }
      if(screen.isConnected)localDocs();
    }catch{list.textContent='Could not save this file. Check device storage.';}
  };
  try{
    const files=await ebookStore();
    if(!screen.isConnected)return;
    list.innerHTML=files.map((item,i)=>`<div class="docRow"><button data-read="${i}">${esc(item.name)}</button><button data-topics="${i}" title="${esc(item.topics||'Add topics for recommendations')}">Topics</button><button data-forget="${i}" aria-label="Remove ${esc(item.name)}">×</button></div>`).join('')||'<p>Import an e-book or search the online catalog.</p>';
    list.onclick=async e=>{
      const {read,forget,topics}=e.target.dataset;
      if(read!==undefined)readLocalFile(files[Number(read)],screen);
      if(topics!==undefined){
        const file=files[Number(topics)];
        const notes=prompt('What is this e-book about? Add topics such as communication, Python or a cozy novel.',file.topics||'');
        if(notes===null)return;
        try{
          await ebookStore('readwrite',store=>store.put({...file,topics:notes.trim().slice(0,500)}));
          if(screen.isConnected)localDocs();
        }catch{alert('Unable to save e-book topics.');}
      }
      if(forget!==undefined&&confirm('Remove this copy from the device?')){
        try{await ebookStore('readwrite',s=>s.delete(files[Number(forget)].id));if(screen.isConnected)localDocs();}
        catch{alert('Could not remove this file.');}
      }
    };
  }catch{list.textContent='Local e-books require browser storage.';}
}
async function readLocalFile(file,origin,back=digitalDesk){
  try{
    const text=file.text?await file.blob.text():undefined;
    if(origin.isConnected&&window.libraryReady)reader(file.name,URL.createObjectURL(file.blob),text,back);
  }catch{if(origin.isConnected)alert('This e-book could not be opened. Try importing it again.');}
}
function reader(name,url,text,back=digitalDesk,pdfURL=''){
  if(!window.libraryReady)return;
  popup(name,`<div class="computer reader"><div class="deskTabs">
      <button id="deskBack">← Back</button>
      <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open separately ↗</a>
      ${pdfURL?'<button id="directPDF">View PDF</button>':''}</div>
    ${text===undefined?'<iframe title="E-book reader" referrerpolicy="no-referrer"></iframe>':'<pre></pre>'}
    </div><div class="computerFoot"></div>`,'terminal');
  if(text!==undefined)panel.querySelector('pre').textContent=text;
  else panel.querySelector('iframe').src=url;
  if(url.startsWith('blob:'))panelCleanup=()=>URL.revokeObjectURL(url);
  $('#deskBack').onclick=back;
  if(pdfURL)$('#directPDF').onclick=()=>reader(name,pdfURL,undefined,()=>reader(name,url,undefined,back,pdfURL));
}
function archiveQuery(term){
  const words=term.replace(/[^\p{L}\p{N} ]/gu,' ').trim().split(/\s+/).filter(Boolean);
  if(!words.length)return '';
  const search=words.map(w=>'"'+w+'"').join(' AND ');
  const params=new URLSearchParams({
    q:'('+search+') AND mediatype:texts AND format:"Text PDF" AND licenseurl:* AND NOT access-restricted-item:true',
    rows:40,output:'json'
  });
  for(const field of ['identifier','title','creator','year','licenseurl'])params.append('fl[]',field);
  return 'https://archive.org/advancedsearch.php?'+params;
}
function onlineDocs(previous=''){
  const screen=switchDesk(false);
  screen.innerHTML=`<form id="onlineSearch" class="line"><input type="search" aria-label="Search books" required placeholder="Title, author or ISBN" maxlength="140" value="${esc(previous)}"><button class="save">Search</button></form>
  <p>Book information from Open Library · Openly licensed PDFs from Internet Archive</p>
  <div class="results"><section><h3>Book information</h3><div id="bibliography"></div></section><section><h3>Readable editions</h3><div id="readable"></div></section></div>`;
  const form=$('#onlineSearch');
  form.onsubmit=e=>{
    e.preventDefault();
    const term=form.querySelector('input').value.trim();
    const url=archiveQuery(term);
    if(!url)return;
    const info=$('#bibliography'),pdfs=$('#readable');
    info.innerHTML=pdfs.innerHTML='<div>Searching…</div>';
    const left=info.firstChild,right=pdfs.firstChild;
    const q=normalizeISBN(term)||term;
    fetchCatalog('https://openlibrary.org/search.json?limit=12&fields=title,author_name,cover_i,number_of_pages_median,first_publish_year,subject,isbn&q='+encodeURIComponent(q)).then(({docs})=>{
      if(!left.isConnected)return;
      left.innerHTML=docs.map((doc,i)=>`<details class="result"><summary>${esc(doc.title)}</summary>
        <p>${esc((doc.author_name||[]).join(', ')||'Unknown author')} · ${esc(doc.first_publish_year||'Year unknown')}</p>
        <p>${doc.number_of_pages_median?'Approx. '+Number(doc.number_of_pages_median)+' pages':'Pages unknown'}</p>
        <p>${esc((doc.subject||[]).slice(0,6).join(' · '))}</p>
        <button data-wish="${i}">＋ Wishlist</button></details>`).join('')||'No book records found.';
      left.onclick=ev=>{
        const btn=ev.target.closest('[data-wish]');
        if(!btn||!window.libraryReady)return;
        const doc=docs[Number(btn.dataset.wish)];
        const book=fresh(Math.max(-1,...state.books.map(b=>b.index))+1);
        book.title=doc.title;book.author=(doc.author_name||[]).join(', ');book.shelf=1;
        if(state.books.some(b=>bookKey(b.title,b.author)===bookKey(book.title,book.author))){
          btn.textContent='Already in library';return;
        }
        book.genre=classify(book.title,(doc.subject||[]).join(', '));
        book.coverId=Number.isSafeInteger(doc.cover_i)?doc.cover_i:0;
        fillKnownPages(book);usePages(book,doc.number_of_pages_median,'Open Library estimate');
        state.books.push(book);save();queueInfo(book,true);btn.textContent='Added ✓';btn.disabled=true;
      };
    }).catch(()=>left.textContent='Catalog unavailable. Check your connection.');
    fetchCatalog(url).then(data=>{
      if(!right.isConnected)return;
      const docs=data.response.docs.filter(doc=>/^[a-zA-Z0-9_.-]+$/.test(doc.identifier)&&
        /^https?:\/\/(www\.)?creativecommons\.org\/(licenses|publicdomain)\//i.test(String(doc.licenseurl)));
      right.innerHTML=docs.map((doc,i)=>`<div class="result"><b>${esc(doc.title)}</b>
        <p>${esc([doc.creator||'',doc.year||''].filter(Boolean).join(' · '))}</p>
        <button data-open="${i}">Read in computer</button></div>`).join('')||'No openly licensed PDF found for this search.';
      right.onclick=async ev=>{
        const n=ev.target.dataset.open;
        if(n===undefined)return;
        const item=docs[Number(n)],id=item.identifier;
        ev.target.textContent='Opening…';
        let direct='';
        try{
          const data=await fetchCatalog('https://archive.org/metadata/'+id);
          const file=data.files.find(f=>!f.private&&/\.pdf$/i.test(f.name)&&!f.name.includes('/'));
          if(file)direct='https://archive.org/download/'+id+'/'+encodeURIComponent(file.name);
        }catch{/* The embedded reader also works without file metadata. */}
        if(right.isConnected)reader(item.title,'https://archive.org/embed/'+id,undefined,()=>{digitalDesk();onlineDocs(term);},direct);
      };
    }).catch(()=>right.textContent='PDF search unavailable. Try again online.');
  };
  if(previous)form.requestSubmit();
}
function musicDeck(){
  popup('Record player',`<div class="record"></div><h3 id="songName">Choose music from your device</h3>
    <audio id="player" controls></audio><input aria-label="Music files" type="file" id="tracks" accept="audio/*" multiple><div id="playlist"></div>`);
  const audio=$('#player'),files=$('#tracks'),list=$('#playlist');
  let url='',index=0;
  function play(i){
    const file=files.files[i];
    if(!file)return;
    index=i;
    URL.revokeObjectURL(url);url=URL.createObjectURL(file);
    audio.src=url;$('#songName').textContent=file.name;audio.play().catch(()=>{});
  }
  files.onchange=()=>{
    list.innerHTML=Array.from(files.files,(file,i)=>`<button data-track="${i}">${esc(file.name)}</button>`).join('');
    play(0);
  };
  list.onclick=e=>play(Number(e.target.dataset.track));audio.onended=()=>play(index+1);
  panelCleanup=()=>{audio.pause();URL.revokeObjectURL(url);};
}
function piano(){
  const keys=['C','D','E','F','G','A','B','C↑'];
  popup('Practice piano','<p>Tap a key or use A S D F G H J K.</p><div class="piano">'+keys.map((k,i)=>`<button data-note="${i}">${k}</button>`).join('')+'</div>');
  let context;
  function tone(i){
    context??=new AudioContext();
    context.resume();
    const t=context.currentTime;
    const base=261.63*2**([0,2,4,5,7,9,11,12][i]/12);
    for(let h=1;h<=3;h++){
      const oscillator=context.createOscillator(),gain=context.createGain();
      oscillator.frequency.value=base*h;
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.23/h**2,t+.012);
      gain.gain.exponentialRampToValueAtTime(.0001,t+1.65/h);
      oscillator.connect(gain).connect(context.destination);oscillator.start();oscillator.stop(t+1.7);
    }
  }
  panel.querySelectorAll('[data-note]').forEach((el,i)=>el.onpointerdown=()=>tone(i));
  panel.onkeydown=e=>{const i='asdfghjk'.indexOf(e.key);if(i>=0&&!e.repeat)tone(i);};
  panelCleanup=()=>{panel.onkeydown=null;context?.close();};
}
function sketchbook(){
  popup('Sketchbook',`<canvas width="900" height="560" id="paper"></canvas><div class="line">
    <input aria-label="Ink color" type="color" id="ink" value="#483869"><button id="rub">Clear</button><button id="keep">Save drawing</button></div>`);
  const paper=$('#paper'),ctx=paper.getContext('2d');
  const last=preference('drawing','');
  if(last){const image=new Image();image.onload=()=>ctx.drawImage(image,0,0);image.src=last;}
  function point(e){
    const rect=paper.getBoundingClientRect();
    return [(e.clientX-rect.left)*900/rect.width,(e.clientY-rect.top)*560/rect.height];
  }
  paper.onpointerdown=e=>{paper.setPointerCapture(e.pointerId);ctx.beginPath();ctx.moveTo(...point(e));};
  paper.onpointermove=e=>{
    if(!paper.hasPointerCapture(e.pointerId))return;
    ctx.strokeStyle=$('#ink').value;ctx.lineWidth=5;ctx.lineCap='round';ctx.lineTo(...point(e));ctx.stroke();
  };
  $('#rub').onclick=()=>ctx.clearRect(0,0,900,560);
  $('#keep').onclick=()=>{if(remember('drawing',paper.toDataURL()))$('#keep').textContent='Saved ✓';};
}
function codeLab(){
  const sample='<style>body{background:#153544;color:#74e8ca;font:24px monospace;padding:30px}</style>\n<h1>Hello, Inkwood!</h1>';
  popup('Code lab',`<p>Experiment with HTML and CSS. Scripts are disabled in the preview.</p>
  <div class="line"><button id="run">Preview</button><button id="saveCode">Save locally</button></div>
  <div class="codePane"><textarea spellcheck="false" id="sourceCode" aria-label="Source code"></textarea><iframe title="Page preview" sandbox></iframe></div>`,'terminal');
  const field=$('#sourceCode'),preview=panel.querySelector('iframe');
  field.value=preference('code',sample);
  $('#run').onclick=()=>{
    preview.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">'+field.value;
  };
  $('#saveCode').onclick=()=>{if(remember('code',field.value))$('#saveCode').textContent='Saved ✓';};
  $('#run').click();
}
function studyBoard(){
  const items=preference('tasks',[]);
  popup('Study board','<form class="line"><input required maxlength="180" placeholder="Add a study task" aria-label="Study task"><button>Add</button></form><div id="taskList"></div>');
  const form=panel.querySelector('form'),list=$('#taskList');
  function redraw(){
    list.innerHTML=items.map((item,i)=>`<div class="line"><label><input type="checkbox" data-check="${i}" ${item.done?'checked':''}> ${esc(item.title)}</label><button data-remove="${i}" aria-label="Delete task">×</button></div>`).join('');
  }
  form.onsubmit=e=>{e.preventDefault();items.push({title:form.firstChild.value,done:false});form.reset();remember('tasks',items);redraw();};
  list.onchange=e=>{items[e.target.dataset.check].done=e.target.checked;remember('tasks',items);};
  list.onclick=e=>{if(e.target.dataset.remove!==undefined){items.splice(Number(e.target.dataset.remove),1);remember('tasks',items);redraw();}};
  redraw();
}
function familyJournal(){
  const entries=preference('family',Array(4).fill(''));
  popup('Family journal','<p>Keep a memory or a note for each of you. This room is open to anyone using this browser.</p><div class="familyGrid">'+['Mother','Father','Sister','Me'].map((name,i)=>`<label>${name}<textarea placeholder="A memory…" maxlength="4000">${esc(entries[i])}</textarea></label>`).join('')+'</div><button class="save" id="saveJournal">Save journal</button>');
  $('#saveJournal').onclick=()=>{if(remember('family',Array.from(panel.querySelectorAll('textarea'),field=>field.value)))dismiss();};
}
