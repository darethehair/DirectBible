const OFFLINE_JOB='dgt-offline-audio-job-v1';
const audioSize=bytes=>bytes<1024*1024?`${Math.ceil(bytes/1024).toLocaleString()} KiB`:
 `${(bytes/1024/1024).toLocaleString(undefined,{maximumFractionDigits:1})} MiB`;
const audioPath=/^slot-(0[1-4])\/[A-Za-z0-9 _-]+\/\d{3}\/\d{3}\.opus$/;

function createOfflineAudioManager({source,books,reference,assignmentKeys}) {
 const el=id=>document.getElementById(id);
 const {storage}=source;
 const panel=el('offlineAudio'), slot=el('offlineNarrator'), book=el('offlineBook'),
  chapter=el('offlineChapter'), scope=el('offlineScope'), info=el('offlineSelection');
 let local=new Map(), job, active, selection=[], revision=0;
 const detected=new Map();
 const report=message=>{el('offlineMessage').textContent=message};
 try{
  const saved=JSON.parse(localStorage.getItem(OFFLINE_JOB));
  if(Array.isArray(saved?.files)&&saved.files.length&&saved.files.every(file=>audioPath.test(file)))job=saved;
 }catch{/* A damaged job record is discarded. */}
 for(const [file,hash] of Object.entries(job?.versions||{}))
  if(audioPath.test(file)&&/^[a-f0-9]{64}$/.test(hash))detected.set(file,hash);
 const version=file=>source.metadata(file)?.sha256||source.metadata(file)?.revision||detected.get(file)||'';
 const checksum=async blob=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))]
  .map(byte=>byte.toString(16).padStart(2,'0')).join('');
 const outdated=file=>local.has(file)&&version(file)&&local.get(file).revision!==version(file);
 const bytes=files=>files.reduce((total,file)=>total+(local.get(file)?.bytes||0),0);
 const saveJob=()=>job?localStorage.setItem(OFFLINE_JOB,JSON.stringify(job)):localStorage.removeItem(OFFLINE_JOB);

 function buttons(){
  const busy=!!active;
  const disabled=!selection.some(file=>!local.has(file));
  el('offlineDownload').disabled=busy||!!job||disabled;
  el('offlineAudit').disabled=busy||!!job||!selection.some(file=>local.has(file));
  el('offlineUpdate').disabled=busy||!!job||!selection.some(outdated);
  el('offlineResume').disabled=busy||!job;
  el('offlinePause').disabled=!busy;
  el('offlineCancel').disabled=!job;
  el('offlineRemove').disabled=busy||!selection.some(file=>local.has(file));
  el('offlineRemoveNarrator').disabled=busy||![...local.keys()].some(file=>file.startsWith(`slot-${slot.value}/`));
  el('offlineRemoveAll').disabled=busy||!local.size;
 }
 function totals(){
  el('offlineTotals').replaceChildren(...HOSTED_NARRATORS.map(({id,name,speaker})=>{
   const files=[...local.keys()].filter(file=>file.startsWith(`slot-${id}/`));
   const total=source.files(id).size, count=files.length;
   const status=count===0?'Not downloaded':total&&count===total?'Complete':'Partial';
   const li=document.createElement('li');
   li.textContent=`${name}${speaker?' · '+speaker:''} · ${status} · ${count.toLocaleString()}/${total.toLocaleString()} · ${audioSize(bytes(files))}`;
   return li;
  }));
 }
 async function quota(){
  const estimate=await navigator.storage?.estimate?.().catch(()=>null);
  if(!estimate?.quota)return null;
  return Math.max(0,estimate.quota-(estimate.usage||0));
 }
 async function chapters(){
  const index=await loadScriptureIndex();
  const count=index[book.value].length;
  chapter.replaceChildren(...Array.from({length:count},(_,i)=>new Option(i+1,i+1)));
  const current=reference();
  if(current.slug===book.value)chapter.value=String(current.chapter);
 }
 async function estimate(files){
  if(!files.length)return {size:0,exact:true};
  const sizes=files.map(file=>Number(source.metadata(file)?.bytes)||0);
  if(sizes.every(Boolean))return {size:sizes.reduce((a,b)=>a+b,0),exact:true};
  const unknown=files.filter((_,i)=>!sizes[i]);
  const sample=Array.from({length:Math.min(8,unknown.length)},(_,i)=>
   unknown[Math.floor((i+.5)*unknown.length/Math.min(8,unknown.length))]);
  const measurements=source.online()?await Promise.all(sample.map(async file=>{
   try{
    const r=await fetch(storage.url(file),{method:'HEAD',signal:AbortSignal.timeout(4000)});
    return r.ok?Number(r.headers.get('Content-Length'))||0:0;
   }catch{return 0}
  })):[];
  const valid=measurements.filter(n=>n>0);
  const average=valid.length?valid.reduce((a,b)=>a+b,0)/valid.length:20*1024;
  return {size:sizes.reduce((a,b)=>a+b,0)+Math.round(average*unknown.length),exact:valid.length===unknown.length};
 }
 async function showSelection(){
  const tick=++revision;
  const choice=scope.value, prefix=`${book.value}/`, chapterPrefix=`${prefix}${chapter.value}/`;
  book.disabled=choice!=='chapter'&&choice!=='book';
  chapter.disabled=choice!=='chapter';
  const planned=choice==='today'||choice==='week';
  const keys=planned?new Set(await assignmentKeys(choice==='today'?1:7)):null;
  if(tick!==revision)return;
  selection=[...source.files(slot.value)].filter(([key])=>
   choice==='nt'||(choice==='book'&&key.startsWith(prefix))||(choice==='chapter'&&key.startsWith(chapterPrefix))||keys?.has(key)
  ).map(([,file])=>file);
  const files=selection;
  const remaining=files.filter(file=>!local.has(file));
  const stale=files.filter(outdated).length;
  const downloaded=files.length-remaining.length;
  info.textContent=files.length?`${downloaded.toLocaleString()} downloaded · ${remaining.length.toLocaleString()} remaining · ${audioSize(bytes(files))} stored`
   :'No recordings found for this selection.';
  if(stale)info.textContent+=` · ${stale.toLocaleString()} updates available`;
  totals();
  buttons();
  const [available,size]=await Promise.all([quota(),estimate(remaining)]);
  if(tick!==revision)return;
  el('offlineQuota').textContent=available===null?'Browser storage estimate unavailable.':
   `About ${audioSize(available)} available for this site.`;
  if(remaining.length)info.textContent+=` · ${size.exact?'':'about '}${audioSize(size.size)} to download`;
 }
 async function refresh(force=false){
  await source.refresh(force);
  local=await storage.entries();
  if(job&&!active)report(`Paused download · ${job.files.filter(file=>local.has(file)&&!outdated(file)).length.toLocaleString()} of ${job.files.length.toLocaleString()} saved. Select Resume to continue.`);
  await showSelection();
 }
 function handle(action){
  return async()=>{try{await action()}catch(error){report(error.message||String(error));buttons()}};
 }
 async function fetchClip(file,signal,verify=true){
  const r=await fetch(storage.url(file),{signal,cache:'no-store'});
  if(r.status===404||r.status===410)throw Object.assign(new Error('Recording missing'),{permanent:true});
  if(!r.ok||r.status!==200)throw new Error(`HTTP ${r.status}`);
  const blob=await r.blob();
  const prefix=new TextDecoder().decode(await blob.slice(0,128).arrayBuffer());
  if(!prefix.startsWith('OggS')||!prefix.includes('OpusHead'))throw new Error('Response is not Ogg Opus audio');
  const expected=source.metadata(file)?.sha256||detected.get(file);
  if(verify&&expected){
   const hash=await checksum(blob);
   if(hash!==expected.toLowerCase())throw new Error('Audio checksum did not match the library');
  }
  return blob;
 }
 async function audit(){
  const selected=selection.filter(file=>local.has(file)&&!source.metadata(file)?.sha256);
  if(!selected.length||active||job)return;
  if(!confirm(`Check ${selected.length.toLocaleString()} downloaded recordings against the online library? This reads their audio over the network.`))return;
  const controller=new AbortController();
  active={controller};
  buttons();
  let cursor=0, checked=0, changed=0, failed=0;
  const display=()=>report(`Checked ${checked} of ${selected.length} · ${changed} changed · ${failed} unavailable`);
  display();
  try{
   await Promise.all(Array.from({length:Math.min(4,selected.length)},async()=>{
    while(!controller.signal.aborted&&cursor<selected.length){
     const file=selected[cursor++];
     try{
      const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]);
      const online=await fetchClip(file,signal,false);
      const saved=await storage.recording(file);
      const remoteHash=await checksum(online);
      if(saved&&await checksum(saved)!==remoteHash){detected.set(file,remoteHash);changed++}
      else detected.delete(file);
     }catch{if(!controller.signal.aborted)failed++}
     checked++;
     display();
    }
   }));
  }finally{
   active=null;
   await showSelection();
   display();
  }
 }
 async function run(){
  if(active||!job)return;
  const current=job, controller=new AbortController();
  active={controller,cancel:false};
  buttons();
  let cursor=0, completed=0, failed=0, missing=0, problem='', fatal='';
  const progress=el('offlineProgress');
  progress.max=current.files.length;
  progress.value=0;
  progress.hidden=false;
  const display=()=>{
   progress.value=completed;
   report(`${Math.floor(100*completed/current.files.length)}% · ${completed.toLocaleString()} of ${current.files.length.toLocaleString()} saved · ${missing} missing · ${failed} failed`);
  };
  async function download(){
   const available=await quota();
   let remainingQuota=available;
   await Promise.all(Array.from({length:Math.min(4,current.files.length)},async()=>{
    while(!controller.signal.aborted&&cursor<current.files.length){
     const file=current.files[cursor++];
     if(local.has(file)&&!outdated(file)){completed++;display();continue}
     for(let attempt=0;attempt<3;attempt++){
      try{
       const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]);
       const blob=await fetchClip(file,signal);
       if(controller.signal.aborted)break;
       const extra=blob.size-(local.get(file)?.bytes||0);
       if(remainingQuota!==null&&extra>remainingQuota)
        throw Object.assign(new Error('Browser storage is full. Remove downloads or choose a smaller selection.'),{name:'QuotaExceededError'});
       if(remainingQuota!==null)remainingQuota-=extra;
       try{await storage.save(file,blob,version(file))}
       catch(error){if(remainingQuota!==null)remainingQuota+=extra;throw error}
       local.set(file,{bytes:blob.size,revision:version(file)});
       completed++;display();break;
      }catch(error){
       if(controller.signal.aborted)break;
       if(error.name==='QuotaExceededError'){fatal=error.message;controller.abort();break}
       if(error.permanent){missing++;display();break}
       if(attempt===2){failed++;problem=error.message;display()}
       else await new Promise(resolve=>setTimeout(resolve,300*(attempt+1)));
      }
     }
    }
   }));
  }
  try{
   if(navigator.locks){
    await navigator.locks.request(OFFLINE_JOB,{ifAvailable:true},async lock=>{
     if(!lock)throw new Error('An audio storage operation is already running in another tab.');
     local=await storage.entries();
     await download();
    });
   }else await download();
  }finally{
   const cancelled=active.cancel;
   active=null;
   if(cancelled||completed===current.files.length)job=null;
   saveJob();
   await showSelection();
   panel.dispatchEvent(new Event('offline-audio-changed',{bubbles:true}));
   report(fatal||(cancelled?`Download cancelled. ${completed} files already saved remain available.`:
    `${completed.toLocaleString()} of ${current.files.length.toLocaleString()} saved${job?' · Resume to continue':''}.`+
    (missing?` ${missing} missing.`:'')+(failed?` ${failed} failed. ${problem}`:'')));
  }
 }
 async function begin(updates){
  const files=selection.filter(file=>updates?outdated(file):!local.has(file));
  if(!files.length||active||job)return;
  const {size,exact}=await estimate(files),available=await quota();
  if(available!==null&&(size-(updates?bytes(files):0))>available)throw new Error('This selection may exceed available storage. Choose a smaller download or free space.');
  if(!confirm(`Download ${files.length.toLocaleString()} recordings (${exact?'':'about '}${audioSize(size)}) for offline playback?`))return;
  if(active||job)return;
  job={files,versions:Object.fromEntries(files.filter(file=>detected.has(file)).map(file=>[file,detected.get(file)]))};
  saveJob();
  void navigator.storage?.persist?.().catch(()=>{});
  await run();
 }
 async function remove(files){
  if(!files.length||active)return;
  if(!confirm(`Remove ${files.length.toLocaleString()} local recordings and reclaim about ${audioSize(bytes(files))}?`))return;
  const action=async()=>{
   await storage.remove(files);
   local=await storage.entries();
   if(job){
    const removed=new Set(files);
    job.files=job.files.filter(file=>!removed.has(file));
    if(!job.files.length)job=null;
    saveJob();
   }
   await showSelection();
   panel.dispatchEvent(new Event('offline-audio-changed',{bubbles:true}));
   report('Local recordings removed.');
  };
  if(navigator.locks)await navigator.locks.request(OFFLINE_JOB,{ifAvailable:true},async lock=>{
   if(!lock)throw new Error('An audio storage operation is already running in another tab.');
   await action();
  });
  else await action();
 }
 slot.replaceChildren(...HOSTED_NARRATORS.map(({id,name,speaker})=>new Option(speaker?`${name} · ${speaker}`:name,id)));
 slot.value=HOSTED_NARRATORS.some(n=>n.id===localStorage.getItem('dgt-audio-narrator'))?localStorage.getItem('dgt-audio-narrator'):'02';
 book.replaceChildren(...books.map(({slug,name})=>new Option(name,slug)));
 panel.ontoggle=handle(async()=>{
  if(!panel.open)return;
  book.value=reference().slug;
  await chapters();
  await refresh();
 });
 book.onchange=handle(async()=>{await chapters();await showSelection()});
 for(const control of [slot,chapter,scope])control.onchange=handle(showSelection);
 el('offlineRefresh').onclick=handle(()=>refresh(true));
 el('offlineDownload').onclick=handle(()=>begin(false));
 el('offlineAudit').onclick=handle(audit);
 el('offlineUpdate').onclick=handle(()=>begin(true));
 el('offlineResume').onclick=handle(async()=>{await source.refresh();await run()});
 el('offlinePause').onclick=()=>active?.controller.abort();
 el('offlineCancel').onclick=()=>{
  if(active){active.cancel=true;active.controller.abort()}
  else{job=null;saveJob();buttons();report('Download cancelled. Saved recordings remain available.')}
 };
 el('offlineRemove').onclick=handle(()=>remove(selection.filter(file=>local.has(file))));
 el('offlineRemoveNarrator').onclick=handle(()=>remove([...local.keys()].filter(file=>file.startsWith(`slot-${slot.value}/`))));
 el('offlineRemoveAll').onclick=handle(()=>remove([...local.keys()]));
 buttons();
 if(job){panel.open=true;report('An unfinished download is available to resume.')}
}
