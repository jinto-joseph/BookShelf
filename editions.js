// Identify starter editions by title, not by position in a user's saved library.
// URLs without a provider shortcut are the jacket links from the catalog pages.
const editions = new Map([
  ['Moondust','9780007155415'],
  ['The Power of Your Subconscious Mind','9781585427680','prh'],
  ['Scientific Hypnotism','9781258142896'],
  ['Therapy','9780345540201','prh'],
  ['It Starts With Us','9781668001226','https://d28hgpri8am2if.cloudfront.net/book_images/onix/cvr9781668001226/it-starts-with-us-9781668001226_lg.jpg'],
  ['It Ends With Us','9781501110368','https://d28hgpri8am2if.cloudfront.net/book_images/onix/cvr9781501110368/it-ends-with-us-9781501110368_lg.jpg'],
  ['Inkheart','9780439709101'],
  ['How to Win Friends and Influence People','9780671027032','https://d28hgpri8am2if.cloudfront.net/book_images/onix/cvr9780671027032/how-to-win-friends-and-influence-people-9780671027032_lg.jpg'],
  ['Aarum Kaanatha Yudhangal','9789376881147','https://www.mbibooks.com/mbibooks_details/uploads/2026/01/Aarum-Kaanatha-Yudhangal-Cover-Front-1-scaled-450x691.jpg'],
  ['Rathri 12nu Shesham','9789364876100','https://iphbooks.com/storage/product/rathri-12-nu-shesham-838/rathri-12-nu-shesham-838-large.webp'],
  ["Sophie's World",'9780374530716','macmillan'],
  ['Ettavum Priyapetta Ennodu','9788196510565','https://www.mbibooks.com/mbibooks_details/uploads/2024/01/2A-1-450x691.jpg','https://www.klickbooks.com/uploads/books/ettavum-priyappetta-ennodu-5531.jpg'],
  ['Ikigai','9780143130727','prh'],
  ['The Alchemist','9780062315007'],
  ['A Brief History of Time','9780553380163','prh'],
  ['Premanagaram','9789354821875','https://dcbooks.com/wp-content/uploads/2025/07/PREMANAGARAM.jpg'],
  ['Ouija Board','9789357325073','https://d1af37c1pl2nfl.cloudfront.net/images/books/kpk/front/ouija-boardte.jpg'],
  ['Psychotherapy of Everyday Life','9783540157670','https://media.springernature.com/full/springer-static/cover/book/978-3-642-61621-1.jpg'],
  ['Orikkal','9788171309344','https://d1af37c1pl2nfl.cloudfront.net/images/books/dcb/front/orikkal.jpg'],
  ['More Days at the Morisaki Bookshop','9780063278714'],
  ['Ettavum Priyapetta Ninnodu','9788199482463','https://www.mbibooks.com/mbibooks_details/uploads/2025/11/ettaVUM.jpg'],
  ['Ram C/O Anandhi','9788126475568','https://d1af37c1pl2nfl.cloudfront.net/images/books/dcb/front/ram-c-o-anandi.jpg'],
  ['Human Croquet','9780552996198','https://cdn.penguin.co.uk/dam-assets/books/9780552996198/9780552996198-jacket-large.jpg'],
  ['Sneham Kamam Branthu','9789356433496','https://www.mbibooks.com/mbibooks_details/uploads/2023/01/A11.jpg'],
  ['Whispering to Witches','9781582346991'],
  ['Quantum Leap: The Wall','9780441000159'],
  ['Astrophysics for People in a Hurry','9780393609394'],
  ['A Short History of Nearly Everything','9780767908184','prh'],
  ['Atomic Habits','9780735211292','prh'],
  ['The Psychology of Money','9780857197689','https://ik.imagekit.io/panmac/tr:w-640/edition/9780857197689.jpg'],
  ['Talk Like TED','9781250041128','macmillan'],
  ['20 Great Indians','','https://ehutti.co.uk/wp-content/uploads/2025/09/51Ffos-qm9L._SY445_SX342_.jpg'],
  ['Fresh From The Word 2025','9780281090525','https://spckpublishing.co.uk/media/catalog/product/cache/cb3521e067d2c6b88107646df6ae4ecd/9/7/9780281090525.jpg']
].map(([title,isbn,...sources])=>[title,{isbn,sources}]));

function isbn10(isbn){
  if(!isbn.startsWith('978'))return '';
  const digits=isbn.slice(3,12);
  const remainder=[...digits].reduce((sum,d,i)=>sum+Number(d)*(10-i),0)%11;
  return digits+'0123456789X'[(11-remainder)%11];
}

function editionURLs({isbn,sources=[]}){
  const providers={
    prh:'https://images3.penguinrandomhouse.com/cover/'+isbn,
    macmillan:'https://mpd-biblio-covers.imgix.net/'+isbn+'.jpg?w=480'
  };
  const urls=sources.map(source=>providers[source]||source);
  if(isbn){
    urls.push('https://covers.openlibrary.org/b/isbn/'+isbn+'-L.jpg?default=false');
    const asin=isbn10(isbn);
    if(asin)urls.push('https://images-na.ssl-images-amazon.com/images/P/'+asin+'.01.LZZZZZZZ.jpg');
  }
  return urls;
}

// Only use a built-in match when both fields agree. Deleted IDs may be reused.
function normalizeBookText(value){
  return value.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
}
function bookKey(title,author){
  return normalizeBookText(title)+'|'+normalizeBookText(author);
}
const starterEditions=new Map(collection.map(([title,author])=>[bookKey(title,author),editions.get(title)]));
function starterEdition(title,author){
  return starterEditions.get(bookKey(title,author));
}

function libraryURLs(id){
  return ['L','M'].map(size=>'https://covers.openlibrary.org/b/id/'+id+'-'+size+'.jpg?default=false');
}
function coverURLs(b){
  if(b.image||b.designed===true)return [];
  const urls=[];
  if(typeof b.googleId==='string'&&/^[\w-]{1,64}$/.test(b.googleId)){
    urls.push('https://books.google.com/books/content?id='+b.googleId+'&printsec=frontcover&img=1&zoom=1&source=gbs_api');
  }
  if(Number.isSafeInteger(b.coverId)&&b.coverId>0)urls.push(...libraryURLs(b.coverId));
  const edition=starterEdition(b.title,b.author);
  const isbn=normalizeISBN(b.coverISBN)||normalizeISBN(b.title);
  if(isbn&&isbn!==edition?.isbn)urls.push(...editionURLs({isbn}));
  else if(edition)urls.push(...editionURLs(edition));
  return urls;
}

function normalizeISBN(value){
  const isbn=String(value||'').replace(/[\s-]/g,'').toUpperCase();
  if(/^\d{9}[\dX]$/.test(isbn)){
    const sum=[...isbn].reduce((n,d,i)=>n+(10-i)*(d==='X'?10:Number(d)),0);
    if(sum%11)return '';
    const prefix='978'+isbn.slice(0,9);
    return prefix+isbnCheckDigit(prefix);
  }
  return /^97[89]\d{10}$/.test(isbn)&&isbnCheckDigit(isbn.slice(0,12))===Number(isbn[12])?isbn:'';
}
function isbnCheckDigit(prefix){
  const sum=[...prefix].reduce((n,d,i)=>n+Number(d)*(i%2?3:1),0);
  return (10-sum%10)%10;
}
