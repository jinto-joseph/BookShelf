// A local convenience lock. Neither the catalog nor device storage is encrypted.
async function correctPassword(input){
  if(!window.crypto?.subtle)throw Error('Use HTTPS or localhost to unlock.');
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));
  const hex=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
  return hex==='03cfbdb825aee661872b0bdb1685ec61f0b6326128f3e2838535e163b10b4eb0';
}
function faceDistance(a,b){
  if(a?.length!==128||b?.length!==128)return Infinity;
  let squared=0;
  for(let i=0;i<128;i++)squared+=(a[i]-b[i])**2;
  return Math.sqrt(squared);
}
function openGate(manage=false){
  const profiles=preference('faces',[]);
  popup(manage?'Face unlock':'Private library',`
    <div class="keyhole">⚿</div>
    <p>${manage?'Enter the library password to manage faces.':'Unlock the library to browse your books and e-books.'}</p>
    <form id="gate">
      <label>Library password<input type="password" required id="secret" autocomplete="off"></label>
      <button class="save">${manage?'Manage faces':'Unlock library'}</button>
      ${manage?'':'<button id="enroll" type="submit">Register a new face</button>'}
      <p id="lockNotice" role="alert"></p>
    </form>
    ${profiles.length&&!manage?'<button id="faceOpen">Use camera to unlock</button>':''}
    <p class="fine">This local lock is for privacy. It does not encrypt your books. Camera matching can be fooled by a photo or video.</p>`,'lockPanel');
  $('#gate').onsubmit=async e=>{
    e.preventDefault();
    const secret=$('#secret'),notice=$('#lockNotice'),registration=manage||e.submitter?.id==='enroll';
    try{
      const ok=await correctPassword(secret.value);
      if(!secret.isConnected)return;
      secret.value='';
      if(!ok){notice.textContent='Incorrect password. Try again.';secret.focus();return;}
      if(registration)faceSettings(manage);
      else enterLibrary();
    }catch(err){notice.textContent=err.message;}
  };
  if($('#faceOpen'))$('#faceOpen').onclick=()=>scanFace(null,false);
  $('#secret').focus();
}
function faceSettings(manage){
  const profiles=preference('faces',[]);
  popup('Registered faces',`
    <p>Face matching runs in your browser. The camera opens only when you start. The app saves a numeric face template and name on this device. It discards camera frames after processing.</p>
    <p>Recognition software and models load from jsDelivr. Use a single, well-lit face.</p>
    ${profiles.map((p,i)=>`<div class="line"><span>${esc(p.name)}</span><button data-delete-face="${i}">Remove</button></div>`).join('')}
    <form id="newFace"><label>Profile name<input id="faceName" required maxlength="48" placeholder="Your name"></label>
    <button class="save">Start camera & register</button></form>
    <button id="doneFaces">${manage?'Done':'Back to unlock'}</button>`,'lockPanel');
  $('#doneFaces').onclick=()=>manage?dismiss():openGate();
  panel.querySelectorAll('[data-delete-face]').forEach(btn=>btn.onclick=()=>{
    if(!confirm('Remove this face from the device?'))return;
    profiles.splice(Number(btn.dataset.deleteFace),1);
    if(remember('faces',profiles))faceSettings(manage);
  });
  $('#newFace').onsubmit=e=>{
    e.preventDefault();
    const name=$('#faceName').value.trim();
    if(name)scanFace(name,manage);
  };
}
async function scanFace(name,manage){
  popup(name?'Register '+name:'Face unlock',`
    <video id="camera" autoplay muted playsinline></video>
    <p id="cameraStep" role="status">Requesting camera permission…</p>
    <button id="passwordBack">Use password</button>`,'lockPanel');
  const video=$('#camera'),notice=$('#cameraStep'),profiles=preference('faces',[]);
  let stream,engine,cancelled=false,timer,deadline;
  const samples=[];
  function stop(){
    cancelled=true;
    clearTimeout(timer);clearTimeout(deadline);
    stream?.getTracks().forEach(track=>track.stop());
    video.srcObject=null;
    window.removeEventListener('message',readFrame);
    document.removeEventListener('visibilitychange',hide);
    engine?.remove();
  }
  function fail(reason){if(!cancelled){notice.textContent=reason;stop();}}
  function hide(){if(document.hidden)fail('Camera paused. Use the password or reopen face unlock.');}
  panelCleanup=stop;
  document.addEventListener('visibilitychange',hide);
  $('#passwordBack').onclick=()=>openGate(manage);
  if(!navigator.mediaDevices?.getUserMedia||!window.createImageBitmap)return fail('Camera unavailable. Use HTTPS or localhost and a supported browser.');
  async function sample(){
    if(cancelled)return;
    try{
      const scale=Math.min(1,640/video.videoWidth);
      const frame=await createImageBitmap(video,{resizeWidth:Math.round(video.videoWidth*scale),resizeHeight:Math.round(video.videoHeight*scale)});
      if(cancelled){frame.close();return;}
      engine.contentWindow.postMessage(frame,'*',[frame]);
    }catch{fail('Camera frame unavailable. Use the password instead.');}
  }
  function readFrame(e){
    if(cancelled||e.source!==engine.contentWindow)return;
    const data=e.data;
    if(data.error)return fail('Recognition could not load. Check the connection and try again.');
    if(data.ready){notice.textContent='Look straight at the camera.';return sample();}
    if(data.count!==1||!(data.size>=.2)){
      notice.textContent=data.count>1?'Only one face should be visible.':'Move closer and face the camera.';
      samples.length=0;
    }else if(!Array.isArray(data.vector)||data.vector.length!==128||!data.vector.every(Number.isFinite)){
      return fail('Could not read a face. Try again.');
    }else if(samples.length&&faceDistance(samples[0],data.vector)>.46){
      samples.length=0;notice.textContent='Stay in view. Starting over…';
    }else{
      samples.push(data.vector);
      notice.textContent='Hold still · '+samples.length+' / 4';
      if(samples.length===4){
        const average=samples[0].map((_,i)=>samples.reduce((sum,item)=>sum+item[i],0)/samples.length);
        stop();
        if(name){
          if(remember('faces',[...profiles,{name,vector:average}])){
            openGate(manage);
            $('#lockNotice').textContent='Face registered. '+(manage?'You can close this panel.':'Try camera unlock.');
          }
        }else if(profiles.some(p=>faceDistance(p.vector,average)<.45)){
          enterLibrary();
        }else notice.textContent='Face not recognized. Use your password or try again.';
        return;
      }
    }
    timer=setTimeout(sample,210);
  }
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640}},audio:false});
    if(cancelled){stop();return;}
    video.srcObject=stream;
    await video.play();
    if(cancelled)return;
    notice.textContent='Loading recognition models…';
    engine=document.createElement('iframe');
    engine.hidden=true;engine.sandbox='allow-scripts';
    engine.src='face-engine.html';
    window.addEventListener('message',readFrame);
    panel.append(engine);
    deadline=setTimeout(()=>fail('Camera timed out. Check the connection and try again.'),60000);
  }catch{fail('Camera unavailable. Check camera permissions or use the password.');}
}
