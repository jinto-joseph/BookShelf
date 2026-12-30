// World coordinates use metres, +Y up. Camera yaw zero faces -Z.
function createWorld(canvas,activate,onFocus,sharedRenderer=null){
  const T=THREE;
  let renderer=sharedRenderer;
  if(!renderer){
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});}
    catch{renderer=canvasRenderer(canvas);}
  }
  if(!sharedRenderer)renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(),overview=new T.OrthographicCamera(-8,8,6,-6,.1,130);
  const eyes=new T.PerspectiveCamera(66,1,.045,130);
  let cam=overview,mode='third',yaw=0,pitch=0,layout,day,facade,exitDoor;
  const deckHeight=4.95,liftX=7.38,liftZ=.21;
  let gallery,platform,upstairs=false,ride=null,afterLift=null;
  const upperSeats=new Set();
  function updateDeck(){
    const action=document.querySelector('[data-walk="lift"]');
    if(action)action.textContent=upstairs?'↓ Book stacks':'↑ Reading gallery';
    if(room==='library')document.querySelector('#crumb').textContent=upstairs?'Reading gallery':'Library';
  }
  let exitSign,stairPlan,shell,roomWidth,roomDepth,ceiling,signs=[],movingParts=[],cat,affection=0;
  const doors=new Map(),doorCam=new T.PerspectiveCamera();
  let otherFloor=null,preview=null,openDoor=null,roomOptions,through=null;
  const reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const sky=new T.Color();
  const horizon=document.createElement('canvas');horizon.width=8;horizon.height=256;
  const skyBrush=horizon.getContext('2d');
  const backdrop=new T.CanvasTexture(horizon);backdrop.colorSpace=T.SRGBColorSpace;
  function paintSky(){
    sky.setHex(skies[day]);
    if(!skyBrush?.createLinearGradient)return;
    const gradient=skyBrush.createLinearGradient(0,0,0,256);
    const tones={day:['#4589c4','#b2dcf0','#ffefc4'],dusk:['#4e4d85','#ec9080','#ffda87'],night:['#070d22','#263357','#744d6c']}[day];
    tones.forEach((color,i)=>gradient.addColorStop(i*.48,color));
    skyBrush.fillStyle=gradient;skyBrush.fillRect(0,0,8,256);
    backdrop.needsUpdate=true;
  }
  const skies={day:0x94d2ed,dusk:0xeea282,night:0x18274a};
  const floorY=4.8,stairX=4.77,topZ=-2.42,footZ=2.32;
  const stairRise=z=>floorY*T.MathUtils.clamp((footZ-z)/(footZ-topZ),0,1);
  const onStair=(x,z)=>room==='hall'&&x>3.87&&z<footZ;
  const ray=new T.Raycaster(),mouse=new T.Vector2();
  const hemi=new T.HemisphereLight(0xfff1de,0xb5a5cc,1.65);
  scene.add(hemi);
  const sun=new T.DirectionalLight(0xffebcb,2.05);
  sun.position.set(-5,11,7);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.5,far:38});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.017;
  sun.shadow.bias=-.0004;
  scene.add(sun);
  const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,14,10),
    drum=new T.CylinderGeometry(1,1,1,20),cone=new T.ConeGeometry(1,1,9),
    potShape=new T.CylinderGeometry(1,.72,1,14),leafShape=new T.IcosahedronGeometry(1,0);
  const mats=new Map(),pi=Math.PI;
  const wood=0x814a32,oak=0xb47648,dark=0x442938,brass=0xf1ae4b,ivory=0xffe4bc,
    mint=0x4ca796,forest=0x22544f,coral=0xde6346,navy=0x263450,black=0x231d30;
  let root,person,room,limbs,goal,angle=.23,zoom=1,dirty=true,labels=[],racks=[],style,actorBounds,walkObstacles=[];
  const keys=new Set(),touchKeys=new Map(),targets=new Map(),seats=new Map();
  let avatar=0,held=null,seated=null,focus='',selection='',halo,lightsOn=true,sip=0,watering=0;
  const characters=[[0xe77732,false],[0x95454c,true],[0x36507e,false],[0x8e5a9b,true]];
  function register(action,point){
    if(!targets.has(action))targets.set(action,{action,point:point.clone(),pieces:[]});
    return targets.get(action);
  }
  let features=[],shelfSites=[],rackModel,guide=null;
  let seed=17;
  function random(){seed=(seed*16807)%2147483647;return seed/2147483647;}
  function material(c,glow=false){
    const key=c+':'+glow;
    if(!mats.has(key))mats.set(key,glow?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,roughness:.85}));
    return mats.get(key);
  }
  // A shared fine-grain maple texture keeps the plank seams visible at eye level.
  const grain=new T.MeshStandardMaterial({roughness:.68});
  const board=document.createElement('canvas');board.width=512;board.height=96;
  const brush=board.getContext('2d');
  if(brush){
    brush.fillStyle='#f7ece2';brush.fillRect(0,0,512,96);
    for(let i=0;i<210;i++){
      brush.fillStyle=i%3?'#a4745122':'#fff6da55';
      const a=random()*512,y=random()*96;
      for(let j=0;j<120;j++)brush.fillRect(a+j*3-150,y+Math.sin(j*.064+i)*1.8,4,.7);
    }
    grain.map=new T.CanvasTexture(board);grain.map.colorSpace=T.SRGBColorSpace;
  }
  function group(parent,x=0,y=0,z=0,action){
    const g=new T.Group();g.position.set(x,y,z);g.userData.action=action;parent.add(g);return g;
  }
  function piece(g,geo,c,x,y,z,w,h,d,glow=false){
    const m=new T.Mesh(geo,material(c,glow));
    m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=m.receiveShadow=!glow;g.add(m);return m;
  }
  const box=(g,c,x,y,z,w,h,d,glow)=>piece(g,cube,c,x,y,z,w,h,d,glow);
  const orb=(g,c,x,y,z,w,h=w,d=w)=>piece(g,ball,c,x,y,z,w,h,d);
  const cyl=(g,c,x,y,z,r,h)=>piece(g,drum,c,x,y,z,r,h,r);
  function spot(x,y,z,c,power,reach){
    const l=new T.PointLight(c,power,reach,1.65);l.position.set(x,y,z);root.add(l);
  }
  function label(text,x,y,z,action){
    labels.push({text,point:new T.Vector3(x,y,z),action});
  }
  function block(x,z,w,d,rotation=0,height=2){
    walkObstacles.push({x,z,w:w/2+.32,d:d/2+.32,c:Math.cos(rotation),s:Math.sin(rotation),height});
  }
  function inBlock(b,x,z,margin=0){
    const dx=x-b.x,dz=z-b.z;
    return Math.abs(dx*b.c-dz*b.s)<b.w+margin&&Math.abs(dx*b.s+dz*b.c)<b.d+margin;
  }
  function plaque(text,x,y,z,rot,action,width=2.45){
    signs.push({text,x,y,z,rot,action,width});
  }
  function addSigns(){
    exitSign=null;
    for(const {text,x,y,z,rot,action,width} of signs){
      const board=document.createElement('canvas');board.width=768;board.height=128;
      const c=board.getContext('2d');if(!c)continue;
      c.fillStyle='#282031';c.fillRect(0,0,768,128);
      c.strokeStyle='#d9ae68';c.lineWidth=4;c.strokeRect(6,6,756,116);
      c.fillStyle='#ffe9bd';c.font='bold 70px Georgia';c.textAlign='center';
      c.fillText(text,384,87,713);
      const map=new T.CanvasTexture(board);map.colorSpace=T.SRGBColorSpace;
      const sign=new T.Mesh(new T.PlaneGeometry(width,width/6),new T.MeshBasicMaterial({map}));
      if(action==='exit')exitSign=sign;
      sign.position.set(x,y,z);sign.rotation.y=rot;sign.userData.action=action;root.add(sign);
      const entry=doors.get(action);
      if(entry){root.updateMatrixWorld(true);entry.leaf.attach(sign);}
    }
  }
  // Batch the static scenery while retaining a per-instance click target.
  function batch(){
    root.updateMatrixWorld(true);
    const bins=new Map(),sources=[];
    root.traverse(o=>{
      if(!o.isMesh)return;
      let parent=o;
      while(parent&&parent!==shell&&parent!==gallery){
        if(parent.userData.mobile)return;
        parent=parent.parent;
      }
      const layer=parent===gallery&&gallery?'gallery':parent?'shell':'room';
      const key=layer+o.geometry.uuid+o.material.type+(o.userData.grain?'grain':'');
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push(o);sources.push(o);
    });
    for(const list of bins.values()){
      const first=list[0],m=new T.InstancedMesh(first.geometry,material(0xffffff,first.material.isMeshBasicMaterial),list.length);
      m.userData.actions=[];
      list.forEach((o,i)=>{
        m.setMatrixAt(i,o.matrixWorld);m.setColorAt(i,o.material.color);
        let node=o;
        while(node&&!node.userData.action)node=node.parent;
        const action=node?.userData.action;
        m.userData.actions.push(action);
        if(action){
          const t=register(action,new T.Vector3().setFromMatrixPosition(node.matrixWorld));
          t.pieces.push({m,i,matrix:o.matrixWorld.clone(),color:o.material.color.clone(),glow:o.material.isMeshBasicMaterial});
        }
      });
      m.castShadow=m.receiveShadow=first.castShadow;
      let owner=first;
      while(owner&&owner!==shell&&owner!==gallery)owner=owner.parent;
      if(first.userData.grain)m.material=grain;
      if(owner){m.castShadow=false;owner.add(m);}else root.add(m);
    }
    for(const o of sources)o.removeFromParent();
  }
  function plant(g,x,y,z,s=1){
    const p=group(g,x,y,z);p.scale.setScalar(s);
    piece(p,potShape,0xd6754e,0,.25,0,.32,.5,.32);
    cyl(p,ivory,0,.46,0,.34,.07);
    cyl(p,0x482e2c,0,.51,0,.28,.025);
    for(let i=0;i<9;i++){
      const a=i*2.4,r=i<6?.26:.11;
      const stalk=group(p,Math.cos(a)*r,.72+random()*.3,Math.sin(a)*r);
      stalk.rotation.y=-a;
      const l=piece(stalk,leafShape,[0x2e7c55,0x73b35f,0x458c6a][i%3],0,0,0,.16,.43,.14);
      l.rotation.z=-r*2.9;
    }
  }
  function lamp(g,x,z){
    const p=group(g,x,0,z,"lights");
    cyl(p,dark,0,.08,0,.38,.13);cyl(p,brass,0,1.26,0,.045,2.5);
    piece(p,potShape,0xffd286,0,2.48,0,.54,.61,.54,true).rotation.z=pi;
    cyl(p,brass,0,2.81,0,.08,.11);
    if(g===root)spot(x,2.31,z,0xff9940,5,3.8);
  }
  function windowPane(g,x,y,z,w,h){
    box(g,wood,x,y,z,w+.25,h+.25,.14);
    const glass=room==='outside'?0xffcf7c:day==='night'?0x2a395a:day==='day'?0xaddbe6:0xf5af82;
    box(g,glass,x,y,z+.08,w,h,.06,true);
    if(room!=='outside'){
      const pane=group(g,x,y,z+.113);
      const darkSky=day==='night';
      piece(pane,ball,darkSky?0xe5eaff:0xffefac,w*.23,h*.27,0,.14,.14,.01,true);
      for(let i=-4;i<=4;i++){
        const hTree=h*(.21+random()*.31);
        piece(pane,cone,darkSky?0x1b2942:0x4d8783,i*w*.104,(hTree-h)*.5,.011,w*.08,hTree,.009,true);
      }
      box(pane,darkSky?0x171d33:0x376759,0,-h*.443,.021,w,h*.11,.01,true);
    }
    box(g,wood,x,y,z+.16,.085,h,.08);
    box(g,wood,x,y,z+.13,w,.08,.08);
    box(g,ivory,x,y-h/2-.09,z+.14,w+.35,.14,.34);
  }
  function door(g,x,z,c,action,name){
    const jamb=group(g,x,0,z,action);
    for(const s of [-1,1]){
      box(jamb,wood,s*1.016,1.57,0,.195,3.14,.33);
      box(jamb,oak,s*1.011,1.6,.192,.094,3.18,.06);
      box(jamb,brass,s*1.01,.22,.2,.23,.44,.06);
    }
    box(jamb,ivory,0,.046,.17,2.17,.1,.51);
    box(jamb,oak,0,3.19,0,2.27,.22,.38);
    const hinge=group(jamb,-.93,0,.13,action);
    hinge.userData.mobile=true;
    const d=group(hinge,.93,0,-.09);
    box(d,wood,0,1.55,.068,1.86,3.08,.13);
    box(d,c,0,1.54,.16,1.78,3,.08);
    box(d,dark,0,2.15,.22,1.29,1.05,.065);
    box(d,0xffdc91,0,2.15,.27,1.1,.9,.05,true);
    box(d,wood,0,2.15,.30,.07,.95,.07);
    box(d,wood,0,2.15,.30,1.16,.07,.07);
    for(const k of [-1,1]){
      box(d,wood,k*.39,.77,.22,.66,1.04,.05);
      box(d,c,k*.39,.77,.25,.55,.94,.045);
    }
    box(d,brass,.69,1.28,.255,.16,.36,.067);
    orb(d,brass,.69,1.35,.37,.105);
    doors.set(action,{action,jamb,hinge,leaf:d,amount:0});
    if(name)label(name,x,3.74,z+.3,action);
  }
  function tree(x,z,s){
    const t=group(root,x,0,z);t.scale.setScalar(s);
    cyl(t,wood,0,.58,0,.17,1.16);
    [0x214d45,0x2e6b57,0x458469].forEach((c,i)=>{
      piece(t,cone,c,0,1.36+i*.68,0,1.02-i*.17,1.95,1.02-i*.17);
    });
  }
  const fixtures={fire:true,fountain:true};
  let fixtureAnimation=null;
  function fountain(){
    const base=group(root,3.82,0,7.04,'fountain');
    const stone=0xb39878;
    cyl(base,stone,0,.2,0,1.34,.3);
    cyl(base,0x7c684f,0,.42,0,1.23,.31);
    cyl(base,0xe2c398,0,.59,0,1.32,.105);
    cyl(base,0x438ca5,0,.65,0,1.17,.038);
    cyl(base,stone,0,1,0,.25,.87);
    cyl(base,ivory,0,1.4,0,.62,.14);
    cyl(base,0x529aaa,0,1.48,0,.56,.035);
    orb(base,brass,0,1.61,0,.134);
    block(3.82,7.04,2.56,2.56);
  }
  function hearth(){
    const frame=group(root,4.57,0,-3.32,'fire');
    box(frame,0x322433,0,1.31,-.18,2.05,2.6,.4);
    for(let j=0;j<13;j++){
      const y=.15+j*.185;
      for(const s of [-1,1]){
        box(frame,j%2?0xbb765b:0x9d614c,s*.87,y,.14,.38,.174,.65);
        if(j>8)box(frame,j%2?0x9d614c:0xa66a4e,s*.335,y,.14,.648,.174,.65);
      }
    }
    box(frame,dark,0,.12,.42,2.45,.21,1.18);
    box(frame,wood,0,2.62,.09,2.37,.21,1.03);
    box(frame,brass,0,2.5,.12,2.24,.064,.91);
    for(let k=-1;k<=1;k++)cyl(frame,0x5d332a,0,.34+Math.abs(k)*.075,.37+k*.2,.12,1.25).rotation.z=pi/2+k*.15;
    plant(frame,0,2.71,0,.71);
    block(4.57,-3.1,2.4,1.65);
  }
  function movingWater(){
    const spray=group(root,3.82,0,7.04,'fountain'),drops=[];
    for(let j=0;j<56;j++)drops.push(piece(spray,ball,0xb5ecfa,0,0,0,.032,.065,.032,true));
    fixtureAnimation=t=>{
      spray.visible=fixtures.fountain;
      if(!spray.visible)return;
      drops.forEach((drop,i)=>{
        const a=Math.floor(i/8)*2*pi/7;
        const u=(t*.87+i/8)%1,r=.07+u*.94;
        drop.position.set(Math.cos(a)*r,1.59+2.02*u-2.94*u*u,Math.sin(a)*r);
        drop.scale.y=.04+Math.abs(2.02-5.88*u)*.018;
      });
    };
  }
  function movingFire(){
    const fire=group(root,4.57,.42,-2.96,'fire');
    const light=new T.PointLight(0xff7930,5,5.3,1.8);
    light.position.set(0,.51,.52);fire.add(light);
    const flames=[];
    for(let i=0;i<11;i++){
      const outer=piece(fire,cone,i%2?0xff8b32:0xff5424,(i-5)*.095,0,Math.sin(i)*.14,.16,.68,.15,true);
      const inner=piece(fire,cone,0xffdf74,outer.position.x,0,outer.position.z+.066,.109,.45,.105,true);
      flames.push({outer,inner});
    }
    fixtureAnimation=t=>{
      fire.visible=fixtures.fire;
      if(!fire.visible)return;
      light.intensity=5+.61*Math.sin(t*4.5)+.34*Math.sin(t*7.9);
      flames.forEach(({outer,inner},i)=>{
        const h=.48+.49*Math.sin(i*.315)+.125*Math.sin(t*6+i)+.095*Math.sin(t*9-i*.43);
        outer.scale.y=h;outer.position.y=h*.45;
        inner.scale.y=h*.67;inner.position.y=h*.29;
        outer.rotation.z=inner.rotation.z=.17*Math.cos(t*4+i*.54);
      });
    };
  }
  function pothos(parent,x,y,z){
    const pot=group(parent,x,y,z);
    piece(pot,potShape,0xbe6843,0,.48,0,.51,.96,.51);
    cyl(pot,wood,0,.96,0,.48,.055);
    cyl(pot,oak,0,1.75,0,.053,2.74);
    for(let i=0;i<22;i++){
      const a=i*2.36,leaf=group(pot,.28*Math.sin(a),1.01+i*.103,.28*Math.cos(a));
      leaf.rotation.y=a;leaf.rotation.x=.62;
      for(const s of [-1,1])orb(leaf,[0x4b8735,0x89b940,0x216446][i%3],s*.078,.06,.03,.129,.213,.052).rotation.z=-s*.31;
      box(leaf,0xb6cc67,0,.055,.086,.014,.33,.017);
    }
  }
  function orchid(parent,x,y,z,color){
    const p=group(parent,x,y,z);
    for(let i=0;i<5;i++){
      const base=group(p);base.rotation.y=i*2.4;
      orb(base,0x2b773a,0,.19,.19,.095,.053,.38).rotation.x=-.31;
    }
    cyl(p,forest,0,.51,0,.016,.98);
    for(let j=0;j<3;j++){
      const f=group(p,j*.114,.7+j*.155,0);f.rotation.y=(j-1)*.65;
      for(let i=0;i<5;i++){
        const a=i*2*pi/5;
        orb(f,color,.119*Math.sin(a),.093*Math.cos(a),.02,i<2?.101:.082,.108,.052).rotation.z=-a;
      }
      orb(f,0xc53579,0,-.047,.084,.069,.077,.04);orb(f,brass,0,.018,.11,.029);
    }
  }
  function balcony(){
    const deck=group(root);
    for(let i=0;i<32;i++)box(deck,i%3?oak:wood,0,-.068,-3.88+i*.25,12,.16,.241);
    box(shell,0xd6bb9e,0,2.33,4,12,4.66,.27);
    const exit=group(shell,0,0,3.67);exit.rotation.y=pi;
    door(exit,0,0,forest,'exit');plaque('Study',0,2.14,3.24,pi,'exit',1.61);
    for(const [x,z,a,w] of [[0,-3.92,0,12],[-5.9,0,pi/2,8],[5.9,0,pi/2,8]]){
      const rail=group(root,x,0,z);rail.rotation.y=a;
      box(rail,wood,0,1.05,0,w,.147,.16);
      for(let i=-w*2;i<=w*2;i++)cyl(rail,navy,i*.25,.51,0,.032,1.04);
    }
    for(const s of [-1,1]){
      pothos(group(root,0,0,0,'plant'+(s+1)),s*5.13,0,-3.06);
      for(let i=0;i<4;i++)orchid(root,s*(2.74+i*.56),.05,-3.53,i%2?0xe1a9dc:ivory);
      box(root,wood,s*5.66,2.04,2.41,.21,4.08,.21);
      if(s===1)for(let j=0;j<18;j++){
        const x=(j-8.5)*.64,h=3.32+x*x*.023;
        cyl(root,navy,x,h,2.41,.018,.66).rotation.z=pi/2+x*.045;
        piece(root,ball,0xffd687,x,h-.094,2.41,.067,.11,.067,true);
      }
      spot(s*3.52,3.08,2.45,0xffad58,6,5);
      chair(root,s*3.43,1.28,0x506d67).rotation.y=pi+s*.42;
      block(s*3.43,1.28,1.8,1.75);
    }
    table(group(root,0,0,0,'listen'),2.05,.39,.78,.78,.69);
    block(2.05,.39,.8,.8);box(group(root,0,0,0,'listen'),navy,2.05,.89,.39,.64,.4,.43);
    box(root,0x527751,0,-5.4,-9,120,.44,100);
    box(root,day==='night'?0x253b52:0x6eb1b7,0,-5,-18,57,.13,11);
    for(let i=-12;i<=12;i++){
      const x=i*3.04,h=4+random()*9;
      piece(root,cone,day==='night'?0x223449:0x5c8987,x,-5+h*.45,-31-random()*7,7,h*1.4,7);
      const t=group(root,0,-5.23,0);treeInPot(t,x,-25,2+random()*3);
      if(i%2===0){
        box(t,ivory,x,1.24,-9,2.8,2.48,2.61);
        piece(t,cone,0x903d32,x,2.94,-9,2.14,1.39,2.09);
        for(const s of [-1,1])box(t,0xffce79,x+s*.69,1.36,-7.66,.51,.86,.1,true);
      }else treeInPot(t,x,-9,2.6+random()*2.1);
    }
    for(let i=0;i<72;i++){
      const a=i*2.399;
      if(day==='night')piece(root,ball,ivory,32*Math.cos(a),random()*19+4,32*Math.sin(a),.047,.047,.047,true);
      else if(i%5===0)orb(root,0xffedda,32*Math.cos(a),random()*5+7,32*Math.sin(a),3,.83,1.84);
    }
    piece(root,ball,day==='night'?0xfff7dc:0xffdc85,6,day==='day'?9:4,-24,1.7,1.7,1.7,true);
  }
  function treeInPot(g,x,z,h){
    cyl(g,wood,x,h*.36,z,.14,h*.72);
    orb(g,0x326349,x,h*.8,z,h*.36,h*.58,h*.36);
    orb(g,0x679a49,x+.43,h*.98,z,h*.3,h*.37,h*.29);
  }
  function memories(){
    roomBase(0x794c3f,0x945a46,0xb36c3f);
    const archive=group(root,0,0,-1.62,'albumRoom');
    table(archive,0,0,3.53,1.63,.97);block(0,-1.62,3.53,1.63);
    box(archive,0x693336,0,1.07,0,2.48,.165,1.22);
    for(const s of [-1,1]){
      box(archive,ivory,s*.59,1.18,0,1.13,.09,1.12);
      box(archive,0xcba776,s*.59,1.24,0,.92,.043,.79);
      chair(root,s*4.32,-1.48,0xb07a4e).rotation.y=-s*.82;block(s*4.32,-1.48,1.86,1.77);
      lamp(root,s*2.99,-3.16);
    }
    label('My albums',0,1.82,-1.62,'albumRoom');
    const wire=group(root,0,4.14,-3.45,'lights');
    for(let i=-11;i<=11;i++){
      const h=i*i*.0029;
      box(wire,dark,i*.409,h,0,.417,.025,.031).rotation.z=i*.015;
      piece(wire,ball,0xffcf7d,i*.409,h-.067,0,.048,.084,.048,true);
    }
    for(let i=0;i<5;i++){
      const frame=group(root,(i-2)*1.88,2.86+.18*Math.cos(i*pi),-3.68,'photo'+i);
      box(frame,dark,0,0,0,1.76,1.68,.15);box(frame,brass,0,0,.081,1.63,1.57,.041);
      box(frame,ivory,0,0,.114,1.56,1.51,.042);
      box(frame,[0x917e77,0x657e75,0xcd8860][i%3],0,0,.153,1.4,1.29,.033);
      orb(frame,0xffcd89,.24,.24,.18,.159,.158,.015);
      for(const s of [-1,1])orb(frame,s===1?0x466755:0x3a5553,s*.25,-.36,.2,.435,.23,.035);
    }
    pendant(0,-1.68,3.66);
  }
  function displayPhotos(){
    const wall=root,request=Symbol();wall.userData.photoRequest=request;
    for(const obj of [...wall.children])if(obj.userData.keepsake){
      obj.removeFromParent();obj.material.map.dispose();obj.material.dispose();obj.geometry.dispose();
    }
    dirty=true;
    getKeepsakes().then(items=>{
      if(root!==wall||wall.userData.photoRequest!==request)return;
      items.slice(-5).reverse().forEach(({blob},i)=>{
        const image=new Image(),url=URL.createObjectURL(blob);
        image.onerror=()=>URL.revokeObjectURL(url);
        image.onload=()=>{
          URL.revokeObjectURL(url);if(root!==wall||wall.userData.photoRequest!==request)return;
          const c=document.createElement('canvas');c.width=420;c.height=387;
          const f=Math.max(420/image.width,387/image.height),w=image.width*f,h=image.height*f;
          c.getContext('2d').drawImage(image,(420-w)/2,(387-h)/2,w,h);
          const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
          const face=new T.Mesh(new T.PlaneGeometry(1.4,1.29),new T.MeshBasicMaterial({map}));
          face.position.set((i-2)*1.88,2.86+.18*Math.cos(i*pi),-3.417);face.userData.action='photo'+i;face.userData.keepsake=true;wall.add(face);
          dirty=true;
        };
        image.src=url;
      });
    }).catch(()=>{});
  }
  function garden(){
    fountain();
    box(root,0x382e42,0,-.44,0,13.9,.85,9.7);
    box(root,0x49816a,0,-.1,0,14,.28,9.8);
    for(let i=0;i<6;i++)box(root,0xdfb992,(i%2)*.12-.06,.075,1.38+i*.61,1.82,.1,.48);
    const villa=group(root,0,0,-1.26,'enter');

    box(villa,0xa45e41,0,.27,0,8.96,.44,4.9);
    box(villa,wood,0,3.49,0,9,.23,4.89);
    const roofColor=facade==='coast'?0x29425a:facade==='pine'?0x25574e:0x9b422e;
    const plaster=facade==='coast'?0xe6edeb:facade==='pine'?0xe0c599:0xffe0ac;
    box(villa,plaster,0,5.08,0,8.8,3,4.75);
    for(let i=-4;i<=4;i++)box(villa,wood,i*1.07,5.08,2.39,.065,2.94,.055);
    for(const side of [-1,1]){
      const wing=group(villa,side*4.41,0,0);wing.rotation.y=side*pi/2;
      windowPane(wing,0,5.06,0,1.8,1.65);
      windowPane(villa,side*2.84,5.02,2.45,1.7,1.7);
      for(const j of [-1,1]){
        box(villa,roofColor,side*2.84+j*1.15,5.02,2.5,.43,1.88,.16);
        for(let n=0;n<8;n++)box(villa,wood,side*2.84+j*1.15,4.33+n*.19,2.6,.36,.03,.04);
      }
      for(let n=0;n<4;n++)box(villa,ivory,side*4.36,4+n*.72,2.39,.22,.66,.18);
    }
    windowPane(villa,0,4.95,2.41,1.76,2.44);
    for(let j=-6;j<=6;j++)box(villa,wood,j*.25,4.03,3.68,.063,1.04,.065);
    box(villa,wood,0,4.56,3.68,3.2,.12,.12);
    for(const side of [-1,1]){
      box(villa,wood,side*1.5,4.56,3.08,.12,.12,1.22);
      box(villa,brass,side*1.5,4.07,3,.09,1,.09);
    }
    box(villa,plaster,0,1.82,0,8.8,3.6,4.75);
    const attic=group(villa,0,3,0);
    for(const side of [-1,1]){
      windowPane(villa,side*2.86,1.86,2.41,1.6,1.69);
      const wall=group(villa,side*4.41,0,0);wall.rotation.y=side*pi/2;
      windowPane(wall,0,1.83,0,1.62,1.5);
      for(const offset of [-1,1])box(villa,forest,side*2.86+offset*1.16,1.88,2.45,.45,1.84,.16);
      box(villa,wood,side*4.3,1.8,2.42,.2,3.35,.14);
      box(villa,0x70403a,side*2.86,.77,2.63,2.12,.36,.55);
      for(let j=0;j<8;j++){
        orb(villa,0x488446,side*2.86-.83+j*.23,1,2.65,.21,.17,.21);

      }
    }
    for(let s of [-1,1]){
      const roof=group(attic,0,4.42,s*1.37);roof.rotation.x=s*.644;
      box(roof,0x552d2f,0,0,0,9.77,.25,3.52);
      for(let i=0;i<12;i++)box(roof,roofColor,0,.17,-1.65+i*.3,9.72,.14,.295);
      for(let i=-12;i<=12;i++)box(roof,0x402f33,i*.4,.24,0,.028,.04,3.5);
    }
    for(let i=0;i<16;i++)box(attic,plaster,0,3.58+i*.11,0,8.76,.11,4.74-i*.294);
    box(attic,wood,0,5.63,0,9.84,.19,.24);
    box(attic,0xa65a47,2.85,5,-.69,.79,2.37,.85);
    box(attic,0x603438,2.85,6.2,-.69,.98,.22,1);
    box(root,0x56885c,0,-.24,0,85,.33,85);
    box(root,0x538560,0,-.09,8,14,.28,7);
    for(let j=0;j<10;j++)box(root,0xe0b789,0,.075,5.04+j*.61,1.86,.1,.49);
    for(const side of [-1,1]){
      for(let j=0;j<36;j++){
        const z=-3.2+j*.41;
        box(root,ivory,side*6.47,.6,z,.11,1.19,.29);
        piece(root,cone,ivory,side*6.47,1.29,z,.165,.21,.165);
      }
      for(const y of [.34,.98])box(root,oak,side*6.61,y,4,.14,.12,15);
      for(let i=0;i<13;i++)tree(side*(8+random()*7),-10+i*2.2,.8+random()*1.5);
      for(let i=0;i<15;i++){
        const x=side*(1.46+random()*3.7),z=5.16+random()*4.82;
        if(Math.hypot(x-3.82,z-7.04)<1.55)continue;
        orb(root,0x406e44,x,.2,z,.29,.34,.27);
        if(i%3===0)orchid(root,x,.24,z,i%2?0xe799de:ivory);
      }
    }
    for(let i=-8;i<=8;i++)tree(i*2.3,16+random()*6,1+random()*1.8);
    door(villa,0,2.42,forest,'enter');
    for(const s of [-1,1])box(villa,wood,1.33*s,1.6,3.35,.16,3.2,.16);
    box(villa,0x994234,0,3.33,3,3.31,.24,1.6).rotation.x=.18;
    for(const [x,z,s] of [[-5.6,-3,1.52],[5.5,-3.1,1.53],[-5.8,-.7,1.18],[5.8,-.55,1.06],[-5.92,2,.79],[5.93,3.24,.67]])tree(x,z,s);
    const bouquet=group(root,-2.16,0,3.36,'flowers');
    orchid(bouquet,0,0,0,ivory);
    for(const s of [-1,1]){
      pothos(group(root,0,0,0,'plant'+(s+1)),s*4.42,0,3.12);
      for(let i=0;i<4;i++)orchid(root,s*(2.46+i*.4),.89,2.77,i%2?0xc96fd6:ivory);
    }
    for(let i=0;i<38;i++){
      const x=(i%2?1:-1)*(2.5+random()*3.28),z=1.55+random()*(Math.abs(x)>5.33?2.95:.75);
      piece(root,leafShape,i%3?0x396952:0x649153,x,.25,z,.48,.23+random()*.3,.41);

    }
    for(const s of [-1,1]){
      block(s*1.5,3.94,.27,.27);
      block(s*1.33,2.09,.16,.29);
      const lantern=group(root,s*1.5,0,3.94,'lights');
      cyl(lantern,navy,0,.6,0,.069,1.2);
      box(lantern,0xffd684,0,1.26,0,.27,.46,.27,true);
      piece(lantern,cone,navy,0,1.61,0,.34,.32,.34);
      spot(s*1.5,1.25,3.94,0xff9640,3,2.6);
    }
    spot(0,2.5,2.56,0xffad54,8,4.5);
    const sunOrb=piece(root,ball,day==='night'?0xeeeaff:0xfff2bc,-14,12,-24,2,2,2,true);
    sunOrb.userData.action='decor';
    for(let j=0;j<68;j++){
      const a=random()*pi*2,h=random()*17+8;
      if(day==='night')piece(root,ball,ivory,Math.sin(a)*30,h,Math.cos(a)*30,.055,.055,.055,true);
      else if(j%8===0)for(let k=0;k<4;k++)orb(root,0xffeada,Math.sin(a)*29+k*1.7,h+random(),Math.cos(a)*29,2.9,1.1,1.35);
    }
  }
  function rug(x,z,w,d,c){
    box(root,c,x,.048,z,w,.06,d);
    for(const side of [-1,1]){
      for(const offset of [.1,.22]){
        box(root,0xe3b478,x,.081,z+side*(d/2-offset),w-offset*2,.012,.038);
        box(root,0xe3b478,x+side*(w/2-offset),.081,z,.038,.013,d-offset*2);
      }
      for(let i=0;i<20;i++)box(root,ivory,x+side*(w/2+.065),.055,z-d/2+.15+i*(d-.3)/19,.15,.025,.045);
    }
    for(let i=-2;i<=2;i++){
      box(root,0xe9bf84,x+i*w*.16,.084,z,.51,.014,.51).rotation.y=.785;
      box(root,c,x+i*w*.16,.096,z,.34,.014,.34).rotation.y=.785;
    }
  }
  function roomBase(wall,side,rugColor){
    const wHalf=roomWidth,d=roomDepth,H=ceiling;
    const library=room==='library',upper=room==='loft';
    const boards={oak:[0xdca575,0xd49a69,0xcc8a5c,0xe1ab7c],
      walnut:[0x92583c,0x794932,0x623c2e,0x874e35],birch:[0xeacfa0,0xf0d8b7,0xeccead,0xe0c39c]};
    const palette=boards[roomOptions.floor]||boards.oak;
    for(let j=0;j<d*4;j++){
      let left=-wHalf;
      const z=-d+.25+j*.5,edge=upper&&z>-2.5&&z<2.5?3.72:wHalf;
      while(left<edge-.001){
        const w=Math.min(edge-left,left===-wHalf?(j%3+1)*1.21:3.8);
        const plank=box(root,palette[Math.floor(random()*4)],left+w/2,-.05,z,w-.009,.11,.494);
        plank.userData.grain=true;left+=w;
      }
    }
    for(const s of [-1,1]){
      const layer=s>0?shell:root;
      box(layer,wall,0,H/2,s*d,wHalf*2+.1,H,.23);
      box(layer,side,s*wHalf,H/2,0,.23,H,d*2);
      for(const y of [.16,1.27,H-.25]){
        box(layer,wood,0,y,s*(d-.15),wHalf*2,.14,.16);
        box(layer,wood,s*(wHalf-.15),y,0,.16,.14,d*2);
      }
      for(let x=-wHalf+.4;x<wHalf;x+=.58)box(layer,wood,x,.72,s*(d-.143),.036,1.03,.05);
      for(let z=-d+.4;z<d;z+=.58)box(layer,wood,s*(wHalf-.143),.72,z,.05,1.03,.036);
    }
    const span=wHalf*2;
    box(shell,0xedd6ae,0,H,0,span,.2,d*2);
    for(let z=-d+1.5;z<d;z+=3){
      box(shell,wood,-wHalf+span/2,H-.19,z,span,.26,.21);
      if(library)for(const x of [-5,0,5]){
        box(shell,style.wood,x,H-.13,z+1.35,3.3,.15,2.12);
        for(const k of [-1,1])box(shell,day==='night'?0x354268:0xffecd1,x+.78*k,H-.22,z+1.35,1.45,.04,1.95,true);
      }
    }
    if(!upper){
      const exit=group(shell,room==='family'?-2.6:0,0,d-.33,'exit');exit.rotation.y=pi;
      door(exit,0,0,forest,'exit');
      exitDoor=routes[room]?.[0]==='loft'?'Upstairs study':'Living room';
      plaque(exitDoor,room==='family'?-2.6:0,2.16,d-.76,pi,'exit',1.63);
    }
    for(const k of [-1,1]){
      const sideWindow=group(shell,wHalf-.19,0,k*d*.5,'lights');
      sideWindow.rotation.y=-pi/2;
      windowPane(sideWindow,0,2.85,0,library?3.6:2.2,2.32);
    }
    if(library)return;
    if(!upper){
    const w=group(root,-5.84,0,.16,'lights');w.rotation.y=pi/2;
    windowPane(w,0,2.9,0,3.1,2.22);
    for(const s of [-1,1]){
      box(w,rugColor,s*1.57,2.92,.25,.48,2.57,.19);
      box(w,brass,s*1.57,2.55,.26,.53,.14,.24);
    }
    box(w,brass,0,4.23,.22,4.02,.083,.09);
    spot(-4.88,3,.35,0xffbd75,6,5);
    }
    rug(0,1.09,6.55,3.25,rugColor);
    const herb=group(root,-5.12,0,2.84,'plant');
    plant(herb,0,0,0,1.38);
    if(!upper&&room!=='memories')lamp(root,5.28,-2.95);
  }
  function table(g,x,z,w,d,h,c=oak){
    box(g,c,x,h-.09,z,w,.18,d);
    for(const a of [-1,1])for(const b of [-1,1])
      box(g,wood,x+a*(w/2-.14),h/2,z+b*(d/2-.14),.16,h-.08,.16);
  }
  function chair(g,x,z,c,w=1.8){
    const id='chair'+seats.size;
    const seat=group(g,x,0,z,id);seats.set(id,seat);
    box(seat,wood,0,.32,0,w-.19,.49,1.35);
    box(seat,c,0,.65,0,w,.42,1.52);
    box(seat,c,0,1.15,-.58,w,1.18,.37);
    for(const a of [-1,1]){
      box(seat,c,a*(w/2-.16),.89,.04,.31,.73,1.49);
      box(seat,a<0?ivory:brass,a*(w/2-.56),1.14,-.22,.58,.64,.29).rotation.z=a*-.19;
    }
    return seat;
  }
  function monitor(g,x,z,accent){
    box(g,black,x,1.91,z,1.88,1.18,.13);
    box(g,0x122333,x,1.92,z+.08,1.73,1.02,.041,true);
    box(g,black,x,1.24,z,.21,.38,.18);
    box(g,black,x,1.11,z,.78,.07,.41);
    for(let n=0;n<6;n++){
      const w=.39+random()*.74;
      box(g,n%3?accent:0xff9866,x-.72+w/2+(n%2)*.17,2.28-n*.137,z+.11,w,.051,.012,true);
    }
    box(g,navy,x,1.125,z+.58,1.26,.09,.435);
    for(let j=0;j<3;j++)for(let i=0;i<10;i++)box(g,ivory,x-.52+.115*i,1.18,z+.46+j*.12,.088,.036,.085);
  }
  function staircase(up){
    const id=up?'climb':'descend';
    if(up){
      const frame=group(root,stairX,0,0,id);
      for(let j=0;j<24;j++){
        const z=footZ-(j+.5)*(footZ-topZ)/24;
        box(frame,wood,0,j*.2+.09,z,2.04,.2,.20);
        box(frame,oak,0,j*.2+.18,z,2.09,.05,.23);
        box(frame,brass,0,j*.2+.195,z+.116,2.04,.025,.01);
        if(j%2===0)for(const s of [-1,1])cyl(frame,wood,s*.99,j*.2+.61,z,.04,1.03);
      }
      for(const s of [-1,1]){
        const rail=box(frame,wood,s*.99,3.49,-.05,.12,.13,6.72);
        rail.rotation.x=Math.atan2(floorY,footZ-topZ);
      }
      block(3.72,-.38,.08,5.4);
      label('Upstairs',stairX,2.7,1.26,id);
    }else{
      block(4.94,0,2.5,5);
      for(let i=0;i<16;i++)cyl(root,wood,3.72,.55,-2.39+i*.32,.036,1.1);
      box(root,wood,3.72,1.08,0,.12,.12,5.05);

      box(root,wood,4.8,.45,2.51,2.2,.89,.14);
      label('Downstairs',4.58,1.4,-2.78,id);
    }
  }
  // Inward-facing normals link each threshold to its landing on the other side.
  const routes={
    library:['hall',-9.69,-2.89,pi/2],music:['hall',1.64,-8.7,0],family:['hall',3.43,-6.1,-pi/2],
    tech:['loft',2.08,-3.7,0],memories:['loft',-5.69,-1.58,pi/2],
    balcony:['loft',-.62,3.7,pi],bedroom:['loft',-4.44,-3.7,0]
  };
  function portal(id,name,color){
    const [,x,z,a]=routes[id],frame=group(id==='balcony'?shell:root,x,0,z);
    frame.rotation.y=a;door(frame,0,0,color,id);
    const dx=Math.sin(a),dz=Math.cos(a);
    label(id==='library'?'Library • Locked':name,x+.45*dx,3.68,z+.45*dz,id);
    plaque(name,x+.4*dx,2.13,z+.4*dz,a,id,1.6);
    block(x,z,2.14,.8,a);
  }
  function pendant(x,z,height){
    const light=group(root,x,height,z,'lights');
    cyl(light,dark,0,(4.73-height)/2,0,.022,4.73-height);
    cyl(light,brass,0,.13,0,.14,.28);
    piece(light,potShape,forest,0,0,0,.46,.28,.46).rotation.z=pi;
    piece(light,ball,0xffe8b2,0,-.17,0,.21,.18,.21,true);
    spot(x,height-.34,z,0xffb869,6,4);
  }
  function kitchen(){
    const counter=group(root,-5.27,0,-8,'cook');
    box(counter,0x43675c,0,.57,0,7.58,1.14,1.39);
    box(counter,ivory,0,1.195,0,7.71,.13,1.51);
    block(-5.27,-8,7.7,1.52);
    for(let i=0;i<8;i++){
      const x=(i-3.5)*.935;
      box(counter,0x709583,x,.6,.72,.873,.95,.061);
      box(counter,brass,x,.964,.78,.28,.043,.061);
      if(i<3||i>5){
        box(counter,oak,x,3.18,-.39,.91,1.54,.71);
        box(counter,wood,x,3.15,.008,.75,1.32,.078);
        box(counter,brass,x,2.68,.079,.28,.052,.053);
      }
    }
    windowPane(root,-4.8,2.88,-8.76,2.61,2.42);
    box(counter,0x41505b,.49,1.27,0,1.68,.04,.84);
    box(counter,0x9dbdc1,.49,1.29,0,1.52,.034,.69);
    cyl(counter,navy,.48,1.58,-.49,.046,.66);
    box(counter,navy,.48,1.87,-.27,.087,.066,.5);
    box(counter,black,-2.22,1.277,0,1.85,.052,1.04);
    for(const s of [-1,1])cyl(counter,coral,-2.22+s*.44,1.32,0,.33,.05);
    cyl(counter,0xb94c34,-2.66,1.52,0,.36,.4);
    cyl(counter,ivory,-2.66,1.74,0,.38,.07);
    orb(counter,black,-2.66,1.84,0,.082);
    for(let i=0;i<4;i++)cyl(counter,i%2?ivory:brass,2+i*.39,1.53,-.25,.16,.55);
    const fridge=group(root,-.53,0,-7.96,'groceries');
    box(fridge,0xc4d4c4,0,1.63,0,1.57,3.26,1.5);
    for(const y of [1.08,2.7]){
      box(fridge,ivory,0,y,.78,1.59,y===1.08?2.11:1,.19);
      box(fridge,brass,-.61,y,.96,.076,.65,.08);
    }
    box(fridge,0xffcc66,.21,2.27,.91,.58,.72,.035).rotation.z=.11;
    block(-.53,-7.96,1.62,1.82);
    const island=group(root,-6.58,0,-4.87,'cook');
    box(island,0x487265,0,.58,0,3.43,1.14,1.41);
    for(let j=-7;j<=7;j++)box(island,0x769784,j*.222,.63,.72,.062,1.07,.06);
    box(island,oak,0,1.21,0,3.81,.19,1.64);block(-6.58,-4.87,3.81,1.64);
    box(island,ivory,0,1.33,0,1.2,.073,.88);
    for(let i=-2;i<3;i++)orb(island,i%2?coral:0x91b433,i*.193,1.49,.12*Math.sin(i),.148);
    for(const x of [-7.65,-5.5])pendant(x,-4.87,3.11);
    label('Kitchen',-6.57,2.24,-4.88,'cook');
  }
  function hall(){
    const H=4.8;
    const woods={oak:[0xc99061,0xd6a070],birch:[0xe7c6a0,0xf2d9bf],walnut:[0x724530,0x825239]};
    for(let row=0;row<26;row++){
      let a=-10;
      while(a<5.99){
        const w=Math.min(6-a,a===-10?1+row%4:4);
        const board=box(root,woods[roomOptions.floor||'oak'][random()>.5?0:1],a+w/2,-.05,-8.75+.5*row,w-.012,.113,.492);
        board.userData.grain=true;a+=w;
      }
    }
    function wall(layer,x,z,len,a=0){
      const w=group(layer,x,0,z);w.rotation.y=a;
      box(w,0xead2ac,0,H/2,0,len,H,.22);
      for(const y of [.17,4.51])box(w,wood,0,y,.125,len,.22,.16);
    }
    wall(root,-2,-9,16);wall(root,-10,-2.5,13,pi/2);
    wall(shell,-2,4,16,pi);wall(shell,6,0,8,-pi/2);
    wall(root,3.72,-6.48,5,-pi/2);wall(root,4.83,-4,2.39);
    box(shell,0xf3debb,-3.14,4.676,-2.5,13.72,.21,13);
    for(const z of [-3.25,3.25])box(shell,ivory,4.86,4.68,z,2.28,.21,1.5);
    for(const z of [-7.05,-3.14,.1,3.35])box(shell,wood,-3.13,4.46,z,13.72,.22,.2);
    const exit=group(shell,0,0,3.67);exit.rotation.y=pi;door(exit,0,0,forest,'exit');
    plaque('Garden',0,2.16,3.24,pi,'exit',1.63);
    portal('library','Library',forest);portal('music','Music',0x884347);portal('family','Lounge',0x826243);
    staircase(true);kitchen();
    windowPane(root,4.86,3.26,-3.75,1.62,1.9);
    const panes=group(root,-9.8,0,0);panes.rotation.y=pi/2;
    for(const x of [-1.22,6.42])windowPane(panes,x,2.84,0,3.7,2.51);
    // Low dividers and a timber arch separate the dining area from the foyer.
    for(const x of [-4.48,2.61]){
      box(root,wood,x,2.27,-2.36,.31,4.54,.31);block(x,-2.36,.34,.34);
      for(const y of [.27,4.12])box(root,oak,x,y,-2.36,.47,.49,.47);
    }
    box(root,wood,-.94,4.26,-2.36,7.47,.43,.41);
    for(const s of [-1,1])box(root,oak,-.94+s*3.04,3.68,-2.36,1.34,.23,.28).rotation.z=-s*.75;
    rug(-.92,-4.54,4.55,3.48,0xa95642);
    const dinner=group(root,-.92,0,-4.54,'cook');
    table(dinner,0,0,3.18,1.58,1);block(-.92,-4.54,3.2,1.58);
    box(dinner,0xe4ad63,0,1.02,0,3.27,.022,.47);
    for(const s of [-1,1])for(const k of [-1,1]){
      cyl(dinner,ivory,s*.85,1.05,k*.45,.28,.04);
      cyl(dinner,0x69848b,s*1.26,1.16,k*.36,.095,.25);
      const seat=group(dinner,s*.86,0,k*1.19);
      box(seat,wood,0,.38,0,.66,.76,.61);
      box(seat,forest,0,.8,0,.74,.12,.68);box(seat,wood,0,1.15,k*.32,.7,.83,.09);
      block(-.92+s*.86,-4.54+k*1.19,.76,.69);
    }
    pendant(-.94,-4.54,3.13);
    plant(group(dinner,0,1.03,0,'plant3'),0,0,0,.64);
    rug(-5.36,1.16,6.82,4.32,0x426a6b);
    const tv=group(root,-5.82,0,-1.42,'tv');
    table(tv,0,0,3.56,.88,.77);block(-5.82,-1.42,3.56,.88);
    box(tv,black,0,1.79,0,3.12,1.88,.17);
    box(tv,navy,0,1.79,.105,2.96,1.71,.045);
    for(const s of [-1,1])box(tv,black,s*1.07,.84,0,.44,.14,.5);
    const sofa=chair(root,-5.93,2.64,0x47756b,4.57);sofa.rotation.y=pi;block(-5.93,2.64,4.62,1.65);
    const tea=group(root,-5.87,0,.59,'listen');
    table(tea,0,0,2.44,1.05,.56);block(-5.87,.59,2.44,1.05);
    for(let i=0;i<3;i++)box(tea,[forest,coral,brass][i],-.52,.62+i*.105,0,.79,.101,.61);
    box(tea,navy,.62,.79,0,.7,.46,.46);
    for(const s of [-1,1])cyl(tea,brass,.62+s*.17,.8,.246,.13,.064).rotation.x=pi/2;
    chair(root,2.37,.42,0x9b4734).rotation.y=-.58;block(2.37,.42,1.81,1.68);
    const consoleTable=group(root,-2.51,0,2.89,'computer');
    table(consoleTable,0,0,1.62,.79,1.03);block(-2.51,2.89,1.62,.79);
    box(consoleTable,dark,0,1.41,0,.98,.72,.079).rotation.x=-.18;
    box(consoleTable,0x62d6ba,0,1.41,-.05,.88,.63,.042,true).rotation.x=-.18;
    lamp(root,-8.98,2.8);pothos(root,-8.92,0,-.39);
    plant(group(root,2.78,0,-1.35,'plant'),0,0,0,1.45);
    pendant(-4.3,1.49,3.76);
  }
  function loft(){
    roomBase(0x36536c,0x536582,0xc37f51);
    staircase(false);
    const desk=group(root,-1.14,0,-2.58,'diary');
    table(desk,0,0,3.6,1.5,1.05);
    box(desk,forest,0,1.15,0,1.2,.18,.89);
    box(desk,brass,0,1.253,0,.6,.02,.39);
    for(let j=0;j<3;j++)box(desk,[coral,navy,mint][j],1.22,1.16+j*.16,0,.8,.15,.7);
    cyl(desk,brass,-1.4,1.33,0,.15,.58);
    piece(desk,potShape,ivory,-1.4,1.8,0,.38,.54,.38,true).rotation.z=pi;
    block(-1.14,-2.58,3.6,1.5);label('My diary',-1.14,2.31,-2.58,'diary');
    windowPane(root,-1.17,3.21,-3.75,3.95,2.02);
    const scope=group(root,1.08,0,-.42,'stars');
    for(let i=0;i<3;i++){
      const base=group(scope);base.rotation.y=i*2*pi/3;
      cyl(base,brass,0,.83,.32,.056,1.77).rotation.x=-.39;
    }
    const barrel=group(scope,0,1.72,0);barrel.rotation.x=1;
    cyl(barrel,navy,0,0,0,.2,1.62);
    for(const i of [-1,0,1])cyl(barrel,brass,0,i*.78,0,.23,.1);
    cyl(barrel,0x8cedee,0,.84,0,.18,.04);
    block(1.08,-.42,1.22,1.22);label('Telescope',1.08,2.91,-.42,'stars');
    chair(root,-4.47,.62,coral).rotation.y=.88;block(-4.47,.62,1.81,1.68);
    for(const [id,name,c] of [['bedroom','Bedroom',forest],['balcony','Balcony',0x477870],['memories','Memory room',0xa56847],['tech','Computer lab',navy]])portal(id,name,c);
    spot(-2.54,1.6,-2.7,0xffad50,5,4);
  }
  function bedroom(){
    roomBase(0x46605c,0x608782,0xa14548);
    const bed=group(root,-2.68,0,-1.49,'rest');
    for(const a of [-1,1])for(const b of [-1,1]){
      box(bed,wood,1.49*a,.27,1.79*b,.19,.54,.19);
    }
    box(bed,wood,0,.44,0,3.34,.31,3.94);
    box(bed,oak,0,1.14,-1.92,3.54,1.82,.21);
    for(let j=-4;j<=4;j++)box(bed,wood,j*.37,1.41,-1.79,.19,1.16,.05);
    box(bed,brass,0,2.05,-1.9,3.63,.072,.24);
    box(bed,ivory,0,.76,0,3.27,.36,3.8);
    for(const s of [-1,1])orb(bed,0xffefdb,s*.78,1.12,-1.29,.72,.23,.49).rotation.x=.28;
    box(bed,0x29565b,0,.93,.58,3.34,.24,2.72);
    box(bed,0x79af9a,0,1.05,-.63,3.4,.18,.47);
    box(bed,coral,0,1.067,1.31,3.41,.084,.86);
    for(const s of [-1,1]){
      box(bed,coral,s*1.688,.78,1.31,.06,.64,.86);
      box(bed,brass,0,1.114,1.31+s*.31,3.39,.02,.06);
    }
    label('Rest',-2.68,1.74,-.2,'rest');block(-2.68,-1.49,3.4,3.94);
    const night=group(root,-.35,0,-2.85,'lights');
    table(night,0,0,1.04,1.04,.82);block(-.35,-2.85,1.04,1.04);
    cyl(night,brass,0,.91,0,.29,.16);cyl(night,brass,0,1.26,0,.061,.7);
    piece(night,potShape,ivory,0,1.72,0,.41,.55,.41,true).rotation.z=pi;
    spot(-.35,1.62,-2.8,0xffac55,5,4);
    const closet=group(root,3.14,0,-3.06,'characters');
    box(closet,wood,0,1.55,0,2.63,3.1,1.25);
    for(const s of [-1,1]){
      box(closet,oak,s*.63,1.56,.65,1.21,2.87,.075);
      box(closet,forest,s*.63,1.73,.7,.94,2.22,.04);
      orb(closet,brass,s*.22,1.38,.79,.096);
    }
    box(closet,oak,0,3.18,0,2.82,.2,1.36);
    label('Wardrobe',3.14,2.55,-2.22,'characters');block(3.14,-3.06,2.68,1.4);
    windowPane(root,-2.68,3.15,-3.75,3.36,1.76);
    chair(root,4.33,1.49,mint).rotation.y=-1.98;block(4.33,1.49,1.8,1.8);
  }
  function addFronts(){
    for(const {b,x,y,z,rotation} of features){
      const face=new T.PlaneGeometry(.473,.706);
      const mat=new T.MeshBasicMaterial({color:0xffffff});
      const cover=new T.Mesh(face,mat);
      cover.position.set(x,y,z);cover.rotation.y=rotation;cover.userData.action='book'+b.index;
      root.add(cover);
      const canvas=document.createElement('canvas');
      canvas.width=240;canvas.height=360;
      const ctx=canvas.getContext('2d');
      if(!ctx){cover.visible=false;continue;}
      const colors=paint(b).match(/#[0-9a-f]{6}/gi);
      ctx.fillStyle=colors[0];ctx.fillRect(0,0,240,360);
      ctx.lineWidth=4;ctx.strokeStyle=colors[2];ctx.strokeRect(12,12,216,336);
      ctx.fillStyle=colors[2];ctx.beginPath();ctx.arc(120,227,46,0,2*pi);ctx.fill();
      ctx.textAlign='center';ctx.fillStyle=colors[1];
      ctx.font='bold 26px Georgia';
      const words=b.title.split(' ');let line='',top=60;
      for(const word of words){
        if(line&&ctx.measureText(line+' '+word).width>190){ctx.fillText(line,120,top,188);line='';top+=32;}
        if(top>166)break;
        line+=(line?' ':'')+word;
      }
      if(line)ctx.fillText(line,120,top,188);
      ctx.font='bold 18px sans-serif';ctx.fillText(b.author,120,321,193);
      mat.map=new T.CanvasTexture(canvas);
      mat.map.colorSpace=T.SRGBColorSpace;
      // WebGL requires CORS-readable artwork. Retain the illustrated cover
      // if the remote publisher permits display only in an ordinary image.
      const urls=coverURLs(b);
      const useImage=src=>{
        if(!src||!cover.parent||cover.parent!==root)return;
        const image=new Image();
        image.crossOrigin='anonymous';image.referrerPolicy='no-referrer';
        image.onload=()=>{
          if(cover.parent!==root)return;
          ctx.drawImage(image,0,0,240,360);
          mat.map.needsUpdate=true;dirty=true;
        };
        image.src=src;
      };
      if(b.image)useImage(b.image);
      else if(urls.length)resolveArtwork(urls).then(useImage);
    }
  }
  function informationDesk(){
    const counter=group(root,-7.56,0,.26,'locator');counter.rotation.y=pi/2;
    box(counter,style.wood,0,.53,0,2.54,1.06,.87);
    box(counter,style.back,0,.57,.44,2.29,.74,.05);
    box(counter,style.trim,0,.96,.46,2.46,.05,.05);
    box(counter,style.trim,0,.18,.46,2.46,.05,.05);
    box(counter,style.wood,0,1.1,0,2.73,.13,1.02);
    plaque('INFORMATION',-7.06,.57,.26,pi/2,'locator',1.97);
    for(let i=0;i<3;i++)box(counter,[forest,navy,coral][i],.8,1.22+i*.105,0,.61,.1,.4);
    const lamp=group(counter,-.91,1.16,.06,'lights');
    cyl(lamp,brass,0,.04,0,.17,.08);cyl(lamp,brass,0,.35,0,.026,.66);
    orb(lamp,forest,0,.65,.065,.31,.14,.16);
    piece(lamp,ball,0xffea99,0,.606,.068,.26,.079,.12,true);
    cyl(counter,brass,0,1.19,.29,.148,.068);
    orb(counter,brass,0,1.24,.29,.128,.107,.128);
    cyl(counter,brass,0,1.36,.29,.027,.08);
    spot(-7.28,1.72,1.15,0xffc966,2.8,3);
    block(-7.88,.26,2.05,2.74);
    label('Find a book',-7.66,2.75,.26,'locator');
  }
  function rackDetail(g,rack,i,at,rotation){
    const ornate=rackModel==='arches',minimal=rackModel==='steel';
    if(ornate){
      for(const s of [-1,1]){
        cyl(g,style.wood,1.64*s,2.12,.487,.094,3.99);
        for(const y of [.21,.36,3.89,4.04])cyl(g,style.trim,1.64*s,y,.487,.131,.1);
      }
      for(let k=0;k<15;k++){
        const x=(k-7)*.21;
        box(g,style.wood,x,4.2+.21*(1-x*x/2.4),0,.216,.21,.94);
        box(g,style.trim,x,4.32+.21*(1-x*x/2.4),.465,.22,.056,.08).rotation.z=-x*.174;
      }
      orb(g,brass,0,4.48,.46,.115);
    }
    for(const s of [-1,1]){
      if(minimal)for(const side of [-1,1])box(g,0x273441,1.63*s,2.16,.46*side,.19,4.28,.12);
      const face=group(g,s*1.75,1.74,0,'rack'+i);
      face.rotation.y=s*pi/2;
      box(face,style.back,0,0,0,.86,1.11,.075);
      const [x,z]=at(s*1.795,0);
      plaque('A'+String(i+1).padStart(2,'0'),x,1.79,z,rotation+s*pi/2,'rack'+i,.81);
      for(const y of [-.37,.37])box(face,style.trim,0,y,.05,.62,.039,.04);
    }
    if(i<4)return;
    // Freestanding units have a second display facing the return aisle.
    const reverse=group(g,0,0,-.48);reverse.rotation.y=pi;
    for(const s of [-1,1])box(reverse,style.wood,s*1.6,2.08,.12,.16,4.11,.38);
    for(let j=0;j<5;j++)box(reverse,style.wood,0,.41+j*.86,.1,3.39,.11,.42);
    const [sx,sz]=at(0,-.83);
    plaque(rack.name,sx,4.06,sz,rotation+pi,'rack'+i,2.54);
    const books=rack.books.slice(0,20);
    for(let j=0;j<4;j++){
      const y=.834+[1,2,0,3][j]*.86;
      const row=books.slice(j*5,j*5+5);
      row.forEach((b,n)=>{
        const u=(n-(row.length-1)/2)*.59;
        const jacket=group(reverse,u,y,.137,'book'+b.index);
        box(jacket,style.back,0,0,0,.484,.716,.225);
        const [x,z]=at(-u,-.736);
        features.push({b,x,y,z,rotation:rotation+pi});
      });
      if(!row.length)for(let n=0;n<13;n++){
        const u=(n-6)*.22,h=.51+.19*random();
        box(reverse,[navy,forest,coral,style.back,oak][(n+j)%5],u,y-.36+h/2,.14,.201,h,.26);
        box(reverse,style.trim,u,y-.25,.277,.16,.028,.02);
      }
    }
  }
  function scriptureTable(){
    const x=-3.14,z=6.52;
    const stand=group(root,x,0,z,'bible');
    table(stand,0,0,2.12,1.24,1.02,style.wood);
    block(x,z,2.12,1.24);
    box(stand,style.rug,0,1.035,0,1.69,.032,1.19);
    const volume=group(stand,0,1.23,0);volume.rotation.x=.22;
    box(volume,0x492436,0,0,0,1.47,.115,.94);
    for(const side of [-1,1]){
      const leaf=group(volume,side*.338,.108,0);
      leaf.rotation.z=side*.093;
      box(leaf,0xffefd0,0,0,0,.67,.122,.87);
      for(let j=0;j<8;j++)box(leaf,0xb18e64,0,.066,j*.08-.28,j===7?.26:.49,.009,.016);
    }
    box(volume,0xa32931,0,.15,.11,.052,.02,1.18);
    box(stand,brass,0,.64,.46,.085,.51,.062);
    box(stand,brass,0,.71,.46,.34,.08,.062);
    label('Holy Bible',x,2.1,z,'bible');
  }
  function readingGallery(){
    gallery=group(root);
    const H=deckHeight,rail=style.trim;
    function deck(x,z,w,d){
      const floor=box(gallery,style.wood,x,H-.115,z,w,.23,d);
      floor.userData.grain=true;
      box(gallery,style.trim,x,H-.204,z,w+.015,.047,d+.015);
    }
    // Back bridge, two wings and a cutout in the east wing for the lift.
    deck(0,-6.61,17.94,2.78);
    deck(-7.34,1.37,3.26,13.18);
    deck(7.34,-3.04,3.26,4.36);
    deck(7.34,4.62,3.26,6.68);
    deck(6.035,liftZ,.65,2.14);
    deck(8.69,liftZ,.56,2.14);
    function balustrade(x,z,length,angle){
      const railGroup=group(gallery,x,H,z);railGroup.rotation.y=angle;
      box(railGroup,style.wood,0,.13,0,length,.18,.16);
      box(railGroup,rail,0,1.08,0,length,.1,.13);
      const count=Math.ceil(length/.255);
      for(let i=0;i<=count;i++){
        const u=length*(i/count-.5);
        cyl(railGroup,style.wood,u,.56,0,i%5?.026:.063,1.1);
        if(i%5===0)orb(railGroup,rail,u,1.18,0,.088);
      }
    }
    balustrade(0,-5.22,11.44,0);
    for(const s of [-1,1]){
      balustrade(s*5.71,1.37,13.18,pi/2);
      for(const z of [-4,0,4]){
        const frame=group(gallery,s*8.78,H,z);frame.rotation.y=-s*pi/2;
        windowPane(frame,0,2.22,0,2.39,2.89);
        for(let n=-2;n<=2;n++)box(frame,style.trim,n*.47,2.23,.19,.039,2.88,.038);
      }
      for(const x of [1.92,5.88])windowPane(gallery,x*s,H+2.24,-7.78,3.16,2.82);
      for(const z of [-5.2,-1.4,2.3,6.16]){
        const x=s*5.78;
        box(gallery,style.wood,x,7.22,z,.27,4.55,.27);
        box(gallery,rail,x,8.8,z,.5,.18,.51);
        // Curved ribs above the atrium, built from short tangent segments.
        for(let n=0;n<13;n++){
          const a=(n+.5)*pi/26;
          const beam=box(gallery,style.wood,s*5.78*Math.cos(a),7.34+1.74*Math.sin(a),z,
            Math.hypot(5.78*Math.sin(a),1.74*Math.cos(a))*pi/26+.042,.22,.24);
          beam.rotation.z=-s*Math.atan2(1.74*Math.cos(a),5.78*Math.sin(a));
        }
      }
    }
    for(const [x,z] of [[-7.92,-3],[-7.92,1.3],[-7.92,5.36],[7.92,4.73],[7.92,-3.52]]){
      const s=Math.sign(x);
      const seat=chair(gallery,x,z,style.rug,1.32);
      seat.position.y=H;seat.rotation.y=-s*pi/2;
      upperSeats.add(seat.userData.action);
      const desk=group(gallery,x,H,z+.99,'readingDesk');
      table(desk,0,0,1.21,.61,.82,style.wood);
      cyl(desk,rail,0,.87,0,.135,.055);
      cyl(desk,rail,0,1.13,0,.028,.55);
      orb(desk,forest,0,1.41,0,.299,.145,.161);
      piece(desk,ball,0xffe3a2,0,1.35,0,.245,.077,.131,true);
      for(let n=0;n<2;n++)box(desk,n?navy:coral,s*.36,.87+.09*n,0,.3,.076,.39);
    }
    for(let n=-3;n<=3;n++){
      box(gallery,style.rug,n*2,H+.02,-6.51,1.995,.034,1.58);
      for(const s of [-1,1])box(gallery,rail,n*2,H+.042,-6.51+s*.708,1.99,.009,.03);
    }
    const shaft=group(root,liftX,0,liftZ,'lift');
    for(const x of [-.96,.96])for(const z of [-.97,.97]){
      cyl(shaft,style.wood,x,4,z,.07,8.06);
      cyl(shaft,rail,x,4,z,.04,8.12);
    }
    for(const y of [0,H]){
      box(shaft,style.wood,.96,y+1.26,0,.12,2.58,1.92);
      box(shaft,rail,.887,y+1.28,0,.024,.6,.29);
      orb(shaft,0x377959,.84,y+1.28,0,.07);
    }
    platform=group(root,liftX,0,liftZ,'lift');
    platform.userData.mobile=true;
    box(platform,style.wood,0,-.046,0,2.06,.144,2.16);
    for(const s of [-1,1])box(platform,rail,s*.93,.045,0,.064,.024,2.08);
    box(platform,style.rug,0,.036,0,1.61,.02,1.72);
    label('Reading gallery',liftX,2.63,liftZ,'lift');
  }
  function goToLift(done){
    if(room!=='library'||ride)return;
    stand();walk(liftX,liftZ,'boardLift');
    afterLift=done;
  }
  function boardLift(){
    if(Math.hypot(person.position.x-liftX,person.position.z-liftZ)>.45){
      afterLift=null;toast('Walk closer to the lift and try again.');return;
    }
    person.position.x=liftX;person.position.z=liftZ;
    keys.clear();touchKeys.clear();goal=null;
    yaw=-pi/2;pitch=-.2;person.rotation.y=-pi/2;
    ride={from:upstairs?deckHeight:0,to:upstairs?0:deckHeight,t:0};
  }
  function moveLift(dt){
    ride.t=Math.min(1,ride.t+(reducedMotion?1:dt/2.1));
    const t=ride.t*ride.t*(3-2*ride.t);
    platform.position.y=ride.from+(ride.to-ride.from)*t;
    person.position.y=platform.position.y+.1;
    dirty=true;
    if(ride.t===1){
      upstairs=ride.to>0;ride=null;updateDeck();
      const done=afterLift;afterLift=null;
      updateFocus(true);
      done?.();
    }
  }
  function library(){
    roomBase(style.wall,style.wall,style.rug);
    const woodTone=style.wood;
    informationDesk();
    scriptureTable();
    readingGallery();
    rug(0,0,2.56,14.76,style.rug);
    for(const s of [-1,1]){
      const w=group(root,-8.81,0,s*3.62,'lights');w.rotation.y=pi/2;
      windowPane(w,0,3,0,3.63,3.04);
      for(const z of [-5.2,-1.4,2.3,6.16]){
        const x=s*5.78;block(x,z,.36,.36,0,deckHeight);
        box(root,woodTone,x,deckHeight/2,z,.36,deckHeight,.36);
        for(const y of [.2,deckHeight-.31])box(root,style.trim,x,y,z,.57,.3,.57);
      }
      lamp(root,s*7.99,-4.8);
      plant(group(root,s*7.88,0,2.54,'plant'+(s+1)),0,0,0,1.55);
    }
    for(let i=0;i<racks.length;i++){
      const side=i%2?1:-1,row=Math.floor((i-4)/2);
      let x=i<4?i*4-6:side*3.48,z=i<4?-7.15:-3.29+row*3.7,rotation=0;
      if(i>=4&&layout==='gallery'){x=side*5.1;rotation=-side*pi/2;}
      if(i>=4&&layout==='chevron')rotation=-side*.39;
      const rack=racks[i],g=group(root,x,0,z,'rack'+i);
      g.rotation.y=rotation;block(x,z,3.58,i<4?1.04:1.56,rotation,4.48);
      const at=(u,v)=>[x+u*Math.cos(rotation)+v*Math.sin(rotation),z-u*Math.sin(rotation)+v*Math.cos(rotation)];
      const [px,pz]=at(0,.54);
      plaque(rack.name,px,4.08,pz,rotation,'rack'+i,2.57);
      rackDetail(g,rack,i,at,rotation);
      for(let j=-1;j<=1;j++)box(g,style.trim,0,4.06+j*.17,0,3.52-j*.05,.074,1);
      box(g,style.back,0,2.07,-.36,3.19,4.06,.14);
      for(const side of [-1,1])box(g,woodTone,side*1.6,2.03,0,.17,4.09,.87);
      for(let j=0;j<5;j++){
        const y=.41+j*.86;
        box(g,woodTone,0,y,0,3.26,.112,.9);
        box(g,style.trim,0,y+.027,.462,3.26,.038,.023);
        if(rackModel==='steel'&&j>0)box(g,0xffe8bd,0,y-.06,.409,3.01,.036,.043,true);
      }
      box(g,woodTone,0,.21,0,3.43,.38,1.01);
      box(g,woodTone,0,4.1,0,3.46,.19,1.02);
      const displayed=rack.books.slice(0,52);
      const fronts=Math.min(12,displayed.length>20?5:displayed.length>12?8:displayed.length);
      const featured=displayed.slice(0,fronts);
      const vertical=displayed.slice(fronts);
      const rowsOfSpines=Math.ceil(vertical.length/13);
      const rowsOfFronts=Math.min(4-rowsOfSpines,Math.ceil(fronts/5));
      // At capacity every volume occupies a spine slot instead.
      if(!rowsOfFronts){vertical.unshift(...featured);featured.length=0;}
      for(const [n,b] of vertical.entries()){
        const j=Math.floor(n/13),slot=n%13,h=.53+random()*.19;
        const ink=parseInt(paint(b).split('#')[1].slice(0,6),16);
        const spine=group(g,-1.39+slot*.23,.474+j*.86,.04,'book'+b.index);
        box(spine,ink,0,h/2,0,.212,h,.65);
        const [sx,sz]=at(-1.39+slot*.23,.394);
        shelfSites.push({b,x:sx,y:.474+j*.86+h/2,z:sz,rotation,narrow:true});
        box(spine,brass,0,.12,.332,.19,.03,.02);
        box(spine,ivory,0,h-.12,.332,.13,.04,.02);
      }
      for(let j=0;j<rowsOfFronts;j++){
        const row=featured.slice(j*5,j*5+5);
        row.forEach((b,n)=>{
          const shelf=rowsOfFronts===1?Math.max(1,rowsOfSpines):rowsOfFronts===2?Math.max(2,rowsOfSpines+1)-j:3-j;
          const xx=(n-(row.length-1)/2)*.59,yy=.834+shelf*.86;
          const face=group(g,xx,yy,.276,'book'+b.index);
          box(face,parseInt(paint(b).split('#')[1].slice(0,6),16),0,0,0,.484,.716,.225);
          const [fx,fz]=at(xx,.396);features.push({b,x:fx,y:yy,z:fz,rotation});
        });
      }
      const firstFront=rowsOfFronts===1?Math.max(1,rowsOfSpines):rowsOfFronts===2?Math.max(2,rowsOfSpines+1)-1:4-rowsOfFronts;
      // Decorative leatherbound volumes open the complete genre shelf.
      for(let j=rowsOfSpines;j<4;j++){
        if(j>=firstFront&&j<firstFront+rowsOfFronts)continue;
        const y=.475+j*.86;
        for(let n=0;n<16;n++){
          const xx=-1.39+n*.185,h=.43+random()*.31;
          box(g,[0x733934,0x294444,0xb1723c,0x363047,0x82404c,0x977256][Math.floor(random()*6)],xx,y+h/2,.05,.175,h,.56);
          box(g,style.trim,xx,y+h-.11,.34,.146,.03,.014);
          if(n%2)box(g,ivory,xx,y+.11,.34,.106,.06,.016);
        }
      }
      const [lx,lz]=at(0,.85);
      label(rack.name,lx,4.56,lz,'rack'+i);
    }
    shelfSites.push(...features);
    const station=group(root,3.21,0,5.45);station.rotation.y=-.24;
    const pc=group(station,4.39,0,.71,'computer');
    pc.rotation.y=-1.94;
    table(pc,0,0,2.56,1.57,1.08,woodTone);monitor(pc,0,-.3,0x7fe3c1);
    label('Computer',7.3,2.93,6.86,'computer');block(7.3,6.86,2.72,2.15);
    const nook=group(root,-2.7,0,4.89);
    chair(root,-7,5.53,style.rug).rotation.y=2.21;block(-7,5.53,1.85,1.69);
    table(nook,-2.87,1.33,.86,.82,.63,woodTone);block(-5.57,6.22,.86,.82);
    // A brass gramophone next to the reading chair controls the house playlist.
    const phonograph=group(root,-7.99,0,3.94,'listen');
    table(phonograph,0,0,1.22,1.09,.92,style.wood);block(-7.99,3.94,1.22,1.09);
    box(phonograph,wood,0,1,0,1.17,.22,1.06);
    cyl(phonograph,black,.095,1.131,0,.39,.044);
    cyl(phonograph,coral,.095,1.161,0,.108,.028);
    cyl(phonograph,brass,-.38,1.54,-.28,.061,1);
    const horn=group(phonograph,-.37,1.91,-.28);horn.rotation.z=-1;horn.rotation.x=.48;
    for(let i=0;i<6;i++){
      const radius=.081+.012*i*i;
      piece(horn,potShape,i%2?brass:0xd5872d,0,.122*i,0,radius,.154,radius);
    }
    cyl(horn,brass,0,.687,0,.395,.044);cyl(horn,wood,0,.713,0,.337,.016);
    const cup=group(nook,-2.87,.885,1.3,'cup');
    cyl(cup,ivory,0,0,0,.21,.48);
    cyl(cup,wood,0,.24,0,.18,.016);
    const handle=new T.Mesh(new T.TorusGeometry(.145,.036,7,15),material(ivory));
    handle.position.x=.22;cup.add(handle);
    for(const z of [-5.2,-1.4,2.3,6.16]){
      const pendant=group(shell,0,0,z,'lights');
      cyl(pendant,brass,0,6.7,0,.034,4.62);
      cyl(pendant,wood,0,4.39,0,.57,.09);
      piece(pendant,ball,0xffda94,0,4.34,0,.44,.38,.44,true);
      spot(0,4.03,z,0xffca8e,8,6);
    }
  }
  function music(){
    roomBase(0x724458,0x533c59,0x973954);
    const piano=group(root,-2.37,0,-2.57,'piano');
    box(piano,black,0,1.04,0,4.64,2.04,.8);
    box(piano,wood,0,2.1,0,4.82,.15,.93);
    box(piano,brass,0,1.56,.42,4.46,.056,.06);
    for(let i=0;i<28;i++){
      box(piano,ivory,(i-13.5)*.154,1.13,.68,.147,.14,.68);
      if(![2,6].includes(i%7))box(piano,black,(i-13)*.154,1.24,.54,.082,.12,.39);
    }
    table(piano,0,1.42,2.2,.61,.69,black);
    block(-2.37,-2.3,4.64,1.42);block(-2.37,-1.15,2.2,.61);
    label('Play piano',-2.37,2.55,-2.4,'piano');
    block(2.72,-2.57,3.42,1.6);
    const deck=group(root,2.72,0,-2.57,'listen');
    table(deck,0,0,3.42,1.6,1.02);
    box(deck,black,0,1.19,0,1.72,.29,1.49);
    cyl(deck,0x555061,0,1.35,0,.67,.05);
    cyl(deck,coral,0,1.39,0,.207,.045);
    box(deck,brass,.51,1.45,.16,.07,.06,.96).rotation.y=.32;
    for(const s of [-1,1]){
      box(deck,dark,s*1.31,1.87,0,.72,1.67,.92);
      for(let j=0;j<2;j++)cyl(deck,black,s*1.31,1.54+j*.7,.48,.29-j*.07,.09).rotation.x=pi/2;
    }
    for(let i=0;i<6;i++){
      const disc=group(root,-4.38+i*1.69,3.58,-3.77,'record'+i);
      cyl(disc,black,0,0,0,.58,.08).rotation.x=pi/2;
      cyl(disc,[coral,mint,brass][i%3],0,0,.05,.19,.05).rotation.x=pi/2;
    }
    label('My music',2.69,2.91,-2.32,'listen');
    const easel=group(root,4.22,0,1.27,'sketch');
    easel.rotation.y=-.5;
    for(const s of [-1,1])box(easel,oak,s*.49,1.25,0,.14,2.69,.18).rotation.z=s*.26;
    box(easel,ivory,0,1.72,.14,1.92,1.46,.095);
    orb(easel,brass,.42,2,.214,.255,.255,.05);
    for(const s of [-1,1])box(easel,s===1?mint:forest,.32*s,1.44,.23,.67,.66,.08).rotation.z=pi/4;
    label('Sketch',4.22,3.03,1.27,'sketch');block(4.22,1.27,2,.64);
  }
  function tech(){
    roomBase(0x344a70,0x364466,0x33526b);
    block(-1.55,-2.61,6.15,1.76);
    const lab=group(root,-1.55,0,-2.61,'computer');
    table(lab,0,0,6.15,1.76,1.08,dark);
    for(const side of [-1,1])monitor(lab,side*1.03,-.22,side<0?0x50ebf2:0xc682ff);
    box(lab,black,2.57,1.96,-.03,.82,1.76,1.23);
    for(let i=0;i<3;i++){
      cyl(lab,navy,2.57,1.44+i*.51,.607,.228,.04).rotation.x=pi/2;
      piece(lab,drum,0x69e0ff,2.57,1.44+i*.51,.644,.158,.04,.158,true).rotation.x=pi/2;
    }
    for(let j=0;j<3;j++)box(lab,0x53d2ff,-1.24+j*.39,3.56+j*.28,-1.13,3.88,.066,.05,true);
    spot(-2.41,2.82,-2,0x33caff,8,4.5);
    label('Computer',-1.55,3.17,-2.5,'computer');
    const board=group(root,3.34,2.6,-3.79,'tasks');
    box(board,wood,0,0,0,3.06,2.35,.12);
    box(board,oak,0,0,.1,2.89,2.16,.1);
    for(let j=0;j<6;j++){
      const tile=box(board,[brass,0xfa98ac,mint][j%3],(j%3-1)*.76,j<3?.46:-.46,.19,.61,.65,.05);
      tile.rotation.z=random()*.36-.18;
    }
    label('Study board',3.38,4.18,-3.6,'tasks');
    const bot=group(root,4.19,0,.59,'robot');
    orb(bot,ivory,0,.77,0,.53,.74,.53);
    box(bot,ivory,0,1.62,0,1.24,.91,.86);
    box(bot,black,0,1.62,.45,1,.63,.09);
    for(const s of [-1,1]){
      box(bot,0x6bfff2,s*.22,1.64,.52,.1,.22,.06,true);
      orb(bot,navy,s*.6,.94,0,.19,.39,.18);
    }
    block(4.19,.59,1.54,1.12);
  }
  function family(){
    hearth();
    roomBase(0xb86e53,0xb8795b,0x29685e);
    const sofa=chair(root,0,-2.34,forest,5.93);sofa.userData.action='notes';
    block(0,-2.34,5.93,1.48);
    table(root,0,.15,3.84,1.44,.68);block(0,.15,3.84,1.44);
    plant(group(root,.82,.68,.09,'plant4'),0,0,0,.64);
    for(let i=0;i<4;i++){
      const x=-3.6+i*2.38;
      const frame=group(root,x,3.19,-3.72,'notes');
      box(frame,wood,0,0,0,1.52,1.68,.17);
      box(frame,ivory,0,0,.12,1.34,1.49,.06);
      const c=[0xbd633b,0x34716a,0xaf4d60,navy][i];
      orb(frame,c,0,-.44,.18,.47,.25,.09);
      orb(frame,0xbd704c,0,.08,.19,.37,.39,.088);
      orb(frame,black,0,.35,.21,.395,.212,.083);
      for(const s of [-1,1])orb(frame,black,s*.14,.095,.28,.042);
    }
    for(const s of [-1,1])chair(root,4.25*s,.65,0xc77632).rotation.y=-s*.84;
    for(const s of [-1,1])block(s*4.25,.65,1.81,1.63);
    label('Family journal',0,2.13,-2.33,'notes');
    const album=group(root,-.77,.79,.25,'album');
    box(album,coral,0,0,0,.93,.2,.66);
    box(album,brass,0,.105,0,.57,.02,.4);
    box(album,ivory,0,.12,0,.52,.02,.35);
    for(let i=0;i<3;i++){
      const index=avatar===i+1?0:i+1;
      const member=human(root,(i-1)*1.43,-2.1,...characters[index],true);
      member.g.userData.action='player'+index;
      member.g.userData.mobile=true;
      register(member.g.userData.action,member.g.position);
      movingParts.push(t=>{
        const visitor=person?.position;
        const close=visitor&&visitor.z> -1.7&&visitor.z<2.4;
        member.body.position.y=.013*Math.sin(2.17*t+i);
        member.head.rotation.y=close?clamp(Math.atan2(visitor.x-member.g.position.x,visitor.z+2.1),-.84,.84):.37*Math.sin(t*.67+i*2);
        member.head.rotation.x=.063*Math.sin(t*1.81+i);
        const wave=close&&i===1&&visitor.z>1;
        member.arms[1].rotation.x=wave?-2.28:-.78+.09*Math.sin(t*1.5+i);
        member.arms[1].rotation.z=wave?.63+.24*Math.cos(t*5):.11;
      });
    }
  }
  function human(parent,x,z,c=0xe77732,longHair=false,sitting=false){
    const g=group(parent,x,sitting?.27:.1,z);
    const skin=0xc67d50,hair=0x30232d;
    const body=group(g);
    const arms=[],legs=[];
    orb(body,c,0,.97,0,.34,.445,.23);
    cyl(body,skin,0,1.38,0,.11,.21);
    const head=group(body,0,1.65,0);
    if(longHair)orb(head,hair,0,-.05,-.16,.443,.546,.336);
    orb(head,skin,0,0,0,.382,.397,.352);
    orb(head,hair,0,.221,-.075,.419,.301,.38);
    for(let j=-2;j<=2;j++)orb(head,hair,j*.142,.29+.035*Math.cos(j),.14,.139,.133,.17);
    orb(head,skin,0,-.07,.344,.047,.05,.051);
    box(head,0x66372c,0,-.171,.321,.116,.024,.024);
    for(const s of [-1,1]){
      orb(head,skin,s*.372,0,0,.071,.094,.058);
      orb(head,black,s*.152,.009,.326,.034,.052,.024);
      if(!longHair)orb(head,hair,s*.365,.14,-.041,.066,.161,.19);
      const arm=group(body,s*.315,1.202,0);arms.push(arm);
      arm.rotation.z=s*.155;
      cyl(arm,c,0,-.144,0,.106,.324);
      cyl(arm,skin,0,-.405,0,.074,.24);
      orb(arm,skin,0,-.55,0,.092,.112,.088);
      const leg=group(body,s*.148,.687,0);legs.push(leg);
      const knee=group(leg,0,-.286,0);
      if(sitting){leg.rotation.x=-pi/2;knee.rotation.x=pi/2;arm.rotation.x=-.8;}
      cyl(leg,navy,0,-.151,0,.116,.31);
      cyl(knee,navy,0,-.125,0,.11,.266);
      orb(knee,ivory,0,-.257,.048,.124,.111,.202);
    }
    const pack=group(body);
    if(!sitting){
      box(head,black,0,.03,.36,.128,.021,.018);
      for(const s of [-1,1]){
        const rim=new T.Mesh(new T.TorusGeometry(.108,.013,6,16),material(black));
        rim.position.set(s*.155,.024,.35);head.add(rim);
      }
      box(pack,0x394765,0,.982,-.243,.49,.564,.224);
      box(pack,0x637091,0,.922,-.385,.395,.215,.072);
      for(const s of [-1,1])box(body,navy,s*.219,1.087,.165,.07,.433,.043);
    }
    g.scale.setScalar(sitting?.96:.88);
    return {g,body,arms,legs,head,pack};
  }
  let dogMood='',dogSince=0,houseState=[];
  let tray;
  function serve(meal){
    tray?.removeFromParent();tray=group(root,-.92,1.12,-4.54,'cook');
    for(const x of [-.85,.85])for(const z of [-.45,.45]){
      if(meal==='Cardamom tea'){
        cyl(tray,ivory,x,.09,z,.14,.23);cyl(tray,wood,x,.207,z,.121,.018);
      }else if(meal==='Toast')box(tray,oak,x,.02,z,.32,.11,.31);
      else for(let i=-1;i<=1;i++)orb(tray,i?coral:brass,x+i*.094,.047,z,.081);
    }
    dirty=true;
  }
  function household(){
    tray=null;if(preference('meal',''))serve(preference('meal',''));
    // Stations are in clear space next to the furniture, in ground-floor metres.
    const places={
      cook:[-7.83,-6.47,pi],dishes:[-4.76,-6.46,pi],water:[-8.85,.25,pi],
      tv:[-7.74,1.31,pi],listen:[-4,.52,-pi/2],read:[-3.19,-4.45,pi/2],
      plan:[-2.44,1.94,0],tea:[-5.35,-3.38,pi],grocery:[-.51,-6.57,pi]
    };
    const screen=group(root,-5.82,1.79,-1.28,'tv');
    box(screen,0x91d3da,0,0,0,2.92,1.67,.016,true);
    for(let j=-2;j<=2;j++)orb(screen,j%2?0x23555a:0x43765e,j*.512,-.53,.029,.433,.29,.023);
    const sun=piece(screen,ball,0xffdb74,0,0,.042,.201,.201,.027,true);
    const sea=box(screen,0x32698c,0,-.68,.072,2.9,.274,.026,true);
    const boat=group(screen,0,-.55,.101);
    box(boat,0xe27754,0,0,0,.38,.071,.026);
    box(boat,ivory,0,.178,0,.211,.27,.029).rotation.z=.19;
    const steam=Array.from({length:4},()=>orb(root,0xf5dab8,-7.91,1.8,-8,.05));
    movingParts.push(t=>{
      screen.visible=homeTV;
      sun.position.set(.88*Math.sin(t*.27),.31+.21*Math.cos(t*.27),.042);
      boat.position.x=1.12*Math.cos(t*.52);sea.position.y=-.68+.018*Math.sin(2*t);
      steam.forEach((o,i)=>{
        const u=(i*.25+t*.38)%1;o.position.set(-7.96+.12*Math.sin(t*2+i),1.86+u*.96,-8);
        o.scale.setScalar(.074*Math.sin(u*pi));
      });
    });
    const residents=[1,2,3].filter(i=>i!==avatar);
    houseState=[];
    for(const i of residents){
      const id='resident'+i,body=human(root,0,0,...characters[i]);
      body.pack.visible=false;body.g.userData.action=id;
      const p=body.g.position,target=register(id,p);
      const record=houseState[i]={activity:'',walking:false};
      const kettle=group(body.body,.29,1.1,.47);
      cyl(kettle,ivory,0,0,0,.137,.21);orb(kettle,brass,.12,0,0,.081);
      const book=group(body.body,0,1.08,.421);
      for(const s of [-1,1])box(book,forest,.146*s,0,0,.291,.374,.046).rotation.y=s*.44;
      const sponge=box(body.body,0xffdb70,.22,1.18,.5,.24,.08,.16);
      let path=null,last=0,station='',wander=false,settled=0;
      const stops=[[-3.38,-1.56],[-8.83,-2.16],[.25,-1.52]];
      movingParts.push(t=>{
        const next=activityFor(i),[x,z,turn]=places[next];
        const dt=Math.max(0,Math.min(.24,t-last));last=t;
        if(station!==next){
          if(!station||reducedMotion){
            p.set(x,.1,z);
            if(!reducedMotion&&i===residents[0]){p.set(-3.29,.1,.19);path=route(p,x,z);}
          }
          else{if(station==='tv'&&!wander&&!path)p.set(-7.74,.1,1.31);path=route(p,x,z);}
          station=next;record.activity=next;wander=false;settled=t;
        }else if(!path&&!reducedMotion&&t-settled>(wander?2:8+i*1.6)){
          if(station==='tv'&&!wander)p.set(-7.74,.1,1.31);
          wander=!wander;const [tx,tz]=wander?stops[i-1]:[x,z];
          path=route(p,tx,tz);settled=t;
        }
        const walking=!!path,watch=next==='tv'&&!walking&&!wander;
        if(path){
          const dx=path.x-p.x,dz=path.z-p.z,d=Math.hypot(dx,dz);
          if(d<.002){path=path.next;if(!path)settled=t;}
          else{
            const fraction=Math.min(1,dt*1.49/d);
            p.x+=dx*fraction;p.z+=dz*fraction;body.g.rotation.y=Math.atan2(dx,dz);
          }
        }else body.g.rotation.y=turn;
        if(watch)p.set(-7.28,.43,2.43);
        // Stand clear of the sofa before following the next route.
        body.head.rotation.y=watch&&!homeTV?.3*Math.sin(t):0;
        p.y=watch?.43:.1;
        const swing=walking?.58*Math.sin(t*9+i):0;
        const dancing=!walking&&!wander&&next==='listen';
        body.body.position.y=walking?Math.abs(swing)*.08:dancing?.04*Math.sin(t*4):.009*Math.sin(t*3);
        body.body.rotation.z=dancing?.11*Math.sin(3*t):0;
        body.head.rotation.x=walking||watch?0:.24+.067*Math.sin(t*1.84);
        for(let j=0;j<2;j++){
          const leg=body.legs[j];leg.rotation.x=watch?-pi/2:j?swing:-swing;
          leg.children[0].rotation.x=watch?pi/2:0;
          body.arms[j].rotation.x=walking?(j?-swing:swing):watch?-.58:next==='read'?-1.26:-1.42+.3*Math.sin(t*3+j);
        }
        kettle.visible=!walking&&['tea','water','cook'].includes(next);
        book.visible=!walking&&next==='read';
        sponge.visible=!walking&&next==='dishes';sponge.position.x=.27*Math.sin(t*3);
        record.walking=walking;target.point.copy(p);
      });
    }
  }
  function retriever(){
    dogMood='';
    const pet=group(root,-1.76,.11,6.27,'dog'),fur=0xd99340,honey=0xf4bf69;
    const action=register('dog',pet.position);
    orb(pet,fur,0,.51,0,.325,.344,.66);
    orb(pet,honey,0,.53,.32,.305,.368,.339);
    const head=group(pet,0,.9,.55);
    orb(head,honey,0,0,0,.344,.335,.348);
    orb(head,0xffdead,0,-.117,.295,.193,.142,.205);
    orb(head,black,0,-.052,.462,.091,.053,.066);
    orb(head,0xe87870,0,-.232,.383,.082,.118,.037);
    const feet=[];
    for(const s of [-1,1]){
      orb(head,0x9e582b,s*.334,-.091,-.03,.106,.253,.172).rotation.z=s*.18;
      orb(head,black,s*.161,.039,.294,.041,.055,.025);
      for(const k of [-1,1]){
        const leg=group(pet,.182*s,.437,.367*k);feet.push(leg);
        cyl(leg,fur,0,-.183,0,.091,.363);orb(leg,honey,0,-.366,.036,.123,.09,.164);
      }
    }
    cyl(pet,0x1d7967,0,.718,.431,.273,.102);
    orb(pet,brass,0,.656,.707,.071);
    const tail=group(pet,0,.61,-.52);
    orb(tail,honey,0,.113,-.26,.096,.094,.336).rotation.x=.53;
    const toy=orb(root,0xdb543d,0,.22,0,.122);toy.userData.action='dog';
    movingParts.push(t=>{
      const age=t-dogSince,fetching=dogMood==='fetch'&&age<6,pat=dogMood==='pet'&&age<5;
      const run=fetching?Math.max(0,Math.sin((age-.5)*pi/5)):0;
      pet.position.set(-1.81-run*2.39,.101+.029*Math.abs(Math.sin(8*t)),6.32+run*2.92);
      pet.rotation.y=fetching?(age<3?-.69:pi-.69):person?Math.atan2(person.position.x+1.81,person.position.z-6.32):.42;
      toy.visible=fetching;
      if(fetching){
        const f=Math.min(1,age/2.15);
        toy.position.set(-1.81-f*2.39,.24+1.45*Math.sin(pi*f),6.32+f*2.92);
        if(age>2.92)toy.position.copy(pet.localToWorld(new T.Vector3(0,.75,1.03)));
      }
      tail.rotation.y=(pat?.96:.56)*Math.sin(t*(pat?16:9));
      head.rotation.z=(pat?.44:.11)*Math.sin(t*2.4);
      feet.forEach((f,i)=>f.rotation.x=fetching?.66*Math.sin(12*t+(i===1||i===2?pi:0)):0);
      action.point.copy(pet.position);
    });
  }
  function companion(){
    const [x,z]=room==='music'?[1.51,-.37]:room==='memories'?[2.78,.26]:[-2.34,-2.77];
    const friend=human(root,x,z,0x429282,true);
    friend.pack.visible=false;friend.g.userData.action='friend';
    register('friend',friend.g.position);
    for(const s of [-1,1])box(friend.body,coral,s*.107,1.22,.22,.22,.18,.033).rotation.z=s*.34;
    movingParts.push(t=>{
      if(person)friend.g.rotation.y=Math.atan2(person.position.x-x,person.position.z-z);
      friend.arms[1].rotation.x=-1.88+.26*Math.cos(3*t);
      friend.arms[1].rotation.z=.65+.33*Math.sin(4*t);
      friend.head.rotation.z=.114*Math.sin(1.6*t);
      friend.body.position.y=.018*Math.sin(2.5*t);
    });
  }
  function animateHouse(){
    fixtureAnimation=null;
    if(room==='outside')movingWater();
    if(room==='family')movingFire();
    if(room==='hall')household();
    if(room==='music'||room==='library'){
      const disk=room==='music'?group(root,2.72,1.37,-2.57,'listen'):group(root,-7.895,1.155,3.94,'listen');
      box(disk,ivory,room==='music'?.41:.238,.009,0,.076,.009,.025);
      movingParts.push(t=>{if(nowPlaying&&!document.querySelector('#player').paused)disk.rotation.y=t*3.49;});
    }
    if(room==='outside')retriever();
    if(['balcony','memories','music'].includes(room)&&!preference('hideCompanion',false))companion();
    if(room==='bedroom'){
      const clock=group(root,.79,3.13,-3.71,'rest');
      for(const [c,r,z] of [[wood,.71,0],[brass,.635,.086],[ivory,.594,.13]]){
        cyl(clock,c,0,0,z,r,.11).rotation.x=pi/2;
      }
      for(let i=0;i<12;i++){
        const hour=group(clock);hour.rotation.z=pi*i/6;
        box(hour,wood,0,.5,.193,.032,i%3?.08:.15,.02);
      }
      const hands=[.286,.406,.469].map((length,i)=>{
        const hand=group(clock,0,0,.22+i*.022);
        box(hand,i===2?coral:dark,0,length*.4,0,i===2?.018:.048,length,.024);
        return hand;
      });
      orb(clock,brass,0,0,.28,.065);
      const pendulum=group(clock,0,-.65,0);
      box(pendulum,brass,0,-.5,0,.046,1,.055);
      orb(pendulum,brass,0,-1,0,.155,.155,.05);
      movingParts.push(t=>{
        const now=new Date(),sec=now.getSeconds(),min=now.getMinutes()+sec/60;
        hands[0].rotation.z=-(now.getHours()+min/60)*pi/6;
        hands[1].rotation.z=-min*pi/30;
        hands[2].rotation.z=-sec*pi/30;
        pendulum.rotation.z=.27*Math.sin(t*pi);
      });
    }
    if(fixtureAnimation)movingParts.push(fixtureAnimation);
    if(room==='library'){
      const helper=human(root,-8.36,.25,0x296964,true);
      helper.g.userData.action='locator';helper.g.rotation.y=pi/2;helper.pack.visible=false;
      const badge=box(helper.body,ivory,.14,1.11,.225,.16,.091,.025);
      badge.rotation.z=-.12;
      movingParts.push(t=>{
        const near=person&&Math.hypot(person.position.x+8.36,person.position.z-.25)<4.1;
        helper.head.rotation.y=near?clamp(Math.atan2(.25-person.position.z,person.position.x+8.36),-.92,.92):.17*Math.sin(t);
        helper.head.rotation.x=near?-.04:.23+.04*Math.sin(t*2);
        helper.arms[0].rotation.x=near?-1.8+.32*Math.sin(t*4):-.57;
        helper.arms[0].rotation.z=near?-.58:-.16;
        helper.body.position.y=.014*Math.sin(t*2.7);
      });
    }
    if(room==='outside'){
      for(let i=0;i<14;i++){
        const light=piece(root,ball,day==='night'?0xffdc66:ivory,0,0,0,.041,.05,.034,true);
        const x=(i%2?1:-1)*(1.4+random()*3.6),z=3+random()*6;
        movingParts.push(t=>light.position.set(x+.54*Math.sin(t+i),.99+.38*Math.cos(t*1.41+i),z+.72*Math.sin(t*.8+i)));
      }
      for(let i=0;i<7;i++){
        const puff=orb(root,0xdbcac4,2.85,9.18,-1.95,.2);
        movingParts.push(t=>{
          const f=(i/7+t*.17)%1;
          puff.position.set(2.85+f*1.66,9.22+f*2.41,-1.95+.18*Math.cos(t+f));
          puff.scale.setScalar(.34*Math.sin(f*pi));
        });
      }
    }
    if(['hall','family','loft','library'].includes(room)){
      cat=group(root,0,.13,0,'pet');
      const ginger=0xdf8946;
      orb(cat,ginger,0,.28,0,.19,.21,.34);
      const head=group(cat,0,.51,.23);
      orb(head,ginger,0,0,0,.225,.213,.201);
      for(const s of [-1,1]){
        piece(head,cone,ginger,s*.14,.19,0,.093,.21,.08);
        orb(head,black,s*.086,.03,.186,.025);
        orb(head,ivory,s*.041,-.06,.187,.055);
      }
      orb(head,0x854844,0,-.025,.24,.023);
      const tail=group(cat,0,.34,-.28);
      orb(tail,ginger,0,.21,-.105,.052,.3,.064).rotation.x=-.4;
      const feet=[];
      for(const x of [-.12,.12])for(const z of [-.19,.19])feet.push(orb(cat,ivory,x,.14,z,.064,.148,.068));
      const pet=register('pet',cat.position);
      movingParts.push(t=>{
        const v=t*.58;
        if(affection<=0){
          cat.position.x=room==='library'?.77*Math.sin(v):room==='hall'?1.65*Math.sin(v)-.41:1.87*Math.sin(v);
          cat.position.z=(room==='library'?2.48:2.29)+.32*Math.cos(v);
          cat.rotation.y=Math.atan2(Math.cos(v),-.21*Math.sin(v));
        }else if(person)cat.rotation.y=Math.atan2(person.position.x-cat.position.x,person.position.z-cat.position.z);
        pet.point.copy(cat.position);tail.rotation.z=.49*Math.sin(t*3);
        head.rotation.x=affection>0?-.35+.15*Math.sin(t*9):.09*Math.cos(t*2);
        feet.forEach((f,i)=>f.position.y=.14+(affection>0?0:.05*Math.sin(t*9)*(i===0||i===3?1:-1)));
      });
    }
    if(['music','tech','family','hall'].includes(room)){
      const fan=group(shell,room==='hall'?-1.48:0,4.16,room==='hall'?1.52:0,'fan');
      cyl(fan,brass,0,.34,0,.05,.7);cyl(fan,wood,0,0,0,.28,.24);
      for(let i=0;i<4;i++){
        const arm=group(fan);arm.rotation.y=i*pi/2;
        box(arm,oak,1,0,0,1.57,.047,.34);
      }
      register('fan',fan.position);movingParts.push(t=>{if(spinning)fan.rotation.y=t*2.4;});
    }
    for(const f of movingParts)f(0);
  }
  let spinning=true,lastMotion=0;
  function resetView(){
    yaw=room==='hall'?-.49:0;pitch=room==='outside'?.075:room==='balcony'?-.11:-.24;
    angle=room==='outside'?.24:.13;zoom=1;
  }
  function setView(next){
    if(mode==='overview'&&next!=='overview'&&!seated)person.rotation.y=pi-yaw;
    mode=next;zoom=1;
    pitch=room==='outside'?.075:-.24;
    place(true);
  }
  function place(cameraOnly=false){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height||!person)return;
    if(!cameraOnly&&!sharedRenderer)renderer.setSize(width,height,false);
    const outdoors=room==='outside',large=room==='library',aspect=width/height;
    const p=person.position,stair=onStair(p.x,p.z);
    cam=mode==='overview'?overview:eyes;
    shell.visible=cam===eyes;
    if(gallery)gallery.visible=cam===eyes||upstairs||!!ride;
    if(otherFloor)otherFloor.scene.visible=cam===eyes;
    if(stairPlan)stairPlan.visible=cam===overview;
    if(exitSign)exitSign.visible=cam===eyes;
    halo.visible=cam===overview&&!seated;
    if(cam===overview){
      person.visible=true;limbs.head.visible=true;
      scene.background=null;
      const target=room==='hall'?new T.Vector3(-2,1.76,-2.48):new T.Vector3(0,outdoors?3.56:upstairs?4.65:2.1,outdoors?2.9:0);
      if(zoom>1)target.lerp(new T.Vector3(p.x,p.y+1.32,p.z),1-1/Math.pow(zoom,1.8));
      cam.position.copy(target).add(new T.Vector3(23*Math.sin(angle),large?24:14,23*Math.cos(angle)));
      cam.lookAt(target);
      const v=room==='hall'?Math.max(15.75,19/aspect)/zoom:Math.max(outdoors?16.8:large?(upstairs?21.5:17.8):10.95,(outdoors?19:large?22:14.7)/aspect)/zoom;
      cam.left=-v*aspect/2;cam.right=v*aspect/2;cam.top=v/2;cam.bottom=-v/2;
    }else{
      scene.background=(outdoors||room==='balcony')&&skyBrush?.createLinearGradient?backdrop:sky;
      const forward=new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
      const first=mode==='first',over=mode==='shoulder';
      const sway=reducedMotion||!walking?0:Math.sin(phase)*.02;
      cam.aspect=aspect;
      cam.fov=clamp((first?73:over?57:65)+Math.max(0,1.3-aspect)*24-(zoom-1)*20,37,99);
      const y=p.y+(first?1.53:over?1.77:outdoors?2.68:1.61);
      cam.position.set(p.x,y,p.z);
      let distance=0;
      if(!first){
        // Sweep the camera boom from the player to avoid clipping through stacks and walls.
        const max=(over?1.92:outdoors?5.55:3.45)/zoom;
        for(let d=.08;d<max;d+=.08){
          const x=p.x-forward.x*d,z=p.z-forward.z*d,h=y-forward.y*d;
          if(h<.35||(!outdoors&&(x<actorBounds[0]||x>actorBounds[1]||z<actorBounds[2]||z>actorBounds[3]||(!stair&&h>ceiling-.42))))break;
          if(!outdoors&&room!=='loft'&&Math.abs(x-(room==='family'?-2.6:0))<1.3&&z>roomDepth-.99)break;
          if(outdoors&&Math.abs(x)<4.65&&z<2.48)break;
          if(room==='library'&&!upstairs&&!ride&&h>deckHeight-.38&&(Math.abs(x)>5.61||z< -5.1))break;
          if(room==='library'&&x>8.07&&Math.abs(z-liftZ)<1.25)break;
          if(!seated&&!stair&&!upstairs&&!ride&&walkObstacles.some(b=>h<b.height+.18&&inBlock(b,x,z,-.14)))break;
          if(stair&&(x<3.96||x>5.6||h<stairRise(z)+.4))break;
          distance=d;
        }
        cam.position.addScaledVector(forward,-distance);
        if(over&&distance>=.95){
          const right=new T.Vector3(Math.cos(yaw),0,Math.sin(yaw));
          for(let n=0;n<8;n++){
            const shifted=cam.position.clone().addScaledVector(right,.079);
            if(Math.abs(shifted.x)>roomWidth-.38||(!outdoors&&Math.abs(shifted.z)>roomDepth-.47)||
              (!upstairs&&walkObstacles.some(b=>inBlock(b,shifted.x,shifted.z,-.12))))break;
            cam.position.copy(shifted);
          }
        }
      }
      const close=first||distance<(over?1.24:1.72);
      if(close){
        cam.position.set(p.x,p.y+1.52+Math.abs(sway),p.z);
        if(!seated)person.rotation.y=pi-yaw;
      }
      person.visible=true;
      // Present a carried volume to the reader when the camera is at eye height.
      if(held?.hinge){
        held.item.rotation.y=close?pi:0;
        held.item.position.z=close?.86:.56;
        held.item.position.x=(close?-.25:.25)*held.spread;
        held.item.rotation.x=(close?1:-1)*(.27+.68*held.spread);
      }
      limbs.head.visible=!close;
      limbs.pack.visible=!close;
      cam.lookAt(cam.position.clone().add(forward));
    }
    if(cam===overview){
      limbs.pack.visible=true;
      if(held?.hinge){
        held.item.rotation.y=0;held.item.position.z=.56;
        held.item.rotation.x=-.27-.68*held.spread;held.item.position.x=.25*held.spread;
      }
    }
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    for(const l of labels){
      if(!l.el)continue;
      if(l.action==='lift'){
        l.point.y=platform.position.y+2.63;
        const name=upstairs?'Book stacks':'Reading gallery';
        if(l.el.textContent!==name)l.el.textContent=l.el.title=name;
      }
      const pt=l.point.clone().project(cam);
      l.el.hidden=!!ride||(upstairs&&l.action!=='lift')||Math.abs(pt.z)>1||Math.abs(pt.x)>1||Math.abs(pt.y)>1||
        (cam===eyes&&(l.action.startsWith('rack')||l.point.distanceTo(p)>11));
      l.el.style.left=(pt.x+1)*50+'%';
      l.el.style.top=(1-pt.y)*50+'%';
    }
    dirty=true;
  }
  // The other side is rendered only for the nearest unlocked doorway. Its near
  // plane coincides with the door opening, even when viewed from a side angle.
  function destination(action){
    if(action==='exit'){
      if(room==='hall')return {id:'outside',x:0,z:2.48,a:pi};
      const [id,x,z,angle]=routes[room];
      return {id,x:x+.84*Math.sin(angle),z:z+.84*Math.cos(angle),a:pi+angle};
    }
    const id=action==='enter'?'hall':action;
    return {id,x:id==='family'?-2.6:0,z:id==='library'?7:3,a:0};
  }
  function localDoor(entry){
    const local=entry.jamb.worldToLocal(person.position.clone());
    const a=entry.jamb.getWorldQuaternion(new T.Quaternion());
    const direction=new T.Vector3(Math.sin(yaw),0,-Math.cos(yaw)).applyQuaternion(a.invert());
    return {local,direction};
  }
  function openView(entry){
    disposePreview();
    const dest=destination(entry.action);
    const world=adjacent(dest.id);
    const target=new T.WebGLRenderTarget(384,640);
    const surface=new T.Mesh(new T.PlaneGeometry(1.88,3.09),new T.MeshBasicMaterial({map:target.texture}));
    surface.position.set(0,1.555,.025);entry.jamb.add(surface);
    preview={world,target,surface,dest};openDoor=entry;
  }
  function animateDoors(dt){
    let next=null;
    if(!upstairs&&!ride&&mode!=='overview'&&!seated&&!onStair(person.position.x,person.position.z)){
      for(const entry of doors.values()){
        if(entry.action==='library')continue;
        const {local,direction}=localDoor(entry);
        const facing=-direction.z;
        if(Math.abs(local.x)<1.06&&local.z>0&&local.z<2.55&&facing>.16){next=entry;break;}
      }
    }
    if(!openDoor&&next)openView(next);
    if(!openDoor)return;
    const d=openDoor,dir=next===d?1:-1;
    const before=d.amount;
    d.amount=clamp(d.amount+dir*(reducedMotion?1:dt*4.7),0,1);
    d.hinge.rotation.y=-1.59*d.amount*d.amount*(3-2*d.amount);
    if(before!==d.amount)dirty=true;
    if(d.amount===0)disposePreview();
  }
  function draw(){
    if(preview&&cam===eyes){
      const {world,target,surface,dest}=preview;
      const offset=surface.worldToLocal(cam.position.clone());
      if(offset.z>.04){
        doorCam.position.set(offset.x,1.555+offset.y,offset.z).applyAxisAngle(new T.Vector3(0,1,0),dest.a);
        doorCam.position.x+=dest.x;doorCam.position.z+=dest.z;
        doorCam.rotation.y=dest.a;
        doorCam.near=offset.z;doorCam.far=100;
        doorCam.projectionMatrix.makePerspective(-.94-offset.x,.94-offset.x,1.545-offset.y,-1.545-offset.y,offset.z,100);
        doorCam.projectionMatrixInverse.copy(doorCam.projectionMatrix).invert();
        doorCam.updateMatrixWorld();
        renderer.setRenderTarget(target);
        try{renderer.render(world.scene,doorCam);}finally{renderer.setRenderTarget(null);}
      }
    }
    renderer.render(scene,cam);dirty=false;
  }
  function disposePreview(){
    if(preview){
      const {surface,target,world}=preview;
      surface.removeFromParent();surface.geometry.dispose();surface.material.dispose();
      target.dispose();world.dispose();preview=null;
    }
    openDoor=null;
  }
  function disposeRoom(){
    disposePreview();
    if(otherFloor){otherFloor.scene.removeFromParent();otherFloor.dispose();otherFloor=null;}
    doors.clear();
    if(!root)return;
    root.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      if(o.geometry?.type==='TorusGeometry')o.geometry.dispose();
      if(o.geometry?.type==='PlaneGeometry'){o.material.map?.dispose();o.material.dispose();o.geometry.dispose();}
    });
    root.removeFromParent();root=null;
  }
  function adjacent(id){
    const child=createWorld(canvas,null,null,renderer);
    child.show(id,{...roomOptions,mode:'first',position:null,arrival:null,held:null,racks:[]});
    return child;
  }
  function show(id,opts){
    const crossing=through;
    through=null;
    const savedKeys=crossing?Array.from(keys):[],savedTouches=crossing?Array.from(touchKeys):[];
    drop();stand();targets.clear();seats.clear();touchKeys.clear();
    focus=selection='';avatar=opts.avatar||0;
    upstairs=id==='library'&&!!opts.position&&opts.position.y>deckHeight-.1;
    gallery=platform=ride=afterLift=null;upperSeats.clear();
    room=id;style=opts.style;racks=opts.racks;labels=[];seed=33;walkObstacles=[];
    disposeRoom();roomOptions=opts;
    features=[];shelfSites=[];guide=null;rackModel=opts.rackModel;signs=[];movingParts=[];cat=null;affection=0;
    roomWidth=id==='library'?9:6;roomDepth=id==='library'?8:4;ceiling=id==='library'?9.47:floorY;
    mode=opts.mode;layout=opts.layout;day=opts.day;facade=opts.facade;
    paintSky();
    root=group(scene);shell=group(root);goal=null;keys.clear();
    if(!opts.position)resetView();
    const outside=room==='outside';
    actorBounds=id==='hall'?[-9.48,5.5,-8.49,3.51]:id==='balcony'?[-5.43,5.43,-3.46,3.51]:outside?[-5.65,5.65,2.49,10.67]:[-roomWidth+.49,roomWidth-.49,-roomDepth+.49,roomDepth-.49];
    ({outside:garden,hall,loft,bedroom,balcony,memories,library,music,tech,family})[room]();
    if(platform)platform.position.y=upstairs?deckHeight:0;
    batch();addFronts();addSigns();
    if(sharedRenderer){
      shell.visible=true;
      scene.background=outside&&skyBrush?.createLinearGradient?backdrop:sky;
      scene.updateMatrixWorld(true);
      setLights(lightsOn);
      return;
    }
    if(id==='hall'||id==='loft'){
      otherFloor=adjacent(id==='hall'?'loft':'hall');
      otherFloor.scene.traverse(o=>{if(o.isDirectionalLight||o.isHemisphereLight)o.visible=false;});
      otherFloor.scene.position.y=id==='hall'?floorY:-floorY;
      scene.add(otherFloor.scene);
    }
    animateHouse();
    if(id==='memories')displayPhotos();
    stairPlan=null;
    if(id==='loft'){
      stairPlan=group(root,stairX,0,0,'descend');
      for(let j=0;j<12;j++)box(stairPlan,j%2?0x754430:0x673928,0,-.06,2.27-j*.41,2.14,.1,.4);
    }
    for(const l of labels)register(l.action,l.point).point=l.point;
    if(outside)targets.get('enter').point.set(0,1.6,2.48);
    if(id==='hall')targets.get('climb').point.set(stairX,1,topZ-.72);
    if(id==='loft')targets.get('descend').point.set(stairX,1,-3.24);
    halo=new T.Mesh(new T.TorusGeometry(.46,.025,6,32),material(0xffd27f,true));
    halo.rotation.x=pi/2;root.add(halo);
    setLights(lightsOn);
    const spawnZ={outside:7.6,hall:1.28,memories:.23,balcony:-.19,bedroom:1.73,library:4.11,loft:.76,tech:.4,music:.7,family:2.1};
    limbs=human(root,0,spawnZ[id],...characters[avatar]);
    person=limbs.g;
    person.rotation.y=mode==='overview'?angle:pi-yaw;
    if(opts.arrival==='up'){
      person.position.set(stairX,.1,-3.1);yaw=-pi/2;person.rotation.y=-pi/2;
    }
    if(opts.arrival==='down'){person.position.set(stairX,floorY+.1,-2.57);yaw=pi;pitch=-.62;walk(stairX,2.97);}
    if(crossing&&crossing.id===id&&mode!=='overview'){
      const {x,z,a}=crossing;
      const dx=Math.sin(a),dz=Math.cos(a);
      if(!blocked(x-dx*.37,z-dz*.37))person.position.set(x-dx*.37,.1,z-dz*.37);
      yaw=crossing.yaw;pitch=crossing.pitch;
      person.rotation.y=pi-yaw;
      for(const k of savedKeys)keys.add(k);
      for(const [pointer,k] of savedTouches)touchKeys.set(pointer,k);
      if(!keys.size&&!touchKeys.size)walk(x-dx*1.36,z-dz*1.36);
    }
    if(opts.position&&!blocked(opts.position.x,opts.position.z))person.position.copy(opts.position);
    if(opts.held)take(opts.held);
    updateDeck();
    updateFocus(true);
    place();
    return labels;
  }
  function pointAt(e){
    const rect=canvas.getBoundingClientRect();
    mouse.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(mouse,cam);
    const pickable=otherFloor?.scene.visible?[root,otherFloor.scene]:root.children;
    return ray.intersectObjects(pickable,true).find(h=>{
      if(h.object===halo)return false;
      for(let o=h.object;o;o=o.parent)if(o===otherFloor?.scene){
        if(!otherFloor.scene.visible)return false;
        h.stairs=room==='loft'?'descend':'climb';return true;
      }
      for(let o=h.object;o;o=o.parent)if(!o.visible||o===person&&cam===eyes&&!actionAt(h))return false;
      return true;
    });
  }
  const clamp=T.MathUtils.clamp;
  // Breadth-first routing on the walkable floor. Furniture targets resolve
  // to their closest reachable edge, so the boy never has to walk through a desk.
  let followPath=false;
  function walk(x,z,action){
    stand();clearGuide();selection='';
    followPath=!reducedMotion;
    if(action==='exit')z=roomDepth-1.16;
    if(action==='pet'){
      affection=3;
      const dx=person.position.x-x,dz=person.position.z-z;
      const distance=Math.hypot(dx,dz);
      if(distance>.01){x+=.8*dx/distance;z+=.8*dz/distance;}
    }
    goal=route(person.position,x,z,action);
  }
  function route(origin,x,z,action){
    const [xl,xh,zl,zh]=actorBounds;
    const tx=clamp(x,xl,xh),tz=clamp(z,zl,zh);
    const p=origin,cell=.21;
    const first={x:p.x,z:p.z,i:0,j:0};
    const queue=[first],seen=new Set(['0,0']);
    let best=first,dist=Infinity;
    for(let n=0;n<queue.length;n++){
      const a=queue[n];
      const d=Math.hypot(a.x-tx,a.z-tz);
      if(d<dist){dist=d;best=a;}
      if(d<cell*.72)break;
      for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){
        const i=a.i+u,j=a.j+v,key=i+','+j;
        if(seen.has(key))continue;
        const nx=p.x+i*cell,nz=p.z+j*cell;
        if(nx<xl||nx>xh||nz<zl||nz>zh||blocked(nx,nz)||blocked(nx,a.z)||blocked(a.x,nz))continue;
        seen.add(key);
        queue.push({x:nx,z:nz,i,j,from:a});
      }
    }
    let goal={x:best.x,z:best.z,action};
    // Merge collinear cells so direction changes happen only at corners.
    for(let a=best;a.from?.from;a=a.from){
      const b=a.from,c=b.from;
      if(a.i-b.i!==b.i-c.i||a.j-b.j!==b.j-c.j)goal={x:b.x,z:b.z,next:goal};
    }
    return goal;
  }
  function closestPoint(t){
    if(!t.action.startsWith('book')&&t.action!=='readingDesk')return t.point;
    // The same title can appear on multiple genre racks.
    const p=person.position;
    let best=t.point,dist=Infinity;
    for(const piece of t.pieces){
      const v=piece.matrix.elements;
      const delta=Math.hypot(v[12]-p.x,v[14]-p.z);
      if(delta<dist){best={x:v[12],z:v[14]};dist=delta;}
    }
    return best;
  }
  function clearGuide(){
    if(!guide)return;
    guide.marker.removeFromParent();
    guide=null;selection='';dirty=true;
  }
  function locate(book){
    if(upstairs){goToLift(()=>locate(book));return true;}
    clearGuide();
    const p=person.position;
    const candidates=[];
    for(const site of shelfSites){
      if(site.b!==book)continue;
      const dx=Math.sin(site.rotation),dz=Math.cos(site.rotation);
      for(const distance of [1.5,1.2,.95,.72]){
        const x=site.x+dx*distance,z=site.z+dz*distance;
        if(Math.abs(x)>roomWidth-.64||Math.abs(z)>roomDepth-.64||blocked(x,z))continue;
        candidates.push({x,z,site,cost:Math.hypot(x-p.x,z-p.z)+2*(1.5-distance)});
        break;
      }
    }
    candidates.sort((a,b)=>a.cost-b.cost);
    const match=candidates[0];if(!match)return false;
    const {site,x,z}=match;
    if(held)drop();
    const action='book'+book.index;
    const marker=group(root,site.x,site.y,site.z,action);
    marker.rotation.y=site.rotation;
    const width=site.narrow?.254:.565;
    for(const sign of [-1,1]){
      box(marker,0xffcf55,sign*width/2,0,.028,.031,.798,.024,true);
      box(marker,0xffcf55,0,sign*.385,.028,width,.033,.024,true);
    }
    const pointer=piece(marker,cone,0xffdf80,0,.6,.245,.134,.25,.134,true);
    pointer.rotation.z=pi;
    walk(x,z,'atBook');
    guide={site,marker,action,pointer};updateFocus(true);
    return true;
  }
  function faceBook(){
    if(!guide)return;
    const {site,action}=guide,p=person.position;
    const dx=site.x-p.x,dz=site.z-p.z;
    yaw=Math.atan2(dx,-dz);
    pitch=Math.atan2(site.y-1.64,Math.hypot(dx,dz));
    if(mode==='third'||mode==='shoulder')pitch*=.5;
    person.rotation.y=pi-yaw;selection=action;
    updateFocus(true);
  }
  function approach(action){
    if(ride)return;
    if(action==='lift')return goToLift();
    if(action==='kitchen')action='cook';
    if(action==='readingDesk'&&seated)return activate(action);
    if(room==='library'&&upstairs!==(upperSeats.has(action)||action==='readingDesk'))return goToLift(()=>approach(action));
    if(guide?.action===action&&selection===action){activate(action);return;}
    const l=targets.get(action);
    if(l){const p=closestPoint(l);walk(p.x,p.z,action);}
    else activate(action);
  }
  function blocked(x,z){
    if(upstairs){
      if(Math.abs(x)<6.12&&z> -5.66)return true;
      if(x>8.17&&Math.abs(z-liftZ)<1.28)return true;
      for(const id of upperSeats){
        const pos=seats.get(id).position;
        if(Math.abs(x-pos.x)<1&&z>pos.z-1.02&&z<pos.z+1.57)return true;
      }
      return false;
    }
    if(room==='hall'&&x>3.37&&z< -3.51)return true;
    if(room!=='outside'&&room!=='loft'&&z>roomDepth-.82&&Math.abs(x-(room==='family'?-2.6:0))<1.21)return true;
    return walkObstacles.some(b=>inBlock(b,x,z));
  }
  function setLights(on){
    lightsOn=on;
    const night=day==='night',dusk=day==='dusk';
    hemi.color.setHex(night?0x97b4ff:dusk?0xffdac4:0xfff7ec);
    hemi.intensity=(on?1.86:.95)*(night?.55:1);
    sun.color.setHex(night?0xacc8ff:dusk?0xffba7a:0xffebcb);
    sun.intensity=(on?2.15:.85)*(night?.38:1);
    sun.position.set(dusk?7:-5,dusk?6:11,9);
    root.traverse(o=>{if(o.isPointLight)o.visible=on;});
    const dim=new T.Color(0x585475);
    for(const {m,i,color,glow} of targets.get('lights')?.pieces||[]){
      if(glow){m.setColorAt(i,on?color:dim);m.instanceColor.needsUpdate=true;}
    }
    dirty=true;
  }
  function sit(id){
    stand();
    const seat=seats.get(id);if(!seat)return;
    seated=person.position.clone();
    person.position.copy(seat.position);person.position.y=seat.position.y+.32;
    person.rotation.y=seat.rotation.y;yaw=pi-seat.rotation.y;
    for(const leg of limbs.legs){leg.rotation.x=-pi/2;leg.children[0].rotation.x=pi/2;}
    dirty=true;updateFocus(true);
  }
  function stand(){
    if(!seated)return;
    person.position.copy(seated);seated=null;
    for(const leg of limbs.legs){leg.rotation.x=0;leg.children[0].rotation.x=0;}
    dirty=true;
  }
  // Preserve the exact instance transforms, including every copy on multi-genre racks.
  function drop(){
    if(!held)return;
    for(const {m,i,matrix} of held.target.pieces){m.setMatrixAt(i,matrix);m.instanceMatrix.needsUpdate=true;}
    for(const face of held.faces)face.visible=true;
    held.item.removeFromParent();held=null;sip=watering=0;
    for(const arm of limbs.arms)arm.rotation.x=0;
    dirty=true;
  }
  function take(id){
    clearGuide();const target=targets.get(id);
    if(!target?.pieces.length)return false;
    drop();
    const item=group(limbs.body,0,.98,.56,id);
    const faces=root.children.filter(o=>o.visible&&o.userData.action===id&&o.material?.map);
    held={item,target,faces,origin:closestPoint(target)};
    const hidden=new T.Matrix4().makeScale(0,0,0);
    for(const {m,i} of target.pieces){m.setMatrixAt(i,hidden);m.instanceMatrix.needsUpdate=true;}
    if(id.startsWith('book')){
      const c=target.pieces[0].color.getHex();
      box(item,ivory,0,0,0,.47,.65,.135);
      box(item,c,0,0,-.085,.51,.71,.038);
      box(item,c,-.242,0,0,.048,.71,.2);
      const hinge=group(item,-.255,0,.085);
      held.hinge=hinge;held.spread=0;
      box(hinge,c,.255,0,0,.51,.71,.038);
      box(hinge,ivory,.255,0,-.021,.46,.65,.006);
      for(let row=0;row<6;row++){
        const y=.2-row*.071;
        box(item,wood,0,y,.069,.34,.014,.003);
        box(hinge,wood,.255,y,-.026,.34,.014,.003);
      }
      if(faces.length){
        const face=faces[0].clone();face.position.set(.255,0,.023);hinge.add(face);
        for(const f of faces)f.visible=false;
      }else box(hinge,brass,.255,.12,.024,.34,.17,.015);
      item.rotation.x=-.27;
    }else{
      const copy=group(item);
      for(const {m,matrix,color,glow} of target.pieces){
        const piece=new T.Mesh(m.geometry,material(color.getHex(),glow));
        matrix.decompose(piece.position,piece.quaternion,piece.scale);copy.add(piece);
      }
      // Center in model coordinates before attaching to the moving body.
      item.removeFromParent();
      const bounds=new T.Box3().setFromObject(copy);
      copy.position.sub(bounds.getCenter(new T.Vector3()));
      const size=bounds.getSize(new T.Vector3());
      item.scale.setScalar(Math.min(1,.82/Math.max(size.x,size.y,size.z)));
      limbs.body.add(item);
    }
    for(const arm of limbs.arms)arm.rotation.x=-1.18;
    person.rotation.y=mode==='overview'?angle:pi-yaw;dirty=true;
    return true;
  }
  function nearby(){
    const [xl,xh,zl,zh]=actorBounds,p=person.position;
    return Array.from(targets.values(),t=>{
      const action=t.action,point=closestPoint(t);
      const distance=Math.hypot(clamp(point.x,xl,xh)-p.x,clamp(point.z,zl,zh)-p.z);
      return {action,distance};
    }).filter(t=>t.action==='lift'||upstairs===(upperSeats.has(t.action)||t.action==='readingDesk'))
      .filter(t=>t.distance<2.15&&t.action!==held?.target.action).sort((a,b)=>a.distance-b.distance);
  }
  function updateFocus(force=false){
    if(!force&&!dirty)return;
    if(force||ride||zoom>1||mode!=='overview')place(true);
    halo.visible=mode==='overview'&&!seated;halo.position.set(person.position.x,person.position.y+.035,person.position.z);
    const next=seated?'stand':selection||nearby()[0]?.action||'';
    if(force||next!==focus){focus=next;onFocus(focus);}
  }
  function cycle(){
    if(seated)return;
    const choices=nearby();
    selection=choices[(choices.findIndex(t=>t.action===focus)+1)%choices.length]?.action||'';
    updateFocus(true);
  }
  function drive(pointer,key){
    if(ride)return;
    if(key){stand();clearGuide();goal=null;selection='';touchKeys.set(pointer,key);}
    else touchKeys.delete(pointer);
  }
  function passDoor(action){
    if(mode!=='overview'&&doors.has(action)&&action!=='library'){
      const target=destination(action),dir=localDoor(doors.get(action)).direction;
      through={...target,yaw:Math.atan2(dir.x,-dir.z)-target.a,pitch};
    }
    activate(action);
    through=null;
  }
  function actionAt(hit){
    if(!hit)return;
    if(hit.stairs)return hit.stairs;
    let o=hit.object;
    if(o.isInstancedMesh)return o.userData.actions[hit.instanceId];
    while(o&&o!==root){if(o.userData.action)return o.userData.action;o=o.parent;}
  }
  const pointers=new Map();
  function pinchDistance(){
    const [a,b]=pointers.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  }
  let start,touchMoved;
  if(sharedRenderer)return {scene,show,dispose(){
    disposeRoom();sun.shadow.dispose();backdrop.dispose();grain.map?.dispose();grain.dispose();
    for(const geometry of [cube,ball,drum,cone,potShape,leafShape])geometry.dispose();
    for(const m of mats.values())m.dispose();
  }};
  document.addEventListener('mousemove',e=>{
    if(document.pointerLockElement!==canvas)return;
    followPath=false;
    yaw+=e.movementX*.0028;
    pitch=clamp(pitch-e.movementY*.0028,-1.19,1.15);
    dirty=true;
  });
  canvas.onpointerdown=e=>{
    if(document.pointerLockElement===canvas){
      const rect=canvas.getBoundingClientRect();
      useRay({clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2});return;
    }
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1){start={x:e.clientX,y:e.clientY,a:angle,yaw,pitch};touchMoved=false;}
    else {touchMoved=true;start={zoom,span:pinchDistance()};}
  };
  canvas.onpointermove=e=>{
    if(document.pointerLockElement===canvas)return;
    if(!start){
      if(e.pointerType==='mouse'){
        const id=actionAt(pointAt(e));
        canvas.style.cursor=id?'pointer':'grab';
        canvas.title=id?actionName(id):'';
      }
      return;
    }
    if(!pointers.has(e.pointerId)||!canvas.hasPointerCapture(e.pointerId))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(start.span!==undefined){
      if(pointers.size===2&&start.span>0){
        zoom=clamp(start.zoom*pinchDistance()/start.span,.78,2.75);place(true);
      }
      return;
    }
    const dx=e.clientX-start.x;
    if(Math.hypot(dx,e.clientY-start.y)>6)touchMoved=true;
    if(touchMoved){
      followPath=false;
      if(mode==='overview')angle=clamp(start.a-dx*.006,-.68,.68);
      else {
        yaw=start.yaw+dx*.005;
        pitch=clamp(start.pitch-(e.clientY-start.y)*.0045,-1.19,1.15);
      }
      place(true);
    }
  };
  canvas.onpointerup=e=>{
    if(!pointers.delete(e.pointerId)||pointers.size||!start)return;
    start=null;
    if(!touchMoved&&root)useRay(e);
  };
  function useRay(e){
    const hit=pointAt(e);
    if(!hit)return;
    const action=actionAt(hit);
    if(action&&action===held?.target.action){activate('use');return;}
    if(ride)return;
    if(room==='library'&&action&&action!=='lift'&&upstairs!==(upperSeats.has(action)||action==='readingDesk')){
      goToLift(()=>approach(action));return;
    }
    if((seated&&action==='readingDesk')||action==='lift'||action==='climb'||action==='descend'||doors.has(action))approach(action);
    else if(action)walk(hit.point.x,hit.point.z,action);
    else walk(hit.point.x,hit.point.z);
  };
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(pointers.delete(e.pointerId)){touchMoved=true;if(!pointers.size)start=null;}
  };
  function lens(turn,mag,reset=false){
    if(turn||reset)followPath=false;
    if(reset)resetView();
    else if(mode==='overview')angle=clamp(angle+turn,-.68,.68);
    else yaw+=turn;
    zoom=reset?1:clamp(zoom+mag,.78,2.75);
    place(true);
  }
  canvas.onwheel=e=>{e.preventDefault();lens(0,-Math.sign(e.deltaY)*.11);};
  window.addEventListener('keydown',e=>{
    if(ride||!canvas.clientWidth||document.querySelector('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.target?.matches?.('input,textarea,select,[contenteditable]'))return;
    const command={KeyH:'immersive',Digit4:'shoulder',Digit1:'first',Digit2:'third',Digit3:'overview',KeyV:'camera',KeyE:'interact',KeyQ:'return',KeyF:'cycle',KeyR:'use',KeyC:'characters'}[e.code];
    if(command){e.preventDefault();if(!e.repeat)activate(command);return;}
    if(['KeyJ','KeyL','KeyI','KeyK'].includes(e.code)){e.preventDefault();keys.add(e.code);return;}
    if(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){
      e.preventDefault();stand();clearGuide();selection='';goal=null;keys.add(e.code);
    }
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{keys.clear();touchKeys.clear();pointers.clear();start=null;goal=null;});
  const pressed=(a,b)=>keys.has(a)||keys.has(b)||[...touchKeys.values()].includes(b)?1:0;
  let last=0,phase=0,walking=false;
  function loop(ms){
    requestAnimationFrame(loop);
    const dt=Math.min(.06,(ms-last)/1000);last=ms;
    if(document.pointerLockElement===canvas&&(!canvas.clientWidth||document.querySelector('dialog[open]')))document.exitPointerLock();
    if(!person||!canvas.clientWidth){keys.clear();touchKeys.clear();goal=null;return;}
    if(held?.reading&&held.spread<1){
      held.spread=Math.min(1,held.spread+dt*1.8);
      const t=.5-.5*Math.cos(held.spread*pi);
      held.hinge.rotation.y=-2.8*t;
      place(true);
      dirty=true;
    }
    if(document.querySelector('dialog[open]')){
      keys.clear();touchKeys.clear();goal=null;
      if(dirty)draw();
      return;
    }
    if(ride){
      moveLift(dt);updateFocus();draw();return;
    }
    let dx=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft'),dz=pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp');
    const p=person.position;
    if(movingParts.length&&ms-lastMotion>(reducedMotion?1000:renderer.software?150:42)){
      lastMotion=ms;
      for(const f of movingParts)f(reducedMotion?0:ms*.001);
      if(guide)guide.pointer.position.y=.6+.056*Math.sin(ms*.005);
      dirty=true;
    }
    affection=Math.max(0,affection-dt);
    if(mode!=='overview'){
      const turn=Number(keys.has('KeyL'))-Number(keys.has('KeyJ'));
      const tilt=Number(keys.has('KeyI'))-Number(keys.has('KeyK'));
      if(turn||tilt){followPath=false;yaw+=turn*dt*1.95;pitch=clamp(pitch+tilt*dt*1.42,-1.19,1.15);dirty=true;}
      const c=Math.cos(yaw),s=Math.sin(yaw);
      [dx,dz]=[c*dx-s*dz,s*dx+c*dz];
    }
    if(goal){dx=goal.x-p.x;dz=goal.z-p.z;}
    const len=Math.hypot(dx,dz),step=Math.min(len,dt*(goal?6:3.8));
    // Reach each routed corner exactly before turning past a rail or rack.
    const moving=len>(goal?.next ? 1e-6 : .055);
    if(moving){
      const [xl,xh,zl,zh]=actorBounds;
      const x=clamp(p.x+dx/len*step,xl,xh),z=clamp(p.z+dz/len*step,zl,zh);
      const oldX=p.x,oldZ=p.z;
      if(goal&&followPath&&mode!=='overview'&&len>.45){
        const desired=Math.atan2(dx,-dz);
        const difference=Math.atan2(Math.sin(desired-yaw),Math.cos(desired-yaw));
        yaw+=difference*(1-Math.exp(-dt*7));
      }
      if(!blocked(x,p.z))p.x=x;
      if(!blocked(p.x,z))p.z=z;
      person.rotation.y=Math.atan2(dx,dz);
      if(room==='hall'){
        p.y=.1+(onStair(p.x,p.z)?stairRise(p.z):0);
        if(onStair(p.x,p.z)&&goal&&dz<0&&followPath&&!start){
          pitch+=(.45-pitch)*(1-Math.exp(-dt*6));
        }
      }
      if(dz<0&&onStair(p.x,p.z)&&p.z<=-2.88){
        activate('climb');return;
      }
      // Crossing the threshold with the movement keys also uses the door.
      if(!goal&&!upstairs&&mode!=='overview'){
        if(room==='loft'&&p.x>3.9&&p.z>=-2.85&&dz>0){activate('descend');return;}
        for(const entry of doors.values()){
          const local=entry.jamb.worldToLocal(p.clone());
          if(Math.abs(local.x)>.92||local.z<0||(room==='outside'?p.z>2.54:local.z>.94))continue;
          const velocity=new T.Vector3(dx,0,dz).applyQuaternion(entry.jamb.getWorldQuaternion(new T.Quaternion()).invert());
          if(velocity.z<-.12){passDoor(entry.action);return;}
        }
      }
      if(goal&&Math.hypot(p.x-oldX,p.z-oldZ)<.0001){goal.x=p.x;goal.z=p.z;}
      phase+=dt*12;
    }
    if(moving||walking){
      const swing=moving?Math.sin(phase)*.58:0;
      limbs.arms[0].rotation.x=limbs.legs[1].rotation.x=swing;
      limbs.arms[1].rotation.x=limbs.legs[0].rotation.x=-swing;
      if(held)for(const arm of limbs.arms)arm.rotation.x=-1.18;
      limbs.body.position.y=Math.abs(swing)*.078;dirty=true;
    }
    walking=moving;
    if(watering>0&&held){
      watering=Math.max(0,watering-dt);
      held.drops.forEach((d,i)=>{
        d.visible=watering>0;
        d.position.y=.47+((watering*2.2+i*.31)%1)*.85;
      });
      dirty=true;
    }
    if(sip>0&&held){
      sip=Math.max(0,sip-dt);
      const lift=Math.sin(pi*sip/1.4);
      held.item.position.y=.98+lift*.47;held.item.rotation.x=-lift*.7;
      for(const arm of limbs.arms)arm.rotation.x=-1.18-lift*.72;
      dirty=true;
    }
    if(!moving&&goal){
      const {action,next}=goal;goal=next||null;
      if(action&&mode!=='overview'&&targets.has(action)&&followPath){
        const look=closestPoint(targets.get(action));
        if(Math.hypot(look.x-p.x,look.z-p.z)>.12)yaw=Math.atan2(look.x-p.x,p.z-look.z);
        pitch=-.12;
      }
      if(action==='boardLift')boardLift();
      else if(action==='atBook')faceBook();
      else if(action){if(action==='restore'){drop();updateFocus(true);}else passDoor(action);dirty=true;}
    }
    animateDoors(dt);
    updateFocus();
    if(dirty)draw();
  }
  new ResizeObserver(()=>place()).observe(canvas);
  requestAnimationFrame(loop);
  return {software:!!renderer.software,show,place,lens,setView,locate,approach,drive,cycle,sit,stand,take,drop,
    dogPlay(mode){dogMood=mode;dogSince=lastMotion*.001;dirty=true;},
    refreshPhotos(){if(room==='memories')displayPhotos();},
    serve(meal){if(room==='hall')serve(meal);},
    get household(){return houseState;},
    get upstairs(){return upstairs;},
    get doorway(){return openDoor?.action;},
    get item(){return held?.target.action;}, get focus(){return focus;},
    get position(){return (seated||person.position).clone();},
    get lights(){return lightsOn;},
    stop(){keys.clear();touchKeys.clear();goal=null;},
    toggleLights(){setLights(!lightsOn);updateFocus(true);},
    openItem(){if(held?.hinge){held.reading=true;updateFocus(true);}},
    get reading(){return !!held?.reading;},
    pet(){affection=4;},
    toggleFixture(id){
      fixtures[id]=!fixtures[id];fixtureAnimation?.(lastMotion*.001);dirty=true;
      return fixtures[id];
    },
    toggleFan(){spinning=!spinning;return spinning;},
    drink(){sip=1.4;},
    water(){
      if(!held?.target.action.startsWith('plant'))return;
      watering=2;
      held.drops??=Array.from({length:9},(_,i)=>orb(held.item,0x80edff,Math.cos(i*2.4)*.47,1,Math.sin(i*2.4)*.47,.065,.125,.065));
    },
    putBack(){
      if(!held)return;
      if(upstairs)return goToLift(()=>{if(held)walk(held.origin.x,held.origin.z,'restore');});
      const p=held.origin;
      walk(p.x,p.z,'restore');
    }
  };
}
