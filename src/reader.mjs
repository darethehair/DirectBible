import {openSnapshot} from "./adapters.mjs";
import {traditions} from "./catalog.mjs";
const $=id=>document.getElementById(id);
const book=$("book"),tradition=$("tradition"),chapter=$("chapter"),verse=$("verse"),passage=$("passage"),status=$("status");
let db, refs=[], ntData=null, sequence=0;
function options(select,items,preferred){
 select.replaceChildren(...items.map(([value,label])=>new Option(label,value)));
 if(items.some(([v])=>String(v)===String(preferred)))select.value=preferred;
 select.disabled=!items.length;
}
function textLayer(card,key,label,value,language="en",direction="ltr"){
 const section=document.createElement("div");section.className="layer";section.dataset.layer=key;
 const heading=document.createElement("div");heading.className="layer-label";heading.textContent=label;
 const text=document.createElement("div");text.className="layer-text";text.lang=language;text.dir=direction;
 text.textContent=typeof value==="string"?value:"Layer unavailable";
 section.append(heading,text);card.append(section);
}
function applyLayers(){
 for(const input of document.querySelectorAll("[data-layer][type=checkbox]"))
 for(const layer of passage.querySelectorAll(".layer[data-layer='"+input.dataset.layer+"']"))layer.hidden=!input.checked;
}
function show(title,row,t,target=passage){
 const card=document.createElement("article");card.className="verse-card";
 const h=document.createElement("h2");h.textContent=title+" · "+traditions[t].label;card.append(h);
 if(t==="nt"){
   textLayer(card,"original","Original Greek",row.greek,"grc");
   const translit=typeof row.transliteration==="string"?row.transliteration:typeof row.translit==="string"?row.translit:undefined;
   textLayer(card,"transliteration","Transliteration",translit);
   textLayer(card,"literal","Literal English",row.literal);
   textLayer(card,"direct","Direct English",row.dgt);
 }else{
   const langs=new Set((row.source_tokens||[]).map(x=>x.language).filter(Boolean));
   const lang=t==="lxx"?"grc":langs.size===1?[...langs][0]:"hbo";
   textLayer(card,"original","Original text",row.source_text,lang,traditions[t].direction);
   for(const [key,label] of [["transliteration","Transliteration"],["literal","Literal English"],["direct","Direct English"]]){
     const value=row.layers?.[key];textLayer(card,key,label,typeof value==="string"?value:value?.text);
   }
 }
 target.append(card);
}
function selectedBook(){return db.catalog.books.find(b=>b.slug===book.value)}
async function update(level){
 const token=++sequence;passage.setAttribute("aria-busy","true");status.textContent="Loading selection…";
 try{
 const b=selectedBook();if(!b)return;
 if(level==="book"){
   options(tradition,b.available.map(t=>[t,traditions[t].label]),tradition.value);
   $("parallel").disabled=!(b.available.includes("mt")&&b.available.includes("lxx"));
   if(!b.available.length){options(chapter,[]);options(verse,[]);passage.replaceChildren();status.textContent="This book is not available in the imported snapshot.";return}
 }
 const t=tradition.value;
 if(level==="book"||level==="tradition"){
   if(t==="nt"){
     const entries=await db.ntChapters(b.slug);if(token!==sequence)return;
     options(chapter,entries.map(c=>[String(c.chapter),String(c.chapter)]));
   }else{
     refs=db.otReferences(b.nativeBook,t);
     options(chapter,[...new Set(refs.map(r=>r.chapter))].map(c=>[c,c]));
   }
 }
 if(level!=="verse"){
   if(t==="nt"){
     const data=await db.ntChapter(b.slug,Number(chapter.value));if(token!==sequence)return;
     ntData=data;options(verse,(data?.verses||[]).map(v=>[String(v.v),String(v.v)]));
   }else options(verse,refs.filter(r=>r.chapter===chapter.value).map(r=>[r.id,r.verse]));
 }
 if(!verse.value){passage.replaceChildren();status.textContent="No verse available.";return}
 const row=t==="nt"?ntData?.verses.find(v=>String(v.v)===verse.value):await db.otVerse(verse.value);
 if(token!==sequence)return;
 if(!row){passage.replaceChildren();status.textContent="Verse unavailable.";return}
 const ref=t==="nt"?null:refs.find(r=>r.id===verse.value);
 passage.replaceChildren();
 passage.classList.remove("parallel");
 if(ref&&$("parallel").checked&&!$("parallel").disabled){
   const mappings=(await db.correspondence()).filter(m=>Array.isArray(m[t])&&m[t].includes(row.id));
   if(token!==sequence)return;
   if(mappings.length){
     const columns=await Promise.all(["mt","lxx"].map(async side=>{
       const ids=[...new Set(mappings.flatMap(m=>m[side]||[]))];
       const rows=await Promise.all(ids.map(id=>db.otVerse(id)));
       return {side,rows,ids};
     }));
     if(token!==sequence)return;
     passage.classList.add("parallel");
     for(const {side,rows,ids} of columns){
       const column=document.createElement("div");column.dataset.tradition=side;
       if(!rows.length){const p=document.createElement("p");p.textContent="No corresponding "+traditions[side].label+" record.";column.append(p)}
       rows.forEach((v,i)=>{if(v)show(v.native_reference,v,side,column);else{const p=document.createElement("p");p.textContent="Unavailable: "+ids[i];column.append(p)}});
       passage.append(column);
     }
   }else{show(b.name+" "+chapter.value+":"+ref.verse,row,t);const p=document.createElement("p");p.textContent="No explicit correspondence recorded for this verse.";passage.append(p)}
 }else show(b.name+" "+chapter.value+":"+(ref?.verse??verse.value),row,t);
 applyLayers();
 if(ref&&!passage.classList.contains("parallel")){const native=document.createElement("p");native.className="native-reference";native.textContent="Native reference: "+row.native_reference;passage.querySelector("h2").after(native);}
 passage.dataset.book=b.slug;passage.dataset.tradition=t;passage.dataset.chapter=chapter.value;passage.dataset.verse=verse.value;
 status.textContent="Loaded from verified snapshot.";
 }catch(e){if(token===sequence){passage.replaceChildren();status.textContent=e.message}}
 finally{if(token===sequence)passage.setAttribute("aria-busy","false")}
}
for(const [element,level] of [[book,"book"],[tradition,"tradition"],[chapter,"chapter"],[verse,"verse"]])element.addEventListener("change",()=>update(level));
for(const input of document.querySelectorAll("[data-layer][type=checkbox]"))input.addEventListener("change",applyLayers);
$("parallel").addEventListener("change",()=>update("verse"));
try{
 db=await openSnapshot(new URL("../snapshot/",import.meta.url));
 options(book,db.catalog.books.map(b=>[b.slug,b.name+(b.available.length?"":" (unavailable)")]),"john");
 $("provenance").textContent=JSON.stringify({ntRevision:db.snapshot.ntRevision,otIndexSha256:db.snapshot.otIndexSha256,ntVerses:db.snapshot.ntVerses,otNativeRecords:db.snapshot.otNativeRecords,unmappedNativeBooks:db.catalog.unmappedNativeBooks},null,2);
 await update("book");
}catch(e){status.textContent="No usable Scripture snapshot: "+e.message+". Generate a verified snapshot before running this prototype.";passage.setAttribute("aria-busy","false")}
