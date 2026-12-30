// Miniature scenes use metres, with +Y up and the open facade facing +Z.
function createWorld(canvas,activate,onFocus){
  const T=THREE;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-8,8,6,-6,.1,100);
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
  let features=[];
  let seed=17;
  function random(){seed=(seed*16807)%2147483647;return seed/2147483647;}
  function material(c,glow=false){
    const key=c+':'+glow;
    if(!mats.has(key))mats.set(key,glow?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,roughness:.85}));
    return mats.get(key);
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
  function block(x,z,w,d){walkObstacles.push([x,z,w/2+.32,d/2+.32]);}
  // Batch the static scenery while retaining a per-instance click target.
  function batch(){
    root.updateMatrixWorld(true);
    const bins=new Map(),sources=[];
    root.traverse(o=>{
      if(!o.isMesh)return;
      const key=o.geometry.uuid+o.material.type;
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
      root.add(m);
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
    box(g,0xffcf7c,x,y,z+.08,w,h,.06,true);
    box(g,wood,x,y,z+.13,.085,h,.08);
    box(g,wood,x,y,z+.13,w,.08,.08);
    box(g,ivory,x,y-h/2-.09,z+.14,w+.35,.14,.34);
  }
  function door(g,x,z,c,action,name){
    const d=group(g,x,0,z,action);
    box(d,oak,0,1.59,0,2.17,3.25,.21);
    box(d,wood,0,1.54,.07,2,3.12,.18);
    box(d,c,0,1.5,.16,1.78,2.99,.17);
    box(d,dark,0,2.15,.27,1.26,1.05,.08);
    box(d,0xffdc91,0,2.15,.32,1.1,.9,.05,true);
    box(d,wood,0,2.15,.36,.07,.95,.07);
    box(d,wood,0,2.15,.36,1.16,.07,.07);
    for(const k of [-1,1]){
      box(d,wood,k*.39,.77,.25,.66,1.04,.05);
      box(d,c,k*.39,.77,.28,.55,.94,.045);
    }
    orb(d,brass,.69,1.35,.37,.11);
    box(d,ivory,0,.07,.4,2.17,.14,.68);
    box(d,oak,0,3.22,0,2.35,.16,.36);
    if(name)label(name,x,3.74,z+.3,action);
  }
  function tree(x,z,s){
    const t=group(root,x,0,z);t.scale.setScalar(s);
    cyl(t,wood,0,.58,0,.17,1.16);
    [0x214d45,0x2e6b57,0x458469].forEach((c,i)=>{
      piece(t,cone,c,0,1.36+i*.68,0,1.02-i*.17,1.95,1.02-i*.17);
    });
  }
  function garden(){
    box(root,0x382e42,0,-.44,0,13.9,.85,9.7);
    box(root,0x49816a,0,-.1,0,14,.28,9.8);
    for(let i=0;i<6;i++)box(root,0xdfb992,(i%2)*.12-.06,.075,1.38+i*.61,1.82,.1,.48);
    const villa=group(root,0,0,-1.26,'enter');
    box(villa,0xffd296,0,1.82,0,8.8,3.6,4.75);
    box(villa,0xa45e41,0,.27,0,8.96,.44,4.9);
    box(villa,wood,0,3.49,0,9,.23,4.89);
    for(const side of [-1,1]){
      windowPane(villa,side*2.86,1.86,2.41,1.6,1.69);
      const wall=group(villa,side*4.41,0,0);wall.rotation.y=side*pi/2;
      windowPane(wall,0,1.83,0,1.62,1.5);
      for(const offset of [-1,1])box(villa,forest,side*2.86+offset*1.16,1.88,2.45,.45,1.84,.16);
      box(villa,wood,side*4.3,1.8,2.42,.2,3.35,.14);
      box(villa,0x70403a,side*2.86,.77,2.63,2.12,.36,.55);
      for(let j=0;j<8;j++){
        orb(villa,0x488446,side*2.86-.83+j*.23,1,2.65,.21,.17,.21);
        orb(villa,j%2?coral:brass,side*2.86-.83+j*.23,1.16,2.7,.09);
      }
    }
    for(let s of [-1,1]){
      const roof=group(villa,0,4.42,s*1.37);roof.rotation.x=s*.644;
      box(roof,0x682f36,0,0,0,9.77,.25,3.52);
      for(let i=0;i<7;i++)box(roof,[0xb94e35,0xc4583a,0xc35238][i%3],0,.17,-1.5+i*.5,9.72,.14,.49);
      for(let i=-11;i<=11;i++)box(roof,0x9a4438,i*.43,.24,0,.035,.04,3.5);
    }
    for(let i=0;i<16;i++)box(villa,0xc67c53,0,3.58+i*.11,0,8.76,.11,4.74-i*.294);
    box(villa,0x663337,0,5.63,0,9.84,.19,.24);
    box(villa,0xa65a47,2.85,5,-.69,.79,2.37,.85);
    box(villa,0x603438,2.85,6.2,-.69,.98,.22,1);
    door(villa,0,2.42,forest,'enter');
    for(const s of [-1,1])box(villa,wood,1.33*s,1.6,3.35,.16,3.2,.16);
    box(villa,0x994234,0,3.33,3,3.31,.24,1.6).rotation.x=.18;
    for(const [x,z,s] of [[-5.6,-3,1.52],[5.5,-3.1,1.53],[-5.8,-.7,1.18],[5.8,-.55,1.06],[-5.92,2,.79],[5.93,3.24,.67]])tree(x,z,s);
    const bouquet=group(root,-2.16,0,3.36,'flowers');
    for(let i=-1;i<=1;i++){
      const h=.93-Math.abs(i)*.16;
      cyl(bouquet,forest,i*.29,h/2,0,.044,h);
      for(let j=0;j<6;j++)orb(bouquet,i?coral:ivory,i*.29+Math.cos(j*pi/3)*.15,h+Math.sin(j*pi/3)*.15,0,.1);
      orb(bouquet,brass,i*.29,h,.077,.1);
    }
    for(let i=0;i<38;i++){
      const x=(i%2?1:-1)*(2.5+random()*3.28),z=1.55+random()*(Math.abs(x)>5.33?2.95:.75);
      piece(root,leafShape,i%3?0x396952:0x649153,x,.25,z,.48,.23+random()*.3,.41);
      if(i%3)orb(root,i%2?0xffb64f:0xff8d8e,x,.64,z,.085);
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
    box(root,0x3f2932,0,-.32,0,12.22,.52,8.24);
    for(let j=0;j<16;j++){
      let left=-6;
      while(left<5.99){
        const w=Math.min(6-left,left===-6?(j%3+1)*1.21:3.8);
        box(root,[0xc38558,0xc9895a,0xb97851,0xc68456][Math.floor(random()*4)],left+w/2,-.04,j*.5-3.75,w-.012,.095,.489);
        left+=w;
      }
    }
    box(root,wall,0,2.44,-4,12.2,4.98,.25);
    box(root,side,-6,2.44,0,.23,4.98,8.16);
    box(root,dark,0,4.97,-4,12.39,.18,.42);
    box(root,dark,-6,4.97,0,.41,.18,8.33);
    for(const y of [.14,1.27]){
      box(root,wood,0,y,-3.8,12,.17,.15);
      box(root,wood,-5.81,y,0,.15,.17,8);
    }
    for(let i=0;i<22;i++)box(root,wood,-5.72+i*.54,.72,-3.85,.046,1.02,.07);
    const w=group(root,-5.84,0,.16,'lights');w.rotation.y=pi/2;
    windowPane(w,0,2.9,0,3.1,2.22);
    for(const s of [-1,1]){
      box(w,rugColor,s*1.57,2.92,.25,.48,2.57,.19);
      box(w,brass,s*1.57,2.55,.26,.53,.14,.24);
    }
    box(w,brass,0,4.23,.22,4.02,.083,.09);
    spot(-4.88,3,.35,0xffbd75,6,5);
    rug(0,1.09,6.55,3.25,rugColor);
    const herb=group(root,-5.12,0,2.84,'plant');
    plant(herb,0,0,0,1.38);
    if(room!=='hall')lamp(root,5.28,-2.95);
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
  function hall(){
    roomBase(0x497574,0x385f64,0x974044);
    const doors=[['Library','library',forest],['Music','music',0xa35048],['Tech','tech',navy],['Family','family',0xbd7439]];
    doors.forEach(([name,id,c],i)=>{
      const x=-4.36+i*2.87;
      door(root,x,-3.7,c,id,i?name:'Library • Locked');
    });
    for(let i=0;i<3;i++)plant(group(root,-2.93+i*2.87,0,-2.86,'plant'+i),0,0,0,.82);
    table(root,-4.71,.49,1.13,2.54,1.04);
    plant(group(root,-4.7,1.04,.12,'plant3'),0,0,0,.83);block(-4.71,.49,1.13,2.54);
    chair(root,4.17,1.31,forest).rotation.y=-.58;block(4.17,1.31,1.81,1.68);
  }
  function addFronts(){
    for(const {b,x,y,z} of features){
      const face=new T.PlaneGeometry(.473,.706);
      const mat=new T.MeshBasicMaterial({color:0xffffff});
      const cover=new T.Mesh(face,mat);
      cover.position.set(x,y,z);cover.userData.action='book'+b.index;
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
  function library(){
    roomBase(style.wall,style.wall,style.rug);
    const woodTone=style.wood;
    for(let i=0;i<racks.length;i++){
      const x=-3.8+i*3.57, rack=racks[i], g=group(root,x,0,-3.21,'rack'+i);
      box(g,style.back,0,2.07,-.36,3.19,4.06,.14);
      for(const side of [-1,1])box(g,woodTone,side*1.6,2.03,0,.17,4.09,.87);
      for(let j=0;j<5;j++){
        const y=.41+j*.86;
        box(g,woodTone,0,y,0,3.26,.112,.9);
        box(g,style.trim,0,y+.027,.462,3.26,.038,.023);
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
        box(spine,brass,0,.12,.332,.19,.03,.02);
        box(spine,ivory,0,h-.12,.332,.13,.04,.02);
      }
      for(let j=0;j<rowsOfFronts;j++){
        const row=featured.slice(j*5,j*5+5);
        row.forEach((b,n)=>{
          const xx=(n-(row.length-1)/2)*.59,yy=.834+(3-j)*.86;
          const face=group(g,xx,yy,.276,'book'+b.index);
          box(face,parseInt(paint(b).split('#')[1].slice(0,6),16),0,0,0,.484,.716,.225);
          features.push({b,x:x+xx,y:yy,z:-3.21+.396});
        });
      }
      for(let j=Math.ceil(vertical.length/13);j<4-rowsOfFronts;j++){
        const side=(i+j)%2?1:-1;
        plant(g,-.96*side,.472+j*.86,.02,.44);
        for(let n=0;n<3;n++)box(g,[style.trim,style.wood,style.trim][n],.91*side,.55+j*.86+n*.145,.04,.69,.14,.44);
        if(j===0){
          box(g,style.wood,0,.83,.14,3.06,.73,.48);
          for(const k of [-1,1]){
            box(g,style.back,k*.76,.83,.39,1.41,.59,.05);
            box(g,style.wood,k*.76,.83,.42,1.35,.54,.05);
            box(g,style.trim,k*.76,.92,.49,.32,.07,.05);
          }
        }
      }
      label(rack.name,x,4.49,-3.1,'rack'+i);
    }
    const pc=group(root,4.39,0,.71,'ebooks');
    pc.rotation.y=-.56;
    table(pc,0,0,2.56,1.57,1.08,woodTone);monitor(pc,0,-.3,0x7fe3c1);
    label('E-books',4.48,2.93,.73,'ebooks');block(4.4,.71,2.54,2.15);
    chair(root,-4.3,.64,style.rug).rotation.y=.56;block(-4.3,.64,1.85,1.69);
    table(root,-2.87,1.33,.86,.82,.63,woodTone);block(-2.87,1.33,.86,.82);
    const cup=group(root,-2.87,.885,1.3,'cup');
    cyl(cup,ivory,0,0,0,.21,.48);
    cyl(cup,wood,0,.24,0,.18,.016);
    const handle=new T.Mesh(new T.TorusGeometry(.145,.036,7,15),material(ivory));
    handle.position.x=.22;cup.add(handle);
    spot(.3,3.76,-1.59,0xffca8e,5,6);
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
    const lab=group(root,-1.55,0,-2.61,'code');
    table(lab,0,0,6.15,1.76,1.08,dark);
    for(const side of [-1,1])monitor(lab,side*1.03,-.22,side<0?0x50ebf2:0xc682ff);
    box(lab,black,2.57,1.96,-.03,.82,1.76,1.23);
    for(let i=0;i<3;i++){
      cyl(lab,navy,2.57,1.44+i*.51,.607,.228,.04).rotation.x=pi/2;
      piece(lab,drum,0x69e0ff,2.57,1.44+i*.51,.644,.158,.04,.158,true).rotation.x=pi/2;
    }
    for(let j=0;j<3;j++)box(lab,0x53d2ff,-1.24+j*.39,3.56+j*.28,-1.13,3.88,.066,.05,true);
    spot(-2.41,2.82,-2,0x33caff,8,4.5);
    label('Code lab',-1.55,3.17,-2.5,'code');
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
    roomBase(0xb86e53,0xb8795b,0x29685e);
    const sofa=chair(root,0,-2.34,forest,5.93);sofa.userData.action='notes';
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
    if(!sitting){
      box(head,black,0,.03,.36,.128,.021,.018);
      for(const s of [-1,1]){
        const rim=new T.Mesh(new T.TorusGeometry(.108,.013,6,16),material(black));
        rim.position.set(s*.155,.024,.35);head.add(rim);
      }
      box(body,0x394765,0,.982,-.243,.49,.564,.224);
      box(body,0x637091,0,.922,-.385,.395,.215,.072);
      for(const s of [-1,1])box(body,navy,s*.219,1.087,.165,.07,.433,.043);
    }
    g.scale.setScalar(sitting?.96:.88);
    return {g,body,arms,legs};
  }
  function place(cameraOnly=false){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    if(!cameraOnly)renderer.setSize(width,height,false);
    const outdoors=room==='outside',aspect=width/height;
    const target=new T.Vector3(0,outdoors?2.15:1.92,0);
    // Blend from the room overview to a tracking camera as the player zooms.
    if(zoom>1&&person){
      const follow=1-1/Math.pow(zoom,1.8);
      target.lerp(new T.Vector3(person.position.x,1.32,person.position.z),follow);
    }
    cam.position.copy(target).add(new T.Vector3(20*Math.sin(angle),outdoors?8.38:10.85,20*Math.cos(angle)));
    cam.lookAt(target);
    const v=Math.max(outdoors?11.7:10.86,(outdoors?17.1:14.7)/aspect)/zoom;
    cam.left=-v*aspect/2;cam.right=v*aspect/2;cam.top=v/2;cam.bottom=-v/2;
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    for(const l of labels){
      if(!l.el)continue;
      const pt=l.point.clone().project(cam);
      l.el.style.left=(pt.x+1)*50+'%';
      l.el.style.top=(1-pt.y)*50+'%';
    }
    dirty=true;
  }
  function show(id,opts){
    drop();stand();targets.clear();seats.clear();touchKeys.clear();
    focus=selection='';avatar=opts.avatar||0;
    room=id;style=opts.style;racks=opts.racks;labels=[];seed=33;walkObstacles=[];
    if(root){
      root.traverse(o=>{
        if(o.isInstancedMesh)o.dispose();
        if(o.geometry?.type==='TorusGeometry')o.geometry.dispose();
        if(o.geometry?.type==='PlaneGeometry'){o.material.map?.dispose();o.material.dispose();o.geometry.dispose();}
      });
      root.removeFromParent();
    }
    features=[];root=group(scene);goal=null;keys.clear();angle=room==='outside'?.31:.18;zoom=1;
    const outside=room==='outside';
    actorBounds=outside?[-5.12,5.12,2.56,4.48]:[-4.93,4.88,-1.26,3.42];
    ({outside:garden,hall,library,music,tech,family})[room]();
    batch();addFronts();
    for(const l of labels)register(l.action,l.point).point=l.point;
    if(outside)targets.get('enter').point.set(0,1.6,2.4);
    halo=new T.Mesh(new T.TorusGeometry(.46,.025,6,32),material(0xffd27f,true));
    halo.rotation.x=pi/2;root.add(halo);
    setLights(lightsOn);
    limbs=human(root,0,outside?3.91:2.84,...characters[avatar]);
    person=limbs.g;
    person.rotation.y=angle;
    if(opts.position&&!blocked(opts.position.x,opts.position.z))person.position.copy(opts.position);
    if(opts.held)take(opts.held);
    updateFocus(true);
    place();
    return labels;
  }
  function pointAt(e){
    const rect=canvas.getBoundingClientRect();
    mouse.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(mouse,cam);
    return ray.intersectObjects(root.children,true).find(h=>h.object.visible&&h.object!==halo);
  }
  const clamp=T.MathUtils.clamp;
  // Breadth-first routing on the walkable floor. Furniture targets resolve
  // to their closest reachable edge, so the boy never has to walk through a desk.
  function walk(x,z,action){
    stand();selection='';
    const [xl,xh,zl,zh]=actorBounds;
    const tx=clamp(x,xl,xh),tz=clamp(z,zl,zh);
    const p=person.position,cell=.21;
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
    goal={x:best.x,z:best.z,action};
    // Merge collinear cells so direction changes happen only at corners.
    for(let a=best;a.from?.from;a=a.from){
      const b=a.from,c=b.from;
      if(a.i-b.i!==b.i-c.i||a.j-b.j!==b.j-c.j)goal={x:b.x,z:b.z,next:goal};
    }
  }
  function closestPoint(t){
    if(!t.action.startsWith('book'))return t.point;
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
  function approach(action){
    const l=targets.get(action);
    if(l){const p=closestPoint(l);walk(p.x,p.z,action);}
    else activate(action);
  }
  function blocked(x,z){return walkObstacles.some(([cx,cz,w,d])=>Math.abs(x-cx)<w&&Math.abs(z-cz)<d);}
  function setLights(on){
    lightsOn=on;hemi.intensity=on?1.65:.74;sun.intensity=on?2.05:.55;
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
    person.position.copy(seat.position);person.position.y=.32;
    person.rotation.y=seat.rotation.y;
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
    const target=targets.get(id);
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
    person.rotation.y=angle;dirty=true;
    return true;
  }
  function nearby(){
    const [xl,xh,zl,zh]=actorBounds,p=person.position;
    return Array.from(targets.values(),t=>{
      const action=t.action,point=closestPoint(t);
      const distance=Math.hypot(clamp(point.x,xl,xh)-p.x,clamp(point.z,zl,zh)-p.z);
      return {action,distance};
    }).filter(t=>t.distance<2.15&&t.action!==held?.target.action).sort((a,b)=>a.distance-b.distance);
  }
  function updateFocus(force=false){
    if(!force&&!dirty)return;
    if(zoom>1)place(true);
    halo.visible=!seated;halo.position.set(person.position.x,.135,person.position.z);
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
    if(key){stand();goal=null;selection='';touchKeys.set(pointer,key);}
    else touchKeys.delete(pointer);
  }
  function actionAt(hit){
    if(!hit)return;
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
  canvas.onpointerdown=e=>{
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1){start={x:e.clientX,y:e.clientY,a:angle};touchMoved=false;}
    else {touchMoved=true;start={zoom,span:pinchDistance()};}
  };
  canvas.onpointermove=e=>{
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
    if(touchMoved){angle=clamp(start.a-dx*.006,-.46,.64);place(true);}
  };
  canvas.onpointerup=e=>{
    if(!pointers.delete(e.pointerId)||pointers.size||!start)return;
    start=null;
    if(touchMoved||!root)return;
    const hit=pointAt(e);
    if(!hit)return;
    const action=actionAt(hit);
    if(action&&action===held?.target.action){activate('use');return;}
    if(action)walk(hit.point.x,hit.point.z,action);
    else walk(hit.point.x,hit.point.z);
  };
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(pointers.delete(e.pointerId)){touchMoved=true;if(!pointers.size)start=null;}
  };
  function lens(turn,mag,reset=false){
    angle=reset?(room==='outside'?.31:.18):clamp(angle+turn,-.46,.64);
    zoom=reset?1:clamp(zoom+mag,.78,2.75);
    place(true);
  }
  canvas.onwheel=e=>{e.preventDefault();lens(0,-Math.sign(e.deltaY)*.11);};
  window.addEventListener('keydown',e=>{
    if(!canvas.clientWidth||document.querySelector('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.target?.matches?.('input,textarea,select,[contenteditable]'))return;
    const command={KeyE:'interact',KeyQ:'return',KeyF:'cycle',KeyR:'use',KeyC:'characters'}[e.code];
    if(command){e.preventDefault();if(!e.repeat)activate(command);return;}
    if(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){
      e.preventDefault();stand();selection='';goal=null;keys.add(e.code);
    }
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{keys.clear();touchKeys.clear();pointers.clear();start=null;goal=null;});
  const pressed=(a,b)=>keys.has(a)||keys.has(b)||[...touchKeys.values()].includes(b)?1:0;
  let last=0,phase=0,walking=false;
  function loop(ms){
    requestAnimationFrame(loop);
    const dt=Math.min(.06,(ms-last)/1000);last=ms;
    if(!person||!canvas.clientWidth){keys.clear();touchKeys.clear();goal=null;return;}
    if(held?.reading&&held.spread<1){
      held.spread=Math.min(1,held.spread+dt*1.8);
      const t=.5-.5*Math.cos(held.spread*pi);
      held.hinge.rotation.y=-2.8*t;
      held.item.position.x=.25*t;
      held.item.rotation.x=-.27-.68*t;
      dirty=true;
    }
    if(document.querySelector('dialog[open]')){
      keys.clear();touchKeys.clear();goal=null;
      if(dirty){renderer.render(scene,cam);dirty=false;}
      return;
    }
    let dx=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft'),dz=pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp');
    const p=person.position;
    if(goal){dx=goal.x-p.x;dz=goal.z-p.z;}
    const len=Math.hypot(dx,dz),step=Math.min(len,dt*(goal?6:3.8));
    const moving=len>.055;
    if(moving){
      const [xl,xh,zl,zh]=actorBounds;
      const x=clamp(p.x+dx/len*step,xl,xh),z=clamp(p.z+dz/len*step,zl,zh);
      const oldX=p.x,oldZ=p.z;
      if(!blocked(x,p.z))p.x=x;
      if(!blocked(p.x,z))p.z=z;
      person.rotation.y=Math.atan2(dx,dz);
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
      if(action){if(action==='restore'){drop();updateFocus(true);}else activate(action);dirty=true;}
    }
    updateFocus();
    if(dirty){renderer.render(scene,cam);dirty=false;}
  }
  new ResizeObserver(()=>place()).observe(canvas);
  requestAnimationFrame(loop);
  return {show,place,lens,approach,drive,cycle,sit,stand,take,drop,
    get item(){return held?.target.action;}, get focus(){return focus;},
    get position(){return (seated||person.position).clone();},
    get lights(){return lightsOn;},
    stop(){keys.clear();touchKeys.clear();goal=null;},
    toggleLights(){setLights(!lightsOn);updateFocus(true);},
    openItem(){if(held?.hinge){held.reading=true;updateFocus(true);}},
    get reading(){return !!held?.reading;},
    drink(){sip=1.4;},
    water(){
      if(!held?.target.action.startsWith('plant'))return;
      watering=2;
      held.drops??=Array.from({length:9},(_,i)=>orb(held.item,0x80edff,Math.cos(i*2.4)*.47,1,Math.sin(i*2.4)*.47,.065,.125,.065));
    },
    putBack(){
      if(!held)return;
      const p=held.origin;
      walk(p.x,p.z,'restore');
    }
  };
}
