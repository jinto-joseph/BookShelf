'use strict';
const panel=$('#panel'),viewer=$('#viewer'),home=$('#home'),shelvesUI=$('#shelvesUI');
const rooms={outside:'Front garden',hall:'Living room',memories:'Memory room',balcony:'Balcony',loft:'Upstairs study',bedroom:'Bedroom',library:'Library',music:'Music & art',tech:'Computer lab',family:'Family lounge'};
const finishes={
  walnut:{name:'Walnut',wood:0x905336,back:0x452a28,trim:0xf1b66b,wall:0x426361,rug:0xa24a3b},
  maple:{name:'Honey maple',wood:0xd69959,back:0x8d5b3e,trim:0xffe7b3,wall:0xa75845,rug:0x37766c},
  ink:{name:'Midnight',wood:0x323953,back:0x15182c,trim:0xcbab77,wall:0x536580,rug:0x743954},
  sage:{name:'Garden sage',wood:0x588673,back:0x244b42,trim:0xf3ce89,wall:0xe1b282,rug:0x865145}
};
function preference(key,defaultValue){
  try{return JSON.parse(localStorage.getItem('inkwood.'+key))??defaultValue;}catch{return defaultValue;}
}
function remember(key,value){
  try{localStorage.setItem('inkwood.'+key,JSON.stringify(value));return true;}
  catch{alert('Storage is unavailable. Nothing was saved.');return false;}
}
let roomId='outside',world,rackPage=0,visibleRacks=[],panelCleanup=null,libraryOpening=false;
let finish=preference('finish','walnut');
if(!Object.hasOwn(finishes,finish))finish='walnut';
const views={third:'Third person',first:'First person',overview:'Overview',shoulder:'Shoulder'};
const rackDesigns={arches:'Heritage arches',classic:'Classic timber',steel:'Steel & light'};
let rackModel=setting('rackModel',rackDesigns);
const layouts={stacks:'Grand stacks',gallery:'Gallery',chevron:'Chevron'};
const facades={terracotta:'Terracotta',coast:'Coastal',pine:'Pine'};
const floors={oak:'Golden oak',walnut:'Dark walnut',birch:'Pale birch'};
const times={day:'Daylight',dusk:'Sunset',night:'Moonlight'};
function setting(key,values){
  const value=preference(key,null);
  return Object.hasOwn(values,value)?value:Object.keys(values)[0];
}
let cameraMode=setting('camera',views),layout=setting('layout',layouts),
  floor=setting('floor',floors),day=setting('day',times),facade=setting('facade',facades);
