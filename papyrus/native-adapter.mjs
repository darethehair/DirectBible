import {mountPapyrusPhoto} from './photos.mjs';
/* Presentation adapter for the unified, immutable NT reader. Inject from root
   after native reader load. No Scripture, audio, or native token edits. */
import {createPapyrusReader,renderPapyrusGroup,resolveWitnessSource} from './reader.mjs';
import {papyrusState,papyrusLayers,normalizeNativeId,nativeLabel,isPapyrusWitness} from './state.mjs';
import {createPapyrusControls} from './controls.mjs';
import {installPapyrusStyle,mountParallel,clearParallel} from './presentation.mjs';
const adapters=new WeakMap(),visible=n=>n&&!n.hidden&&!n.closest('[hidden]');
const el=(d,t,text)=>{const n=d.createElement(t);if(text!==undefined)n.textContent=text;return n};
const refsOf=rows=>[...new Set(rows.flatMap(x=>x.refs))];
export function nativePapyrusTargets(doc){
 const slug=doc.getElementById('book')?.value,ch=doc.getElementById('chapter')?.value,v=doc.getElementById('verse')?.value;
 const native=verse=>normalizeNativeId((slug??'')+'/'+ch+'/'+verse);
 const result=[];
 const study=doc.getElementById('verseCard');
 if(visible(study)&&native(v))result.push({host:study,refs:[native(v)],nodes:()=>[...study.children].filter(n=>n.matches('.language-label,#greek,#translit,#literal,#english,#notesWrap')),compact:false});
 for(const sectionID of ['chapterReading','rangeReading']){
  const section=doc.getElementById(sectionID);if(!visible(section))continue;
  for(const article of section.querySelectorAll('.chapter-verse')){
   const key=article.dataset.rangeKey,id=key?normalizeNativeId(key):native(article.querySelector('[data-study]')?.dataset.study);
   if(!id)continue;
   result.push({host:article,refs:[id],nodes:()=>[...article.children].filter(n=>n.matches('.cv-greek,.cv-translit,.cv-literal,.cv-dgt,.cv-notes')),compact:false});
  }
 }
 for(const sectionID of ['compactReading','chronologyReading']){
  const section=doc.getElementById(sectionID);if(!visible(section)&&!section?.closest('.db-papyrus-native[hidden]'))continue;
  // A papyrus-only projection hides the native text, but not its route/verse
  // identities. Keep deriving citations from the same existing DOM.
  const view=doc.getElementById(sectionID==='compactReading'?'compactView':'chronologicalView');if(!visible(view))continue;
  const refs=[...section.querySelectorAll('[data-compact-study],[data-chronology-study]')].map(n=>n.dataset.chronologyStudy?normalizeNativeId(n.dataset.chronologyStudy):native(n.dataset.compactStudy)).filter(Boolean);
  if(!refs.length)continue;
  const host=section.closest('.db-papyrus-grid')?.parentElement??section.parentElement;
  result.push({host,refs:[...new Set(refs)],nodes:()=>[section],compact:true});
 }
 return result;
}
export function mountNativePapyrus({document:doc=globalThis.document,query=null,corpus=createPapyrusReader(),onChange=()=>{}}={}){
 if(!doc?.body)throw Error('NT reader document not ready');
 if(adapters.has(doc)){const old=adapters.get(doc);if(query!==null)old.setRoute(query);return old;}
 installPapyrusStyle(doc);
 const initial=query??doc.documentElement.dataset.dbPapyrusRoute??'';delete doc.documentElement.dataset.dbPapyrusRoute;doc.documentElement.dataset.dbPapyrusReady='false';
 let state=papyrusState(initial),serial=0,scheduled=false,destroyed=false,observer,focusRef=null,activeGrid=new Set(),explicit=!!state.name;
 let controls=null,lastPaint=null;const stable=()=>JSON.stringify(state);
 // Layer visibility is presentation state, not witness identity. Changing a
 // checkbox need not rewrap the native passage or reload its witness/photo.
 const selectionKey=()=>JSON.stringify([state.name,state.mode]);
 function reflect(notify=false){
  doc.documentElement.dataset.dbPapyrusState=stable();
  if(notify){doc.dispatchEvent(new doc.defaultView.CustomEvent('directbible-papyrus-change',{detail:{...state,layers:[...state.layers]}}));onChange({...state,layers:[...state.layers]});}
 }
 function choose(name,mode){
  state={...state,name:mode!=='base'&&isPapyrusWitness(name)?name:'',mode:mode!=='base'&&isPapyrusWitness(name)?(mode==='only'?'only':'parallel'):'base'};
  explicit=!!state.name;reflect(true);queue();
 }
 // Study, Chapter and Verses share the canonical NT checkbox identities.
 // Compact reads the same single text selected by its native Text picker,
 // without overwriting the user's multi-layer settings.
 function linkedLayers(){
  if(visible(doc.getElementById('compactView')))return [doc.getElementById('db-compact-text')?.value||'direct'];
  if(visible(doc.getElementById('chronologicalView')))return ['direct'];
  const map={original:'greek',transliteration:'translit',literal:'literal',direct:'dgt'};
  const inputs=papyrusLayers.map(k=>doc.querySelector('input[data-layer="'+map[k]+'"]'));
  return inputs.every(Boolean)?papyrusLayers.filter((_,i)=>inputs[i].checked):null;
 }
 function syncLinkedLayers(){
  const layers=linkedLayers();if(!layers)return;
  if(layers.join(',')!==state.layers.join(',')){state={...state,layers};reflect();}
  // renderPapyrusGroup mounts all four independent source rows, even when
  // hidden. Project the current shared controls synchronously on existing
  // rows, so rapid edits and the root route never see stale layer state.
  const selected=new Set(layers);
  for(const grid of activeGrid)if(grid.isConnected)for(const row of grid.querySelectorAll('.db-papyrus-panel [data-papyrus-layer]')){
   const hidden=!selected.has(row.dataset.papyrusLayer);if(row.hidden!==hidden)row.hidden=hidden;
  }
 }
 function linkedChange(){syncLinkedLayers();queue();}
 function mountControls(){
  if(controls?.box.isConnected)return;
  controls=createPapyrusControls(doc,{onSelect:choose,sharedLayers:true});
  // Select the witness here; text layers are controlled by the reader's
  // existing layer controls so both columns always show the same layers.
  const lookup=doc.querySelector('main .lookup');if(lookup)lookup.append(controls.box);
  else{const host=doc.querySelector('main')??doc.body;host.prepend(controls.box);}
 }
 function clear(){
  for(const grid of activeGrid)if(grid.isConnected)clearParallel(grid);
  activeGrid.clear();doc.documentElement.classList.remove('db-nt-papyrus-only');
 }
 function snapshot(rows){
  return rows.map(r=>{const grid=r.host.querySelector(':scope > .db-papyrus-grid'),base=grid?.querySelector(':scope > .db-papyrus-native');
   const nodes=base?[...base.children]:r.nodes();
   return {host:r.host,refs:r.refs.join('|'),grid,nodes,text:nodes.map(n=>n.textContent).join('\n')};
  });
 }
 function samePaint(now,selected,error){return lastPaint&&lastPaint.selected===selected&&lastPaint.error===error&&lastPaint.rows.length===now.length&&lastPaint.rows.every((a,i)=>{const b=now[i];return a.host===b.host&&a.refs===b.refs&&a.grid===b.grid&&a.text===b.text&&a.nodes.length===b.nodes.length&&a.nodes.every((n,j)=>n===b.nodes[j])});}
 function observe(){if(destroyed)return;observer.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','data-range-key']});}
 function owns(node){
  const e=node.nodeType===1?node:node.parentElement;
  return !!e?.closest('.db-papyrus-panel,.db-papyrus-controls');
 }
 observer=new doc.defaultView.MutationObserver(records=>{
  if(records.some(r=>!owns(r.target)&&!(r.target.classList?.contains('db-papyrus-native')&&r.attributeName==='hidden')))queue();
 });
 function queue(){if(scheduled||destroyed)return;scheduled=true;doc.defaultView.requestAnimationFrame(()=>{scheduled=false;void refresh();});}
 function visibleEmpty(panel,name,refs,message=null){
  panel.append(el(doc,'p',message??(refs.length===1?'No surviving identifiable text from '+name+' at '+nativeLabel(refs[0])+'.':'No surviving identifiable text from '+name+' in this selection.')));panel.lastElementChild.className='db-papyrus-empty';
 }
 async function refresh(){
  if(destroyed)return;mountControls();syncLinkedLayers();const token=++serial,targets=nativePapyrusTargets(doc),refs=refsOf(targets),selected=selectionKey();
  let index,choices=[],data=null,error='';
  try{index=await corpus.index();choices=await corpus.choices(refs);if(state.mode!=='base'&&state.name)data=await corpus.witness(state.name);}
  catch(e){error=e?.message??'Papyrus data unavailable';}
  if(destroyed||token!==serial||selected!==selectionKey())return;
  // A checkbox can change while an independently loaded source awaits its
  // corpus. Paint the latest native layer state, never a stale snapshot.
  syncLinkedLayers();
  // Confirm that the same native passage still occupies each target; a native
  // async navigation can replace objects before its observer callback executes.
  const now=nativePapyrusTargets(doc);
  if(refsOf(now).join('|')!==refs.join('|')||now.length!==targets.length||now.some((r,i)=>r.host!==targets[i].host)){queue();return;}
  if(samePaint(snapshot(now),selected,error)&&!focusRef){
   // An explicit same-witness route can request a layer-only refresh. We
   // have verified the same passage/source choices; complete readiness
   // even when preserving existing mounted DOM is the correct action.
   doc.documentElement.dataset.dbPapyrusReady='true';return;
  }
  observer.disconnect();
  try{
   clear();
   controls.update(state,choices,(error&&explicit)?error:'');doc.documentElement.dataset.dbPapyrusReady='true';
   if(state.mode==='base'||!state.name)return;
   if(state.mode==='only')doc.documentElement.classList.add('db-nt-papyrus-only');
   const selectedData=data?.groups??[],source=data&&resolveWitnessSource(index,data);
   const byNative=new Map();for(const g of selectedData){if(!g.nativeId)continue;if(!byNative.has(g.nativeId))byNative.set(g.nativeId,[]);byNative.get(g.nativeId).push(g);}
   for(const target of nativePapyrusTargets(doc)){
    const wanted=new Set(target.refs.flatMap(ref=>byNative.get(ref)??[]).map(g=>g.id));
    const groups=selectedData.filter(g=>wanted.has(g.id));
    if(!groups.length&&state.mode==='parallel'&&target.refs.length>1&&!error)continue;
    if(!groups.length&&state.mode==='parallel'&&!error&&targets.length>1)continue;
    const panel=mountParallel(target.host,target.nodes(),{only:state.mode==='only',compact:target.compact});
    if(!panel)continue;activeGrid.add(panel.parentElement);
    if(error){visibleEmpty(panel,state.name,target.refs,'Selected papyrus is unavailable. '+error+' Other witness text is not substituted.');continue;}
    if(!groups.length){visibleEmpty(panel,state.name,target.refs);continue;}
    if(target.compact){
     const supported=new Set(groups.filter(g=>g.counts?.survivingIdentifiable>0||g.surviving).map(g=>g.nativeId));
     const absent=target.refs.length-supported.size;
     if(absent){const p=el(doc,'p',absent+' of '+target.refs.length+' selected canonical verse labels have no identifiable surviving letters in '+state.name+'. No filler text is supplied.');p.className='db-papyrus-empty';panel.append(p);}
    }
    for(const g of groups){
     const group=el(doc,'article');panel.append(group);renderPapyrusGroup(group,g,{layers:state.layers,source});void mountPapyrusPhoto(group,g,{autoOpen:refs.length===1&&groups.length===1||focusRef===g.nativeId});
     if(focusRef===g.nativeId){group.dataset.papyrusFocus='yes';}
    }
   }
   if(focusRef){const focused=doc.querySelector('[data-papyrus-focus=yes]');if(focused){focused.scrollIntoView({block:'nearest'});delete focused.dataset.papyrusFocus;}focusRef=null;}
  }finally{lastPaint={selected,error,rows:snapshot(nativePapyrusTargets(doc))};observe();}
 }
 function selectEvent(e){const {detail}=e;if(detail?.kind&&detail.kind!=='papyrus')return;if(!isPapyrusWitness(detail?.witness))return;const ref=normalizeNativeId(detail.reference);if(!ref||!refsOf(nativePapyrusTargets(doc)).includes(ref))return;e.preventDefault();focusRef=ref;choose(detail.witness,detail.mode==='only'?'only':'parallel');}
 function routeEvent(e){if(e.detail?.query!==undefined){setRoute(e.detail.query);return;}if(doc.documentElement.dataset.dbPapyrusRoute!==undefined){setRoute(doc.documentElement.dataset.dbPapyrusRoute);delete doc.documentElement.dataset.dbPapyrusRoute;}}
 function setRoute(raw){const next=papyrusState(raw);if(JSON.stringify(next)===stable())return;state=next;explicit=!!next.name;doc.documentElement.dataset.dbPapyrusReady='false';reflect();queue();}
 doc.addEventListener('db-ancient-witness-select',selectEvent);doc.addEventListener('directbible-papyrus-route',routeEvent);
 doc.addEventListener('directbible-route-settled',linkedChange);
 // Native passage selector updates aren't always reflected by mutations to the
 // current source card (chapter anchor changes), so observe direct changes too.
 doc.addEventListener('change',linkedChange);doc.addEventListener('db-compact-text-painted',linkedChange);
 const result={setRoute,state:()=>({...state,layers:[...state.layers]}),refresh:queue,select:choose,destroy(){destroyed=true;serial++;observer.disconnect();clear();controls?.box.remove();doc.removeEventListener('db-ancient-witness-select',selectEvent);doc.removeEventListener('directbible-papyrus-route',routeEvent);doc.removeEventListener('directbible-route-settled',linkedChange);doc.removeEventListener('change',linkedChange);doc.removeEventListener('db-compact-text-painted',linkedChange);adapters.delete(doc);}};
 adapters.set(doc,result);reflect();observe();queue();return result;
}
// External module script injected into the native iframe. The root can also
// import mountNativePapyrus explicitly, with or without a separate callback.
if(typeof document!=='undefined'&&document.getElementById('studyView')&&document.getElementById('verseCard'))mountNativePapyrus();
