import {Engine,FramePlayer,Recorder,decodeAudioFile,resample} from 'pocket-tts-onnx/browser';
import TTSWorker from 'pocket-tts-onnx/worker?worker';
import espeakWasm from 'espeak-ng/dist/espeak-ng.wasm?url';
import {assessRisk,isMemoryError} from './device-risk.mjs';
const $=id=>document.getElementById(id),rec=new Recorder();
let engine=null,player=null,busy=false,recording=false,cloned=false,cancelled=false,recordTimer=null,paused=false,reference=null,savedReference=false,activeThreads=null,risk=null,assessmentRun=0;
const status=t=>$('status').textContent=t,voiceStatus=t=>$('voiceStatus').textContent=t;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const threads=()=>crossOriginIsolated?Math.min(4,Math.max(1,(navigator.hardwareConcurrency||2)-1)):1;
function controls(){profileSelect.disabled=busy||recording;profileName.disabled=busy||recording;rename.disabled=busy||recording||!savedReference; $('load').disabled=busy||recording||!!engine||!risk||risk.level==='unsupported'||(risk.level==='high'&&!$('overrideRisk').checked);$('language').disabled=busy||recording||!!engine;$('voice').disabled=busy||recording||!engine;$('sample').disabled=busy||recording;$('custom').disabled=busy||recording;$('play').disabled=busy||recording||!engine;$('pause').disabled=!player||cancelled;$('pause').textContent=paused?'Resume':'Pause';$('stop').disabled=!player||cancelled;$('record').disabled=busy||recording||!engine||!$('consent').checked;$('endRecord').disabled=!recording;$('file').disabled=busy||recording||!engine||!$('consent').checked;$('restore').disabled=busy||recording||!engine||!$('consent').checked||!savedReference;$('forget').disabled=busy||recording||!savedReference;$('consent').disabled=busy||recording;$('remember').disabled=busy||recording;$('mode').disabled=busy||recording||!!engine;$('preflight').disabled=busy||recording;$('overrideRisk').disabled=busy||recording||!!engine;$('forgetRisk').disabled=busy||recording||!!engine;$('export').disabled=busy||recording||!$('consent').checked||(!reference&&!savedReference);$('recordHint').textContent=!engine?'Load the model first.':!$('consent').checked?'Confirm voice permission to enable recording.':'Record 10–20 seconds of clear speech, or import a recording.';}
function setBusy(v){busy=v;controls();}
$('device').textContent='Cross-origin isolation: '+(crossOriginIsolated?'yes':'no (single-thread fallback)')+' · WASM threads requested: '+threads()+' · reported logical CPUs: '+(navigator.hardwareConcurrency||'unknown');
function progress(stage,p){status(stage+' · '+(p.total?Math.round(100*p.loaded/p.total)+'%':Math.round(p.loaded/1048576)+' MiB'));}
const riskKey=()=>'dgt-stream-risk-v1:'+ $('language').value+':'+(navigator.userAgent||'unknown');
function previousFailure(){try{return JSON.parse(localStorage.getItem(riskKey())||'null');}catch{return null;}}
function previousSuccess(){try{const at=Number(localStorage.getItem(riskKey()+':success'));return at>0&&Date.now()-at<30*86400000;}catch{return false;}}
function rememberSuccess(){try{localStorage.setItem(riskKey()+':success',String(Date.now()));}catch{}}
function rememberFailure(message){try{localStorage.removeItem(riskKey()+':success');localStorage.setItem(riskKey(),JSON.stringify({message:String(message).slice(0,240),at:Date.now()}));}catch{}}
function forgetFailure(){try{localStorage.removeItem(riskKey());}catch{}}
async function preflight(){const run=++assessmentRun;risk=null;controls();const wasm=typeof WebAssembly==='object';let info=null;try{info=await navigator.storage?.estimate?.();}catch{}if(run!==assessmentRun)return;const room=info&&Number.isFinite(info.quota)&&Number.isFinite(info.usage)?Math.max(0,(info.quota-info.usage)/1048576):null;const ram=Number(navigator.deviceMemory)||null;const ua=navigator.userAgent||'';const failure=previousFailure();risk=assessRisk({wasm,ram,ua,cores:navigator.hardwareConcurrency,isolation:crossOriginIsolated,room,failed:!!failure,succeeded:!!engine||previousSuccess()});$('preflightStatus').textContent=risk.heading;$('preflightDetails').textContent=[...risk.reasons,ram?'Approximate reported RAM: '+ram+' GB':'RAM estimate unavailable',room===null?'Storage estimate unavailable':'Estimated origin storage remaining: '+Math.round(room)+' MiB','Reported logical CPUs: '+(navigator.hardwareConcurrency||'unknown'),crossOriginIsolated?'Multithreaded WASM available':'Single-threaded WASM only', 'This is a conservative estimate, not a guarantee. No model downloaded.'].join('\n');$('overrideRow').hidden=risk.level!=='high';$('forgetRisk').hidden=!failure;$('overrideRisk').checked=false;if(risk.level==='high'&&!engine)$('mode').value='single';controls();}
$('preflight').onclick=()=>void preflight();$('language').onchange=()=>void preflight();$('overrideRisk').onchange=controls;$('forgetRisk').onclick=()=>{forgetFailure();void preflight();};
async function loadEngine(n){const w=new TTSWorker();try{return await Engine.load({language:$('language').value,worker:w,threads:n,ortWasmUrl:new URL('./ort/',location.href).href,espeakWasmUrl:espeakWasm,hebrewNormalization:false,onProgress:progress});}catch(e){w.terminate();throw e;}}
$('load').onclick=async()=>{if(!risk||risk.level==='unsupported'||(risk.level==='high'&&!$('overrideRisk').checked))return;setBusy(true);const t=performance.now();try{activeThreads=$('mode').value==='single'?1:threads();try{engine=await loadEngine(activeThreads);}catch(e){if(activeThreads===1||!/alloc|memory|session|wasm|worker/i.test(e.message))throw e;activeThreads=1;status('Initial model load failed; retrying with one thread.');engine=await loadEngine(1);}$('voice').replaceChildren(...engine.voices.map(v=>new Option(v,v)));$('voice').value=engine.defaultVoice;forgetFailure();rememberSuccess();void preflight();status('Ready in '+((performance.now()-t)/1000).toFixed(1)+' s · '+engine.sampleRate+' Hz · '+activeThreads+' thread(s) requested');if($('language').value==='hebrew')$('sample').value='hebrew';}catch(e){engine?.dispose();engine=null;if(isMemoryError(e.message)){rememberFailure(e.message);void preflight();}status('Load failed: '+e.message+' — try recorded narration if your device cannot initialize this model.');}finally{setBusy(false);}};
function voiceArg(){return $('voice').value==='personal'&&cloned?new Float32Array(0):$('voice').value;}
function openDB(){return new Promise((resolve,reject)=>{const q=indexedDB.open('dgt-streaming-private-voice',1);q.onupgradeneeded=()=>q.result.createObjectStore('voice');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});}
async function store(mode,fn){const db=await openDB();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('voice',mode);const q=fn(tx.objectStore('voice'));tx.oncomplete=()=>resolve(q.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}finally{db.close();}}

