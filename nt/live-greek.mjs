// One shared Greek PocketTTS worker, lazily loaded for both words and verses.
// Uses the tested lab runtime and the same pinned on-device model cache.
import {greekVerseInput} from './pronunciation-lab/verses.mjs';
export const GREEK_MODEL={kind:'pocket',base:'https://huggingface.co/justdataplz/pocket-tts-web/resolve/6b4b63629eade4a8fe97304421305ebe1d3e0deb/greek/',cacheName:'dgt-pronunciation-pocket-greek-v1'};
export const LIVE_GREEK_ID='live-greek';
// Experimental speech-only preprocessor, not a scholarly G2P or a text edition.
// No browser/network dependencies. Modern is the default and exact existing normalization.
export const PROFILE_VERSION='koine-approx-v1';
export const profiles=Object.freeze(['modern','roman-vowels-approx','earlier-stops-approx']);
const accents=/[\u0300\u0342]/gu;
const breathings=/[\u0313\u0314\u0345]/gu;
const letters=/\p{Script=Greek}/u;
const ordinary=/^[\p{Script=Greek}\p{M}\s.,;:!?··’‘'ʼ᾽—–-]+$/u;
const vowelMap={η:'ε',Η:'Ε'};
const stops={χ:'κ',Χ:'Κ',θ:'τ',Θ:'Τ',φ:'π',Φ:'Π'};
export function modernInput(text){
 let s=String(text).trim().normalize('NFD').replace(accents,'\u0301').replace(breathings,'').normalize('NFC').replace(/\s+/gu,' ');
 if(!letters.test(s)||!ordinary.test(s))throw Error('Greek text and ordinary punctuation required.');
 if(Array.from(s).length>400)throw Error('Maximum 400 normalized characters per chunk.');
 return /[.!?;…]$/u.test(s)?s:s+'.';
}
const wordRE=/\p{Script=Greek}[\p{Script=Greek}\p{M}]*/gu;
const markRE=/\p{M}/gu;
const base=s=>s.normalize('NFD').replace(markRE,'').toLowerCase().replace(/ς/g,'σ');
function transformWord(word,mode,warnings){
 const gs=Array.from(word.normalize('NFD').matchAll(/\p{Script=Greek}\p{M}*/gu),m=>m[0]);
 const src=base(word);
 const warn=(code)=>{if(!warnings[code])warnings[code]=[]; if(!warnings[code].includes(word))warnings[code].push(word)};
 // Modern model does not supply a dedicated front rounded vowel /y/.
 // Do not replace it by another wrong vowel or pretend it has been recovered.
 for(let i=0;i<gs.length;i++){
  const c=base(gs[i]),p=i?base(gs[i-1]):'',n=i+1<gs.length?base(gs[i+1]):'';
  const separate=gs[i].includes('\u0308');
  if(c==='υ'&&(separate||!['α','ε','η','ο'].includes(p)))warn('rounded-y-unresolved');
  if(c==='ο'&&n==='ι'&&!gs[i+1].includes('\u0308'))warn('rounded-y-unresolved');
 }
 if(/(?:μπ|ντ|γγ|γκ|γχ)/u.test(src))warn('nasal-cluster-unverified');
 if(/(?:β|γ|δ)/u.test(src))warn('voiced-consonant-history-varies');
 if(/(?:[αεη]υ)/u.test(src))warn('historical-av-ev-allophony-unverified');
 const out=gs.map((g,i)=>{
  const c=g[0],lower=c.toLowerCase(),m=g.slice(1);
  let replacement=vowelMap[c]||c;
  // A newly formed Greek digraph can consume the /e/ target and yield /i/.
  // If original eta is followed by a separate iota or follows alpha/epsilon/omicron,
  // don't mutate this word without a specific verified spelling strategy.
  if(lower==='η'){
   const prev=i?base(gs[i-1]):'',next=i+1<gs.length?base(gs[i+1]):'';
   if(next==='ι'&&!gs[i+1].includes('\u0308')){warn('eta-adjacent-iota-unresolved');replacement=c;}
   if(['α','ε','ο'].includes(prev)){warn('eta-after-vowel-unresolved');replacement=c;}
  }
  if(mode==='earlier-stops-approx'&&stops[c]){
   // γχ would become modern Greek γκ, potentially voicing the intended stop.
   if(lower==='χ'&&i&&base(gs[i-1])==='γ'){warn('gamma-chi-unresolved');}
   else {replacement=stops[c];warn('aspiration-not-represented');}
  }
  return replacement+m;
 }).join('').normalize('NFC');
 return out;
}
export function convertGreek(text,mode='modern'){
 if(!profiles.includes(mode))throw Error('Unknown Greek pronunciation profile: '+mode);
 const modern=modernInput(text);
 if(mode==='modern')return {text:modern,mode,version:PROFILE_VERSION,warnings:{}};
 const warnings={};
 if(String(text).normalize('NFD').includes('\u0345'))warnings['iota-subscript-omitted']=['Historical timing and separate pronunciation varied.'];
 if(String(text).normalize('NFD').includes('\u0314'))warnings['rough-breathing-not-represented']=['Not restored by this model.'];
 const converted=modern.replace(wordRE,w=>transformWord(w,mode,warnings));
 return {text:converted,mode,version:PROFILE_VERSION,warnings};
}
// Caller must add mode AND version to cache key; never replace display/source text.


export function greekChunks(text,pronunciation='modern'){
 if(!profiles.includes(pronunciation))throw Error('Unknown Greek pronunciation profile.');
 const input=part=>pronunciation==='modern'?greekVerseInput(part):convertGreek(part,pronunciation).text;
 const normalized=String(text).trim().replace(/\s+/gu,' ');
 if(!normalized)throw Error('Missing Greek source text.');
 const chunks=[];let part='';
 for(const word of normalized.split(' ')){
  if(part&&Array.from(part+' '+word).length>390){chunks.push(input(part));part='';}
  part+=(part?' ':'')+word;
 }
 if(part)chunks.push(input(part));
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
  synthesize:(text,{signal,status,pronunciation='modern'}={})=>serial(async()=>{
   check(signal);const chunks=greekChunks(text,pronunciation);await ensure(status);check(signal);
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
