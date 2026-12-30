const shelves = [
  ["Reading", "#20baff", "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"],
  ["Wishlist", "#e060db", "M5 3h14v18l-7-5-7 5Z"],
  ["Finished", "#ffb21a", "M21 11a9 9 0 1 1-5-7M8 11l4 4L22 4"],
  ["My Library", "#ff904b", "M3 4h5v16H3zM10 4h4v16h-4zM16 5l3-1 3 15-3 1z"]
];
const defaults = {13:0, 6:1, 7:1, 14:1, 30:1, 22:2, 23:2, 25:2};
shelves.push(['Paused','#9abafa','M8 4v16M16 4v16'],['Did not finish','#cc9685','M5 5l14 14M19 5L5 19']);
const genres = [
  'Science, Biography','Fiction, Novels, Horror','Self-help, Psychology','Psychology',
  'Fiction, Novels, Thriller','Fiction, Novels, Romance','Fiction, Novels, Romance',
  'Fiction, Novels, Fantasy','Self-help, Communication','Essays, Self-help',
  'Fiction, Horror, Thriller','Fiction, Novels, Philosophy','Fiction, Novels, Romance',
  'Self-help, Philosophy','Fiction, Novels, Philosophy','Science','Fiction, Novels, Romance',
  'Fiction, Horror, Thriller','Psychology, Self-help','Biography, Memoir',
  'Fiction, Novels','Fiction, Novels, Romance','Fiction, Novels, Romance','Fiction, Novels',
  'Essays, Relationships','Fiction, Novels, Fantasy','Fiction, Novels, Science fiction',
  'Science','Science, History','Self-help','Finance, Psychology','Communication, Self-help',
  'Biography, History','Spirituality'
];
const rules = {
  'Science fiction': /science fiction|sci-fi|space opera|dystopia/i,
  Fantasy:/fantasy|wizard|dragon|magic|witch/i, Horror:/horror|ghost|vampire|dracula/i,
  Thriller:/thriller|murder|detective|mystery|suspense/i, Romance:/romance|romantic|love story/i,
  Novels:/\bnovels?\b/i, Fiction:/\bfiction\b|short stories/i,
  'Self-help':/self[- ]help|personal (growth|development)|habits?|productivity|motivation|mindfulness|how to/i,
  Psychology:/psycholog|hypno|subconscious|psychotherapy/i, Finance:/finance|money|investing|wealth/i,
  Biography:/biograph|memoir|life of/i, History:/history|historical/i,
  Philosophy:/philosoph|stoicism/i, Science:/astronomy|physics|biology|cosmos|\bscience\b(?! fiction)/i,
  Spirituality:/religion|spiritual|bible|devotional/i, Poetry:/poems?|poetry/i,
  Technology:/computers?|programming|software|machine learning/i, Communication:/communication|public speaking/i,
  Business:/business|leadership|entrepreneur/i, Essays:/essays/i
};
function tags(value) {
  return [...new Set(value.split(',').map(s=>s.trim()).filter(Boolean))];
}
function classify(title,subjects=''){
  const i=collection.findIndex(([name])=>name.toLowerCase()===title.trim().toLowerCase());
  if(i>=0) return genres[i];
  const text=(title+' '+subjects).replace(/non[- ]?fiction/gi,'');
  const list=Object.keys(rules).filter(k=>rules[k].test(text));
  if(list.some(k=>['Novels','Fantasy','Romance','Thriller','Horror','Science fiction'].includes(k))) list.unshift('Fiction');
  return [...new Set(list)].slice(0,5).join(', ') || 'Uncategorized';
}
function fresh(index){
  return {index,title:'',author:'',genre:'',shelf:3,rating:0,total:0,page:0,marks:[],logs:[],
    review:'',favorite:false,finished:'',image:'',subjects:'',timer:0};
}
function seed(old={}){
  return {goal:12,books:collection.map(([title,author],i)=>({
    ...fresh(i),title,author,genre:genres[i],shelf:old[title]?.shelf??defaults[i+1]??3,rating:old[title]?.rating??0
  }))};
}
function today(date=new Date()){
  return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
function elapsed(book){
  return book.timer ? Math.max(0,Math.floor((Date.now()-book.timer)/1000)) : 0;
}
function logProgress(b,page,seconds,date=today()){
  const pages=Math.max(0,page-b.page);
  if(pages||seconds) b.logs.push({date,pages,seconds});
  b.page=page;
  b.timer=0;
  if(b.total && page===b.total){
    b.shelf=2;
    b.finished=date;
  }else if(pages||seconds){
    b.shelf=0;
    b.finished='';
  }
}
function measures(books){
  const logs=books.flatMap(b=>b.logs);
  const pages=logs.reduce((s,l)=>s+l.pages,0);
  const seconds=logs.reduce((s,l)=>s+l.seconds,0);
  const timed=logs.filter(l=>l.seconds&&l.pages);
  const speed=timed.length?Math.round(3600*timed.reduce((s,l)=>s+l.pages,0)/timed.reduce((s,l)=>s+l.seconds,0)):0;
  const days=new Set(logs.map(l=>l.date));
  const d=new Date();
  if(!days.has(today(d))) d.setDate(d.getDate()-1);
  let streak=0;
  while(days.has(today(d))){streak++; d.setDate(d.getDate()-1);}
  return {pages,seconds,speed,streak};
}
