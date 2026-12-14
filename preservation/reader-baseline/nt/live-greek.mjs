// One shared Greek PocketTTS worker, lazily loaded for both words and verses.
// Uses the tested lab runtime and the same pinned on-device model cache.
import {greekVerseInput} from './pronunciation-lab/verses.mjs';
export const GREEK_MODEL={kind:'pocket',base:'https://huggingface.co/justdataplz/pocket-tts-web/resolve/6b4b63629eade4a8fe97304421305ebe1d3e0deb/greek/',cacheName:'dgt-pronunciation-pocket-greek-v1'};
export const LIVE_GREEK_ID='live-greek';
export function greekChunks(text){
 const normalized=String(text).trim().replace(/\s+/gu,' ');
 if(!normalized)throw Error('Missing Greek source text.');
 const chunks=[];let part='';
 for(const word of normalized.split(' ')){
  if(part&&Array.from(part+' '+word).length>390){chunks.push(greekVerseInput(part));part='';}
  part+=(part?' ':'')+word;
 }
 if(part)chunks.push(greekVerseInput(part));
 return chunks;
}
export function waveBlob(clips){
 if(!clips.length)throw Error('No synthesized audio.');
 const rate=clips[0].rate;
 if(!Number.isInteger(rate)||rate<=0||clips.some(c=>c.rate!==rate||!c.samples.length))throw Error('Invalid audio format.');
 const count=clips.reduce((n,c)=>n+c.samples.length,0);
 const bytes=new ArrayBuffer(44+count*2),v=new DataView(bytes);
 const str=(at,s)=>[...s].forEach((c,i)=>v.setUint8(at+i,c.charCodeAt(0)));
 str(0,'RIFF');v.setUint32(4,36+count*2,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);
 v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);
 v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,count*2,true);
 let at=44;
 for(const clip of clips)for(const s of clip.samples){if(!Number.isFinite(s))throw Error('Invalid audio sample.');const x=Math.max(-1,Math.min(1,s));v.setInt16(at,Math.round(x*(x<0?32768:32767)),true);at+=2;}
 return new Blob([bytes],{type:'audio/wav'});
}
export function createGreekSpeech({workerFactory=()=>new Worker(new URL('./pronunciation-lab/engine.js',import.meta.url)),timeout=300000}={}){
 let worker,ready=false,pending,tail=Promise.resolve();
 function reset(){worker?.terminate();worker=null;ready=false;}
 function request(message,expected,status=()=>{}){
  if(!worker){
   worker=workerFactory();
   worker.onmessage=({data:m})=>{
    if(!pending)return;
    if(m.type==='status'){pending.status(m.text);return;}
    if(m.type==='error')pending.reject(Error(m.text));
    else if(m.type===pending.expected)pending.resolve(m);
   };
   worker.onerror=e=>{pending?.reject(Error(e.message||'Greek speech worker failed.'));reset();};
  }
  return new Promise((resolve,reject)=>{
   const settle=(fn,value)=>{clearTimeout(timer);pending=null;fn(value);};
   const timer=setTimeout(()=>{reset();settle(reject,Error('Greek speech timed out.'));},timeout);
   pending={expected,status,resolve:m=>settle(resolve,m),reject:e=>settle(reject,e)};
   try{worker.postMessage(message);}catch(e){pending.reject(e);reset();}
  });
 }
 function serial(job){const result=tail.then(job);tail=result.catch(()=>{});return result;}
 async function ensure(status){
  if(ready)return;
  try{await request({type:'load',...GREEK_MODEL},'ready',status);ready=true;}
  catch(e){reset();throw e;}
 }
 const check=signal=>{if(signal?.aborted)throw new DOMException('Speech cancelled','AbortError');};
 return {
  load:status=>serial(()=>ensure(status)),
  synthesize:(text,{signal,status}={})=>serial(async()=>{
   check(signal);const chunks=greekChunks(text);await ensure(status);check(signal);
   const clips=[];
   for(const phonemes of chunks){
    check(signal);
    const m=await request({type:'speak',voice:'kostas',phonemes,verse:true,speed:1,guard:true},'audio',status);
    check(signal);clips.push({samples:new Float32Array(m.samples),rate:m.rate});
   }
   return waveBlob(clips);
  })
 };
}
export const greekSpeech=createGreekSpeech();
