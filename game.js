'use strict';
const people=['Me','Mother','Father','Sister'];
const shirts=['#e77732','#be5b64','#648aca','#b678c6'];
let player=0;
const mobileControls=!!(navigator.maxTouchPoints&&(
  /Android|iPhone|iPod|iPad|Tablet|Mobile/i.test(navigator.userAgent)||
  (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)||
  window.matchMedia?.('(pointer: coarse) and (hover: none)').matches
));
function setupGame(){
  const pad=$('#pad');
  pad.hidden=!mobileControls;
  home.classList[mobileControls?'add':'remove']('touchMode');
  $('#characters').hidden=$('#play').hidden=false;
  player=preference('player',0);
  if(!Number.isInteger(player)||!people[player])player=0;
  for(const command of ['characters','interact','cycle','use','details','return']){
    $('#'+command).onclick=()=>activate(command);
  }
  const activePointers=new Set();
  pad.onpointerdown=e=>{
    if(!e.target.dataset.key)return;
    e.preventDefault();pad.setPointerCapture(e.pointerId);
    activePointers.add(e.pointerId);world.drive(e.pointerId,e.target.dataset.key);
  };
  pad.onpointermove=e=>{
    if(!activePointers.has(e.pointerId))return;
    const key=document.elementFromPoint(e.clientX,e.clientY)?.dataset.key;
    world.drive(e.pointerId,key);
  };
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{
    activePointers.delete(e.pointerId);world.drive(e.pointerId,null);
  };
  pad.oncontextmenu=e=>e.preventDefault();
}
function gameBook(action){
  if(window.libraryReady&&action?.startsWith('book'))return state.books.find(b=>b.index===Number(action.slice(4)));
}
function propName(id){
  if(!id)return '';
  if(id.startsWith('plant'))return 'Potted plant';
  if(id.startsWith('record'))return 'Vinyl '+(Number(id.slice(6))+1);
  return {album:'Family album',cup:'Coffee',flowers:'Orchids',robot:'Study robot'}[id]||gameBook(id)?.title||'';
}
function actionName(id){
  if(!id)return '';
  if(id===world?.item)return 'Use '+propName(id);
  if(id.startsWith('resident'))return 'Join '+people[Number(id.slice(8))];
  if(id.startsWith('photo'))return 'See memory';
  if(id.startsWith('chair'))return 'Sit down';
  if(id.startsWith('player'))return 'Play as '+people[Number(id.slice(6))];
  if(id.startsWith('rack'))return 'Browse '+visibleRacks[Number(id.slice(4))]?.name;
  if(propName(id))return 'Take '+propName(id);
  return {tv:'Watch TV',computer:'Use computer',groceries:'Fridge notes',cook:'Cook together',albumRoom:'Open albums',friend:'Talk to '+preference('friendName','Mira'),dog:'Play with Sunny',bible:'Read the Bible',lift:world?.upstairs?'Lift to stacks':'Lift to gallery',readingDesk:'Reading desk',fire:'Toggle fireplace',fountain:'Toggle fountain',locator:'Ask the librarian',climb:'Go upstairs',descend:'Go downstairs',pet:'Pet the cat',fan:'Toggle fan',diary:'My diary',
    stars:'Look through telescope',decor:'House design',characters:'Choose character',rest:'Rest in bed',exit:upstairsRooms.includes(roomId)?'Back to study':roomId==='hall'?'Go outside':'Back to living room',enter:'Enter home',notes:'Family journal',tasks:'Study board',listen:'Record player',
    piano:'Play piano',sketch:'Sketch',code:'Code lab',ebooks:'E-books',stand:'Stand up',
    lights:world?.lights?'Dim lights':'Turn lights on'}[id]||rooms[id]||'';
}
function updateHUD(focus){
  const id=world.item;
  $('#world').title='';
  $('#characters span').textContent=people[player];
  $('#characters').style.setProperty('--shirt',shirts[player]);
  $('#interactions').hidden=!focus;
  $('#cycle').hidden=focus==='stand';
  $('#interact').textContent=actionName(focus);
  $('#interact').title=actionName(focus);
  $('#inventory').hidden=!id;
  $('#inHand').textContent=propName(id);
  $('#details').hidden=!gameBook(id);
  $('#use').textContent=world.reading?'Read':id?.startsWith('plant')?'Water':({cup:'Sip',flowers:'Smell',robot:'Tasks'})[id]||
    (id?.startsWith('record')?'Play':'Open');
}
function choosePlayer(index){
  if(!people[index])return;
  player=index;remember('player',player);
  showRoom(roomId,true);
}
function gameAction(id){
  if(id==='characters'){
    popup('Choose your character','<div class="players">'+people.map((name,i)=>
      `<button aria-pressed="${player===i}" style="--shirt:${shirts[i]}"><i></i>${name}</button>`
    ).join('')+'</div><p>Each character uses the same library. Click a family member in the lounge to switch places.</p>');
    panel.querySelectorAll('.players button').forEach((el,i)=>el.onclick=()=>choosePlayer(i));
  }else if(id.startsWith('player'))choosePlayer(Number(id.slice(6)));
  else if(id==='interact'){
    if(world.focus==='stand')world.stand();
    else if(world.focus)world.approach(world.focus);
    else if(world.item)activate('use');
  }else if(id==='cycle')world.cycle();
  else if(id==='return')world.putBack();
  else if(id==='lights')world.toggleLights();
  else if(id.startsWith('chair'))world.sit(id);
  else if(id==='details'){
    const b=gameBook(world.item);
    if(b)detail(b);
  }else if(id==='use'||id===world.item){
    world.stop();
    const item=world.item,b=gameBook(item);
    if(b)openBook(b);
    else if(item==='album')familyJournal();
    else if(item==='robot')studyBoard();
    else if(item==='cup')world.drink();
    else if(item?.startsWith('plant'))world.water();
    else if(item==='flowers')world.drink();
    else if(item?.startsWith('record'))musicDeck();
  }else if(propName(id)){
    world.stop();
    if(!world.take(id))return false;
    updateHUD(world.focus);
    world.cycle();
  }else return false;
  return true;
}

