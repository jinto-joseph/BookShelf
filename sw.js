const prefix='bookshelf-'+self.registration.scope+'-';
const version=prefix+'10';
const files=['./home-life.js','./living.css','./adviser.js','./bible.js','./reading.css','./rooms.png','./house.css','./three.min.js','./canvas-renderer.js','./world.js','./game.js','./unlock.js','./desk.js','./house.js','./face-engine.html','./face-engine.js','./','./index.html','./style.css','./books.js','./app.js','./model.js','./editions.js','./metadata.js','./covers.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(version).then(cache=>cache.addAll(files)));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith(prefix)&&key!==version)await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const r=event.request;
  if(r.method!=='GET')return;
  if(!r.url.startsWith(self.registration.scope)){
    if(r.destination==='image' && r.mode==='no-cors'){
      event.respondWith((async()=>{
        let image;
        try{image=await caches.match(r,{cacheName:'bookshelf-jackets-v1'});}catch{}
        return image||fetch(r);
      })());
    }
    return;
  }
  event.respondWith((async()=>{
    const cache=await caches.open(version);
    const file=await cache.match(r,{ignoreSearch:true});
    if(file)return file;
    try{return await fetch(r);}
    catch(error){
      if(r.mode==='navigate')return cache.match('./index.html');
      throw error;
    }
  })());
});
