(()=>{
 const sw=navigator.serviceWorker,scope=new URL('./',location.href),views=new Set();
 const labels=['App & fonts','NT text','MT & LXX text','Scroll text','Dead Sea Scrolls text','NT papyri text','Study metadata','Search & concordance','Whole-Bible search index','Charts, maps & plans','Cleared Scroll photographs'];
 const notes={'NT papyri text':'Individual early Greek manuscript texts; exact surviving evidence and source gaps, no restricted photos.','Dead Sea Scrolls text':'Individual witness texts, lexical links and physical-order browser; no restricted photos.','Whole-Bible search index':'Searchable compact text index; aligned details need the relevant native reading files.','Charts, maps & plans':'Local relief and catalogue data only; external detailed tiles are online-only.','Cleared Scroll photographs':'Only existing cleared verse crops; alignment provisional outside approved pilot.'};
 const state={summary:'Checking offline availability…',categories:{},storage:'Storage estimate not yet available',busy:false,ready:false,packages:{},nativePending:false,action:'Prepare offline',migration:false};
 let registration,inventory,epoch=0;const packageReady=k=>!!state.packages[k]?.total&&state.packages[k].ready===state.packages[k].total;const anyReady=()=>packageReady('nt-reading')||packageReady('ot-reading');const packageLabels={app:'App & fonts','nt-reading':'NT reading and study','nt-search':'NT concordance and search','nt-charts':'NT local charts, maps and plans','whole-search':'Whole-Bible search index','ot-reading':'MT & LXX reading and study',scroll:'Great Isaiah Scroll text',dss:'Dead Sea Scrolls text',papyri:'NT papyri text','papyrus-photos':'Cleared NT papyri photographs',nt:'New Testament',ot:'Old Testament + Dead Sea Scrolls',all:'Complete Bible text & study tools'};const mb=n=>(n/1e6).toFixed(1)+' MB';
 function update(){for(const v of [...views]){if(!v.box.isConnected){views.delete(v);continue}
   v.recordedRefresh?.();v.modelRefresh?.();v.status.textContent=state.summary;v.storage.textContent=state.storage;v.button.textContent=state.action;v.button.disabled=state.busy||!sw;v.migrate.hidden=!state.migration;v.migrate.disabled=state.busy;v.photos.disabled=state.busy||!packageReady('scroll')||state.nativePending;v.photos.textContent=state.categories['Cleared Scroll photographs']?.ready===state.categories['Cleared Scroll photographs']?.total&&state.categories['Cleared Scroll photographs']?.total?'Verify Scroll photographs':'Download Scroll photographs';
   for(const [key,node] of v.packageRows){const p=state.packages[key];node.textContent=p?(packageReady(key)?'Verified package':p.ready?'Partial package':'Not prepared')+' · '+p.ready+'/'+p.total+' · '+mb(p.bytes):'Not checked';}for(const [key,b] of v.packageButtons){b.disabled=state.busy||!sw;b.textContent=packageReady(key)?'Verify '+packageLabels[key]:'Prepare '+packageLabels[key]+(['nt','ot'].includes(key)?' only':'');}
   for(const [key,node] of v.rows){const row=state.categories[key];if(!row){node.textContent='Not verified';continue}
    const verified=row.ready??0,total=row.total??0;node.textContent=(verified===total&&total?'Ready':verified?'Partial':'Not downloaded')+' · '+verified+'/'+total+' · '+mb(row.bytes||0)+(notes[key]?' · '+notes[key]:'');}}
 }
 function makeView(doc,container){
  if(container.querySelector(':scope > #db-offline-availability'))return;
  const box=doc.createElement('details');box.id='db-offline-availability';box.className='db-offline-availability';box.style.cssText='box-sizing:border-box;border:1px solid var(--line,#777);border-radius:8px;padding:.45rem .65rem;margin:.5rem 0;color:var(--ink,inherit);background:var(--paper,transparent);font:inherit;min-width:0';
  const title=doc.createElement('summary');title.textContent='Offline availability';box.append(title);
  const body=doc.createElement('div');body.style.cssText='padding:.5rem 0;display:grid;gap:.6rem';
  const status=doc.createElement('p');status.setAttribute('role','status');status.style.margin='0';const storage=doc.createElement('small');const table=doc.createElement('dl');table.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:.5rem;margin:0';
  const rows=new Map();for(const label of labels){const card=doc.createElement('div');card.style.cssText='border:1px solid var(--line,#777);border-radius:6px;padding:.45rem;min-width:0';const dt=doc.createElement('dt');dt.textContent=label;dt.style.fontWeight='650';const dd=doc.createElement('dd');dd.style.cssText='margin:.25rem 0 0;font-size:.83em;overflow-wrap:anywhere';rows.set(label,dd);card.append(dt,dd);table.append(card)}
  for(const [name,desc] of [['Other manuscript images','External manuscript links online-only; disputed Leningrad photos not included.'],['Application updates & external sources','Online-only.']]){
   const card=doc.createElement('div');card.style.cssText='border:1px solid var(--line,#777);border-radius:6px;padding:.45rem;min-width:0';const dt=doc.createElement('dt');dt.style.fontWeight='650';dt.textContent=name;const dd=doc.createElement('dd');dd.style.cssText='margin:.25rem 0 0;font-size:.83em';dd.textContent=desc;card.append(dt,dd);table.append(card)}
  const packageTable=doc.createElement('div');packageTable.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:.5rem';
  const packageRows=new Map();const packageButtons=new Map();
  const advanced=doc.createElement('details'),advTitle=doc.createElement('summary'),advGrid=doc.createElement('div');advTitle.textContent='Choose individual offline resources';advGrid.style.cssText=packageTable.style.cssText;const advHelp=doc.createElement('p');advHelp.textContent='Each choice includes its required reading dependencies. The confirmation shows only the remaining bytes; existing verified files are reused.';advHelp.style.fontSize='.83em';advanced.append(advTitle,advHelp,advGrid);
  for(const [key,label] of [['nt','New Testament package'],['ot','Old Testament + Dead Sea Scrolls package'],['app','App & fonts'],['nt-reading','NT reading and study'],['nt-search','NT concordance and search'],['nt-charts','NT local charts, maps and plans'],['whole-search','Whole-Bible search index'],['ot-reading','MT & LXX reading and study'],['scroll','Great Isaiah Scroll text'],['dss','Dead Sea Scrolls text'],['papyri','NT papyri text'],['papyrus-photos','Cleared NT papyri photographs (optional)']]){
   const card=doc.createElement('div');card.style.cssText='border:1px solid var(--line,#777);border-radius:6px;padding:.45rem;min-width:0';const title=doc.createElement('strong');title.textContent=label;const description=doc.createElement('p');description.style.cssText='margin:.25rem 0;font-size:.83em';packageRows.set(key,description);
   const action=doc.createElement('button');action.type='button';action.style.cssText='min-height:44px;padding:.35rem .5rem';action.onclick=()=>void prepare(key);packageButtons.set(key,action);card.append(title,description,action);(['nt','ot'].includes(key)?packageTable:advGrid).append(card);
  }
  const actions=doc.createElement('div');actions.style.cssText='display:flex;gap:.5rem;flex-wrap:wrap';
  const btn=(text,fn)=>{const b=doc.createElement('button');b.type='button';b.textContent=text;b.style.cssText='min-height:44px;padding:.45rem .65rem';b.onclick=fn;return b};
  const button=btn('Prepare offline',()=>void prepare('all')),photos=btn('Download Scroll photographs',()=>void downloadPhotos()),migrate=btn('Use unified offline reader',()=>void retireNative());migrate.hidden=true;actions.append(button,photos,migrate);
  const info=doc.createElement('small');info.textContent='Prepare the complete Bible or only one Testament. The shared app/font files are included in either package; selecting the other later adds only missing files. Some cross-testament tools need both. Cleared Scroll and NT papyri photographs, recordings and live models remain separate. Complete Bible text does not download optional photographs.';
  body.append(status,storage,packageTable,advanced,table,actions,info);box.append(body);container.append(box);const v={box,status,storage,rows,button,photos,migrate,packageRows,packageButtons};views.add(v);
  let modelLoading;
  box.addEventListener('toggle',()=>{if(box.open&&!modelLoading&&!v.modelRefresh)modelLoading=import(new URL('root-model-ui.mjs',scope)).then(m=>{
   v.modelRefresh=m.mountModelOffline(doc,body,{canUse:()=>packageReady('app')&&!state.nativePending&&!state.busy,runtimeStatus:k=>state.categories[k],prepareRuntime,verifyRuntime});update()
  }).catch(e=>{const msg=doc.createElement('p');msg.textContent='Live model preparation unavailable: '+e.message;body.append(msg);modelLoading=null})});
  let recordingLoading;
  box.addEventListener('toggle',()=>{if(box.open&&!recordingLoading&&!v.recordedRefresh)recordingLoading=import(new URL('root-recorded-offline.mjs',scope)).then(m=>{v.recordedRefresh=m.mountRecordedOffline(doc,body,witness=>packageReady(witness==='mt'?'ot-reading':'nt-reading')&&!state.nativePending);update()}).catch(e=>{const msg=doc.createElement('p');msg.textContent='Recorded audio setup unavailable: '+e.message;body.append(msg);recordingLoading=null})});
  update();
 }
 // The concordance data file is independently optional. Intercept only known
 // missing offline data, without disabling online search or substituting text.
 const searchBound=new WeakSet();
 function bindSelectiveSearch(doc){const form=doc.querySelector('#wordStudy form');if(!form||searchBound.has(form))return;searchBound.add(form);form.addEventListener('submit',event=>{
  if(!navigator.onLine&&state.packages['nt-search']?.total&&!packageReady('nt-search')){
   event.preventDefault();event.stopImmediatePropagation();
   const status=doc.getElementById('wordStatus');if(status)status.textContent='NT concordance index is not completely available offline. Reconnect and prepare NT concordance and search in Offline availability.';
  }
 },true)}
 // Normal preparation lives in the reader's Settings & tools. Only a
 // resource warning can open an independent recovery panel if the reader is
 // inaccessible (for example, a partially prepared book while disconnected).
 let recovery;
 function openRecovery(){
  if(!recovery){
   recovery=document.createElement('dialog');recovery.id='db-offline-recovery';recovery.setAttribute('aria-label','Offline options');recovery.style.cssText='box-sizing:border-box;max-width:min(94vw,62rem);max-height:90dvh;overflow:auto;width:100%;color:var(--ink);background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:1rem';
   const dismiss=document.createElement('button');dismiss.type='button';dismiss.textContent='Close offline options';dismiss.onclick=()=>recovery.close();recovery.append(dismiss);document.body.append(recovery);makeView(document,recovery)
  }
  const box=recovery.querySelector('#db-offline-availability');box.open=true;if(!recovery.open)recovery.showModal()
 }
 const frame=document.getElementById('reader');let inFrame;
 function mount(){try{const d=frame.contentDocument;if(!d?.body)return;const attempt=()=>{const settings=d.getElementById('db-settings');if(settings)makeView(d,settings);bindSelectiveSearch(d)};inFrame?.disconnect();inFrame=new MutationObserver(attempt);inFrame.observe(d.body,{childList:true,subtree:true});attempt()}catch{}}
 frame?.addEventListener('load',mount);mount();
 const message=m=>{state.summary=m;update()};
 function summarizeInventory(inv){const cats={};for(const f of inv.files){const c=cats[f.category]??={ready:0,total:0,bytes:0};c.total++;c.bytes+=f.bytes}return cats}
 async function getInventory(){if(inventory)return inventory;const r=await fetch(new URL('offline-inventory.json',scope));if(!r.ok)throw Error('Offline inventory unavailable');inventory=await r.json();if(!Object.keys(state.packages).length&&!state.busy){state.categories=summarizeInventory(inventory);state.packages=Object.fromEntries(Object.entries(inventory.packages||{}).map(([k,v])=>[k,{...v,ready:0,readyBytes:0}]));update()}return inventory}
 async function storage(){try{const q=await navigator.storage?.estimate?.();state.storage=q?.quota!=null?'Estimated browser storage remaining: '+mb(Math.max(0,q.quota-q.usage))+' (not physical disk free space).':'Storage availability not reported by this browser.';update();return q}catch{state.storage='Storage availability not reported.';update();return null}}
 function query(worker,kind='DB_ROOT_STATUS',category=null){return new Promise(resolve=>{const ch=new MessageChannel(),timer=setTimeout(()=>{ch.port1.close();resolve(null)},180000);ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data)};worker.postMessage({kind,category,verify:true},[ch.port2])})}
 const legacy=async()=>{const scopes=new Set(['nt/','ot/'].map(p=>new URL(p,scope).href));return (await sw.getRegistrations()).filter(r=>scopes.has(r.scope)&&r.active?.scriptURL===new URL('sw.js',r.scope).href)};
 async function showReady(result){
  if(result?.categories)state.categories=result.categories;
  state.packages=result?.packages||{};state.ready=!!result?.ready;state.action=state.ready?'Verify offline':'Prepare offline';
  state.nativePending=(await legacy()).length>0;state.migration=state.ready&&state.nativePending;
  message(state.ready?(state.migration?'Core files verified; older reader workers remain. Complete unified migration to verify offline startup.':'Verified core offline ready (text & study tools; photographs separate)'+(navigator.onLine?'':' · no network')) : (anyReady()?(state.nativePending?'Selected package verified; legacy reader workers remain. Complete the full core before unified migration.':'Verified '+(packageReady('nt')?'New Testament':packageReady('ot')?'Old Testament + Dead Sea Scrolls':packageReady('dss')?'Dead Sea Scrolls text':packageReady('papyri')?'New Testament papyri text':packageReady('nt-reading')?'NT reading and study':'MT & LXX reading and study')+' offline package · other files may need internet'):(packageReady('papyrus-photos')?'Cleared NT papyri photographs and app verified; choose Scripture text separately.':packageReady('app')?'App and fonts verified; choose Scripture or other resources to use offline.':(result?.message||'Offline readiness incomplete. Select a package to prepare or repair.'))));
  if(registration?.waiting)message(state.summary+' · A verified update is waiting; close all DirectBible tabs, then reopen.');
  updateRouteWarning();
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
  if(!packageReady('app')||state.nativePending||!navigator.serviceWorker.controller)throw Error('Verify unified core and reload before preparing live speech.');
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
 async function prepare(choice='all'){if(state.busy||!sw||!Object.hasOwn(packageLabels,choice))return;state.busy=true;epoch++;update();
  try{
   if(packageReady(choice)){message('Verifying stored package…');await refresh();return}
   const inv=await getInventory(),pack=inv.packages?.[choice];if(!pack)throw Error('Offline package inventory unavailable.');
   if(registration?.active&&registration.scope===scope.href){
    const q=await storage(),remaining=Math.max(0,pack.bytes-(state.packages[choice]?.readyBytes||0));
    if(!confirm('Prepare or repair '+pack.label+' offline? '+mb(remaining)+' of verified files remaining. Existing recordings, other Scripture and voices are kept.'))return;
    if(q?.quota&&q.quota-q.usage<remaining)throw Error('Reported browser storage is insufficient; existing files were retained.');
    message('Preparing '+pack.label+'…');const repaired=await query(registration.active,'DB_ROOT_PREPARE_PACKAGE',choice);
    if(!repaired?.packages){await refresh();throw Error(repaired?.message||'Preparation interrupted; verified files retained. Retry to continue.')}
    await showReady(repaired);return
   }
   const q=await storage();
   if(!confirm('Prepare '+pack.label+' offline ('+mb(pack.bytes)+')? Other Scripture packages, photographs, recorded audio and live models are separate.'))return;
   if(q?.quota&&q.quota-q.usage<pack.bytes)throw Error('Reported browser storage is insufficient; no existing files were deleted.');
   await navigator.storage?.persist?.().catch(()=>false);
   // This origin-scoped preference is read during verified SW installation;
   // no automatic download of the other Testament is authorized.
   const prefs=await caches.open('directbible-offline-selection-v1');await prefs.put(new URL('offline-selection.json',scope),new Response(JSON.stringify({choices:[choice]}),{headers:{'Content-Type':'application/json'}}));
   message('Preparing verified '+pack.label+'…');registration=await sw.register('./sw.js',{scope:scope.href,updateViaCache:'none'});
   const worker=registration.installing||registration.waiting;
   if(worker)await new Promise((resolve,reject)=>{const done=()=>{if(worker.state==='activated'||(worker.state==='installed'&&registration.active)){worker.removeEventListener('statechange',done);resolve()}else if(worker.state==='redundant'){worker.removeEventListener('statechange',done);reject(Error('Preparation interrupted; existing offline data retained.'))}};worker.addEventListener('statechange',done);done()});
   if(registration.waiting&&registration.active){message('Verified update waiting; close all DirectBible tabs then reopen.');return}
   await refresh();
  }catch(e){state.action='Prepare offline';message(e.message)}finally{state.busy=false;update();void storage()}}
 async function downloadPhotos(){if(state.busy||!packageReady('scroll')||state.nativePending||!registration?.active)return;state.busy=true;update();
  try{const cur=state.categories['Cleared Scroll photographs'];if(!cur)throw Error('Scroll photograph inventory unavailable.');
   if(cur.ready===cur.total&&cur.total){message('Verifying saved Scroll photographs…');await showReady(await query(registration.active));return}
   const q=await storage(),remaining=Math.max(0,cur.bytes-(cur.readyBytes||0));
   if(!confirm('Download the existing cleared Great Isaiah Scroll verse photographs ('+mb(remaining)+' remaining)? No Leningrad or other restricted images are included.'))return;
   if(q?.quota&&q.quota-q.usage<remaining)throw Error('Reported storage is insufficient; existing files were retained.');
   message('Downloading cleared Scroll photographs…');const result=await query(registration.active,'DB_ROOT_FETCH_PHOTOS');if(!result?.categories){await showReady(await query(registration.active));throw Error(result?.message||'Scroll photograph download interrupted. Existing verified files are retained; retry to continue.')}await showReady(result);
  }catch(e){message(e.message)}finally{state.busy=false;update();void storage()}}
 if(!sw){message('Offline preparation unavailable in this browser.');return}
 const warning=document.createElement('div');warning.hidden=true;warning.setAttribute('role','status');warning.style.cssText='padding:.6rem 1rem;background:var(--paper,#fff9ed);border:1px solid var(--line,#b58949);color:var(--ink,#332b20)';const msg=document.createElement('span'),close=document.createElement('button'),options=document.createElement('button');close.type=options.type='button';close.textContent='Dismiss';options.textContent='Offline options';close.onclick=()=>warning.hidden=true;options.onclick=()=>{openRecovery();warning.hidden=true};warning.append(msg,options,close);document.body.prepend(warning);
 function updateRouteWarning(){
  const key=location.hash.match(/^#(nt|ot)(?:\/|$)/)?.[1];
  const qs=new URLSearchParams(location.hash.split('?')[1]||'');
  const wantsDss=location.hash.startsWith('#resources/dss')||qs.has('dss')&&qs.get('dss')!=='off';
  const wantsPapyrus=qs.has('papyrus')&&qs.get('papyrus')!=='off';
  const wanted=key==='nt'?(wantsPapyrus?'papyri':'nt-reading'):wantsDss?'dss':key==='ot'?(qs.get('witnesses')?.includes('scroll')?'scroll':'ot-reading'):null;
  if(!navigator.onLine&&wanted&&state.packages[wanted]?.total&&!packageReady(wanted)){
   msg.textContent=packageLabels[wanted]+' package is not completely available offline. Previously saved portions may still work. Reconnect and prepare this package. ';warning.hidden=false;warning.dataset.routeWarning='1';
  }else if(warning.dataset.routeWarning==='1'){warning.hidden=true;delete warning.dataset.routeWarning}
 }
 window.addEventListener('hashchange',updateRouteWarning);window.addEventListener('online',updateRouteWarning);window.addEventListener('offline',updateRouteWarning);
 sw.addEventListener('message',e=>{if(e.data?.kind==='DB_ROOT_PROGRESS'&&state.busy)message('Preparing offline '+e.data.done+'/'+e.data.total+' · '+e.data.category);if(e.data?.kind==='DB_ROOT_ASSET_UNAVAILABLE'){msg.textContent=(e.data.category||'Resource')+(navigator.onLine?' could not be verified or retrieved. Retry its package when connected. ':' is not completely available offline. Reconnect and prepare its package. ');warning.hidden=false}});
 sw.addEventListener('controllerchange',()=>{if(!state.busy)void refresh()});
 window.addEventListener('online',()=>{if(!state.busy)void refresh()});window.addEventListener('offline',()=>{if(!state.busy)void refresh()});
 void storage();void refresh();
})();
