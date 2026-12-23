// Optional offline live-model preparation. No voice profile is changed.
import {createModelOfflineManager} from './root-model-files.mjs';
const manager=createModelOfflineManager();
const groups=[
 {key:'english',name:'Live English',files:['english'],runtime:'English / Hebrew speech runtime'},
 {key:'hebrew',name:'Live Hebrew',files:['hebrew'],runtime:'English / Hebrew speech runtime'},
 {key:'greek',name:'Live Greek',files:['greek'],runtime:'Greek speech runtime'},
 {key:'encoder',name:'Personal English voices',files:['english','encoder'],runtime:'English / Hebrew speech runtime'}
];
const mb=n=>(n/1e6).toFixed(1)+' MB';
let job,epoch=0;
const views=new Set();
function node(doc,tag,text){const n=doc.createElement(tag);if(text)n.textContent=text;return n}
function savedCount(){
 return new Promise(resolve=>{
  let req;try{req=indexedDB.open('dgt-streaming-private-voice',1)}catch{return resolve(null)}
  let absent=false;req.onupgradeneeded=()=>{absent=true;req.transaction.abort()};req.onerror=()=>resolve(absent?0:null);
  req.onsuccess=()=>{const db=req.result;try{const r=db.transaction('voice','readonly').objectStore('voice').get('profiles');r.onsuccess=()=>{db.close();resolve(Array.isArray(r.result)?r.result.filter(p=>typeof p.id==='string'&&typeof p.name==='string').length:0)};r.onerror=()=>{db.close();resolve(null)}}catch{db.close();resolve(null)}};
 });
}
function busy(){for(const v of views){if(!v.box.isConnected){views.delete(v);continue}for(const r of v.rows){r.download.disabled=!!job||!v.canUse();r.verify.disabled=!!job||!v.canUse();r.cancel.hidden=!job||job.key!==r.group.key}}}
export function mountModelOffline(doc,parent,{canUse,runtimeStatus,prepareRuntime,verifyRuntime}){
 const box=node(doc,'details');box.id='db-offline-models';box.style.cssText='border:1px solid var(--line,#777);border-radius:6px;padding:.5rem;min-width:0';
 box.append(node(doc,'summary','Live speech models and personal voices'));
 const text=node(doc,'p','Optional on-device synthesis. Download only the voices you use. English and Hebrew share a model, so their storage is not additive. Modern Hebrew/Greek pronunciation; original Aramaic speech is unavailable.');text.style.fontSize='.85em';box.append(text);
 const profiles=node(doc,'p','Checking saved local voice profiles…');profiles.style.fontSize='.85em';box.append(profiles);
 const rows=[];
 const v={box,rows,canUse};views.add(v);parent.append(box);
 const buttons=(name,fn)=>{const b=node(doc,'button',name);b.type='button';b.style.cssText='min-height:44px;padding:.35rem .6rem';b.onclick=fn;return b};
 for(const group of groups){
  const field=node(doc,'div');field.style.cssText='border-top:1px solid var(--line,#777);padding:.5rem 0;overflow-wrap:anywhere';
  const title=node(doc,'strong',group.name),status=node(doc,'p','Not verified');status.setAttribute('role','status');status.style.cssText='font-size:.85em;margin:.3rem 0';
  const controls=node(doc,'div');controls.style.cssText='display:flex;flex-wrap:wrap;gap:.4rem';
  const download=buttons('Prepare',()=>void run(group,true)),verify=buttons('Verify files',()=>void run(group,false)),cancel=buttons('Cancel',()=>{if(job?.key===group.key)job.controller.abort()});cancel.hidden=true;
  controls.append(download,verify,cancel);field.append(title,status,controls);box.append(field);rows.push({group,status,download,verify,cancel});
 }
 function report(group,message){for(const view of views){const row=view.rows.find(r=>r.group.key===group.key);if(row)row.status.textContent=message}}
 async function run(group,download){
  if(job||!canUse())return;
  const controller=new AbortController(),signal=controller.signal,token=++epoch;job={key:group.key,controller};busy();
  const progress=x=>{if(token!==epoch)return;report(group,(x.downloading?'Downloading '+x.downloading.split('/').at(-1)+' · ':'Checking verified files · ')+mb(x.bytes||0)+' / '+mb(x.totalBytes||0))};
  try{
   let runtime=runtimeStatus(group.runtime),model=await manager.inspect(group.files,{signal,progress});
   if(!runtime)throw Error('Prepare and verify the core reader first.');
   if(download&&(!model.ready||runtime.ready!==runtime.total)){
    const remaining=model.totalBytes-model.bytes+runtime.bytes-runtime.readyBytes;
    const estimate=await navigator.storage?.estimate?.().catch(()=>null);
    if(estimate?.quota!=null&&estimate.quota-estimate.usage<remaining)throw Error('Insufficient reported browser storage; existing voices and files preserved.');
    if(!doc.defaultView.confirm('Prepare '+group.name+' offline? About '+mb(remaining)+' still needed, including speech runtime. Audio remains on this device.')){report(group,'Download declined; existing files unchanged.');return}
    window.directBibleModelDownloadActive=true;await prepareRuntime(group.runtime,signal,(n,total)=>report(group,'Preparing speech runtime '+n+'/'+total));
    signal.throwIfAborted();
    model=await manager.download(group.files,{signal,confirm:()=>true,progress});
   }
   signal.throwIfAborted();runtime=await verifyRuntime(group.runtime);signal.throwIfAborted();
   const total=model.totalBytes+runtime.bytes,verified=model.bytes+runtime.readyBytes;
   const all=model.ready&&runtime.ready===runtime.total;
   report(group,(all?'Verified assets · device playback not yet tested':verified?'Partial':'Not downloaded')+' · '+mb(verified)+' / '+mb(total)+(all?' · use Play to test on this device.':' · Prepare to download/repair.'));
  }catch(e){report(group,signal.aborted?'Cancelled; completed verified files retained. Verify files or Prepare to continue.':e.message+' Retry Prepare when ready.')}
  finally{window.directBibleModelDownloadActive=false;job=null;busy()}
 }
 let opened=false;
 async function checkAll(){
  if(job||!canUse())return;
  const controller=new AbortController(),signal=controller.signal;job={key:'all',controller};busy();
  try{
   for(const row of rows)row.status.textContent='Checking existing files…';
   const result=await manager.inspect(['english','hebrew','greek','encoder'],{signal}),missing=new Set(result.missing.map(r=>r.key));
   for(const row of rows){
    const files=manager.files(row.group.files),runtime=runtimeStatus(row.group.runtime);
    if(!runtime){row.status.textContent='Prepare core reader first.';continue}
    const total=files.reduce((n,r)=>n+r.bytes,0)+runtime.bytes,ready=files.filter(r=>!missing.has(r.key)).reduce((n,r)=>n+r.bytes,0)+(runtime.readyBytes||0);
    row.status.textContent=(ready===total?'Verified assets · device playback not yet tested':ready?'Partial':'Not downloaded')+' · '+mb(ready)+' / '+mb(total);
   }
  }catch(e){for(const row of rows)row.status.textContent='Check unavailable: '+e.message}
  finally{job=null;busy()}
 }
 const check=buttons('Check all model files',()=>void checkAll());box.insertBefore(check,rows[0].status.parentElement);
 box.addEventListener('toggle',async()=>{if(!box.open)return;if(!opened){opened=true;const count=await savedCount();profiles.textContent=count==null?'Saved voice count unavailable. Private profiles remain untouched.':count+' saved local voice profile'+(count===1?'':'s')+'. Profiles are not copied to the public site; English plus the encoder is needed to use them offline.';for(const row of rows){const records=manager.files(row.group.files);row.status.textContent='Model files '+mb(records.reduce((n,r)=>n+r.bytes,0))+' plus optional runtime; verify existing files.'}void checkAll()}busy()});
 busy();return busy;
}
