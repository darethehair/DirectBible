// Verified per-verse endpoint: no fallback to a different narrator or witness.
const TAG='recorded-english-v1';
const PIN='c825f07ab91f40ca72caff82428db9490ed939fc9bafa6d67d4b6441a9ba9594';
const CACHE='directbible-verified-recorded-streams-v1';
const shaPattern=/^[a-f0-9]{64}$/;
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
function validOpus(buffer){
 const d=new Uint8Array(buffer);let o=0,last=0;
 while(o<d.length){if(o+27>d.length||d[o]!==79||d[o+1]!==103||d[o+2]!==103||d[o+3]!==83||d[o+4]!==0)return false;
  last=d[o+5];const p=o+27+d[o+26];if(p>d.length)return false;let length=0;for(let i=o+27;i<p;i++)length+=d[i];
  if(o===0&&(!(last&2)||length<19||new TextDecoder().decode(d.subarray(p,p+8))!=='OpusHead'||!d[p+9]))return false;
  o=p+length;if(o>d.length)return false;
 }return o===d.length&&!!(last&4);
}
export function createRecordedStreams(base=new URL('/DirectBible-Audio/',location.origin)){
 let catalog;const books=new Map();
 const cache=()=>globalThis.caches?.open(CACHE).catch(()=>null);
 async function checked(url,expected,{limit=8*1024*1024,signal,bytes,opus=false,save=false}={}){
  signal?.throwIfAborted();const store=await cache();
  const verify=async r=>{if(!r?.ok)return null;const data=await r.arrayBuffer();signal?.throwIfAborted();if(data.byteLength>limit||(bytes!==undefined&&data.byteLength!==bytes)||await hash(data)!==expected||opus&&!validOpus(data))throw Error('Recorded audio checksum or format mismatch.');return data};
  const hit=await store?.match(url);
  if(hit){try{return await verify(hit)}catch(e){signal?.throwIfAborted();await store.delete(url);if(!navigator.onLine)throw e}}
  const r=await fetch(url,{signal,credentials:'omit'});if(!r.ok)throw Error('Recorded audio unavailable ('+r.status+'). No other narrator was substituted.');
  const data=await verify(r);if(!data)throw Error('Recorded audio unavailable.');
  if(save&&store)await store.put(url,new Response(data,{headers:{'Content-Type':opus?'audio/ogg; codecs=opus':'application/json'}}));
  return data;
 }
 async function loadCatalog(){
  if(!catalog)catalog=(async()=>{const data=JSON.parse(new TextDecoder().decode(await checked(new URL('catalog.json',base),PIN,{limit:128*1024,save:true})));if(data.schema!==1||data.packs.length!==66)throw Error('Recording catalog mismatch.');return data.packs})().catch(e=>{catalog=null;throw e});
  return catalog;
 }
 async function manifest(witness,book){
  if(!['mt','nt'].includes(witness)||!/^\w{1,12}$/.test(book))throw Error('No recordings available for this witness.');
  const id=witness+'/'+book;
  if(!books.has(id))books.set(id,(async()=>{
   const row=(await loadCatalog()).find(x=>x.witness===witness&&(x.book===book||x.slug===book));if(!row)throw Error('This book has no recorded audio.');
   const root=new URL(TAG+'/'+witness+'/'+row.book+'/',base);
   const m=JSON.parse(new TextDecoder().decode(await checked(new URL('manifest.json',root),row.manifestSha256,{save:true})));
   if(m.book!==row.book||m.recordings.length!==row.recorded||m.narrator?.format!=='opus'||m.narrator.id!==(witness==='mt'?'personal-db-darethehair-mt':'personal-dgt-darren'))throw Error('Recorded manifest mismatch.');
   const clips=new Map();
   for(const v of m.recordings){
    const mat=v.nativeId?.match(/^(mt\/wlc|nt\/dgt)\/([A-Za-z0-9]+)\/([1-9]\d*)\/([1-9]\d*)([A-Za-z]?)(?:\/(p[1-9]\d*))?$/);
    if(!mat||mat[1]!== (witness==='mt'?'mt/wlc':'nt/dgt')||mat[2]!==row.book||clips.has(v.nativeId)||!shaPattern.test(v.textSha256)||!shaPattern.test(v.audioSha256)||!Number.isSafeInteger(v.bytes)||v.bytes<1||v.bytes>32*1024*1024)throw Error('Recorded manifest entry mismatch.');
    const path=row.book+'/'+mat[3].padStart(3,'0')+'/'+mat[4].padStart(3,'0')+mat[5]+(mat[6]?'-'+mat[6]:'')+'.opus';
    if(path!==v.path)throw Error('Recorded path mismatch.');
    clips.set(v.nativeId,v);
   }
   return {root,row,clips};
  })().catch(e=>{books.delete(id);throw e}));return books.get(id);
 }
 async function clip(m,nativeId,text,{signal,save=true}={}){
  const entry=m.clips.get(nativeId);if(!entry||typeof text!=='string'||await hash(new TextEncoder().encode(text))!==entry.textSha256)throw Error('Recording missing or Scripture text changed. No other narrator was substituted.');
  signal?.throwIfAborted();
  return new Blob([await checked(new URL(entry.path,m.root),entry.audioSha256,{limit:entry.bytes,bytes:entry.bytes,opus:true,save,signal})],{type:'audio/ogg; codecs=opus'});
 }
 return {manifest,clip};
}
