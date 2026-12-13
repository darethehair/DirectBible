// Navigation order is independent of source storage order and native versification.
const OT = [
["Gen","Genesis","genesis"],["Exod","Exodus","exodus"],["Lev","Leviticus","leviticus"],["Num","Numbers","numbers"],["Deut","Deuteronomy","deuteronomy"],
["Josh","Joshua","joshua"],["Judg","Judges","judges"],["Ruth","Ruth","ruth"],["1Sam","1 Samuel","1samuel"],["2Sam","2 Samuel","2samuel"],
["1Kgs","1 Kings","1kings"],["2Kgs","2 Kings","2kings"],["1Chr","1 Chronicles","1chronicles"],["2Chr","2 Chronicles","2chronicles"],["Ezra","Ezra","ezra"],["Neh","Nehemiah","nehemiah"],["Esth","Esther","esther"],
["Job","Job","job"],["Ps","Psalms","psalms"],["Prov","Proverbs","proverbs"],["Eccl","Ecclesiastes","ecclesiastes"],["Song","Song of Songs","songofsongs"],
["Isa","Isaiah","isaiah"],["Jer","Jeremiah","jeremiah"],["Lam","Lamentations","lamentations"],["Ezek","Ezekiel","ezekiel"],["Dan","Daniel","daniel"],
["Hos","Hosea","hosea"],["Joel","Joel","joel"],["Amos","Amos","amos"],["Obad","Obadiah","obadiah"],["Jonah","Jonah","jonah"],["Mic","Micah","micah"],["Nah","Nahum","nahum"],["Hab","Habakkuk","habakkuk"],["Zeph","Zephaniah","zephaniah"],["Hag","Haggai","haggai"],["Zech","Zechariah","zechariah"],["Mal","Malachi","malachi"]
];
export const traditions=Object.freeze({
 nt:Object.freeze({label:"Greek NT",languages:["grc"],direction:"ltr"}),
 mt:Object.freeze({label:"Hebrew MT",languages:["hbo","arc"],direction:"rtl"}),
 lxx:Object.freeze({label:"Greek LXX",languages:["grc"],direction:"ltr"})
});
export function nativeIdentity(id){
 if(typeof id!=="string") throw Error("Invalid native ID");
 const parts=id.split("/");
 if(parts.length<5||!["mt","lxx"].includes(parts[0])||parts.some(x=>!x||x==="."||x==="..")) throw Error("Invalid OT native ID: "+id);
 const [tradition,edition,book,chapter,verse,...segments]=parts;
 return {id,tradition,edition,book,chapter,verse: [verse,...segments].join("/"),segments};
}
export function catalog(ntBooks,otNavigation){
 const availability=new Map();
 for(const record of otNavigation){
   const ref=nativeIdentity(record.id);
   if(!availability.has(ref.book)) availability.set(ref.book,new Set());
   availability.get(ref.book).add(ref.tradition);
 }
 const known=new Set(OT.map(b=>b[0]));
 const books=OT.map(([nativeBook,name,slug])=>({name,slug,nativeBook,testament:"ot",available:[...(availability.get(nativeBook)||[])].sort()}));
 for(const b of ntBooks) books.push({name:b.name,slug:b.slug,testament:"nt",available:["nt"],aliases:[...(b.aliases||[])]});
 if(new Set(books.map(b=>b.slug)).size!==books.length)throw Error("Duplicate canonical book slug");
 return {books,unmappedNativeBooks:[...availability.keys()].filter(b=>!known.has(b))};
}
export function nativeReferences(navigation,book,tradition){
 return navigation.filter(v=>{const r=nativeIdentity(v.id);return r.book===book&&r.tradition===tradition}).map(v=>({...nativeIdentity(v.id),label:v.native_reference}));
}
