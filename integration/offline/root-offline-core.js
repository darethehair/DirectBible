(()=>{
 const sw=navigator.serviceWorker,scope=new URL('./',location.href),views=new Set();
 const labels=['App & fonts','NT text','MT & LXX text','Scroll text','Study metadata','Search & concordance','Charts, maps & plans','Cleared Scroll photographs'];
 const notes={'Charts, maps & plans':'Local relief and catalogue data only; external detailed tiles are online-only.','Cleared Scroll photographs':'Only existing cleared verse crops; alignment provisional outside approved pilot.'};
 const state={summary:'Checking offline availability…',categories:{},storage:'Storage estimate not yet available',busy:false,ready:false,action:'Prepare offline',migration:false};
 let registration,inventory,epoch=0;const mb=n=>(n/1e6).toFixed(1)+' MB';
 function update(){for(const v of [...views]){if(!v.box.isConnected){views.delete(v);continue}
   v.recordedRefresh?.();v.modelRefresh?.();v.status.textContent=state.summary;v.storage.textContent=state.storage;v.button.textContent=state.action;v.button.disabled=state.busy||!sw;v.migrate.hidden=!state.migration;v.migrate.disabled=state.busy;v.photos.disabled=state.busy||!state.ready;v.photos.textContent=state.categories['Cleared Scroll photographs']?.ready===state.categories['Cleared Scroll photographs']?.total&&state.categories['Cleared Scroll photographs']?.total?'Verify Scroll photographs':'Download Scroll photographs';
   for(const [key,node] of v.rows){const row=state.categories[key];if(!row){node.textContent='Not verified';continue}
    const verified=row.ready??0,total=row.total??0;node.textContent=(verified===total&&total?'Ready':verified?'Partial':'Not downloaded')+' · '+verified+'/'+total+' · '+mb(row.bytes||0)+(notes[key]?' · '+notes[key]:'');}}
 }
 function makeView(doc,container,startup=false){
  if(container.querySelector(':scope > #db-offline-availability'))return;
  const box=doc.createElement('details');box.id='db-offline-availability';box.className='db-offline-availability';box.style.cssText='box-sizing:border-box;border:1px solid var(--line,#777);border-radius:8px;padding:.45rem .65rem;margin:.5rem 0;color:var(--ink,inherit);background:var(--paper,transparent);font:inherit;min-width:0';
  const title=doc.createElement('summary');title.textContent='Offline availability';box.append(title);
  const body=doc.createElement('div');body.style.cssText='padding:.5rem 0;display:grid;gap:.6rem';
  const status=doc.createElement('p');status.setAttribute('role','status');status.style.margin='0';const storage=doc.createElement('small');const table=doc.createElement('dl');table.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:.5rem;margin:0';
  const rows=new Map();for(const label of labels){const card=doc.createElement('div');card.style.cssText='border:1px solid var(--line,#777);border-radius:6px;padding:.45rem;min-width:0';const dt=doc.createElement('dt');dt.textContent=label;dt.style.fontWeight='650';const dd=doc.createElement('dd');dd.style.cssText='margin:.25rem 0 0;font-size:.83em;overflow-wrap:anywhere';rows.set(label,dd);card.append(dt,dd);table.append(card)}
  for(const [name,desc] of [['Other manuscript images','External manuscript links online-only; disputed Leningrad photos not included.'],['Application updates & external sources','Online-only.']]){
   const card=doc.createElement('div');card.style.cssText='border:1px solid var(--line,#777);border-radius:6px;padding:.45rem;min-width:0';const dt=doc.createElement('dt');dt.style.fontWeight='650';dt.textContent=name;const dd=doc.createElement('dd');dd.style.cssText='margin:.25rem 0 0;font-size:.83em';dd.textContent=desc;card.append(dt,dd);table.append(card)}
  const actions=doc.createElement('div');actions.style.cssText='display:flex;gap:.5rem;flex-wrap:wrap';
  const btn=(text,fn)=>{const b=doc.createElement('button');b.type='button';b.textContent=text;b.style.cssText='min-height:44px;padding:.45rem .65rem';b.onclick=fn;return b};
  const button=btn('Prepare offline',()=>void prepare()),photos=btn('Download Scroll photographs',()=>void downloadPhotos()),migrate=btn('Use unified offline reader',()=>void retireNative());migrate.hidden=true;actions.append(button,photos,migrate);
  const info=doc.createElement('small');info.textContent='Core preparation includes both Testaments and the Scroll text. Cleared Scroll photographs can be downloaded separately. Optional recordings and live model downloads require separate preparation.';
  body.append(status,storage,table,actions,info);box.append(body);container.append(box);const v={box,status,storage,rows,button,photos,migrate};views.add(v);
  let modelLoading;
  box.addEventListener('toggle',()=>{if(box.open&&!modelLoading&&!v.modelRefresh)modelLoading=import(new URL('root-model-ui.mjs',scope)).then(m=>{
   v.modelRefresh=m.mountModelOffline(doc,body,{canUse:()=>state.ready&&!state.migration&&!state.busy,runtimeStatus:k=>state.categories[k],prepareRuntime,verifyRuntime});update()
  }).catch(e=>{const msg=doc.createElement('p');msg.textContent='Live model preparation unavailable: '+e.message;body.append(msg);modelLoading=null})});
  let recordingLoading;
  box.addEventListener('toggle',()=>{if(box.open&&!recordingLoading&&!v.recordedRefresh)recordingLoading=import(new URL('root-recorded-offline.mjs',scope)).then(m=>{v.recordedRefresh=m.mountRecordedOffline(doc,body,()=>state.ready&&!state.migration);update()}).catch(e=>{const msg=doc.createElement('p');msg.textContent='Recorded audio setup unavailable: '+e.message;body.append(msg);recordingLoading=null})});
  update();
 }
 const rootStartup=document.getElementById('startup');if(rootStartup){const top=document.createElement('div');top.id='db-offline-startup';top.style.cssText='max-width:62rem;margin:.5rem auto;width:calc(100% - 1.5rem)';rootStartup.before(top);makeView(document,top,true);
  const sync=()=>{top.hidden=rootStartup.hidden};new MutationObserver(sync).observe(rootStartup,{attributes:true,attributeFilter:['hidden']});sync()}
 const frame=document.getElementById('reader');let inFrame;
 function mount(){try{const d=frame.contentDocument;if(!d?.body)return;const attempt=()=>{const settings=d.getElementById('db-settings');if(settings)makeView(d,settings)};inFrame?.disconnect();inFrame=new MutationObserver(attempt);inFrame.observe(d.body,{childList:true,subtree:true});attempt()}catch{}}
 frame?.addEventListener('load',mount);mount();
 const message=m=>{state.summary=m;update()};
 function summarizeInventory(inv){const cats={};for(const f of inv.files){const c=cats[f.category]??={ready:0,total:0,bytes:0};c.total++;c.bytes+=f.bytes}return cats}
 async function getInventory(){if(inventory)return inventory;const r=await fetch(new URL('offline-inventory.json',scope));if(!r.ok)throw Error('Offline inventory unavailable');inventory=await r.json();if(!state.ready&&!state.busy){state.categories=summarizeInventory(inventory);update()}return inventory}
 async function storage(){try{const q=await navigator.storage?.estimate?.();state.storage=q?.quota!=null?'Estimated browser storage remaining: '+mb(Math.max(0,q.quota-q.usage))+' (not physical disk free space).':'Storage availability not reported by this browser.';update();return q}catch{state.storage='Storage availability not reported.';update();return null}}
 function query(worker,kind='DB_ROOT_STATUS',category=null){return new Promise(resolve=>{const ch=new MessageChannel(),timer=setTimeout(()=>{ch.port1.close();resolve(null)},180000);ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data)};worker.postMessage({kind,category,verify:true},[ch.port2])})}
 const legacy=async()=>{const scopes=new Set(['nt/','ot/'].map(p=>new URL(p,scope).href));return (await sw.getRegistrations()).filter(r=>scopes.has(r.scope)&&r.active?.scriptURL===new URL('sw.js',r.scope).href)};
 async function showReady(result){
  if(result?.categories)state.categories=result.categories;
  state.ready=!!result?.ready;state.action=state.ready?'Verify offline':'Retry offline setup';
  state.migration=state.ready&&(await legacy()).length>0;
  message(state.ready?(state.migration?'Core files verified; older reader workers remain. Complete unified migration to verify offline startup.':'Verified core offline ready'+(navigator.onLine?'':' · no network')):(result?.message||'Offline readiness incomplete. Retry to repair missing or corrupt files.'));
  if(registration?.waiting)message(state.summary+' · A verified update is waiting; close all DirectBible tabs, then reopen.');
 }
 async function refresh(){const token=++epoch;try{
   registration=await sw.getRegistration(scope.href);if(token!==epoch)return;
   if(registration?.scope!==scope.href||!registration.active){state.ready=false;state.action='Prepare offline';if(!state.busy)message('Not downloaded via unified offline preparation.');try{await getInventory()}catch{}return}
   const result=await query(registration.active);if(token!==epoch)return;await showReady(result);
  }catch(e){if(token===epoch)message('Offline check failed: '+e.message)}}
 async function verifyRuntime(category){
  if(!registration?.active)throw Error('Verify unified core first.');
  const result=await query(registration.active,'DB_ROOT_RUNTIME_STATUS',category);if(!result?.categories?.[category])throw Error('Runtime verification unavailable.');
  state.categories[category]=result.categories[category];update();return state.categories[category]
 }
 async function prepareRuntime(category,signal,progress){
  if(!state.ready||state.migration||!navigator.serviceWorker.controller)throw Error('Verify unified core and reload before preparing live speech.');
  const inv=await getInventory(),files=inv.files.filter(f=>f.optional&&f.category===category);
  if(!files.length)throw Error('Runtime inventory unavailable.');
  // Fetch via the active root service worker: its inventory pins verify exact bytes.
  let done=0;for(const f of files){signal.throwIfAborted();const r=await fetch(new URL(f.path,scope),{signal});if(!r.ok)throw Error('Runtime download failed: '+f.path);await r.arrayBuffer();progress(++done,files.length)}
  const result=await verifyRuntime(category);if(result.ready!==result.total)throw Error('Runtime incomplete; retry preparation.');
 }
 async function retireNative(){if(!state.ready||state.busy)return;state.busy=true;update();try{const active=await query(registration.active);if(!active?.ready)throw Error('Verify the core before migration.');
   const old=await legacy();if(!old.length)return;if(!confirm('Use the verified unified offline reader instead of the two older reader workers? Existing recordings, saved voices and cached data are retained. The reader will reload.'))return;
   for(const r of old)await r.unregister();location.reload();
  }catch(e){message(e.message)}finally{state.busy=false;update()}}
 async function prepare(){if(state.busy||!sw)return;state.busy=true;epoch++;update();
  try{
   if(state.ready){message('Verifying stored core…');await refresh();return}
   if(registration?.active&&registration.scope===scope.href){if(!confirm('Repair missing or corrupt offline Scripture files? Existing audio and voice profiles are kept.'))return;message('Repairing verified core…');const repaired=await query(registration.active,'DB_ROOT_REPAIR');await showReady(repaired);return}
   const inv=await getInventory();state.categories=summarizeInventory(inv);const q=await storage();
   if(!confirm('Prepare '+mb(inv.bytes)+' of core offline resources including all Bible texts? Cleared Scroll photographs, recorded audio and live models are separate.'))return;
   if(q?.quota&&q.quota-q.usage<inv.bytes)throw Error('Reported browser storage is insufficient; no existing files were deleted.');
   await navigator.storage?.persist?.().catch(()=>false);
   message('Preparing verified core…');registration=await sw.register('./sw.js',{scope:scope.href,updateViaCache:'none'});
   const worker=registration.installing||registration.waiting;
   if(worker)await new Promise((resolve,reject)=>{const done=()=>{if(worker.state==='activated'||(worker.state==='installed'&&registration.active)){worker.removeEventListener('statechange',done);resolve()}else if(worker.state==='redundant'){worker.removeEventListener('statechange',done);reject(Error('Preparation interrupted; existing offline data retained.'))}};worker.addEventListener('statechange',done);done()});
   if(registration.waiting&&registration.active){message('Verified update waiting; close all DirectBible tabs then reopen.');return}
   await refresh();
  }catch(e){state.action='Retry offline setup';message(e.message)}finally{state.busy=false;update();void storage()}}
 async function downloadPhotos(){if(state.busy||!state.ready||!registration?.active)return;state.busy=true;update();
  try{const cur=state.categories['Cleared Scroll photographs'];if(!cur)throw Error('Scroll photograph inventory unavailable.');
   if(cur.ready===cur.total&&cur.total){message('Verifying saved Scroll photographs…');await showReady(await query(registration.active));return}
   const q=await storage(),remaining=Math.max(0,cur.bytes-(cur.readyBytes||0));
   if(!confirm('Download the existing cleared Great Isaiah Scroll verse photographs ('+mb(remaining)+' remaining)? No Leningrad or other restricted images are included.'))return;
   if(q?.quota&&q.quota-q.usage<remaining)throw Error('Reported storage is insufficient; existing files were retained.');
   message('Downloading cleared Scroll photographs…');const result=await query(registration.active,'DB_ROOT_FETCH_PHOTOS');if(!result?.categories){await showReady(await query(registration.active));throw Error(result?.message||'Scroll photograph download interrupted. Existing verified files are retained; retry to continue.')}await showReady(result);
  }catch(e){message(e.message)}finally{state.busy=false;update();void storage()}}
 if(!sw){message('Offline preparation unavailable in this browser.');return}
 sw.addEventListener('message',e=>{if(e.data?.kind==='DB_ROOT_PROGRESS'&&state.busy)message('Preparing offline '+e.data.done+'/'+e.data.total+' · '+e.data.category)});
 sw.addEventListener('controllerchange',()=>{if(!state.busy)void refresh()});
 window.addEventListener('online',()=>{if(!state.busy)void refresh()});window.addEventListener('offline',()=>{if(!state.busy)void refresh()});
 void storage();void refresh();
})();
