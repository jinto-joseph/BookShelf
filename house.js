'use strict';
const panel=$('#panel'),viewer=$('#viewer'),home=$('#home'),shelvesUI=$('#shelvesUI');
const rooms={outside:'Front garden',hall:'Entrance hall',library:'Library',music:'Music & art',tech:'Computer lab',family:'Family lounge'};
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
function showRoom(id,keepPlayer=false){
  if(!Object.hasOwn(rooms,id))return;
  $('#roomMenu').hidden=true;
  if(id==='library'&&!window.libraryReady){openGate();return;}
  if(id!=='library'&&window.libraryReady)lockLibrary();
  if(panel.open)dismiss();
  roomId=id;
  const outside=id==='outside',library=id==='library';
  document.body.classList.add('atHome');
  shelvesUI.hidden=true;home.hidden=false;home.dataset.room=id;
  $('#intro').hidden=!outside;
  $('#crumb').textContent=rooms[id];
  $('#goBack').hidden=outside;
  $('#goBack').textContent=id==='hall'?'← Garden':library?'Lock & leave':'← Hall';
  $('#hint').textContent=outside?'Tap the house to enter · Drag to turn the view':'Tap the floor or use WASD to walk · Drag to turn the view';
  const all=genreRacks(),count=Math.max(1,Math.ceil(all.length/3));
  if(rackPage>=count)rackPage=0;
  visibleRacks=all.slice(rackPage*3,rackPage*3+3);
  rackSnapshot=library?rackSignature():'';
  const style=finishes[finish];
  for(const prop of ['wood','back','trim'])document.body.style.setProperty('--rack-'+prop,'#'+style[prop].toString(16).padStart(6,'0'));
  const tools=$('#roomTools');
  const actions={
    outside:[['enter','Enter home  →']],
    hall:[['library','Library'],['music','Music & art'],['tech','Computer lab'],['family','Family lounge']],
    music:[['listen','My music'],['piano','Play piano'],['sketch','Sketchbook']],
    family:[['notes','Family journal']],
    tech:[['code','Code lab'],['tasks','Study board']],
    library:[['all','All books'],['ebooks','E-books & search'],['design','Rack style'],['faces','Face unlock']]
  };
  let extras='';
  if(library){
    const choose=all.map((r,i)=>`<option value="${i}">${esc(r.name)} (${r.books.length})</option>`).join('');
    extras=`<div class="rackTools">
      <button id="previous" aria-label="Previous racks" ${count<2?'disabled':''}>‹</button>
      <select aria-label="Open a genre rack" id="chooseRack"><option value="">Racks ${rackPage+1} / ${count}</option>${choose}</select>
      <button id="next" aria-label="Next racks" ${count<2?'disabled':''}>›</button>
    </div>`;
  }
  tools.innerHTML=extras+actions[id].map(([a,name],i)=>roomButton(a,name,!i)).join('');
  if(library){
    $('#previous').onclick=()=>{rackPage=(rackPage+count-1)%count;showRoom(id);};
    $('#next').onclick=()=>{rackPage=(rackPage+1)%count;showRoom(id);};
    $('#chooseRack').onchange=e=>{
      if(e.target.value==='')return;
      const i=Number(e.target.value);rackPage=Math.floor(i/3);openShelves(all[i].name);
    };
  }
  $('#waypoints').replaceChildren();
  if(!world){
    const idx=['outside','hall','library','music','family','tech'].indexOf(id);
    $('#still').style.backgroundPosition=(idx%2*100)+'% '+Math.floor(idx/2)*50+'%';
    $('#hint').textContent='Still view · Use the buttons below to explore.';
  }else{
    $('#hint').textContent=mobileControls?'Hold arrows to walk · Tap objects to interact · Drag to rotate':'Walk with arrow keys or click the floor · E interact · F next object · R use · Q return · Drag to rotate';
    const labels=world.show(id,{racks:visibleRacks,style,avatar:player,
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
  if(world&&gameAction(action))return;
  if(action==='enter')return showRoom('hall');
  if(Object.hasOwn(rooms,action))return showRoom(action);
  if(action==='notes')return familyJournal();
  if(action==='code')return codeLab();
  if(action==='tasks')return studyBoard();
  if(action==='listen')return musicDeck();
  if(action==='piano')return piano();
  if(action==='sketch')return sketchbook();
  if(!window.libraryReady)return;
  if(action==='all')return openShelves();
  if(action==='faces')return openGate(true);
  if(action==='design'){
    popup('Rack design','<p>Choose a finish for your room and bookshelves.</p><div class="samples">'+
      Object.entries(finishes).map(([key,v])=>`<button data-style="${key}" aria-pressed="${key===finish}"><span style="--sample:#${v.wood.toString(16)};--inner:#${v.back.toString(16)}"></span>${v.name}</button>`).join('')+'</div>');
    panel.querySelectorAll('[data-style]').forEach(btn=>btn.onclick=()=>{
      finish=btn.dataset.style;remember('finish',finish);showRoom('library');
    });
  }
  if(action==='ebooks')return digitalDesk();
  if(action.startsWith('rack'))return openShelves(visibleRacks[Number(action.slice(4))]?.name);
  if(action.startsWith('book')){
    const b=state.books.find(b=>b.index===Number(action.slice(4)));
    if(b)detail(b);
  }
}
$('#roomMenu').innerHTML=Object.entries(rooms).map(([id,name])=>`<button data-room="${id}">${name}</button>`).join('');
$('#roomMenu').onclick=e=>{if(e.target.dataset.room)showRoom(e.target.dataset.room);};
$('#rooms').onclick=()=>$('#roomMenu').hidden=!$('#roomMenu').hidden;
$('#goBack').onclick=()=>showRoom(roomId==='hall'?'outside':'hall');
$('#outside').onclick=()=>showRoom('outside');
$('#lockNow').onclick=()=>showRoom('hall');
$('#toRacks').onclick=()=>showRoom('library');
$('#openDigital').onclick=()=>activate('ebooks');
$('#roomTools').onclick=e=>{
  const action=e.target.dataset.walk;
  if(action)activate(action);
};
$('#lens').onclick=e=>{
  if(e.target.tagName==='BUTTON')world?.lens(Number(e.target.dataset.turn||0)*.17,Number(e.target.dataset.mag||0)*.22,e.target.id==='recenter');
};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!panel.open&&!dialog.open&&!viewer.open)$('#roomMenu').hidden=true;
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
