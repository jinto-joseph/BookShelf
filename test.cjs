const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=file=>fs.readFileSync(file,'utf8');
const nodes={};
const mock=s=>nodes[s]??={
  value:'',selectedIndex:0,clientWidth:350,style:{setProperty(){}},
  querySelectorAll(){return []},addEventListener(){},showModal(){},close(){},setAttribute(){},focus(){},reportValidity(){return true;}
};
let stored;
const context=vm.createContext({AbortSignal,AbortController,
  setInterval(){},clearTimeout(){},setTimeout(){},window:mock('window'),
  document:{addEventListener(){},querySelector:mock,querySelectorAll:()=>[]},navigator:{},
  localStorage:{getItem:()=>null,setItem:(k,v)=>stored=v},confirm:()=>true,
  prompt:()=>'Quote',alert:msg=>{throw Error(msg)},assert
});
const run=code=>vm.runInContext(code,context);
for(const file of ['books.js','model.js','editions.js','metadata.js','covers.js','app.js'])run(read(file));
setImmediate(async()=>{
  run(`
    assert.equal(state.books.length,34);
    assert.equal(new Set(state.books.map(b=>b.title)).size,34);
    assert(state.books.every(b=>b.genre&&b.genre===classify(b.title)));
    assert.equal(seed({Moondust:{rating:5}}).books[0].rating,5);
    assert.equal(main.innerHTML.match(/class="book"/g).length,34);
    assert.equal(classify('Dragon Kingdom'),'Fiction, Fantasy');
    assert.equal(classify('Test','personal development'),'Self-help');
    assert.equal(classify('Test','non-fiction'),'Uncategorized');
    view=1;render();assert(main.innerHTML.includes('Novels'));
    view=0;query.value='hoover';render();assert.equal(main.innerHTML.match(/class="book"/g).length,2);
    const event={preventDefault(){}};
    $('#add').onclick();
    $('#name').value='Dragon <Kingdom>';
    $('#length').value=100;
    $('#shelf').selectedIndex=3;
    $('#editor').onsubmit(event);
    const b=state.books.at(-1);
    assert.equal(state.books.length,35);
    assert.equal(b.genre,'Fiction, Fantasy');
    assert(!dialog.innerHTML.includes('<Kingdom>'));
    assert(dialog.innerHTML.includes('class="volume"'));
    $('#heart').onclick();assert(b.favorite);
    $('#timer').onclick();assert(active());
    b.timer-=1800000;
    $('#page').value='25';$('#total').value='100';
    $('#mark').onclick();assert.equal(b.marks[0].page,25);
    $('#track').onsubmit(event);
    assert.equal(b.shelf,0);assert.equal(b.page,25);assert.equal(measures([b]).speed,50);
    assert.equal(measures([b]).streak,1);
    $('#page').value='100';$('#minutes').value='45';
    $('#track').onsubmit(event);
    assert.equal(b.shelf,2);assert.equal(b.finished,today());
    assert.equal(measures([b]).pages,100);
    $('textarea').value='Loved it';$('#opinion').onsubmit(event);
    assert.equal(b.review,'Loved it');
    $('#edit').onclick();$('#name').value='Revised';$('#editor').onsubmit(event);
    assert.equal(b.title,'Revised');
    view=3;render();assert(main.innerHTML.includes('Pages this week'));
    assert(valid(JSON.parse(JSON.stringify(state))));assert(!valid({books:[]}));
    $('#remove').onclick();assert.equal(state.books.length,34);
  `);
  assert.equal(JSON.parse(stored).books.length,34);
  const requests=[];
  const saved=new Map();
  const imageCache={
    match:async url=>saved.get(url),
    put:async(url,r)=>saved.set(url,r)
  };
  context.caches=context.window.caches={open:async()=>imageCache};
  context.fetch=async url=>({type:'opaque',url});
  context.Image=class{
    set src(url){
      requests.push(url);
      if(url.endsWith('missing'))return this.onerror();
      this.naturalWidth=url.endsWith('blank')?1:240;
      this.naturalHeight=url.endsWith('blank')?1:350;
      this.onload();
    }
  };
  await run(`(async()=>{
    const starters=seed().books;
    assert.equal(starters.filter(b=>coverURLs(b).length).length,33);
    assert.equal(starters.filter(b=>needsArt(b)).length,1);
    for(const [title,edition] of editions){
      assert(collection.some(([t])=>t===title));
      if(edition.isbn)assert.equal(normalizeISBN(edition.isbn),edition.isbn);
      assert(editionURLs(edition).every(url=>url.startsWith('https://')));
    }
    const atomic=state.books[29];
    assert(coverURLs(atomic)[0].includes('9780735211292'));
    assert(scene(atomic).includes('data-jacket="29"'));
    assert(cover(atomic).includes('data-jacket="29"'));
    assert.equal(coverURLs({...atomic,author:'Other writer'}).length,0);
    assert.equal(coverURLs({...atomic,designed:true}).length,0);
    assert.equal(coverURLs({...atomic,image:'uploaded'}).length,0);
    assert(coverURLs({...atomic,coverId:123})[0].includes('/id/123-'));
    assert.equal(normalizeISBN('0-7352-1129-9'),'9780735211292');
    assert.equal(normalizeISBN('9780735211293'),'');
    const img={dataset:{jacket:'29'},isConnected:true,hidden:true,previousElementSibling:{},set src(value){this.onload();}};
    loadJackets({querySelectorAll:()=>[img]});
    await resolveArtwork(coverURLs(atomic));
    await Promise.resolve();
    assert.equal(img.hidden,false);
    assert.equal(img.previousElementSibling.hidden,true);
    const urls=['missing','blank','correct'];
    assert.equal(await resolveArtwork(urls),'correct');
    assert.equal(await resolveArtwork(urls),'correct');
    assert.equal(await resolveArtwork(['blank']),'');
    assert(failedCovers.has('blank'));
  })()`);
  assert.deepEqual(requests.slice(-4),['missing','blank','correct','blank']);
  await new Promise(resolve=>setImmediate(resolve));
  assert(saved.has('correct')&&!saved.has('blank'));
  context.fetch=async()=>({ok:true,json:async()=>({docs:[
    {title:'Therapy',author_name:['Someone Else'],cover_i:12},
    {title:'Therapy',author_name:['Jonathan Kellerman'],cover_i:42}
  ]})});
  assert.equal(await run('matchingCoverId(state.books[4])'),42);
  // Exercise saving a new book without pressing either manual search button.
  const queried=[];
  context.fetch=async url=>{
    queried.push(url);
    return {ok:true,json:async()=>({docs:[
      {title:'New Book',author_name:['Wrong Author'],cover_i:7,number_of_pages_median:800},
      {title:'New Book',author_name:['Jane Writer'],cover_i:55,number_of_pages_median:215,subject:['Fantasy']}
    ]})};
  };
  run(`
    assert.equal(state.books.filter(b=>b.total).length,32);
    assert.equal(state.books[29].total,320);
    assert(cover(state.books[29]).includes('320 pages'));
    assert(cover(state.books[1]).includes('Pages unknown'));
    assert(jacket(state.books[1]).includes('Rupesh Paul'));
    assert(jacket(state.books[1]).includes('Secret Diaries'));
    assert(jacket({...fresh(120),title:'Untitled'}).includes('Unknown author'));
    assert(!fillKnownPages({...state.books[29],total:100}));
    assert(!fillKnownPages({...state.books[29],total:0,page:352}));
    view=0;
    for(const key of ['#name','#writer','#genre','#length','#position','#coverISBN','#date'])$(key).value='';
    $('#add').onclick();
    $('#name').value='New Book';
    $('#writer').value='Jane Writer';
    $('#shelf').selectedIndex=3;
    $('#editor').onsubmit(event);
  `);
  await new Promise(resolve=>setImmediate(resolve));
  assert(queried.some(url=>url.includes('title=New%20Book&author=Jane%20Writer')));
  run(`
    const added=state.books.at(-1);
    assert.equal(added.total,215);
    assert.equal(added.pageSource,'Open Library estimate');
    assert.equal(added.coverId,55);
    assert.equal(added.genre,'Fiction, Fantasy');
    assert(cover(added).includes('≈ 215 pages'));
    assert(scene(added).includes('data-jacket="34"'));
    assert(valid(JSON.parse(JSON.stringify(state))));
    const own={...added,total:199,coverId:0,image:'data:image/jpeg;base64,AA'};
    applyRecord(own,openRecord({title:'New Book',author_name:['Jane Writer'],cover_i:88,number_of_pages_median:252}));
    assert.equal(own.total,199);
    assert.equal(own.coverId,0);
    assert.equal(coverURLs(own).length,0);
    const custom={...added,coverId:0,designed:true};
    assert(!needsArt(custom));
    assert(jacket(custom).includes('Jane Writer'));
    assert(!matchesBook(added,openRecord({title:'New Book',author_name:['Wrong Author']})));
    assert(!matchesBook(added,openRecord({title:'Other Book',author_name:['Jane Writer']})));
  `);
  context.fetch=async url=>({ok:true,json:async()=>url.includes('/isbn/')?
    {title:'Catalog edition',number_of_pages:412,covers:[1234]}:
    {docs:[{title:'Catalog edition',author_name:['Example Author'],isbn:['9780393609394'],number_of_pages_median:220}]}});
  await run(`(async()=>{
    const item={...fresh(66),title:'9780393609394'};
    const record=await catalogRecord(item);
    assert.equal(record.total,412);
    assert(applyRecord(item,record));
    assert.equal(item.title,'Catalog edition');
    assert.equal(item.author,'Example Author');
    assert.equal(item.coverISBN,'9780393609394');
    assert.equal(item.coverId,1234);
    assert.equal(item.total,412);
  })()`);
  context.fetch=async url=>({ok:true,json:async()=>({items:[{id:'g_book',volumeInfo:{
    title:'New Book',authors:['Jane Writer'],pageCount:300,imageLinks:{thumbnail:'thumbnail'}
  }}]})});
  await run(`(async()=>{
    const item={...fresh(99),title:'New Book',author:'Jane Writer'};
    const record=await catalogRecord(item,'test-key');
    assert(applyRecord(item,record));
    assert.equal(item.pageSource,'Google Books');
    assert.equal(item.total,300);
    assert(coverURLs(item)[0].includes('books.google.com/books/content?id=g_book'));
  })()`);
  context.fetch=async()=>{throw Error('offline')};
  assert.equal(await run("catalogRecord({...fresh(91),title:'No Match'},'test-key')"),undefined);
  let complete;
  context.fetch=()=>new Promise(resolve=>complete=resolve);
  run(`
    const delayed={...fresh(92),title:'Old title',author:'J Smith'};
    state.books.push(delayed);
    queueInfo(delayed);
    delayed.title='New title';
  `);
  complete({ok:true,json:async()=>({docs:[{title:'Old title',author_name:['J Smith'],cover_i:11,number_of_pages_median:222}]})});
  await new Promise(resolve=>setImmediate(resolve));
  run("assert.equal(delayed.total,0);assert(!delayed.coverId);");
  const manifest=JSON.parse(read('manifest.webmanifest'));
  for(const icon of manifest.icons){
    const bytes=fs.readFileSync(icon.src);
    assert.equal(bytes.readUInt32BE(16)+'x'+bytes.readUInt32BE(20),icon.sizes);
  }
  const handlers={};
  const worker=vm.createContext({self:{registration:{scope:'https://example.org/'},addEventListener:(k,v)=>handlers[k]=v}});
  vm.runInContext(read('sw.js'),worker);
  const cache=vm.runInContext('files',worker);
  for(const file of cache)assert(fs.existsSync(file),file);
  for(const [,file] of read('index.html').matchAll(/(?:src|href)="([^"]+)"/g))assert(cache.includes('./'+file),file);
  assert(handlers.fetch&&handlers.install&&handlers.activate);
  const url=requests[0];
  worker.caches={match:async req=>saved.get(req.url)};
  let reply;
  handlers.fetch({request:{url,method:'GET',mode:'no-cors',destination:'image'},respondWith:p=>reply=p});
  assert.equal((await reply).url,url);
  console.log('Passed library, automatic lookup, overrides, fallback covers, page counts, offline cache and PWA simulations.');
});
