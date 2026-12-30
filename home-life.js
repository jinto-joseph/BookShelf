'use strict';
const upstairsRooms=['tech','bedroom','memories','balcony'];
function returnRoom(id){
  return upstairsRooms.includes(id)?'loft':id==='hall'?'outside':'hall';
}
let homeTV=true;
const choreNames={cook:'Cooking',dishes:'Washing dishes',water:'Watering the pothos',tv:'Resting on the sofa',listen:'Listening to records',read:'Reading',plan:'Planning the day',tea:'Making tea',grocery:'Checking groceries'};
function activityFor(i,now=new Date()){
  const h=now.getHours();
  const order=h>=6&&h<10?['cook','water','plan','dishes','grocery','tea']:
    h>=10&&h<17?['plan','dishes','read','cook','listen','water']:
    h>=17&&h<22?['cook','listen','tv','dishes','tea','grocery']:
    ['read','tv','listen','tea','plan','water'];
  return order[(Math.floor((now.getMinutes()*60+now.getSeconds())/40)+2*(i-1))%order.length];
}
function householdPanel(){
  const active=[1,2,3].filter(i=>i!==player);
  popup('At home',`<div id="routine"></div>
    <div class="lifeGrid"><button id="goLiving">Visit the family</button>
    <button id="controlTV"></button><button id="controlLight"></button><button id="controlFan">Switch fan</button>
    <button id="controlMusic">Music</button><button id="controlMood">Design & lighting</button>
    <button id="controlFriend"></button><button id="controlClock"></button></div>
    <p class="fine">The family uses your device clock. They move between activities every 40 seconds. Morning, daytime, evening and late night have different routines.</p>`,'lifePanel');
  function redraw(){
    const now=new Date();
    $('#routine').innerHTML='<h3>'+now.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+'</h3>'+active.map(i=>{
      const entry=roomId==='hall'?world?.household[i]:null;
      return '<p>'+people[i]+' · '+(entry?.walking?'Walking · ':'')+choreNames[entry?.activity||activityFor(i,now)]+'</p>';
    }).join('');
    $('#controlTV').textContent=homeTV?'Turn off TV':'Turn on TV';
    $('#controlLight').textContent=world?.lights?'Dim lamps':'Brighten lamps';
    $('#controlClock').textContent=preference('autoDay',false)?'Lighting follows time ✓':'Match light to time';
    $('#controlFriend').textContent=preference('hideCompanion',false)?'Show companion':'Hide companion';
  }
  const timer=setInterval(redraw,1000);panelCleanup=()=>clearInterval(timer);redraw();
  $('#goLiving').onclick=()=>showRoom('hall');
  $('#controlTV').onclick=()=>{homeTV=!homeTV;redraw();};
  $('#controlLight').onclick=()=>{world?.toggleLights();redraw();};
  $('#controlFan').onclick=()=>{$('#controlFan').textContent=world?.toggleFan()?'Fan on':'Fan off';};
  $('#controlMusic').onclick=musicDeck;
  $('#controlMood').onclick=decorate;
  $('#controlFriend').onclick=()=>{remember('hideCompanion',!preference('hideCompanion',false));showRoom(roomId,true);};
  $('#controlClock').onclick=()=>{remember('autoDay',!preference('autoDay',false));showRoom(roomId,true);};
}
function clockLight(h=new Date().getHours()){return h<6||h>=20?'night':h>=17?'dusk':'day';}
function resident(i){
  popup(people[i],`<p>${choreNames[activityFor(i)]}</p><div class="lifeGrid"><button id="joinFamily">Join in</button><button id="become">Play as ${people[i]}</button><button id="writeTogether">Family journal</button></div>`);
  $('#become').onclick=()=>choosePlayer(i);
  $('#joinFamily').onclick=()=>activate(({tv:'tv',plan:'computer',read:'diary',listen:'listen',water:'plantCare',grocery:'groceries'})[activityFor(i)]||'cook');
  $('#writeTogether').onclick=familyJournal;
}
function pantry(){
  const groceries=preference('groceries',[]);
  popup('Fridge notes','<form id="foodForm"><label>Shopping list<input required maxlength="100" placeholder="Add an item"></label><button class="save">Add</button></form><div id="shopping"></div>');
  const box=$('#shopping'),form=$('#foodForm');
  function paint(){box.innerHTML=groceries.map((v,i)=>`<button data-buy="${i}">✓ ${esc(v)}</button>`).join('');}
  form.onsubmit=e=>{e.preventDefault();groceries.push(form.elements[0].value.trim());remember('groceries',groceries);form.reset();paint();};
  box.onclick=e=>{if(e.target.dataset.buy!==undefined){groceries.splice(Number(e.target.dataset.buy),1);remember('groceries',groceries);paint();}};
  paint();
}
function kitchenPanel(){
  const recipes=[
    ['Cardamom tea',['Crush a cardamom pod','Add tea, water and milk','Simmer, strain and pour']],
    ['Fruit bowl',['Wash the fruit','Slice apples and bananas','Add yogurt and serve']],
    ['Toast',['Toast the bread','Spread butter','Add a little honey']]
  ];
  popup('Kitchen',`<p>Pick something to make together.</p><div id="recipes" class="lifeGrid">${recipes.map(([name],i)=>`<button data-meal="${i}">${name}</button>`).join('')}<button id="shop">Fridge notes</button></div><div id="makeMeal"></div>`);
  $('#shop').onclick=pantry;
  $('#recipes').onclick=e=>{
    if(e.target.dataset.meal===undefined)return;
    const [meal,steps]=recipes[e.target.dataset.meal];let step=0;
    const make=$('#makeMeal');
    const advance=()=>{
      if(step===steps.length){
        make.innerHTML='<p>'+meal+' is ready at the dining table.</p>';
        remember('meal',meal);world?.serve(meal);return;
      }
      make.innerHTML='<p>Step '+(step+1)+' / 3</p><button class="save">'+steps[step]+'</button>';
      make.querySelector('button').onclick=()=>{step++;advance();};
    };
    advance();
  };
}
function dogPanel(){
  popup('Sunny · Golden retriever','<p>Sunny brings you a red ball and waits.</p><div class="lifeGrid"><button id="patDog">Scratch behind the ears</button><button id="fetchDog">Throw the ball</button></div>');
  $('#patDog').onclick=()=>{dismiss();world?.dogPlay('pet');toast('Sunny leans in for another scratch.');};
  $('#fetchDog').onclick=()=>{dismiss();world?.dogPlay('fetch');};
}
function companionPanel(){
  const chapters=[
    ['balcony','Two cups at sunset','I saved you the chair by the orchids. When your internship starts, what do you want to keep doing just for yourself?',['Read novels','Listen to music']],
    ['music','Our evening record','Let’s make a little ritual. A song while we put the day away. What should we call our playlist?',['After the last bus','Warm windows']],
    ['memories','A picture for later','Someday we’ll miss a day that felt ordinary. Which one would you put in our album?',['A rainy walk','A quiet Sunday']],
    ['balcony','Back by the orchids','I like this part of the day. We can leave our lists inside, sit here and watch the lights come on.',['Sit together','Start the story again']]
  ];
  let stage=preference('storyStep',0),choices=preference('storyChoices',[]);
  if(!chapters[stage])stage=0;
  const [place,title,line,answers]=chapters[stage],here=roomId===place;
  const name=preference('friendName','Mira');
  const reply=['',
    choices[0]==='Read novels'?'Bring your book. I’ll find something quiet enough to read to.':'I brought my headphones, but I’d rather share the speakers with you.',
    choices[1]==='Warm windows'?'That name reminds me of walking home and seeing the kitchen light on.':'I can still hear the last bus pulling away down the street.',
    choices[2]==='A rainy walk'?'Remember how our shoes squelched all the way back? I’d still take the long way with you.':'I’d spend another Sunday trading favorite pages and forgetting to check the time.'
  ][stage];
  popup(String(name).slice(0,42)+' · '+title,`<p class="fine">Your girlfriend’s story · ${stage+1} of 4</p>
    ${here&&reply?'<p>'+reply+'</p>':''}
    <p>${here?line:'Meet me in the '+rooms[place].toLowerCase()+' for the next part of our story.'}</p>
    ${choices.length?'<p class="fine">Our memories · '+choices.map(v=>esc(v)).join(' · ')+'</p>':''}
    <div class="lifeGrid">${here?answers.map((a,i)=>`<button data-answer="${i}">${a}</button>`).join(''):'<button id="meet">Go to '+rooms[place]+'</button>'}</div>
    <button id="renameFriend">Change name</button>`,'lifePanel');
  if(!here)$('#meet').onclick=()=>{showRoom(place);companionPanel();};
  panel.querySelectorAll('[data-answer]').forEach(button=>button.onclick=()=>{
    const i=Number(button.dataset.answer);
    if(stage===3&&i===0){dismiss();toast('You stay until the first stars appear.');return;}
    choices=stage===3?[]:[...choices,answers[i]];
    remember('storyChoices',choices);remember('storyStep',(stage+1)%4);
    if(stage===1)musicDeck();
    else if(stage===2)photoRoom();
    else companionPanel();
  });
  $('#renameFriend').onclick=()=>{
    const next=prompt('Name for your fictional companion',name);
    if(next?.trim()){remember('friendName',next.trim().slice(0,42));companionPanel();}
  };
}
function mediaStore(kind,mode='readonly',command=store=>store.getAll()){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('inkwood-home-media',1);
    open.onupgradeneeded=()=>{for(const name of ['photos','music'])open.result.createObjectStore(name,{keyPath:'id',autoIncrement:true});};
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result;
      let tx,req;
      try{tx=db.transaction(kind,mode);req=command(tx.objectStore(kind));}
      catch(error){db.close();reject(error);return;}
      tx.oncomplete=()=>{db.close();resolve(req.result);};
      tx.onabort=()=>{db.close();reject(tx.error);};
    };
  });
}
function getKeepsakes(){return mediaStore('photos');}
async function photoRoom(initial=0,slideshow=false){
  popup('Memory albums',`<div id="photoFrame"></div><div class="memoryNav">
    <button id="photoPrev">←</button><select id="albumFilter" aria-label="Choose an album"></select><button id="photoNext">→</button>
    <button id="slidePhotos">Slideshow</button></div>
    <div id="photoNotes"><label>Album<input id="albumName" value="Childhood" maxlength="64"></label>
    <label>Caption<input id="caption" maxlength="250" placeholder="Where were we? Who was there?"></label></div>
    <div class="lifeGrid"><button id="savePhoto">Save changes</button><button id="addPhoto">＋ Add photos</button>
    <input type="file" id="photoInput" accept="image/png,image/jpeg,image/webp" multiple hidden>
    <button id="musicPhotos">Music</button><button id="removePhoto">Remove photo</button></div>
    <p class="fine">Photos stay in this browser outside the library lock. Keep your original files. New photos use the album name above.</p>`,'lifePanel');
  const frame=$('#photoFrame'),filter=$('#albumFilter'),name=$('#albumName'),caption=$('#caption');
  let files=[],selection=[],index=initial,url='',timer,changed=false,closed=false;
  function stop(){clearInterval(timer);timer=null;if(!closed)$('#slidePhotos').textContent='Slideshow';}
  panelCleanup=()=>{
    closed=true;stop();if(url)URL.revokeObjectURL(url);
    if(changed&&roomId==='memories')world?.refreshPhotos();
  };
  function display(){
    if(url)URL.revokeObjectURL(url);
    const f=selection[index];url=f?URL.createObjectURL(f.blob):'';
    frame.innerHTML=f?`<img src="${esc(url)}" alt="${esc(f.caption||f.album)}"><p>${esc(f.caption||f.album)} · ${index+1} / ${selection.length}</p>`:'<h3>A place for the days you want to remember</h3><p>Start with a photo of someone you miss, a familiar place or a favorite afternoon.</p>';
    caption.value=f?.caption||'';name.value=f?.album||'Childhood';
    for(const id of ['savePhoto','removePhoto','photoPrev','photoNext','slidePhotos'])$('#'+id).disabled=!f;
  }
  function select(n=0){
    selection=files.filter(f=>!filter.value||f.album===filter.value);index=selection[n]?n:0;display();
  }
  async function reload(n=0){
    try{
      files=(await getKeepsakes()).reverse();if(closed)return;
      filter.innerHTML='<option value="">All memories</option>'+[...new Set(files.map(f=>f.album))].map(a=>'<option>'+esc(a)+'</option>').join('');
      select(n);
    }catch{frame.textContent='Photo storage is unavailable in this browser.';}
  }
  function step(dir){if(selection.length){index=(index+dir+selection.length)%selection.length;display();}}
  function play(){if(!selection.length)return;if(timer)return stop();timer=setInterval(()=>step(1),5000);$('#slidePhotos').textContent='Pause';}
  filter.onchange=()=>{stop();select();};caption.onfocus=name.onfocus=stop;
  $('#photoPrev').onclick=()=>step(-1);$('#photoNext').onclick=()=>step(1);
  $('#slidePhotos').onclick=play;$('#musicPhotos').onclick=musicDeck;
  $('#addPhoto').onclick=()=>{stop();$('#photoInput').click();};
  async function write(operations){
    stop();
    try{for(const fn of operations){await mediaStore('photos','readwrite',fn);changed=true;}}
    catch{if(!closed)alert('Unable to save all photos. Check device storage.');}
    if(!closed)await reload();
  }
  $('#photoInput').onchange=e=>{
    const album=name.value.trim()||'Childhood';
    write([...e.target.files].filter(f=>['image/png','image/jpeg','image/webp'].includes(f.type)).map(blob=>s=>s.add({album,blob,caption:blob.name.replace(/\.[^.]+$/,'')})));
    e.target.value='';
  };
  $('#savePhoto').onclick=()=>{
    if(!selection[index])return;
    const data={...selection[index],album:name.value.trim()||'Childhood',caption:caption.value.trim()};write([s=>s.put(data)]);
  };
  $('#removePhoto').onclick=()=>{const f=selection[index];if(f&&confirm('Remove this photo from the memory room?'))write([s=>s.delete(f.id)]);};
  display();await reload(initial);if(!closed&&slideshow)play();
}

