// Verified per-verse endpoint: no fallback to a different narrator or witness.
const TAG='recorded-english-v1';
const NEW_TAG='recorded-english-v2';
const PIN='c825f07ab91f40ca72caff82428db9490ed939fc9bafa6d67d4b6441a9ba9594';
// Bind to the verified, finalized v2 catalog before release; draft placeholder cannot play.
const NEW_PIN='1c16ffb2091e0730c5df88ff7b8cc60977b12eb859c280e9f78a9494cbb65582';
export const RECORDED_STREAM_CACHE='directbible-verified-recorded-streams-v1';
const CACHE=RECORDED_STREAM_CACHE;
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
 let catalog,legacyFallback=false;const books=new Map();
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
  if(!catalog)catalog=(async()=>{
   const read=async(path,pin)=>{const url=new URL(path,base);const data=JSON.parse(new TextDecoder().decode(await checked(url,pin,{limit:128*1024,save:true})));if(data.schema!==1||!Array.isArray(data.packs)||data.packs.length!==66||data.pendingAudioCorrections)throw Error('Recording catalog mismatch.');return {rows:data.packs,url,pin}};
   try{return await read('catalog-v2.json',NEW_PIN)}
   catch(e){if(navigator.onLine!==false)throw e;legacyFallback=true;return await read('catalog.json',PIN)}
  })().catch(e=>{catalog=null;throw e});
  return catalog;
 }
 async function manifest(witness,book){
  if(!['mt','nt'].includes(witness)||!/^\w{1,12}$/.test(book))throw Error('No recordings available for this witness.');
  if(legacyFallback&&navigator.onLine!==false){catalog=null;books.clear();legacyFallback=false}
  const id=witness+'/'+book;
  if(!books.has(id))books.set(id,(async()=>{
   const catalogInfo=await loadCatalog();
   const row=catalogInfo.rows.find(x=>x.witness===witness&&(x.book===book||x.slug===book));if(!row)throw Error('This book has no recorded audio.');
   const tag=row.streamTag??TAG;
   if(tag!==TAG&&tag!==NEW_TAG)throw Error('Unsafe recorded stream tag.');
   const replacementIds=new Set(row.replacementIds??[]);
   if(tag===NEW_TAG&&(!Array.isArray(row.replacementIds)||!replacementIds.size||replacementIds.size!==row.replacementIds.length)||tag===TAG&&replacementIds.size)throw Error('Invalid recorded replacement routing.');
   const root=new URL(tag+'/'+witness+'/'+row.book+'/',base);
   const oldRoot=new URL(TAG+'/'+witness+'/'+row.book+'/',base);
   const m=JSON.parse(new TextDecoder().decode(await checked(new URL('manifest.json',root),row.manifestSha256,{save:true})));
   if(m.pendingAudioCorrections||m.book!==row.book||m.recordings.length!==row.recorded||m.narrator?.format!=='opus'||m.narrator.id!==(witness==='mt'?'personal-db-darethehair-mt':'personal-dgt-darren'))throw Error('Recorded manifest mismatch.');
   const clips=new Map();
   for(const v of m.recordings){
    const mat=v.nativeId?.match(/^(mt\/wlc|nt\/dgt)\/([A-Za-z0-9]+)\/([1-9]\d*)\/([1-9]\d*)([A-Za-z]?)(?:\/(p[1-9]\d*))?$/);
    if(!mat||mat[1]!== (witness==='mt'?'mt/wlc':'nt/dgt')||mat[2]!==row.book||clips.has(v.nativeId)||!shaPattern.test(v.textSha256)||!shaPattern.test(v.audioSha256)||!Number.isSafeInteger(v.bytes)||v.bytes<1||v.bytes>32*1024*1024)throw Error('Recorded manifest entry mismatch.');
    const path=row.book+'/'+mat[3].padStart(3,'0')+'/'+mat[4].padStart(3,'0')+mat[5]+(mat[6]?'-'+mat[6]:'')+'.opus';
    if(path!==v.path)throw Error('Recorded path mismatch.');
    clips.set(v.nativeId,v);
   }
   for(const id of replacementIds)if(!clips.has(id))throw Error('Recorded replacement missing from exact manifest.');
   const clipURL=entry=>new URL(entry.path,replacementIds.has(entry.nativeId)?root:oldRoot);
   return {root,row,clips,clipURL,catalogURL:catalogInfo.url,catalogSha:catalogInfo.pin};
  })().catch(e=>{books.delete(id);throw e}));return books.get(id);
 }
 async function clip(m,nativeId,text,{signal,save=true}={}){
  const entry=m.clips.get(nativeId);if(!entry||typeof text!=='string'||await hash(new TextEncoder().encode(text))!==entry.textSha256)throw Error('Recording missing or Scripture text changed. No other narrator was substituted.');
  signal?.throwIfAborted();
  return new Blob([await checked(m.clipURL(entry),entry.audioSha256,{limit:entry.bytes,bytes:entry.bytes,opus:true,save,signal})],{type:'audio/ogg; codecs=opus'});
 }
 return {manifest,clip};
}
// Local presentation only: check source bytes before invoking; never persist
// the derived PCM or modify the verified archival recording.
export const enhancementKey='directbible:recorded-voice-enhancement-v1';
export const enhancementEnabled=()=>{try{return localStorage.getItem(enhancementKey)!=='off'}catch{return true}};
export async function enhanceRecordedBlob(blob,signal){
 signal?.throwIfAborted();
 if(!globalThis.OfflineAudioContext||!blob||typeof blob.arrayBuffer!=='function')throw Error('Audio enhancement is unavailable in this browser.');
 // Keep memory bounded. Source recordings are short mono verse clips.
 const decoder=new OfflineAudioContext(1,1,48000);
 const input=await decoder.decodeAudioData(await blob.arrayBuffer());signal?.throwIfAborted();
 if(input.numberOfChannels!==1||input.duration>180||input.length<1)throw Error('This recording is not eligible for local voice enhancement.');
 // Leave a short tail for the compressor’s internal look-ahead.
 const graph=new OfflineAudioContext(1,input.length+Math.ceil(input.sampleRate*.02),input.sampleRate);
 const source=graph.createBufferSource(),hi=graph.createBiquadFilter(),presence=graph.createBiquadFilter(),comp=graph.createDynamicsCompressor();
 source.buffer=input;hi.type='highpass';hi.frequency.value=75;hi.Q.value=.707;
 presence.type='peaking';presence.frequency.value=3000;presence.Q.value=1.1;presence.gain.value=2.2;
 comp.threshold.value=-21;comp.knee.value=6;comp.ratio.value=2.4;comp.attack.value=.008;comp.release.value=.12;
 source.connect(hi).connect(presence).connect(comp).connect(graph.destination);source.start();
 const filtered=await graph.startRendering();signal?.throwIfAborted();
 const data=filtered.getChannelData(0),n=data.length,rate=filtered.sampleRate;
 // Robust speech level: gate quiet room/silence frames instead of boosting them.
 const block=Math.max(1,Math.round(rate*.005)),blocks=Math.ceil(n/block),peaks=new Float32Array(blocks);
 let energy=0,active=0;
 for(let i=0;i<blocks;i++){
  const end=Math.min(n,(i+1)*block);let sq=0,max=0;
  for(let j=i*block;j<end;j++){const x=data[j];sq+=x*x;max=Math.max(max,Math.abs(x))}
  const len=end-i*block;if(sq/len>1e-5){energy+=sq;active+=len}peaks[i]=max;
 }
 const rms=active?Math.sqrt(energy/active):0;
 // Soft gain ceiling and target speech level. A 5ms look-ahead peak guard
 // uses the following block and releases gently; the original volume is never
 // raised beyond +12 dB and the PCM peak remains below -2.5 dBFS.
 const gain=rms>0?Math.max(.18,Math.min(3.981,Math.pow(10,-17/20)/rms)):1;
 const cap=Math.pow(10,-2.5/20),release=1-Math.exp(-1/(rate*.075));
 const wav=new ArrayBuffer(44+2*n),d=new DataView(wav);
 const put=(offset,str)=>{for(let i=0;i<str.length;i++)d.setUint8(offset+i,str.charCodeAt(i))};
 put(0,'RIFF');d.setUint32(4,36+2*n,true);put(8,'WAVE');put(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,rate,true);d.setUint32(28,rate*2,true);d.setUint16(32,2,true);d.setUint16(34,16,true);put(36,'data');d.setUint32(40,2*n,true);
 let envelope=1;
 for(let i=0;i<blocks;i++){
  const limit=Math.min(1,cap/Math.max(1e-10,gain*peaks[i],gain*(peaks[i+1]||0)));
  for(let j=i*block;j<Math.min(n,(i+1)*block);j++){
   envelope=limit<envelope?limit:envelope+(limit-envelope)*release;
   const x=Math.max(-cap,Math.min(cap,data[j]*gain*envelope));d.setInt16(44+2*j,Math.round(x*32767),true);
  }
 }
 signal?.throwIfAborted();return new Blob([wav],{type:'audio/wav'});
}
