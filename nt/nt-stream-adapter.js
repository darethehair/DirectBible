// Install before app.js, after the unchanged native registry and audio player.
(()=>{
 'use strict';
 const id='personal-db-stream-nt',localId='personal-dgt-darren';
 const narrator={id,name:'Darethehair · Recorded NT English · Stream',origin:'stream',corpus:AUDIO_CORPUS,corpusVersion:AUDIO_CORPUS_VERSION,layer:'dgt',format:'opus'};
 const nativeRegistry=createNarratorRegistry,nativeSource=recordedAudioSource;
 const prefix='db-official-nt:';
 let service,serviceModule,chapterCache=new Map(),officialFiles=new Map(),registryRef;
 const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
 const module=()=>serviceModule??=import('../stream-service.mjs').catch(e=>{serviceModule=null;throw e});
 const streams=()=>service??=module().then(m=>m.createRecordedStreams()).catch(e=>{service=null;throw e});
 async function enhanced(result,signal){
  if(result?.kind!=='ready'||!result.blob||localStorage.getItem('directbible:recorded-voice-enhancement-v1')==='off')return result;
  try{const m=await module(),blob=await m.enhanceRecordedBlob(result.blob,signal);document.dispatchEvent(new CustomEvent('directbible-voice-enhancement',{detail:{ok:true}}));return {...result,blob}}
  catch(e){if(signal?.aborted)return {kind:'temporary'};document.dispatchEvent(new CustomEvent('directbible-voice-enhancement',{detail:{ok:false}}));return result}
 }
 function chapter(slug,c){
  const key=slug+'/'+c;
  if(!chapterCache.has(key))chapterCache.set(key,(async()=>{
   const filename='data/'+slug+'/'+String(c).padStart(2,'0')+'.json';
   let response=await fetch(filename+'.gz');
   if(!response.ok)throw Error('Current Scripture chapter unavailable: '+key);
   const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
   if(!Array.isArray(data.verses))throw Error('Current Scripture chapter invalid: '+key);
   return data;
  })().catch(e=>{chapterCache.delete(key);throw e}));
  return chapterCache.get(key);
 }
 async function lookup(key,signal){
  signal?.throwIfAborted();
  const [slug,c,v]=key.split('/'),stream=await streams(),m=await stream.manifest('nt',slug);
  const nativeId='nt/dgt/'+m.row.book+'/'+Number(c)+'/'+Number(v);
  const text=(await chapter(slug,c)).verses.find(x=>Number(x.v)===Number(v))?.dgt;
  const entry=m.clips.get(nativeId);
  if(!entry||typeof text!=='string'||await sha(new TextEncoder().encode(text))!==entry.textSha256)throw Error('Recorded verse missing or Scripture text changed: '+key+'. No other narrator was substituted.');
  signal?.throwIfAborted();
  return {stream,m,nativeId,text,entry};
 }
 window.dbOfficialNTStreamId=id;
 // Native player uses PERSONAL_ID for cached transport; don't mislabel this
 // official per-verse stream as an already downloaded library.
 const refreshAvailability=()=>{
  const choice=document.getElementById('audioNarrator'),node=document.getElementById('audioAvailability');
  if(choice?.value!==id||!node)return;
  const message='Verified recordings stream as needed. Previously played verses may be available offline.';
  if(node.textContent!==message)node.textContent=message;
 };
 const availability=document.getElementById('audioAvailability');
 if(availability)new MutationObserver(refreshAvailability).observe(availability,{subtree:true,childList:true,characterData:true});
 document.getElementById('audioNarrator')?.addEventListener('change',refreshAvailability);
 window.dbOfficialNTVerify=async(selected,valid,report)=>{
  let checked=0;
  for(const v of selected){
   if(!valid())throw Error('Playback selection changed.');
   await lookup(v.key);if(++checked%20===0)report('Checking recorded text '+checked+' / '+selected.length+'…');
  }
  if(!selected.length)throw Error('No selected verses.');
 };
 createNarratorRegistry=function(){
  const registry=nativeRegistry();registryRef=registry;
  return {...registry,list:()=>[narrator,...registry.list().filter(n=>n.id!==id)],get:key=>key===id?narrator:registry.get(key),
   save:(n,r)=>n.id===id?Promise.reject(Error('This is a reserved official stream identifier.')):registry.save(n,r)};
 };
 recordedAudioSource=function(base,registry,storage){
  const source=nativeSource(base,registry,storage);
  return {...source,prepare:async key=>{
   if(key!==id)return source.prepare(key);
   if(!officialFiles.size){
    const index=await loadScriptureIndex();
    for(const [slug,chapters] of Object.entries(index))chapters.forEach((entry,i)=>(Array.isArray(entry)?entry:Array.from({length:entry},(_,j)=>j+1)).forEach(v=>{
     const k=slug+'/'+(i+1)+'/'+v;officialFiles.set(k,prefix+k);
    }));
   }
  },files:key=>key===id?officialFiles:source.files(key),
  recording:async(file,controller,pronunciation='modern')=>{
   if(!file.startsWith(prefix)){
    const result=await source.recording(file,controller,pronunciation);
    return file.startsWith('slot-03/')||file.startsWith('personal:'+localId+':')?enhanced(result,controller.signal):result;
   }
   const signal=controller.signal,key=file.slice(prefix.length);
   try{
    const {stream,m,nativeId,text,entry}=await lookup(key,signal);
    const saved=await registryRef?.recording(localId,key).catch(()=>null);signal.throwIfAborted();
    if(saved?.blob&&saved.textSha256===entry.textSha256&&saved.audioSha256===entry.audioSha256&&saved.blob.size===entry.bytes&&await sha(await saved.blob.arrayBuffer())===entry.audioSha256)return enhanced({kind:'ready',blob:saved.blob},signal);
    return enhanced({kind:'ready',blob:await stream.clip(m,nativeId,text,{signal})},signal);
   }catch(e){return {kind:'temporary',error:e.message};}
  }};
 };
})();