// A catalog entry can be opened without supplying the copyrighted book text.
// Bind a local file explicitly, since filenames often differ from the book title.
function openBook(b){
  if(!window.libraryReady||!state.books.includes(b))return;
  if(gameBook(world?.item)===b)world.openItem();
  const fromDetails=dialog.open;
  const sheets=[
    [`<small>Personal edition</small><h3>${esc(b.title)}</h3><em>${esc(b.author)}</em>`,
     `<small>Reading marker</small><h3>Page ${b.page}</h3>${pageLabel(b)}<hr>${esc(shelves[b.shelf][0])}<br>${esc(tags(b.genre).join(' · '))}`],
    [`<small>My review</small><h3>${'★'.repeat(b.rating)||'Unrated'}</h3>${esc(b.review||'Add a review in Details.')}`,
     `<small>Reading log</small>${b.logs.slice().reverse().map(l=>`<h4>${esc(l.date)}</h4>${l.pages} pages · ${duration(l.seconds)}`).join('')||'<h4>No sessions yet</h4>'}`]
  ];
  b.marks.forEach((m,i)=>{
    if(!(i%2))sheets.push([]);
    sheets.at(-1).push(`<small>Bookmark</small><h3>Page ${m.page}</h3>${esc(m.note)}`);
  });
  let page=0;
  popup(b.title,`<div class="folio" style="${paint(b)}"><div id="leaves"></div>
    <div class="turnCover">${jacket(b)}</div></div>
    <div class="pageButtons"><button id="prevLeaf">‹ Previous</button><output id="leafCount"></output><button id="nextLeaf">Next ›</button></div>
    <div class="pageButtons"><button id="bookInfo">Details & progress</button><button id="viewBook">Full screen 3D</button></div>
    <div id="readCopy"><button id="attach" class="save">Attach PDF or text</button>
      <input type="file" id="attachment" accept=".pdf,.txt,application/pdf,text/plain" hidden>
      <button id="readFile" hidden></button></div>
    <p class="fine" id="copyNotice">This book opens to your reading journal. Attach your copy to read it here.</p>`,'reading');
  loadJackets(panel);
  const leaves=$('#leaves'),notice=$('#copyNotice'),input=$('#attachment'),read=$('#readFile');
  const show=dir=>{
    leaves.innerHTML=[0,1].map(i=>`<article>${sheets[page][i]||''}</article>`).join('');
    $('#leafCount').textContent=(page+1)+' / '+sheets.length;
    $('#prevLeaf').disabled=page===0;$('#nextLeaf').disabled=page===sheets.length-1;
    if(dir&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)leaves.children[dir>0?1:0].animate?.([{transform:'rotateY('+(dir*85)+'deg)'},{transform:'rotateY(0)'}],{duration:300});
  };
  show(0);
  $('#prevLeaf').onclick=()=>{if(page>0){page--;show(-1);}};
  $('#nextLeaf').onclick=()=>{if(page<sheets.length-1){page++;show(1);}};
  let touchOrigin;
  leaves.onpointerdown=e=>{touchOrigin=e.pointerType==='touch'?e.clientX:undefined;};
  leaves.onpointerup=e=>{
    const dx=e.clientX-touchOrigin;
    if(Math.abs(dx)>40)(dx<0?$('#nextLeaf'):$('#prevLeaf')).click();
  };
  panel.onkeydown=e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();$(e.key==='ArrowRight'?'#nextLeaf':'#prevLeaf').click();
    }
  };
  panelCleanup=()=>{panel.onkeydown=null;};
  $('#bookInfo').onclick=()=>{dismiss();if(!fromDetails)detail(b);};
  $('#viewBook').onclick=()=>showVolume(b);
  const link='copy.'+b.index+'.'+bookKey(b.title,b.author);
  function bind(file){
    read.hidden=false;read.textContent='Read my copy';
    notice.textContent=file.name;
    $('#attach').textContent='Change copy';
    read.onclick=async()=>{
      const text=file.text?await file.blob.text():undefined;
      if(read.isConnected)reader(file.name,URL.createObjectURL(file.blob),text,()=>openBook(b));
    };
  }
  const existing=preference(link,null);
  if(existing)ebookStore('readonly',store=>store.get(existing)).then(file=>{
    if(file&&read.isConnected&&read.hidden)bind(file);
  }).catch(()=>{notice.textContent='Could not load the saved copy.';});
  $('#attach').onclick=()=>input.click();
  input.onchange=async()=>{
    const file=input.files[0];if(!file)return;
    try{
      const text=/\.txt$/i.test(file.name);
      if(!text&&(!/\.pdf$/i.test(file.name)||!(await file.slice(0,1024).text()).includes('%PDF-'))){
        notice.textContent='Choose a PDF or plain text file.';return;
      }
      const item={name:file.name,blob:file.slice(0,file.size,text?'text/plain':'application/pdf'),text};
      const key=await ebookStore('readwrite',s=>s.add(item));
      remember(link,key);
      if(read.isConnected)bind(item);
    }catch{notice.textContent='Unable to store this copy. Check browser storage.';}
  };
}
