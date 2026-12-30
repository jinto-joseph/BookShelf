const palettes = [
  '182948 fff5d6 edb956','68172d fde6bc f58669','f3dbc2 552234 b4522e',
  '183e3a fcedce ebb053','cf4026 fff3cf 33182a','51d7dc 103647 fffecc',
  'ffccde 702555 b73568','252124 fce3b1 e54b35','fbeaaa 233442 c34d34',
  '214b65 fff1ce ff9680','312744 f8dac7 e5928c','fdb458 411e31 a23c3e',
  '472456 ffe2b9 ff8385','d7eaf0 193848 cd706b','f9ce79 6c241d ac4215',
  '111830 e5efff 5dbbff'
];
const motifs = [
  '<circle cx="50" cy="31" r="19"/><ellipse cx="50" cy="31" rx="45" ry="9" fill="none" stroke="currentColor" stroke-width="2" transform="rotate(-24 50 31)"/>',
  '<path d="M4 9h92v48H4z"/><path d="M4 9l46 30L96 9" fill="none" stroke="var(--paper)" stroke-width="3"/>',
  '<circle cx="47" cy="20" r="16"/><path d="M0 60 31 24l17 16 16-19 36 39Z"/>',
  [5,11,17,23,29].map(r=>'<circle cx="50" cy="31" r="'+r+'" fill="none" stroke="currentColor" stroke-width="3"/>').join(''),
  '<path d="M50 0 61 23 97 31 61 39 50 62 39 39 3 31 39 23Z"/>',
  [0,60,120,180,240,300].map(a=>'<ellipse cx="50" cy="15" rx="8" ry="15" transform="rotate('+a+' 50 31)"/>').join('')
];
function esc(s){
  return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
}
function jacket(b){
  if(b.image) return '<img class="photo" alt="" src="'+esc(b.image)+'">';
  const remote=coverURLs(b).length
    ? `<img hidden class="photo" alt="" data-jacket="${b.index}" referrerpolicy="no-referrer">`:'';
  const size=Math.min(b.title.length>30?11:b.title.length>17?13:16,145/Math.max(...b.title.split(' ').map(w=>w.length)));
  const motif=motifs[[0,1,2,3,4,5,5,4,3,2,0,3,5,2,2,0][b.index]??designSeed(b)%motifs.length];
  return `<span class="cover design${designSeed(b)%4}" style="--size:${Math.max(8,size)}cqw">
    <strong>${esc(b.title)}</strong>
    <svg aria-hidden="true" viewBox="0 0 100 62" fill="currentColor">${motif}</svg>
    <small>${esc(b.author||'Unknown author')}</small></span>${remote}`;
}
function designSeed(b){
  const key=bookKey(b.title,b.author);
  let hash=0;
  for(const c of key)hash=(Math.imul(hash,31)+c.codePointAt(0))>>>0;
  return hash;
}
function paint(b){
  const [paper,ink,art]=palettes[designSeed(b)%palettes.length].split(' ');
  return `--paper:#${paper};--ink:#${ink};--art:#${art}`;
}
function cover(b){
  return `<button class="book" data-id="${b.index}" style="${paint(b)}" aria-label="${esc(b.title)} by ${esc(b.author)}, ${pageLabel(b)}" title="${esc(b.title)} · ${esc(b.author)}">
    <span class="pageTag${b.total?'':' unknown'}">${pageLabel(b)}</span>
    <span class="stars">${'★'.repeat(b.rating)}</span>
    ${jacket(b)}${b.favorite?'<i>♥</i>':''}
    ${b.shelf===0&&b.page?'<span class="marker">'+(b.total?Math.floor(100*b.page/b.total)+'%':'p. '+b.page)+'</span>':''}</button>`;
}
function bookStage(b){
  return `<div class="stage" aria-hidden="true"><div class="volume" style="${paint(b)}">
    <div class="front">${jacket(b)}</div>
    <div class="spine">${esc(b.title)}</div><div class="edge"></div>
    <div class="top"></div><div class="bottom"></div>
    <div class="back"><b>${esc(b.title)}</b><span>${esc(b.author)}</span><em></em></div>
  </div></div>`;
}
function scene(b){
  return bookStage(b)+`<input type="range" id="rotate" min="-180" max="180" value="26" aria-label="Rotate book">`;
}

// The designed jacket stays visible until a real image has decoded. A plain
// image can display a publisher's artwork even when canvas access is blocked.
const loadedCovers=new Map();
const pendingCovers=new Map();
const failedCovers=new Set();
const savedCovers=new Set();
const artworkCache='bookshelf-jackets-v1';

function tryArtwork(url){
  return new Promise(resolve=>{
    const img=new Image();
    img.referrerPolicy='no-referrer';
    const timer=setTimeout(()=>finish(false),9000);
    function finish(ok){
      clearTimeout(timer);
      img.onload=img.onerror=null;
      resolve(ok);
    }
    img.onerror=()=>finish(false);
    img.onload=()=>finish(img.naturalWidth>=70 && img.naturalHeight>img.naturalWidth);
    img.src=url;
  });
}

async function keepArtwork(url){
  if(!window.caches||savedCovers.has(url))return;
  savedCovers.add(url);
  try{
    const cache=await caches.open(artworkCache);
    if(await cache.match(url))return;
    // Reuse the browser's HTTP cache. Only decoded, non-placeholder images
    // reach this point, including opaque responses from publisher CDNs.
    const response=await fetch(url,{mode:'no-cors',credentials:'omit',referrerPolicy:'no-referrer',cache:'force-cache'});
    if(response.ok||response.type==='opaque')await cache.put(url,response);
  }catch{savedCovers.delete(url);}
}

async function resolveArtwork(urls){
  const key=urls.join('|');
  if(loadedCovers.has(key))return loadedCovers.get(key);
  if(failedCovers.has(key))return '';
  if(pendingCovers.has(key))return pendingCovers.get(key);
  const task=(async()=>{
    let preferred;
    try{preferred=localStorage.getItem('jacket:'+key);}catch{}
    const candidates=urls.includes(preferred)?[preferred,...urls.filter(u=>u!==preferred)]:urls;
    for(const url of candidates){
      if(!await tryArtwork(url))continue;
      loadedCovers.set(key,url);
      try{localStorage.setItem('jacket:'+key,url);}catch{}
      keepArtwork(url);
      return url;
    }
    failedCovers.add(key);
    return '';
  })();
  pendingCovers.set(key,task);
  try{return await task;}finally{pendingCovers.delete(key);}
}

function loadJackets(root){
  for(const img of root.querySelectorAll('img[data-jacket]')){
    const b=state.books.find(book=>book.index===Number(img.dataset.jacket));
    if(!b)continue;
    const urls=coverURLs(b);
    if(!urls.length)continue;
    resolveArtwork(urls).then(url=>{
      if(!img.isConnected)return;
      if(!url){queueInfo(b);return;}
      img.onload=()=>{
        img.previousElementSibling.hidden=true;
        img.hidden=false;
      };
      img.src=url;
    });
  }
}
window.addEventListener('online',()=>{
  failedCovers.clear();
  if(state)loadJackets(document);
});