const rackCount=10;
function changeCamera(next){
  const cycle={third:'first',first:'overview',overview:'third',shoulder:'first'};
  cameraMode=typeof next==='string'&&Object.hasOwn(views,next)?next:cycle[cameraMode];
  remember('camera',cameraMode);world.setView(cameraMode);syncCamera();
}
function syncCamera(){
  home.dataset.camera=cameraMode;
  $('#cameraMode').hidden=false;
  $('#freeLook').hidden=mobileControls||cameraMode==='overview'||!$('#world').requestPointerLock;
  if(cameraMode==='overview'&&document.pointerLockElement)document.exitPointerLock();
  $('#cameraMode').value=cameraMode;
  $('#immersive').hidden=false;
  $('#hint').textContent=mobileControls?'Hold arrows to walk · Drag to look · Pinch to zoom · Tap objects':'WASD / arrows to walk · Drag or I J K L to look · V camera · E interact · F next · R use · Q return';
}
function decorate(){
  const row=(key,label,items,selected)=>`<fieldset><legend>${label}</legend>${Object.entries(items).map(([id,name])=>
    `<button data-${key}="${id}" aria-pressed="${id===selected}">${name}</button>`).join('')}</fieldset>`;
  const inLibrary=roomId==='library';
  popup(inLibrary?'Design the library':'House & garden',
    (inLibrary?'<div class="samples">'+Object.entries(finishes).map(([key,v])=>
      `<button data-style="${key}" aria-pressed="${key===finish}"><span style="--sample:#${v.wood.toString(16)};--inner:#${v.back.toString(16)}"></span>${v.name}</button>`).join('')+'</div>'+
      row('rackModel','Rack construction',rackDesigns,rackModel)+row('layout','Aisle layout',layouts,layout):row('facade','Exterior',facades,facade))+
    row('floor','Wood floors',floors,floor)+row('day','Lighting',times,day)+'<button id="applyDecor" class="save">Apply design</button>','decor');
  const next={style:finish,day,layout,facade,rackModel,floor};
  for(const key of Object.keys(next)){
    const list=panel.querySelectorAll('[data-'+key+']');
    list.forEach(btn=>btn.onclick=()=>{
      next[key]=btn.dataset[key];list.forEach(el=>el.setAttribute('aria-pressed',el===btn));
    });
  }
  $('#applyDecor').onclick=()=>{
    if(day!==next.day)remember('autoDay',false);
    const rebuild=layout!==next.layout;
    ({style:finish,day,layout,facade,rackModel,floor}=next);
    for(const [key,value] of Object.entries({finish,day,layout,facade,rackModel,floor}))remember(key,value);
    showRoom(roomId,!rebuild);
  };
}
function readingDesk(){
  const b=gameBook(world?.item);
  if(!b)return findInRoom();
  popup('Reading desk',`<h3>${esc(b.title)}</h3><p>Page ${b.page} · ${pageLabel(b)}</p>
    <div class="pageButtons"><button id="openDeskBook">Open book</button>
      <button class="save" id="deskClock">${b.timer?'Log '+duration(elapsed(b)):'Start reading timer'}</button>
      <button id="deskProgress">Update progress</button></div>`);
  $('#openDeskBook').onclick=()=>{dismiss();openBook(b);};
  $('#deskProgress').onclick=()=>{dismiss();detail(b);};
  $('#deskClock').onclick=()=>{
    if(b.timer){dismiss();detail(b);return;}
    if(active()){toast('Stop your other reading timer first.');return;}
    b.timer=Date.now();save();dismiss();openBook(b);
  };
}
function findInRoom(){
  if(!window.libraryReady)return;
  popup('Library information desk',`<label>Find a title, author or genre
    <input type="search" id="findTitle" autocomplete="off" placeholder="Search my collection"></label>
    <p class="fine">Choose a title to walk to its shelf. Look for the gold frame and select Take.</p>
    <button id="askDesk">Recommend my next read</button><div id="finderMatches" aria-live="polite"></div>`,'finder');
  $('#askDesk').onclick=()=>readingAdviser();
  const input=$('#findTitle'),results=$('#finderMatches');
  const options=state.books.map(book=>({
    book,terms:normalizeBookText([book.title,book.author,book.genre].join(' '))
  })).sort((a,b)=>a.book.title.localeCompare(b.book.title));
  function list(){
    const terms=normalizeBookText(input.value).split(' ');
    const matches=options.filter(item=>terms.every(word=>item.terms.includes(word)));
    results.innerHTML=matches.map(({book})=>
      `<button data-find="${book.index}"><strong>${esc(book.title)}</strong>
       <small>${esc(book.author)} · ${esc(tags(book.genre).join(' · '))}</small></button>`).join('')||'<p>No matches in this library.</p>';
  }
  input.oninput=list;
  results.onclick=e=>{
    const id=e.target.closest('[data-find]')?.dataset.find;
    if(id===undefined)return;
    const b=state.books.find(book=>book.index===Number(id));
    if(b)walkToTitle(b);
  };
  list();input.focus();
}
function walkToTitle(b){
  if(!window.libraryReady)return;
  dismiss();
  if(!world)return detail(b);
  if(world.item==='book'+b.index){openBook(b);return;}
  if(!visibleRacks.some(r=>r.books.slice(0,52).includes(b))){
    const slot=genreRacks().findIndex(r=>r.books.slice(0,52).includes(b));
    if(slot<0)return detail(b);
    rackPage=Math.floor(slot/rackCount);showRoom('library');
  }
  if(!world.locate(b))detail(b);
}
function diary(){
  popup('Upstairs diary','<p>A note for this device, outside the library lock.</p><textarea id="diaryText" rows="10" aria-label="Diary entry"></textarea><button id="saveDiary" class="save">Save note</button>');
  $('#diaryText').value=preference('diary','');
  $('#saveDiary').onclick=()=>{if(remember('diary',$('#diaryText').value))dismiss();};
}
function telescope(){
  const shapes={
    'Big Dipper':[[14,35],[28,31],[41,38],[51,50],[75,43],[72,64],[55,68],[51,50]],
    'Cassiopeia':[[15,30],[32,65],[48,42],[66,61],[83,21]],
    'Orion':[[32,21],[46,13],[67,26],[56,49],[43,54],[31,83],[65,80],[56,49],[50,51],[43,54],[32,21]]
  };
  popup('Study telescope','<div id="skyMap"></div><div class="pageButtons">'+Object.keys(shapes).map(name=>`<button data-sky="${name}">${name}</button>`).join('')+'</div><p>Illustrated star patterns · Choose one to trace it in the eyepiece.</p>');
  const trace=name=>{
    const shape=shapes[name];
    $('#skyMap').innerHTML=`<svg viewBox="0 0 100 100" role="img" aria-label="${name}"><polyline points="${shape.join(' ')}" fill="none" stroke="#8badeb" stroke-width=".35"/>${shape.map(([x,y])=>`<circle fill="#fff6cc" cx="${x}" cy="${y}" r="1.2"/>`).join('')}</svg>`;
    panel.querySelectorAll('[data-sky]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.sky===name));
  };
  panel.querySelectorAll('[data-sky]').forEach(btn=>btn.onclick=()=>trace(btn.dataset.sky));
  trace('Big Dipper');
}
window.libraryReady=false;
function cleanPanel(){
  if(panelCleanup){const f=panelCleanup;panelCleanup=null;f();}
}
function dismiss(){
  cleanPanel();
  panel.close();
  panel.replaceChildren();
}
panel.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
function popup(title,markup,kind=''){
  cleanPanel();
  panel.className=kind;
  panel.innerHTML=`<div class="sheetHead"><h2 id="panelTitle">${esc(title)}</h2><button id="closePanel" aria-label="Close">×</button></div>${markup}`;
  $('#closePanel').onclick=dismiss;
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;
}
function lockLibrary(){
  window.libraryReady=false;
  jobs.length=0;
  rackFilter=null;currentDetail=editingBook=null;
  if(viewer.open)viewer.close();
  if(dialog.open)dialog.close();
  dialog.replaceChildren();
  main.replaceChildren();$('#active').replaceChildren();
  query.value='';view=0;
  visibleRacks=[];rackPage=0;
}
async function enterLibrary(){
  if(libraryOpening)return;
  libraryOpening=true;
  dismiss();
  window.libraryReady=true;
  try{
    if(!state)await start();
    else loadLibrary();
    if(window.libraryReady)showRoom('library');
  }catch(error){
    lockLibrary();
    popup('Library unavailable','<p>Could not open the saved collection. Reload the app to try again.</p>');
    console.error(error);
  }finally{libraryOpening=false;}
}
function genreRacks(){
  if(!window.libraryReady||!state)return [];
  const grouped=new Map();
  for(const b of state.books){
    for(const name of tags(b.genre)){
      if(!grouped.has(name))grouped.set(name,[]);
      grouped.get(name).push(b);
    }
  }
  return Array.from(grouped,([name,books])=>({name,books})).sort((a,b)=>b.books.length-a.books.length||a.name.localeCompare(b.name));
}
// Rebuild the visible racks after a title, genre or image changes in a dialog.
let rackSnapshot='';
function rackSignature(){
  return JSON.stringify(state?.books.map(b=>[b.index,b.title,b.author,b.genre,b.coverId,b.coverISBN,b.googleId,b.designed,b.image?.slice(-64)]));
}
function refreshRacks(){
  if(roomId==='library'&&window.libraryReady&&!home.hidden&&!dialog.open&&!panel.open&&rackSnapshot!==rackSignature()){
    showRoom('library');
  }
}
dialog.addEventListener('close',refreshRacks);
panel.addEventListener('close',refreshRacks);
function openShelves(genre=null){
  if(!window.libraryReady)return openGate();
  if(panel.open)dismiss();
  home.hidden=true;shelvesUI.hidden=false;
  document.body.classList.remove('atHome');
  rackFilter=genre;view=0;query.value='';query.hidden=true;
  if(genre)collapsed.delete(genre);
  render();window.scrollTo(0,0);
}
function roomButton(action,text,primary=false){
  return `<button data-walk="${action}" class="${primary?'primary':''}">${esc(text)}</button>`;
}
function showRoom(id,keepPlayer=false,arrival=null){
  if(!Object.hasOwn(rooms,id))return;
  $('#roomMenu').hidden=true;
  if(id==='library'&&!window.libraryReady){openGate();return;}
  if(id!=='library'&&window.libraryReady)lockLibrary();
  if(panel.open)dismiss();
  if(preference('autoDay',false))day=clockLight();
  const changed=roomId!==id;
  roomId=id;
  if(changed&&!arrival&&!world?.doorway&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
    $('#stageArea').animate?.([{opacity:.25},{opacity:1}],{duration:280,easing:'ease-out'});
  }
  const outside=id==='outside',library=id==='library';
  document.body.classList.add('atHome');
  shelvesUI.hidden=true;home.hidden=false;home.dataset.room=id;
  $('#intro').hidden=!outside;
  $('#crumb').textContent=rooms[id];
  $('#goBack').hidden=outside;
  $('#goBack').textContent=upstairsRooms.includes(id)?'← Study':id==='loft'?'↓ Hall':id==='hall'?'← Garden':library?'Lock & leave':'← Living room';
  $('#hint').textContent=outside?'Tap the house to enter · Drag to turn the view':'Tap the floor or use WASD to walk · Drag to turn the view';
  const all=genreRacks(),count=Math.max(1,Math.ceil(all.length/rackCount));
  if(rackPage>=count)rackPage=0;
  visibleRacks=all.slice(rackPage*rackCount,(rackPage+1)*rackCount);
  rackSnapshot=library?rackSignature():'';
  const style=finishes[finish];
  for(const prop of ['wood','back','trim'])document.body.style.setProperty('--rack-'+prop,'#'+style[prop].toString(16).padStart(6,'0'));
  const tools=$('#roomTools');
  const actions={
    outside:[['enter','Enter home  →'],['decor','House design'],['dog','Sunny']],
    memories:[['albumRoom','Open albums'],['listen','Music'],['notes','Family journal']],
    balcony:[['listen','Play music'],['decor','Light & time']],
    bedroom:world?[['rest','Rest'],['characters','Wardrobe'],['lights','Lights']]:[['rest','Rest']],
    loft:[['descend','Downstairs'],['balcony','Balcony'],['memories','Memory room'],['bedroom','Bedroom'],['tech','Computer lab'],['diary','My diary'],['stars','Telescope']],
    hall:[['library','Library'],['cook','Kitchen'],['family','Family lounge'],['music','Music & art'],['climb','Upstairs'],['smart','Home controls']],
    music:[['listen','My music'],['piano','Play piano'],['sketch','Sketchbook']],
    family:[['notes','Family journal']],
    tech:[['computer','Computer'],['code','Code lab'],['tasks','Study board']],
    library:[['advice','Next read'],['bible','Bible'],['locator','Find a book'],['all','All books'],['ebooks','E-books & search'],['design','Library design'],['faces','Face unlock']]
  };
  if(['music','balcony','memories'].includes(id)&&!preference('hideCompanion',false))actions[id].push(['friend','Our story']);
  let extras='';
  if(library){
    const choose=all.map((r,i)=>`<option value="${i}">${esc(r.name)} (${r.books.length})</option>`).join('');
    extras=`<div class="rackTools">
      ${world?roomButton('lift','↑ Reading gallery'):''}
      <button id="previous" aria-label="Previous racks" ${count<2?'disabled':''}>‹</button>
      <select aria-label="Open a genre rack" id="chooseRack"><option value="">Racks ${rackPage+1} / ${count}</option>${choose}</select>
      <button id="next" aria-label="Next racks" ${count<2?'disabled':''}>›</button>
    </div>`;
  }
  tools.innerHTML=actions[id].map(([a,name],i)=>roomButton(a,name,!i)+(library&&i===1?extras:'')).join('');
  if(library){
    $('#previous').onclick=()=>{rackPage=(rackPage+count-1)%count;showRoom(id);};
    $('#next').onclick=()=>{rackPage=(rackPage+1)%count;showRoom(id);};
    $('#chooseRack').onchange=e=>{
      if(e.target.value==='')return;
      const i=Number(e.target.value);rackPage=Math.floor(i/rackCount);openShelves(all[i].name);
    };
  }
  $('#waypoints').replaceChildren();
  if(!world){
    const idx=['outside','hall','library','music','family','tech','loft'].indexOf(({bedroom:'loft',balcony:'outside',memories:'family'})[id]||id);
    $('#still').style.backgroundPosition=(idx%2*100)+'% '+Math.floor(idx/2)*100/3+'%';
    $('#hint').textContent='Still view · Use the buttons below to explore.';
  }else{
    syncCamera();
    const labels=world.show(id,{racks:visibleRacks,style,avatar:player,mode:cameraMode,layout,day,facade,rackModel,floor,arrival,
      position:keepPlayer?world.position:null,held:keepPlayer?world.item:null});
    for(const label of labels){
      const btn=document.createElement('button');
      btn.textContent=label.text;btn.title=label.text;btn.onclick=()=>world.approach(label.action);
      $('#waypoints').append(btn);
      label.el=btn;
    }
    world.place();
  }
}
function activate(action){
  if(!action)return;
  if(lifeAction(action))return;
  if(world&&gameAction(action))return;
  if(action==='immersive')return toggleImmersive();
  if(action==='camera')return changeCamera();
  if(Object.hasOwn(views,action))return changeCamera(action);
  if(action==='fire'||action==='fountain'){
    const name=action==='fire'?'Fireplace':'Fountain';
    toast(name+(world.toggleFixture(action)?' on':' off'));return;
  }
  if(action==='rest'){
    popup('Rest in the bedroom','<p>When would you like to wake up?</p><div class="pageButtons">'+
      Object.entries(times).map(([key,name])=>`<button data-wake="${key}">${name}</button>`).join('')+'</div>');
    panel.querySelectorAll('[data-wake]').forEach(button=>button.onclick=()=>{
      remember('autoDay',false);day=button.dataset.wake;remember('day',day);showRoom('bedroom',true);
    });
    return;
  }
  if(action==='climb')return showRoom('loft',false,'up');
  if(action==='descend')return showRoom('hall',false,'down');
  if(action==='exit')return showRoom(returnRoom(roomId));
  if(action==='pet'){world.pet();toast('Purr… Your cat leans in for a scratch.');return;}
  if(action==='fan'){toast(world.toggleFan()?'Ceiling fan on':'Ceiling fan off');return;}
  if(action==='decor')return decorate();
  if(action==='diary')return diary();
  if(action==='stars')return telescope();
  if(action==='enter')return showRoom('hall');
  if(Object.hasOwn(rooms,action))return showRoom(action);
  if(action==='notes')return familyJournal();
  if(action==='code')return codeLab();
  if(action==='tasks')return studyBoard();
  if(action==='listen')return musicDeck();
  if(action==='piano')return piano();
  if(action==='sketch')return sketchbook();
  if(!window.libraryReady)return;
  if(action==='lift'&&world)return world.approach('lift');
  if(action==='readingDesk')return readingDesk();
  if(action==='advice')return readingAdviser();
  if(action==='bible')return bibleReader();
  if(action==='locator')return findInRoom();
  if(action==='all')return openShelves();
  if(action==='faces')return openGate(true);
  if(action==='design')return decorate();
  if(action==='ebooks')return digitalDesk();
  if(action.startsWith('rack'))return openShelves(visibleRacks[Number(action.slice(4))]?.name);
  if(action.startsWith('book')){
    const b=state.books.find(b=>b.index===Number(action.slice(4)));
    if(b)detail(b);
  }
}
$('#cameraMode').onchange=e=>{changeCamera(e.target.value);$('#world').focus({preventScroll:true});};
function toggleImmersive(){
  const expand=home.dataset.expanded!=='true';
  home.dataset.expanded=String(expand);
  const button=$('#immersive');
  button.textContent=expand?'×':'⛶';
  button.title=expand?'Restore controls (H)':'Expand the scene (H)';
  button.setAttribute('aria-label',button.title);
  button.setAttribute('aria-pressed',String(expand));
  if(!expand&&document.fullscreenElement===document.documentElement)document.exitFullscreen?.().catch(()=>{});
  if(expand&&!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>{});
  world?.place();
}
$('#immersive').onclick=toggleImmersive;
document.addEventListener('fullscreenchange',()=>{
  if(!document.fullscreenElement&&home.dataset.expanded==='true')toggleImmersive();
});
$('#freeLook').onclick=async()=>{
  try{await $('#world').requestPointerLock();}
  catch{toast('Mouse look unavailable. Drag the view to look around.');}
};
document.addEventListener('pointerlockchange',()=>{
  const active=document.pointerLockElement===$('#world');
  $('#aim').hidden=!active;
  home.dataset.mouse=active?'locked':'free';
  if(active)$('#hint').textContent='Move the mouse to look · Click to interact · Esc releases the mouse';
  else if(world)syncCamera();
});
$('#roomMenu').innerHTML=Object.entries(rooms).map(([id,name])=>`<button data-room="${id}">${name}</button>`).join('')+'<button data-house="smart">Home controls</button><button data-house="computer">Computer</button><button data-house="listen">Background music</button><button data-decor="1">Design & lighting</button>';
$('#roomMenu').onclick=e=>{
  if(e.target.dataset.room)showRoom(e.target.dataset.room);
  if(e.target.dataset.house){$('#roomMenu').hidden=true;activate(e.target.dataset.house);}
  if(e.target.dataset.decor){$('#roomMenu').hidden=true;decorate();}
};
$('#soundSwitch').onclick=musicDeck;
setInterval(()=>{
  if(preference('autoDay',false)&&day!==clockLight()&&!panel.open&&!dialog.open&&!home.hidden)showRoom(roomId,true);
},60000);
$('#rooms').onclick=()=>$('#roomMenu').hidden=!$('#roomMenu').hidden;
$('#goBack').onclick=()=>showRoom(returnRoom(roomId));
$('#outside').onclick=()=>showRoom('outside');
$('#lockNow').onclick=()=>showRoom('hall');
$('#toRacks').onclick=()=>showRoom('library');
$('#shelfAdvice').onclick=()=>activate('advice');
$('#shelfBible').onclick=()=>activate('bible');
$('#openDigital').onclick=()=>activate('ebooks');
$('#roomTools').onclick=e=>{
  const action=e.target.dataset.walk;
  if(world&&(['climb','descend','lift','bedroom','memories','balcony','cook'].includes(action)||roomId==='loft'&&action==='tech'))world.approach(action);
  else if(action)activate(action);
};
$('#lens').onclick=e=>{
  if(e.target.tagName==='BUTTON')world?.lens(Number(e.target.dataset.turn||0)*(cameraMode==='overview'?.17:.34),Number(e.target.dataset.mag||0)*.22,e.target.id==='recenter');
};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!panel.open&&!dialog.open&&!viewer.open){$('#roomMenu').hidden=true;if(home.dataset.expanded==='true'&&!document.fullscreenElement)toggleImmersive();}
});
window.addEventListener('pagehide',()=>{
  if(panel.open)dismiss();
  if(window.libraryReady)showRoom('hall');
});
function showVolume(b){
  if(!window.libraryReady)return;
  viewer.innerHTML=`<div class="viewTop"><div><h2>${esc(b.title)}</h2><p>${esc(b.author)} · ${pageLabel(b)}</p></div>
    <button id="endView" aria-label="Close full screen">×</button></div>
    ${bookStage(b)}
    <div class="viewControls"><button id="less" aria-label="Zoom out">−</button><output id="magnification"></output><button id="plus" aria-label="Zoom in">+</button>
    <button id="flip">Flip</button><button id="resetBook">Reset</button></div><p>Drag to rotate · Pinch or scroll to zoom</p>`;
  viewer.showModal();
  const stage=viewer.querySelector('.stage'),model=viewer.querySelector('.volume');
  const pointers=new Map();
  let yaw=24,pitch=-10,zoom=1,dist=0;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function draw(){
    const fit=Math.min(stage.clientWidth/205,stage.clientHeight/251);
    zoom=clamp(zoom,.38,3.2);
    pitch=clamp(pitch,-87,87);
    model.style.transform='scale('+fit*zoom+') rotateX('+pitch+'deg) rotateY('+yaw+'deg)';
    viewer.querySelector('output').textContent=Math.round(zoom*100)+'%';
  }
  function spacing(){
    const [a,b]=pointers.values();
    return Math.hypot(b.x-a.x,b.y-a.y);
  }
  stage.onpointerdown=e=>{
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2)dist=spacing();
  };
  stage.onpointermove=e=>{
    const prev=pointers.get(e.pointerId);if(!prev)return;
    const here={x:e.clientX,y:e.clientY};
    pointers.set(e.pointerId,here);
    if(pointers.size===2){
      const d=spacing();if(dist>0)zoom*=d/dist;dist=d;
    }else if(pointers.size===1){yaw+=(here.x-prev.x)*.65;pitch-=(here.y-prev.y)*.48;}
    draw();
  };
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>pointers.delete(e.pointerId);
  stage.onwheel=e=>{e.preventDefault();zoom*=Math.exp(-e.deltaY*.0015);draw();};
  $('#less').onclick=()=>{zoom/=1.22;draw();};
  $('#plus').onclick=()=>{zoom*=1.22;draw();};
  $('#flip').onclick=()=>{yaw+=180;draw();};
  $('#resetBook').onclick=()=>{yaw=24;pitch=-10;zoom=1;draw();};
  $('#endView').onclick=()=>viewer.close();
  viewer.onkeydown=e=>{
    if(e.key==='ArrowLeft')yaw-=12;
    if(e.key==='ArrowRight')yaw+=12;
    if(e.key==='ArrowUp')pitch+=9;
    if(e.key==='ArrowDown')pitch-=9;
    if(e.key==='+')zoom*=1.22;
    if(e.key==='-')zoom/=1.22;
    draw();
  };
  const observer=new ResizeObserver(draw);observer.observe(stage);
  const wasFullscreen=!!document.fullscreenElement;
  viewer.onclose=()=>{
    observer.disconnect();
    if(!wasFullscreen&&document.fullscreenElement===document.documentElement)document.exitFullscreen().catch(()=>{});
    viewer.replaceChildren();
  };
  draw();loadJackets(viewer);
  if(!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>{});
}
try{world=createWorld($('#world'),activate,updateHUD);setupGame();}
catch(error){console.warn('3D unavailable',error);$('#noGL').hidden=false;$('#lens').hidden=true;$('#world').hidden=true;}
showRoom('outside');
