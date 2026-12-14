// Bounded persistent audio cache. No model data is stored here.
export const AUDIO_CACHE='dgt-pronunciation-audio-v1';
export function monotonicGreek(word){
 return word.normalize('NFD').replace(/[\u0300\u0342]/g,'\u0301').replace(/[\u0313\u0314\u0345]/g,'').normalize('NFC');
}
export function audioKey(config,options){
 return JSON.stringify([1,config,options]);
}
export function oldestFirst(entries){return [...entries].sort((a,b)=>a.used-b.used||a.url.localeCompare(b.url));}
export function evictionPlan(entries,limit){
 const ordered=oldestFirst(entries);let total=ordered.reduce((n,e)=>n+e.bytes,0);const remove=[];
 for(const e of ordered){if(total<=limit)break;remove.push(e.url);total-=e.bytes;}
 return {remove,total};
}
export class WordAudioCache{
 constructor(storage,base){this.storage=storage;this.base=base;}
 async url(key){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
  return new URL('word-audio-cache/'+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join(''),this.base).href;
 }
 async entries(c){
  const out=[];
  for(const req of await c.keys()){
   const r=await c.match(req);
   const bytes=Number(r?.headers.get('x-audio-bytes')),used=Number(r?.headers.get('x-audio-used'));
   if(!r||!Number.isSafeInteger(bytes)||bytes<=0||!Number.isFinite(used)){await c.delete(req);continue;}
   out.push({url:req.url,bytes,used});
  }return out;
 }
 async get(key){
  const c=await this.storage.open(AUDIO_CACHE),url=await this.url(key),r=await c.match(url);
  if(!r)return null;
  const blob=await r.blob(),headers=new Headers(r.headers);
  if(blob.size!==Number(headers.get('x-audio-bytes'))||blob.type!=='audio/wav'){await c.delete(url);return null;}
  headers.set('x-audio-used',String(Date.now()));
  // A failed touch must not prevent playback of an existing recording.
  try{await c.put(url,new Response(blob,{headers}));}catch{}
  return blob;
 }
 async put(key,blob,limit){
  if(!Number.isFinite(limit)||limit<=0||blob.size>limit)return;
  const c=await this.storage.open(AUDIO_CACHE),url=await this.url(key);
  const e=(await this.entries(c)).filter(x=>x.url!==url);
  const plan=evictionPlan(e,limit-blob.size);
  for(const u of plan.remove)await c.delete(u);
  await c.put(url,new Response(blob,{headers:{'Content-Type':blob.type,'x-audio-bytes':String(blob.size),'x-audio-used':String(Date.now())}}));
 }
 async trim(limit){
  const c=await this.storage.open(AUDIO_CACHE),plan=evictionPlan(await this.entries(c),limit);
  for(const u of plan.remove)await c.delete(u);
 }
 async usage(){const c=await this.storage.open(AUDIO_CACHE),entries=await this.entries(c);return {count:entries.length,bytes:entries.reduce((n,e)=>n+e.bytes,0)};}
 async clear(){await this.storage.delete(AUDIO_CACHE);}
}