let nowPlaying=null,trackURL='',trackQueue=[];
function playTrack(track){
  const audio=$('#player');
  if(trackURL)URL.revokeObjectURL(trackURL);
  trackURL=track.blob?URL.createObjectURL(track.blob):'';
  nowPlaying=track;audio.src=trackURL||track.url;
  audio.volume=preference('musicVolume',.22);audio.loop=preference('loopMusic',true);
  audio.onended=()=>{
    if(trackQueue.length){
      const pos=trackQueue.findIndex(t=>t.id===nowPlaying.id);
      playTrack(trackQueue[(pos+1)%trackQueue.length]);
    }
  };
  audio.onvolumechange=()=>remember('musicVolume',audio.volume);
  audio.play().catch(()=>toast('This recording could not play. Try a different audio file.'));
  $('#soundSwitch').hidden=false;
  $('#soundSwitch').title='Playing '+track.name;
  if($('#songName'))$('#songName').textContent=track.name;
}
async function musicDeck(){
  popup('Record player',`<div class="record"></div><h3 id="songName">${esc(nowPlaying?.name||'Music for your home')}</h3>
    <div id="audioSlot"><button id="pauseMusic">Play</button>
    <label>Position<input type="range" id="seekMusic" min="0" max="1000" value="0"></label>
    <label>Volume<input type="range" id="musicVolume" min="0" max="100" value="22"></label></div><div class="memoryNav"><button id="loopTrack"></button><button id="stopTrack">Stop</button><button id="importSongs">＋ Add music</button></div>
    <input type="file" id="tracks" accept="audio/*" multiple hidden>
    <input type="search" id="trackSearch" aria-label="Search saved music" placeholder="Search songs by name or mood">
    <p class="fine">Import audio you own. Music stays on this device and keeps playing when you leave the room. Choose a low volume for reading.</p>
    <div id="playlist"></div>`,'lifePanel');
  const audio=$('#player'),list=$('#playlist'),search=$('#trackSearch'),loop=$('#loopTrack');
  const pause=$('#pauseMusic'),seek=$('#seekMusic'),volume=$('#musicVolume');
  volume.value=100*preference('musicVolume',.22);
  function update(){
    pause.textContent=!nowPlaying||audio.paused?'Play':'Pause';
    seek.value=audio.duration?audio.currentTime*1000/audio.duration:0;
    seek.disabled=!audio.duration;
  }
  pause.onclick=()=>{
    if(!nowPlaying){if(trackQueue.length)playTrack(trackQueue[0]);else $('#tracks').click();}
    else if(audio.paused)audio.play().catch(()=>toast('Unable to play this recording.'));
    else audio.pause();
  };
  volume.oninput=()=>{audio.volume=Number(volume.value)/100;remember('musicVolume',audio.volume);};
  seek.oninput=()=>{if(audio.duration)audio.currentTime=Number(seek.value)*audio.duration/1000;};
  const refresh=setInterval(update,300);update();
  function repeat(){loop.textContent=audio.loop?'Repeat one ✓':'Play queue';}
  audio.loop=preference('loopMusic',true);repeat();
  loop.onclick=()=>{audio.loop=!audio.loop;remember('loopMusic',audio.loop);repeat();};
  panelCleanup=()=>clearInterval(refresh);
  function stop(){
    audio.pause();audio.removeAttribute('src');audio.load();
    if(trackURL)URL.revokeObjectURL(trackURL);
    nowPlaying=null;trackURL='';$('#soundSwitch').hidden=true;$('#songName').textContent='Music for your home';
  }
  $('#stopTrack').onclick=stop;
  const input=$('#tracks');
  $('#importSongs').onclick=()=>input.click();
  function results(){
    list.innerHTML=trackQueue.map((t,i)=>normalizeBookText(t.name+' '+(t.tags||'')).includes(normalizeBookText(search.value))?
      `<div class="songRow"><button data-track="${i}">▷ ${esc(t.name)}<small>${esc(t.tags||'')}</small></button>
        ${t.blob?`<button data-tag="${i}">Mood</button><button aria-label="Remove track" data-forget="${i}">×</button>`:''}</div>`:'').join('')||'<p>No saved matches. Add a track to listen here.</p>';
  }
  async function reload(){
    let saved=[];
    try{saved=await mediaStore('music');}catch{if(list.isConnected)list.textContent='Local audio storage unavailable.';return;}
    if(!list.isConnected)return;
    trackQueue=saved;results();
  }
  input.onchange=async()=>{
    const files=[...input.files].filter(f=>f.type.startsWith('audio/')||/\.(mp3|m4a|ogg|wav|flac|aac)$/i.test(f.name));
    input.value='';
    try{for(const blob of files)await mediaStore('music','readwrite',s=>s.add({name:blob.name.replace(/\.[^.]+$/,''),blob,tags:''}));}
    catch{alert('Some tracks could not be saved. Check device storage.');}
    if(list.isConnected){search.value='';await reload();if(list.isConnected&&!nowPlaying&&files.length&&trackQueue.length)playTrack(trackQueue.at(-files.length)||trackQueue[0]);}
  };
  list.onclick=async e=>{
    const btn=e.target.closest('button');if(!btn)return;
    const {track,tag,forget}=btn.dataset;
    if(track!==undefined)return playTrack(trackQueue[track]);
    const item=trackQueue[tag??forget];
    try{
      if(tag!==undefined){
        const tags=prompt('Search terms or mood, for example mild, study, rainy days',item.tags);
        if(tags!==null)await mediaStore('music','readwrite',s=>s.put({...item,tags:tags.trim().slice(0,200)}));
      }else if(confirm('Remove this recording from your device library?')){
        if(item.id===nowPlaying?.id)stop();
        await mediaStore('music','readwrite',s=>s.delete(item.id));
      }
      await reload();
    }catch{alert('Unable to update your music.');}
  };
  search.oninput=results;await reload();
}
function homeComputer(){
  const apps=[['listen','♫','Music'],['albumRoom','▣','Photos'],['smart','⌂','Home controls'],['code','〈〉','Code editor'],
    ['tasks','✓','Study board'],['diary','✎','Notebook'],['sketch','✦','Sketchbook'],['calculator','±','Calculator'],
    ['groceries','≡','Shopping list'],['ebooks','▤',window.libraryReady?'E-books & search':'Unlock library']];
  if(window.libraryReady)apps.push(['advice','✧','Next read'],['bible','✝','Bible']);
  popup('Inkwood desktop',`<div class="computer"><section class="homeScreen"><div class="desktopTime">${new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</div>
    <input id="appSearch" type="search" placeholder="Find an app or search saved music" aria-label="Desktop search">
    <div class="homeApps">${apps.map(([action,icon,name])=>`<button data-app="${action}"><i>${icon}</i>${name}</button>`).join('')}</div><button id="findTrack">Search music</button></section></div><div class="computerFoot"></div>`,'terminal');
  const input=$('#appSearch');
  const buttons=panel.querySelectorAll('[data-app]');
  input.oninput=()=>buttons.forEach(b=>b.hidden=!normalizeBookText(b.textContent).includes(normalizeBookText(input.value)));
  buttons.forEach(btn=>btn.onclick=()=>{
    if(btn.dataset.app==='ebooks'&&!window.libraryReady){dismiss();showRoom('library');}
    else activate(btn.dataset.app);
  });
  const search=()=>{
    const term=input.value;musicDeck();$('#trackSearch').value=term;
  };
  input.onkeydown=e=>{if(e.key==='Enter')search();};$('#findTrack').onclick=search;
}
function calculator(){
  popup('Calculator',`<div id="mathPad"><output>0</output>${'789÷456×123−0.C+='.split('').map(v=>'<button>'+v+'</button>').join('')}</div>`);
  const pad=$('#mathPad'),out=pad.querySelector('output');
  let left=null,op='',fresh=true;
  pad.onclick=e=>{
    if(e.target.tagName!=='BUTTON')return;
    const k=e.target.textContent;
    if(k==='C'){left=null;fresh=true;op='';out.textContent='0';return;}
    if(/[0-9.]/.test(k)){
      if(fresh)out.textContent=k==='.'?'0':'';
      if(k!=='.'||!out.textContent.includes('.'))out.textContent+=k;
      fresh=false;return;
    }
    const right=Number(out.textContent);
    if(left!==null&&!fresh){
      const result={'+':left+right,'−':left-right,'×':left*right,'÷':left/right}[op];
      out.textContent=Number.isFinite(result)?String(Number(result.toPrecision(12))):'Error';
    }
    left=k==='='?null:Number(out.textContent);op=k;fresh=true;
  };
}
function lifeAction(action){
  if(action.startsWith('photo'))photoRoom(Number(action.slice(5)));
  else if(action.startsWith('resident'))resident(Number(action.slice(8)));
  else if(action==='albumRoom')photoRoom();
  else if(action==='computer')homeComputer();
  else if(action==='calculator')calculator();
  else if(action==='cook')kitchenPanel();
  else if(action==='groceries')pantry();
  else if(action==='smart')householdPanel();
  else if(action==='dog')dogPanel();
  else if(action==='friend')companionPanel();
  else if(action==='plantCare'){dismiss();if(world)world.approach('plant');}
  else if(action==='tv'){
    popup('Living room TV','<div class="lifeGrid"><button id="switchTV">'+(homeTV?'Turn off':'Turn on')+' landscape channel</button><button id="tvSlides">Watch family slideshow</button><button id="tvMusic">Play music</button></div>');
    $('#switchTV').onclick=()=>{homeTV=!homeTV;dismiss();};
    $('#tvSlides').onclick=()=>photoRoom(0,true);$('#tvMusic').onclick=musicDeck;
  }else return false;
  return true;
}