// Profiles use separate keys in the existing private database.
const profileSelect=document.createElement('select');
const profileName=document.createElement('input');
profileName.placeholder='New voice name';profileName.maxLength=80;
profileSelect.setAttribute('aria-label','Saved personal voice');
profileName.setAttribute('aria-label','New voice name');
const rename=document.createElement('button');rename.textContent='Rename selected voice';
const savedGroup=document.createElement('div'),newGroup=document.createElement('div');
const heading=t=>{const h=document.createElement('h3');h.textContent=t;return h};
const actions=document.createElement('div');
actions.append($('restore'),rename,$('export'),$('forget'));
savedGroup.append(heading('My saved voices'),profileSelect,actions);
const rememberLabel=$('remember').closest('label')||$('remember');
const fileLabel=$('file').closest('label')||$('file');
const anchor=$('recordHint');
anchor.before(savedGroup,newGroup);
newGroup.append(heading('Add a new voice'),profileName,rememberLabel,anchor,$('record'),$('endRecord'),fileLabel);
$('remember').checked=true;
$('restore').textContent='Use voice';rename.textContent='Rename';$('export').textContent='Export';$('forget').textContent='Delete';
profileName.style.width='100%';profileName.style.padding='.5rem';

let profiles=[];
async function refreshProfiles(preferred){
 const legacy=await store('readonly',s=>s.get('reference'));
 profiles=(await store('readonly',s=>s.get('profiles')))||[];
 if(legacy instanceof Blob&&!profiles.some(p=>p.id==='legacy')){
  profiles.push({id:'legacy',name:'Original saved voice',blob:legacy});
  await store('readwrite',s=>s.put(profiles,'profiles'));
  await store('readwrite',s=>s.delete('reference'));
 }
 const selected=preferred||profileSelect.value;
 profileSelect.replaceChildren(...(profiles.length?profiles.map(p=>new Option(p.name,p.id)):[new Option('No saved voices','')]));
 if(profiles.some(p=>p.id===selected))profileSelect.value=selected;
 savedReference=profiles.length>0;controls();
}
const selectedProfile=()=>profiles.find(p=>p.id===profileSelect.value);
async function saveProfile(blob,name){
 const id=crypto.randomUUID();
 const next=[...profiles,{id,name:(name||'Personal voice '+(profiles.length+1)).trim().slice(0,80)||'Personal voice',blob}];
 await store('readwrite',s=>s.put(next,'profiles'));
 await refreshProfiles(id);
}
rename.onclick=async()=>{
 if(busy||recording)return;
 const p=selectedProfile();if(!p)return;
 const name=prompt('Voice name',p.name)?.trim().slice(0,80);if(!name)return;
 setBusy(true);try{await store('readwrite',s=>s.put(profiles.map(x=>x.id===p.id?{...x,name}:x),'profiles'));await refreshProfiles(p.id);}catch(e){voiceStatus(e.message)}finally{setBusy(false)}
};

