import {catalog,nativeIdentity,nativeReferences} from "./catalog.mjs";

export async function openSnapshot(base,fetcher=fetch){
 const root=new URL(base);
 async function bytes(path){
   const url=new URL(path,root);
   if(!url.href.startsWith(root.href))throw Error("Unsafe snapshot path");
   const r=await fetcher(url);
   if(!r.ok)throw Error("Snapshot unavailable: "+path+" ("+r.status+")");
   return new Uint8Array(await r.arrayBuffer());
 }
 async function json(path){return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await bytes(path)))}
 const snapshot=await json("snapshot.json");
 if(snapshot.format!==1||!snapshot.files)throw Error("Invalid snapshot manifest");
 async function verified(path){
   const expected=snapshot.files[path];
   if(!/^[a-f0-9]{64}$/.test(expected||""))throw Error("Unlisted snapshot file: "+path);
   const data=await bytes(path);
   const actual=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),x=>x.toString(16).padStart(2,"0")).join("");
   if(actual!==expected)throw Error("Snapshot checksum mismatch: "+path);
   return data;
 }
 async function verifiedJson(path){return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await verified(path)))}
 const nt=await verifiedJson("nt/data/books.json"),ot=await verifiedJson("ot/index.json");
 const nav=new Map(ot.navigation.map(v=>[v.id,v]));
 if(nav.size!==ot.navigation.length)throw Error("Duplicate native reference");
 const chapters=new Map();
 let currentBook=null,currentRecords=null,pending=null;
 async function ntChapter(slug,chapter){
   if(!nt.books.some(b=>b.slug===slug))throw Error("Unknown NT book");
   if(!Number.isSafeInteger(chapter)||chapter<1)throw Error("Invalid NT chapter");
   if(!chapters.has(slug))chapters.set(slug,await verifiedJson("nt/data/"+slug+"/manifest.json"));
   const entry=chapters.get(slug).chapters.find(c=>c.chapter===chapter);
   if(!entry)return null;
   return verifiedJson("nt/data/"+slug+"/"+entry.file);
 }
 async function readPart(part,field){
   if(!new RegExp("^"+field+"-[a-f0-9]{64}\\.json\\.gz$").test(part.file))throw Error("Invalid OT part");
   const data=await verified("ot/"+part.file);
   const decoded=new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"));
   const rows=await new Response(decoded).json();
   if(!Array.isArray(rows)||rows.length!==part.count)throw Error("Incomplete OT part");
   return rows;
 }
 async function otBook(book){
   if(currentBook===book)return currentRecords;
   if(pending){await pending;return otBook(book)}
   const parts=ot.parts.verses.filter(p=>p.book===book);
   if(!parts.length)return new Map();
   pending=(async()=>{
     const records=new Map();
     for(const part of parts)for(const v of await readPart(part,"verses")){
       if(records.has(v.id)||nativeIdentity(v.id).book!==book||nav.get(v.id)?.native_reference!==v.native_reference)throw Error("OT native identity mismatch");
       records.set(v.id,v);
     }
     const expected=ot.navigation.filter(v=>nativeIdentity(v.id).book===book);
     if(records.size!==expected.length||expected.some(v=>!records.has(v.id)))throw Error("Incomplete OT book");
     currentBook=book;currentRecords=records;
   })();
   try{await pending;return currentRecords}finally{pending=null}
 }
 let correspondencePromise;
 return {
   snapshot,catalog:catalog(nt.books,ot.navigation),
   async ntChapters(slug){if(!nt.books.some(b=>b.slug===slug))return [];if(!chapters.has(slug))chapters.set(slug,await verifiedJson("nt/data/"+slug+"/manifest.json"));return chapters.get(slug).chapters},
   ntChapter,
   otReferences:(book,tradition)=>nativeReferences(ot.navigation,book,tradition),
   async otVerse(id){if(!nav.has(id))return null;return (await otBook(nativeIdentity(id).book)).get(id)||null},
   async correspondence(){if(!correspondencePromise)correspondencePromise=(async()=>{const rows=[];for(const p of ot.parts.correspondence)rows.push(...await readPart(p,"correspondence"));return rows})();try{return await correspondencePromise}catch(e){correspondencePromise=null;throw e}}
 };
}
