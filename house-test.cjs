const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const {webcrypto:crypto}=require('node:crypto');
const nodes={},events={};
const software=!!process.env.SOFTWARE_TEST;
let raster;
function mock(s){
  if(s==='dialog[open]')return Object.values(nodes).find(el=>el.open===true)||null;
  return nodes[s]??={
    clientWidth:1200,clientHeight:680,style:{setProperty(){}},classList:{add(){},remove(){}},dataset:{},value:'',hidden:false,
    children:[{},{}],querySelector:mock,querySelectorAll(){return []},setAttribute(){},showModal(){this.open=true;},close(){this.open=false;},
    replaceChildren(){this.innerHTML='';},append(){},focus(){},addEventListener(){},getBoundingClientRect(){return {left:0,top:0,width:this.clientWidth,height:this.clientHeight};},
    setPointerCapture(){},hasPointerCapture(){return true;},
    getContext(){return {
      createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(4*w*h)};},
      putImageData(frame){raster=frame;},
      fillRect(){},strokeRect(){},beginPath(){},arc(){},fill(){},measureText(t){return {width:t.length*13}},fillText(){},drawImage(){}}}
  };
}
const document={body:mock('body'),documentElement:mock('html'),getElementById:mock,querySelector:mock,querySelectorAll:()=>[],createElement:s=>mock(s+Math.random()),addEventListener(){}};
const window={crypto,scrollTo(){},addEventListener:(k,cb)=>events[k]=cb};
let frame,scene,cam,time=0,portalFrames=0;
const context=vm.createContext({
  window,document,crypto,TextEncoder,URLSearchParams,assert,console,Image:class{set src(v){this.onerror?.();}},navigator:{onLine:false,maxTouchPoints:process.env.TOUCH_TEST?5:0,userAgent:process.env.TOUCH_TEST||'desktop'},devicePixelRatio:1,
  localStorage:{getItem:()=>null,setItem(){}},setInterval(){},clearInterval(){},setTimeout(){},clearTimeout(){},requestAnimationFrame:f=>frame=f,
  ResizeObserver:class{observe(){} disconnect(){}},alert:msg=>{throw Error(msg)}
});
const run=src=>vm.runInContext(src,context);
const file=name=>fs.readFileSync(name,'utf8');
const tick=()=>frame(time+=16);
for(const [,name] of file('index.html').matchAll(/<script src="([^"]+)"/g)){
  run(file(name));
  if(name==='three.min.js'){
    // Keep Three.js scene graph, camera, geometry and raycasting. Mock only the GPU.
    context.THREE={...context.THREE,WebGLRenderer:class{
      constructor(){if(software)throw Error('WebGL is disabled in this test');}
      shadowMap={};setRenderTarget(t){this.target=t;}setSize(){}setPixelRatio(){}
      render(s,c){
        if(this.target){assert(c.projectionMatrix.elements.every(Number.isFinite));portalFrames++;}
        else {scene=s;cam=c;}
        s.updateMatrixWorld(true);
      }
    }};
  }
}
assert(run('world'));
const T=context.THREE;
function inspect(id){
  tick();
  const actions=new Set();let count=0;
  scene.traverse(o=>{
    if(!o.isInstancedMesh)return;
    count+=o.count;
    o.userData.actions.forEach(a=>actions.add(a));
    for(let n=0;n<o.count;n++){
      const m=new T.Matrix4();
      o.getMatrixAt(n,m);
      assert(m.elements.every(Number.isFinite));
    }
  });
  assert(count>90,id);

  console.log(id,count,'static pieces');
  return actions;
}
(async()=>{
  assert.equal(run('state'),undefined);
  assert(!window.libraryReady);
  if(software){
    assert(run('world.software'));
    const pixels=()=>{
      tick();
      const view=new Uint32Array(raster.data.buffer);
      assert(new Set(view).size>20);
      return view.slice();
    };
    const garden=pixels();
    run("changeCamera('first')");
    const pixelsOutside=pixels();
    assert(!garden.every((value,i)=>value===pixelsOutside[i]));
    const z=run('world.position.z');
    events.keydown({code:'ArrowUp',preventDefault(){}});tick();
    events.keyup({code:'ArrowUp'});
    assert(run('world.position.z')<z);
    const screen=mock('#world');
    screen.clientWidth=360;screen.clientHeight=625;
    await run('enterLibrary()');
    pixels();assert.equal(raster.width,360);
    run("showRoom('bedroom')");pixels();
    console.log('Passed software rendering, camera, movement and portrait layout simulations.');
    return;
  }
  assert(inspect('outside').has('enter'));
  const pad=mock('#pad');
  assert.equal(pad.hidden,!process.env.TOUCH_TEST);
  const surface=mock('#world');
  const touch=(pointerId,clientX)=>({pointerId,clientX,clientY:230});
  assert(cam.isPerspectiveCamera);
  const key=code=>events.keydown({code,preventDefault(){}});
  key('Digit4');tick();assert.equal(run('cameraMode'),'shoulder');
  assert(cam.isPerspectiveCamera&&Math.abs(cam.position.x-run('world.position.x'))>.15);
  key('KeyH');assert.equal(mock('#home').dataset.expanded,'true');
  key('KeyH');assert.equal(mock('#home').dataset.expanded,'false');
  key('Digit1');tick();assert.equal(run('cameraMode'),'first');
  key('KeyW');
  for(let i=0;i<77;i++)tick();
  assert.equal(run('world.doorway'),'enter');
  assert(portalFrames>1);
  for(let i=0;i<19;i++)tick();
  events.keyup({code:'KeyW'});
  assert.equal(run('roomId'),'hall');
  assert(run('world.position.z')<2.6);
  run("showRoom('outside')");
  key('Digit2');tick();
  assert.equal(run('cameraMode'),'third');
  assert.equal(run("world.toggleFixture('fountain')"),false);
  assert.equal(run("world.toggleFixture('fountain')"),true);
  const change=()=>{events.keydown({code:'KeyV',preventDefault(){}});tick();};
  change();assert.equal(run('cameraMode'),'first');
  assert.equal(cam.position.z,run('world.position.z'));
  const initialDirection=cam.getWorldDirection(new T.Vector3());
  surface.onpointerdown(touch(3,200));surface.onpointermove({...touch(3,490),clientY:150});surface.onpointerup(touch(3,490));tick();
  assert(cam.getWorldDirection(new T.Vector3()).dot(initialDirection)<.4);
  events.keydown({code:'KeyW',preventDefault(){}});
  for(let i=0;i<12;i++)tick();
  events.keyup({code:'KeyW'});
  assert(run('world.position.x')>.55);
  change();assert(cam.isOrthographicCamera);
  run("showRoom('outside')");tick();
  const initialWidth=cam.right-cam.left;
  surface.onpointerdown(touch(1,300));surface.onpointerdown(touch(2,400));
  surface.onpointermove(touch(2,500));surface.onpointerup(touch(2,500));surface.onpointerup(touch(1,300));
  tick();assert.equal(cam.right-cam.left,initialWidth/2);
  const originalCamera=cam.position.clone();
  const startX=run('world.position.x');
  pad.onpointerdown({target:{dataset:{key:'ArrowRight'}},pointerId:8,preventDefault(){}});
  for(let i=0;i<6;i++)tick();
  pad.onpointercancel({pointerId:8});
  const endX=run('world.position.x');tick();
  assert(endX>startX);assert.equal(run('world.position.x'),endX);
  assert(cam.position.x>originalCamera.x);
  run('world.lens(0,0,true)');
  run("activate('flowers');activate('use')");tick();
  assert.equal(run('world.item'),'flowers');
  run("world.drop();world.approach('lights')");
  for(let i=0;i<109;i++)tick();
  run("world.cycle();activate('lights')");
  events.keydown({code:'KeyF',preventDefault(){}});
  assert(run('world.focus'));
  events.keydown({code:'KeyC',preventDefault(){}});
  assert(mock('#panel').innerHTML.includes('Choose your character'));
  run('dismiss()');
  run("activate('lights')");assert.equal(run('world.lights'),false);
  run("activate('lights')");assert.equal(run('world.lights'),true);
  run("activate('enter')");
  const doors=inspect('hall');
  assert.equal(run('world.item'),undefined);
  run("activate('plant');activate('use');choosePlayer(1);");tick();
  assert.equal(run('world.item'),'plant');
  assert.equal(run('player'),1);
  run("world.approach('chair0')");
  for(let i=0;i<150;i++)tick();
  assert.equal(run('world.focus'),'stand');
  run("activate('interact')");tick();assert.notEqual(run('world.focus'),'stand');
  for(const door of ['music','library','family','cook','tv','computer'])assert(doors.has(door));
  change();
  run("world.approach('climb')");
  let maxY=0;
  for(let i=0;i<190;i++){tick();maxY=Math.max(maxY,run('world.position.y'));}
  assert(maxY>4);assert.equal(run('roomId'),'loft');
  const landing=inspect('loft');for(const id of ['stars','tech','memories','balcony','bedroom'])assert(landing.has(id),id);
  assert.equal(run('world.doorway'),undefined);
  run("activate('stars')");
  assert(mock('#skyMap').innerHTML.includes('Big Dipper'));
  run("dismiss();activate('diary');dismiss()");
  run("world.approach('bedroom')");
  for(let i=0;i<260;i++)tick();
  assert.equal(run('roomId'),'bedroom');
  assert(inspect('bedroom').has('rest'));
  run("activate('rest')");assert(mock('#panel').innerHTML.includes('data-wake'));
  run("dismiss();world.approach('exit')");
  for(let i=0;i<180;i++)tick();
  assert.equal(run('roomId'),'loft');
  run("world.approach('descend')");
  for(let i=0;i<330;i++)tick();
  assert.equal(run('roomId'),'hall');assert(run('world.position.y')<.2);
  change();change();
  run("world.approach('library')");
  for(let i=0;i<210;i++)tick();
  assert.equal(mock('#panel').open,true);
  assert(!window.libraryReady);
  assert.equal(run('state'),undefined);
  assert(!await run("correctPassword('incorrect')"));
  mock('#secret').isConnected=true;
  mock('#secret').value='incorrect';
  await mock('#gate').onsubmit({preventDefault(){},submitter:{id:'enroll'}});
  assert(mock('#lockNotice').textContent.includes('Incorrect'));
  assert(!window.libraryReady);
  const password=process.env.LIBRARY_TEST_PASSWORD;
  if(password){
    context.testPassword=password;
    assert(await run('correctPassword(testPassword)'));
    mock('#secret').value=password;
    await mock('#gate').onsubmit({preventDefault(){},submitter:{id:'enroll'}});
    assert(mock('#panel').innerHTML.includes('Registered faces'));
    assert(!window.libraryReady);
    run('openGate()');
  }
  assert.equal(run('faceDistance(Array(128).fill(.2),Array(128).fill(.2))'),0);
  assert(run('faceDistance(Array(128).fill(.3),Array(128).fill(.2))>.45'));
  assert(run('faceDistance([],[])')===Infinity);
  await run('enterLibrary()');
  assert.equal(run('roomId'),'library');
  const actions=inspect('library');
  assert(actions.has('rack0')&&actions.has('computer')&&actions.has('bible'));
  run("activate('advice')");
  assert(mock('#panel').innerHTML.includes('readPrompt'));
  run('dismiss()');
  assert([...actions].some(a=>a?.startsWith('book')));
  assert.equal(run('genreRacks().length>3'),true);
  let target;
  scene.traverse(o=>{if(o.material?.map&&o.userData.action?.startsWith('book'))target=o;});
  assert(target);
  const screen=target.getWorldPosition(new T.Vector3()).project(cam);
  const ev={clientX:(1+screen.x)*600,clientY:(1-screen.y)*340,pointerId:3};
  mock('#world').onpointerdown(ev);
  mock('#world').onpointerup(ev);
  for(let i=0;i<160;i++)tick();
  assert.equal(run('world.item'),target.userData.action);
  assert.equal(target.visible,false);
  assert.equal(mock('#inventory').hidden,false);
  const prevZ=run('world.position.z');
  const press=code=>events.keydown({code,preventDefault(){}});
  press('ArrowDown');
  for(let i=0;i<12;i++)tick();
  events.keyup({code:'ArrowDown'});tick();
  assert(run('world.position.z')>prevZ);
  press('KeyR');
  assert(mock('#panel').open);
  assert(mock('#panel').innerHTML.includes('turnCover'));
  for(let i=0;i<40;i++)tick();
  assert(run('world.reading'));
  assert.equal(mock('#use').textContent,'Read');
  mock('#nextLeaf').onclick();
  assert(mock('#leaves').innerHTML.includes('Reading log'));
  mock('#prevLeaf').onclick();assert(mock('#leaves').innerHTML.includes('Reading marker'));
  // Exercise the attachment and reader path with a device-local text blob.
  context.URL=URL;
  run('const originalStore=ebookStore;let savedCopy;ebookStore=async(mode,op)=>op({add(item){savedCopy=item;return 1;}})');
  const attachment=mock('#attachment');
  mock('#readFile').isConnected=true;
  attachment.files=[new File(['My own manuscript'],'personal.txt',{type:'text/plain'})];
  await attachment.onchange();
  assert.equal(run('savedCopy.name'),'personal.txt');
  await mock('#readFile').onclick();
  assert.equal(mock('pre').textContent,'My own manuscript');
  run("ebookStore=originalStore;$('#deskBack').onclick();dismiss()");
  press('KeyQ');
  for(let i=0;i<150;i++)tick();
  assert.equal(run('world.item'),undefined);
  assert.equal(target.visible,true);
  assert(mock('#inventory').hidden);
  mock('#world').onpointerdown(ev);
  mock('#world').onpointerup(ev);
  for(let i=0;i<150;i++)tick();
  run("activate('details')");
  assert(mock('dialog').open);
  assert.equal('book'+run('currentDetail.index'),target.userData.action);
  run("dialog.close();activate('rack0')");
  assert(!mock('#shelvesUI').hidden);
  assert(mock('main').innerHTML.includes('class="book"'));
  run("$('#toRacks').onclick()");
  run("detail(state.books[0]);$('#expandBook').onclick()");
  assert(mock('#viewer').open);
  run("$('#plus').onclick()");
  assert.equal(mock('output').textContent,'122%');
  run("$('#endView').onclick();dialog.close()");
  assert.equal(run('visibleRacks.length'),10);
  change();change();
  assert.equal(run('cameraMode'),'first');
  run("activate('locator')");
  mock('#findTitle').value='moondust';
  mock('#findTitle').oninput();
  assert(mock('#finderMatches').innerHTML.includes('Moondust'));
  const wanted=run("state.books.find(b=>b.title==='Moondust').index");
  mock('#finderMatches').onclick({target:{closest(){return {dataset:{find:String(wanted)}};}}});
  for(let i=0;i<280;i++)tick();
  assert.equal(run('world.focus'),'book'+wanted);
  key('KeyE');tick();
  assert.equal(run('world.item'),'book'+wanted);
  run("world.approach('lift')");
  for(let i=0;i<580;i++)tick();
  assert(run('world.upstairs && world.position.y>4.9'));
  assert.equal(run('world.item'),'book'+wanted);
  run("activate('readingDesk')");
  assert(mock('#panel').innerHTML.includes('Reading desk'));
  run("dismiss();world.approach('chair0')");
  for(let i=0;i<560;i++)tick();
  assert.equal(run('world.focus'),'stand');
  run("world.approach('readingDesk')");
  assert(mock('#panel').open);
  run("dismiss();world.stand()");
  key('KeyQ');for(let i=0;i<820;i++)tick();
  assert(!run('world.upstairs'));
  assert(!run('world.item'));
  for(const layout of ['gallery','chevron']){
    run("layout='"+layout+"';rackModel=layout==='gallery'?'classic':'steel';showRoom('library')");tick();
    // Look at the nearest left-hand shelf. This uses the same projection as pointer picking.
    const books=[];
    scene.traverse(o=>{
      if(o.material?.map&&o.userData.action?.startsWith('book')&&o.rotation.y>0&&o.rotation.y<Math.PI&&o.position.z>2)books.push(o);
    });
    assert(books.length);
    const cover=books[0],pos=cover.position,player=run('world.position');
    run('world.lens('+Math.atan2(pos.x-player.x,player.z-pos.z)+',0)');tick();
    const pt=pos.clone().project(cam);
    assert(Math.abs(pt.x)<1&&Math.abs(pt.y)<1&&pt.z<=1);
    const pointer={clientX:(1+pt.x)*600,clientY:(1-pt.y)*340,pointerId:7};
    surface.onpointerdown(pointer);surface.onpointerup(pointer);
    for(let i=0;i<160;i++)tick();
    assert.equal(run('world.item'),cover.userData.action);
    assert.equal(cover.visible,false);
    press('KeyQ');
    for(let i=0;i<110;i++)tick();
    assert(cover.visible);assert(!run('world.item'));
    key('Digit3');
    run("world.approach('lift')");
    for(let i=0;i<530;i++)tick();
    assert(run('world.upstairs'),layout+' going up');
    run("world.approach('lift')");
    for(let i=0;i<220;i++)tick();
    assert(!run('world.upstairs'));
    key('Digit1');
  }
  run("layout='stacks';showRoom('library');world.approach('bible')");
  Object.assign(context,{AbortController,fetch:async()=>{throw Error('offline');}});
  for(let i=0;i<180;i++)tick();
  assert(mock('#panel').innerHTML.includes('scriptPages'));
  assert(run('world.position.x< -1.4 && world.position.z>5'));
  run("dismiss();showRoom('library');activate('design')");
  assert(mock('#panel').innerHTML.includes('Grand stacks'));
  run("dismiss();activate('pet')");
  press('KeyS');
  for(let i=0;i<64;i++)tick();
  events.keyup({code:'KeyS'});
  assert.equal(run('roomId'),'hall');
  assert(!window.libraryReady);
  run("showRoom('music')");
  assert(!window.libraryReady);
  assert.equal(mock('main').innerHTML,'');
  assert(inspect('music').has('piano'));
  run("activate('record3');activate('use')");tick();
  assert(mock('#panel').innerHTML.includes('Record player'));
  mock('#player').pause=()=>{};context.URL=URL;
  run("showRoom('family')");
  const lounge=inspect('family');
  assert(lounge.has('notes')&&lounge.has('fire'));
  assert.equal(run("world.toggleFixture('fire')"),false);
  run("activate('album');activate('use')");
  assert(mock('#panel').innerHTML.includes('Family journal'));
  run("showRoom('tech')");
  assert(inspect('tech').has('computer'));
  run("activate('robot');activate('use')");
  assert(mock('#panel').innerHTML.includes('Study board'));
  run("dismiss();changeCamera('first')");
  for(const [source,dest] of [['loft','balcony'],['loft','memories'],['loft','tech'],['hall','family'],['hall','music']]){
    run("showRoom('"+source+"');world.approach('"+dest+"')");
    for(let i=0;i<260;i++)tick();
    assert.equal(run('roomId'),dest);
    if(dest==='balcony'){
      run("activate('friend')");assert(mock('#panel').innerHTML.includes('Two cups at sunset'));
      run('dismiss()');
      const oldZ=run('world.position.z');
      key('KeyW');for(let i=0;i<12;i++)tick();events.keyup({code:'KeyW'});
      assert(run('world.position.z')<oldZ);
    }
    if(dest==='memories'){
      assert(inspect(dest).has('photo0'));
      run("activate('albumRoom')");
      assert(mock('#panel').innerHTML.includes('Add photos'));run('dismiss()');
    }
    run("world.approach('exit')");
    for(let i=0;i<240;i++)tick();
    assert.equal(run('roomId'),source);
  }
  run("showRoom('hall')");
  assert(run('world.household.some(member=>member.walking)'));
  assert.equal(run('activityFor(1,new Date(2026,1,1,7,0,0))'),'cook');
  assert.equal(run('activityFor(1,new Date(2026,1,1,7,0,40))'),'water');
  run("activate('smart')");assert(mock('#panel').innerHTML.includes('Home controls')||mock('#panel').innerHTML.includes('Visit the family'));
  run("dismiss();world.approach('cook')");
  for(let i=0;i<300;i++)tick();
  assert(mock('#panel').innerHTML.includes('Cardamom tea'));
  run("dismiss();activate('computer')");
  assert(mock('#panel').innerHTML.includes('Inkwood desktop'));
  run("dismiss();showRoom('outside');activate('dog')");
  mock('#fetchDog').onclick();
  for(let i=0;i<90;i++)tick();
  let dog;
  scene.traverse(o=>{if(o.isGroup&&o.userData.action==='dog')dog=o;});
  assert(dog.position.x< -2);
  const playerNode=mock('#player');
  let paused=false;
  Object.assign(playerNode,{play:async()=>{paused=false;},pause(){paused=true;}});
  context.Blob=Blob;
  run("musicDeck();trackQueue=[{name:'Evening',tags:'calm',id:2,blob:new Blob([])}];playTrack(trackQueue[0]);showRoom('hall')");
  assert(!paused);
  assert.equal(playerNode.volume,.22);
  assert.equal(playerNode.loop,true);
  assert.equal(run('nowPlaying.name'),'Evening');
  // Simulate device media so no actual household files are needed.
  context.samplePhoto=new Blob(['test']);
  mock('#playlist').isConnected=true;
  await run(`mediaStore=async kind=>kind==='music'?trackQueue:[
    {id:1,album:'Childhood',caption:'First day',blob:samplePhoto},
    {id:2,album:'Trip',caption:'Rain <forest>',blob:samplePhoto}
  ];musicDeck()`);
  mock('#trackSearch').value='calm';mock('#trackSearch').oninput();
  assert(mock('#playlist').innerHTML.includes('Evening'));
  mock('#trackSearch').value='random';mock('#trackSearch').oninput();
  assert(!mock('#playlist').innerHTML.includes('Evening'));
  await run('photoRoom()');
  assert(mock('#photoFrame').innerHTML.includes('Rain &lt;forest&gt;'));
  mock('#photoNext').onclick();assert(mock('#photoFrame').innerHTML.includes('First day'));
  mock('#albumFilter').value='Trip';mock('#albumFilter').onchange();
  assert(mock('#photoFrame').innerHTML.includes('1 / 1'));
  assert(!paused);
  run("dismiss();showRoom('library')");
  assert(!window.libraryReady);
  assert(mock('#panel').open);
  console.log('Passed home routines, alternate doorways, balcony, photo albums, music, cameras, doorway projection, staircase, bedroom, gallery lift, seated reading, information desk, room transitions, angled racks, carrying, journal, props, zoom and relocking simulations.');
})().catch(err=>{console.error(err);process.exitCode=1;});