async function adopt(blob,save=true,name=profileName.value){if(!engine||!$('consent').checked)throw Error('Consent and a loaded model are required.');if(blob.size>40*1024*1024)throw Error('Audio must be below 40 MiB.');const {samples,sampleRate}=await decodeAudioFile(await blob.arrayBuffer());const max=samples.subarray(0,Math.min(samples.length,20*sampleRate));if(max.length<3*sampleRate)throw Error('Use at least 3 seconds of clean speech.');if(!max.some(v=>Math.abs(v)>0.01))throw Error('No audible signal detected.');const mono=resample(max,sampleRate,engine.sampleRate);const result=await engine.clone(mono,progress);reference=blob;cloned=true;if(!$('voice').querySelector('option[value=personal]'))$('voice').append(new Option('Personal narrator','personal'));$('voice').value='personal';voiceStatus('Personal voice ready · '+result.seconds.toFixed(1)+' seconds encoded.');if(save&&$('remember').checked){try{await saveProfile(blob,name);voiceStatus('Personal voice ready and reference audio saved privately on this device.');}catch(e){voiceStatus('Voice ready; saving failed: '+e.message);}}status('Model ready.');}
$('consent').onchange=controls;
$('record').onclick=async()=>{try{recording=true;controls();await rec.start();voiceStatus('Recording… speak naturally.');recordTimer=setTimeout(()=>{if(recording)void finishRecording();},20000);}catch(e){rec.release();recording=false;controls();voiceStatus(e.message);}};
async function finishRecording(){if(!recording)return;recording=false;clearTimeout(recordTimer);setBusy(true);try{const r=await rec.stop();await adopt(r.blob);}catch(e){rec.release();voiceStatus(e.message);}finally{setBusy(false);}}
$('endRecord').onclick=finishRecording;
$('file').onchange=async()=>{const file=$('file').files[0];if(!file)return;if(!profileName.value.trim())profileName.value=file.name.replace(/\.[^.]+$/,'');setBusy(true);voiceStatus('Importing and encoding voice…');try{if(file.name.toLowerCase().endsWith('.dgtvoice')){
 if(file.size>40*1024*1024+8192)throw Error('Profile too large.');
 const header=await file.slice(0,8192).text();
 const end=header.indexOf('\n');if(end<0)throw Error('Invalid profile header.');
 const meta=JSON.parse(header.slice(0,end));
 if(meta.schema!==1||typeof meta.name!=='string'||typeof meta.mime!=='string')throw Error('Unsupported voice profile.');
 const offset=new TextEncoder().encode(header.slice(0,end+1)).length;
 const blob=file.slice(offset,file.size,meta.mime);
 await adopt(blob,false);await saveProfile(blob,meta.name);
 }else await adopt(file);}catch(e){voiceStatus(e.message);}finally{$('file').value='';setBusy(false);}};
$('restore').onclick=async()=>{setBusy(true);try{const blob=selectedProfile()?.blob;if(!blob)throw Error('No saved voice sample.');await adopt(blob,false);}catch(e){voiceStatus(e.message);}finally{setBusy(false);}};
$('export').onclick=async()=>{if(!$('consent').checked)return;setBusy(true);try{const blob=selectedProfile()?.blob??reference;if(!blob)throw Error('No reference recording available.');const name=selectedProfile()?.name||profileName.value.trim()||'Personal voice';const payload=new Blob([JSON.stringify({schema:1,name,mime:blob.type})+'\n',blob],{type:'application/octet-stream'});const url=URL.createObjectURL(payload);const a=document.createElement('a');a.href=url;a.download='DGTBible-'+name.replace(/[^\p{L}\p{N}_-]+/gu,'-')+'.dgtvoice';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);voiceStatus('Voice profile export requested. Keep the file private unless you want to share cloning access.');}catch(e){voiceStatus(e.message);}finally{setBusy(false);}};
$('forget').onclick=async()=>{setBusy(true);try{const p=selectedProfile();if(!p)return;if(!confirm('Delete '+p.name+'?'))return;await store('readwrite',s=>s.put(profiles.filter(x=>x.id!==p.id),'profiles'));await refreshProfiles();reference=null;cloned=false;$('voice').querySelector('option[value=personal]')?.remove();voiceStatus('Saved sample deleted. Personal voice disabled; reload to release the in-memory conditioning.');}catch(e){voiceStatus(e.message);}finally{setBusy(false);}};
const selections={john:[['john/01',[1,2,3,4,5]]],challenge:[['matthew/01',[3,4,5,8,12,13]],['john/01',[38,41,42]],['mark/05',[41]],['mark/07',[11,34]],['mark/15',[22,34]],['acts/02',[9,10,11]],['revelation/09',[11]]]};
async function rowsFor(){const s=$('sample').value;if(s==='custom'){const t=$('custom').value.trim();if(!t)throw Error('Enter text first.');return t.split(/\n+/).filter(Boolean).map((text,i)=>({ref:'Line '+(i+1),text}));}if(s==='hebrew')return [{ref:'Genesis 1:1',text:'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ'},{ref:'Genesis 1:2',text:'וְהָאָרֶץ הָיְתָה תֹהוּ וָבֹהוּ וְחֹשֶׁךְ עַל פְּנֵי תְהוֹם וְרוּחַ אֱלֹהִים מְרַחֶפֶת עַל פְּנֵי הַמָּיִם'},{ref:'Genesis 1:3',text:'וַיֹּאמֶר אֱלֹהִים יְהִי אוֹר וַיְהִי אוֹר'}];return (await Promise.all(selections[s].map(async([path,vs])=>{const r=await fetch('../data/'+path+'.json');if(!r.ok)throw Error('Passage unavailable: '+path);const d=await r.json();return vs.map(n=>{const v=d.verses.find(v=>Number(v.v)===n);if(!v)throw Error('Missing verse '+n);return {ref:d.book+' '+d.chapter+':'+n,text:v.dgt};});}))).flat();}
$('play').onclick=async()=>{if(!engine||busy)return;setBusy(true);cancelled=false;paused=false;let total=0,gen=0,first=null,gaps=0,buffering=false,start=performance.now(),marks=[],tick=null,complete=false;const activeVoice=voiceArg();try{player=new FramePlayer(engine.sampleRate,waiting=>{if(waiting&&!buffering&&first!==null)gaps++;buffering=waiting;});await player.start();controls();const rows=await rowsFor();$('rows').replaceChildren(...rows.map(r=>{const li=document.createElement('li');li.textContent=r.ref+' — '+r.text;return li;}));function update(){const at=player?.playedSeconds??0;let index=-1;for(let i=0;i<marks.length;i++)if(at>=marks[i].start)index=i;[...$('rows').children].forEach((el,i)=>el.setAttribute('aria-current',String(index===i&&at<total)));$('metrics').textContent='First frame: '+(first===null?'waiting':first.toFixed(2)+' s')+' · generated '+total.toFixed(1)+' s · '+(gen? (total/gen).toFixed(2):'—')+'× synthesis · '+gaps+' rebuffer events · '+(buffering?'buffering':paused?'paused':'streaming');}tick=setInterval(update,200);for(const row of rows){if(cancelled)break;while(!cancelled&&(paused||player.buffered>8))await delay(100);if(cancelled)break;marks.push({start:total});const began=performance.now();for await(const frame of engine.speak(row.text,activeVoice,{decodeSteps:engine.defaults.decodeSteps,temperature:engine.defaults.temperature})){if(cancelled)continue;if(first===null)first=(performance.now()-start)/1000;total+=frame.length/engine.sampleRate;player.push(frame);}gen+=(performance.now()-began)/1000;}if(!cancelled){player.finish();await player.drain();complete=true;}update();$('metrics').textContent+=' · '+(complete?'finished':'stopped');}catch(e){$('metrics').textContent='Speech error: '+e.message;}finally{clearInterval(tick);player?.stop();player=null;setBusy(false);}};
$('pause').onclick=async()=>{if(!player)return;paused=!paused;if(paused)await player.pause();else await player.resume();controls();};
$('stop').onclick=()=>{cancelled=true;engine?.cancel();player?.stop();controls();};
window.addEventListener('pagehide',()=>{rec.release();engine?.dispose();});controls();void preflight();void refreshProfiles().catch(e=>voiceStatus('Voice storage: '+e.message));
