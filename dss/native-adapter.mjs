/* Independent DSS reading witness. Preserve the native reader's MT/LXX
   navigation API and physical source IDs, including passages with gaps. */
import {createDssReader,renderGroup,witnessOptionLabel,renderWitnessDetails} from './reader.mjs';
import {dssState,storeDssState,dssLayers,isDssNativeId} from './state.mjs';
import {catalogNativeId} from './book-catalog.mjs';
const corpus=createDssReader(),doc=document;
const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n};
let observer,mounted=new Map(),scheduled=false,generation=0,previous='',requested=false;
let incoming=new URLSearchParams();try{incoming=new URLSearchParams(doc.documentElement.dataset.dbDssRoute||'')}catch{}
const state=dssState(incoming);delete doc.documentElement.dataset.dbDssRoute;
const native=doc.getElementById('reading-mode');
let only=false;try{only=incoming.has('dss')||incoming.has('reading')||incoming.has('dssonly')?incoming.get('dssonly')==='on':localStorage.getItem('directbible.dss.only')==='1'}catch{}
only=state.enabled&&only;
let controls,reading,choose,status,enabled,layerSet,notice,provenance,allChoices=[],active=false,applying=false;
let catalog=null,catalogUnavailable=false,isaiahSet=null,ownReadingHome=null;
const explicitDss=incoming.has('dss')&&incoming.get('dss')!=='off';
const picks={};
const fromNative=()=>native.value==='lxx'?['lxx']:native.value==='mt'?['mt']:['mt','lxx'];
const chosen=()=>['mt','lxx','dss'].filter(k=>picks[k]?.checked);
const isaiahChosen=()=>isaiahSet?['mt','lxx','scroll'].filter(k=>doc.getElementById('db-reading-'+k)?.checked):[];
// DSS comparison has one set of presentation layers for its selected native
// MT/LXX columns and the DSS column. Other witnesses' independent controls,
// including the Great Isaiah Scroll, are retained when they are applicable;
// ordinary MT/LXX-only comparison is not changed.
const visibleNative=()=>only?[]:isaiahSet?isaiahChosen().filter(k=>k!=='scroll'):fromNative();
const nativeLayer=(edition,key)=>doc.querySelector('input[data-toggle="'+edition+'.'+key+'"]');
let syncingLayers=false;
function applySharedLayers(){
 if(!controls||!active||!state.enabled||syncingLayers)return;
 syncingLayers=true;
 try{
  for(const edition of visibleNative())for(const key of dssLayers){
   const cb=nativeLayer(edition,key),wanted=state.layers.includes(key);
   if(cb&&cb.checked!==wanted){cb.checked=wanted;cb.dispatchEvent(new Event('change',{bubbles:true}))}
  }
  for(const cb of layerSet.querySelectorAll('input[type=checkbox]'))cb.checked=state.layers.includes(cb.value);
 }finally{syncingLayers=false}
}
function nativeLayerSelection(){
 const edition=visibleNative()[0];if(!edition)return null;
 return dssLayers.filter(key=>nativeLayer(edition,key)?.checked);
}
function inheritNativeLayers(){const selection=nativeLayerSelection();if(selection)state.layers=selection}
function renderedLayers(){
 const compact=doc.getElementById('compact-prose');
 return compact&&!compact.hidden?[doc.getElementById('db-compact-text')?.value||'direct']:state.layers;
}

function ready(){controls.dataset.dbDssReady='true';doc.documentElement.dataset.dbDssReady='true'}
function mergeIsaiah(cards){
 // A distinct Great Isaiah Scroll retains its own existing controls, data,
 // photos and route; this fourth choice represents OTHER Isaiah witnesses.
 const target=cards.some(([,ids])=>ids.some(id=>/^(mt\/wlc|lxx\/swete(?:-old-greek)?)\/Isa\//.test(id)))?doc.querySelector('#db-reading-witnesses:not([hidden])'):null;
 if(target===isaiahSet)return;
 if(isaiahSet){for(const n of [enabled.parentElement,choose.parentElement,notice,status,provenance])ownReadingHome.append(n);isaiahSet.classList.remove('db-dss-four-way')}
 isaiahSet=target;
 if(isaiahSet){
  for(const n of [enabled.parentElement,choose.parentElement,notice,status,provenance])isaiahSet.append(n);
  isaiahSet.classList.add('db-dss-four-way');
  enabled.parentElement.lastChild.textContent=' Other Dead Sea Scrolls';
 }else enabled.parentElement.lastChild.textContent=' Dead Sea Scrolls';
}
function reflect(){
 controls.dataset.dbDssState=JSON.stringify({...state,only});
 storeDssState(state);try{localStorage.setItem('directbible.dss.only',only?'1':'0')}catch{}
}
function reflectChoices(){for(const k of ['mt','lxx'])picks[k].checked=!only&&fromNative().includes(k);enabled.checked=state.enabled}
function syncVisibility(){
 doc.documentElement.classList.toggle('db-dss-only',active&&only&&state.enabled);
 doc.documentElement.classList.toggle('db-dss-linked-layers',active&&state.enabled);
 const visible=active&&state.enabled;
 const own=active&&!isaiahSet;
 if(reading.hidden===own)reading.hidden=!own;
 if(enabled.parentElement.hidden===active)enabled.parentElement.hidden=!active;
 if(controls.hidden===visible)controls.hidden=!visible;
 const label=choose.parentElement;if(label.hidden===visible)label.hidden=!visible;
 provenance.hidden=!visible||!state.name;
}
function applySelection(){
 const wasEnabled=state.enabled;
 if(isaiahSet){
  if(!enabled.checked&&!isaiahChosen().length){enabled.checked=true;notice.textContent='Keep at least one witness selected.';return}
  state.enabled=enabled.checked;only=state.enabled&&!isaiahChosen().length;
  if(state.enabled&&!wasEnabled)inheritNativeLayers();applySharedLayers();
  syncVisibility();reflect();doc.dispatchEvent(new Event('directbible-dss-selection'));queue(true);return;
 }
 const selected=chosen();
 if(!selected.length)return;
 state.enabled=selected.includes('dss');only=state.enabled&&!selected.includes('mt')&&!selected.includes('lxx');
 const mode=selected.includes('lxx')?(selected.includes('mt')?'parallel':'lxx'):'mt';
 if(native.value!==mode){applying=true;native.value=mode;native.dispatchEvent(new Event('change',{bubbles:true}));applying=false}
 if(state.enabled&&!wasEnabled)inheritNativeLayers();applySharedLayers();
 syncVisibility();reflect();doc.dispatchEvent(new Event('directbible-dss-selection'));queue(true);
}
function mount(){
 if(controls?.isConnected)return true;
 const anchor=doc.getElementById('reader-controls')?.querySelector('.db-ot-layer-grid');
 if(!anchor||!native)return false;
 reading=el('fieldset');reading.id='db-dss-reading-witnesses';reading.hidden=true;reading.append(el('legend','Reading view'));ownReadingHome=reading;
 for(const [key,name] of [['mt','MT'],['lxx','LXX'],['dss','Dead Sea Scrolls']]){
  const label=el('label'),input=el('input');input.type='checkbox';input.id='db-dss-reading-'+key;
  picks[key]=input;label.append(input,' '+name);reading.append(label);
  input.addEventListener('change',()=>{if(!isaiahSet&&!chosen().length){input.checked=true;notice.textContent='Keep at least one witness selected.';return}notice.textContent='';applySelection()});
 }
 enabled=picks.dss;
 const pickLabel=el('label','Manuscript ');pickLabel.id='db-dss-witness-label';pickLabel.hidden=true;
 choose=el('select');choose.id='db-dss-witness';choose.setAttribute('aria-label','Individual manuscript witness');choose.disabled=true;pickLabel.append(choose);reading.append(pickLabel);
 notice=el('span','');notice.setAttribute('role','status');reading.append(notice);
 status=el('span','');status.setAttribute('role','status');reading.append(status);
 provenance=el('details');provenance.id='db-dss-witness-provenance';provenance.hidden=true;reading.append(provenance);
 controls=el('fieldset');controls.id='db-dss-controls';controls.dataset.dbLayers='dss';controls.hidden=true;controls.append(el('legend','Text layers'));
 layerSet=controls;for(const name of dssLayers){const l=el('label'),cb=el('input');cb.type='checkbox';cb.checked=state.layers.includes(name);cb.value=name;l.append(cb,({original:'Original',transliteration:'Transliteration',literal:'Literal English',direct:'Direct English'})[name]);layerSet.append(l);cb.onchange=()=>{state.layers=[...layerSet.querySelectorAll(':checked')].map(x=>x.value);applySharedLayers();reflect();queue(true)}}
 choose.onchange=()=>{state.name=choose.value;reflect();queue(true)};
 anchor.prepend(reading);anchor.append(controls);reflectChoices();reflect();
 native.addEventListener('change',()=>{if(applying)return;if(active&&!isaiahSet){only=false;reflectChoices();applySharedLayers();reflect();queue(true)}});
 doc.addEventListener('change',ev=>{if(!active||!isaiahSet||!/^db-reading-(?:mt|lxx|scroll)$/.test(ev.target.id))return;
  only=state.enabled&&!isaiahChosen().length;applySharedLayers();syncVisibility();reflect();doc.dispatchEvent(new Event('directbible-dss-selection'));queue(true);
 });
 const css=el('style',`
 #reader-controls .db-ot-layer-grid #db-dss-reading-witnesses{grid-column:1/-1;grid-template-columns:repeat(3,minmax(0,max-content));column-gap:1rem}
 #reader-controls .db-ot-layer-grid #db-reading-witnesses.db-dss-four-way{grid-column:1/-1;grid-template-columns:repeat(4,minmax(0,max-content));column-gap:1rem}
 #db-reading-witnesses #db-dss-witness-label,#db-reading-witnesses [role=status],#db-dss-witness-provenance{grid-column:1/-1}
 #db-dss-witness-provenance{font-size:.85em;line-height:1.4;margin:.15rem 0;max-width:100%;overflow-wrap:anywhere}
 @media(max-width:850px){#reader-controls .db-ot-layer-grid #db-reading-witnesses.db-dss-four-way{grid-template-columns:repeat(2,minmax(0,max-content))}}
 #reader-controls .db-ot-layer-grid:has(#db-dss-reading-witnesses:not([hidden])) #db-native-reading-witnesses{display:none!important}
 #db-dss-reading-witnesses[hidden],#db-dss-controls[hidden],#db-dss-witness-label[hidden]{display:none!important}
 .db-dss-linked-layers .db-ot-layer-grid > fieldset[data-db-layers=mt],.db-dss-linked-layers .db-ot-layer-grid > fieldset[data-db-layers=lxx]{display:none!important}
 .db-dss-linked-layers .db-ot-layer-grid > #db-dss-controls{grid-column:1/-1}
 #db-dss-reading-witnesses [role=status],#db-dss-witness-label{grid-column:1/-1}
 #db-dss-reading-witnesses [role=status]:empty{display:none}
 #db-dss-witness-label select{min-width:0;max-width:100%}
 .study-card main:has(>.db-dss-supplement){grid-template-columns:repeat(3,minmax(0,1fr))}
 .study-card main.single:has(>.db-dss-supplement){grid-template-columns:repeat(2,minmax(0,1fr))}
 .study-card main:has(>.db-dss-supplement):has(>.db-isaiah-column){grid-template-columns:repeat(4,minmax(0,1fr))}
 .study-card main.single:has(>.db-dss-supplement):has(>.db-isaiah-column){grid-template-columns:repeat(3,minmax(0,1fr))}
 .db-isaiah-only .study-card main.single:has(>.db-dss-supplement):has(>.db-isaiah-column){grid-template-columns:repeat(2,minmax(0,1fr))}
 .db-dss-only .study-card main:has(>.db-dss-supplement),.db-dss-only .study-card main.single:has(>.db-dss-supplement){grid-template-columns:minmax(0,1fr)}
 .db-dss-only .study-card main>section[data-tradition],.db-dss-only .study-card main>.db-isaiah-column,.db-dss-only #compact-prose>:not(.db-dss-supplement),.db-dss-only #db-compact-narration-projection{display:none!important}
 .db-dss-only .db-dss-supplement{border:none;padding:0}
 .db-dss-supplement{min-width:0;border-inline-start:1px solid var(--line);padding-inline-start:1.25rem;overflow-wrap:anywhere}
 #compact-prose:has(>.db-dss-supplement){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1.2rem}
 #compact-prose.parallel-prose:has(>.db-dss-supplement){grid-template-columns:repeat(3,minmax(0,1fr))}
 .db-dss-only #compact-prose:has(>.db-dss-supplement){grid-template-columns:minmax(0,1fr)}
 @media(max-width:45rem){#compact-prose:has(>.db-dss-supplement),#compact-prose.parallel-prose:has(>.db-dss-supplement){grid-template-columns:minmax(0,1fr)}}
 #compact-prose[hidden]{display:none!important}
 @media(max-width:45rem){.study-card main:has(>.db-dss-supplement),.study-card main.single:has(>.db-dss-supplement),.study-card main:has(>.db-dss-supplement):has(>.db-isaiah-column),.study-card main.single:has(>.db-dss-supplement):has(>.db-isaiah-column),.db-isaiah-only .study-card main.single:has(>.db-dss-supplement):has(>.db-isaiah-column){grid-template-columns:minmax(0,1fr)}.db-dss-supplement{border-inline-start:0;padding-inline-start:0;border-top:1px solid var(--line);padding-top:1rem}}
 @media(max-width:540px){#reader-controls .db-ot-layer-grid #db-dss-reading-witnesses{grid-template-columns:repeat(2,minmax(0,max-content))}}

 `);css.id='db-dss-prototype-css';doc.head.append(css);
 return true;
}
function currentCards(){
 const normal=[...doc.querySelectorAll('.study-card:not([hidden]) > main')].map(grid=>[grid,[...grid.querySelectorAll('section[data-verse-id]:not([hidden])')].map(n=>n.dataset.verseId).filter(isDssNativeId)]).filter(([,ids])=>ids.length);
 if(normal.length)return normal;
 const prose=doc.getElementById('compact-prose');
 if(prose&&!prose.hidden){
   const ids=[...new Set([...prose.querySelectorAll('[data-db-compact-verse-id]')].map(n=>n.dataset.dbCompactVerseId).filter(isDssNativeId))];
   if(ids.length)return [[prose,ids]];
 }
 return [];
}
function clear(){observer?.disconnect();observer=null;for(const r of mounted.values())r.remove();mounted.clear()}
function sectionFor(grid){
 const section=el('div');section.className='db-dss-supplement';section.setAttribute('aria-label',(state.name||'Dead Sea Scrolls')+' reading witness');
 grid.append(section);mounted.set(grid,section);return section
}
function gap(section,text){const p=el('p',text);p.setAttribute('role','note');section.append(p)}
async function update(force=false){
 scheduled=false;if(!mount())return;
 const cards=currentCards();
 if(!cards.length){syncVisibility();return}
 if(!catalog&&!catalogUnavailable){try{catalog=await corpus.catalog()}catch{catalogUnavailable=true}}
 const visible=cards.some(([,ids])=>ids.some(id=>catalogNativeId(id,catalog)))||explicitDss;
 doc.documentElement.dataset.dbDssSupported=String(visible);
 mergeIsaiah(visible?cards:[]);
 if(isaiahSet)only=state.enabled&&!isaiahChosen().length;
 if(active!==visible){
  active=visible;syncVisibility();
  if(active){reflectChoices();if(only&&!isaiahSet&&native.value!=='mt'){applying=true;native.value='mt';native.dispatchEvent(new Event('change',{bubbles:true}));applying=false}applySharedLayers();reflect()}
  else{notice.textContent='';status.textContent='';clear()}
 }
 syncVisibility();applySharedLayers();
 const signature=JSON.stringify([cards.map(([,ids])=>ids),state,only,!!isaiahSet,renderedLayers()]);
 if(!force&&signature===previous&&[...mounted.keys()].every(grid=>grid.isConnected&&mounted.get(grid)?.isConnected))return;
 previous=signature;const ticket=++generation;
 if(!visible||!state.enabled){clear();choose.disabled=true;status.textContent='';renderWitnessDetails(provenance,'');ready();return}
 try{
  const list=await Promise.all([...new Set(cards.flatMap(([,ids])=>ids))].map(id=>corpus.choices(id)));
  if(ticket!==generation)return;
  allChoices=[...new Set(list.flat().map(x=>x.witness))];
  if(!state.name&&allChoices.length)state.name=allChoices[0];
  const old=state.name;choose.replaceChildren();
  const initial=el('option','Choose a witness');initial.value='';choose.append(initial);
  for(const name of allChoices){const opt=el('option',witnessOptionLabel(name));opt.value=name;choose.append(opt)}
  if(old&&!allChoices.includes(old)){const unavailable=el('option',witnessOptionLabel(old)+' (not indexed here)');unavailable.value=old;choose.append(unavailable)}
  choose.disabled=!allChoices.length;choose.value=old||'';renderWitnessDetails(provenance,old);reflect();
  previous=JSON.stringify([cards.map(([,ids])=>ids),state,only,!!isaiahSet,renderedLayers()]);
  status.textContent=allChoices.length?allChoices.length+' available manuscript witness labels in this passage.':'No DSS source is indexed for this passage.';
  clear();ready();
  const name=state.name;
  for(const [grid,ids] of cards){
   const groups=name&&allChoices.includes(name)?(await Promise.all(ids.map(id=>corpus.groups(id,name)))).flat():[];
   if(ticket!==generation)return;
   const unique=[...new Map(groups.map(g=>[g.id,g])).values()];
   const section=sectionFor(grid);
   if(!unique.length){gap(section,name?name+' has no indexed text here. No other witness has been substituted.':'No available DSS text for this passage.');continue}
   for(const group of unique){
    const r=el('article');section.append(r);
    if((cards.length>12||unique.length>12)&&typeof IntersectionObserver==='function'){
      r.textContent=name+' · '+group.fragment+' · '+group.ref+' (loads when nearby)';
      if(!observer)observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);entry.target._dssLoad?.()}},{rootMargin:'250px 0px'});
      r._dssLoad=()=>{if(ticket===generation&&r.isConnected)renderGroup(r,group,{layers:renderedLayers()})};observer.observe(r);
    }else renderGroup(r,group,{layers:renderedLayers()});
   }
  }
 }catch(err){if(ticket===generation){clear();status.textContent='DSS text not available. Original Bible text remains unchanged.';renderWitnessDetails(provenance,state.name);for(const [grid] of cards)gap(sectionFor(grid),'DSS text not available; reconnect or prepare the offline DSS package.');ready()}}
}
function queue(force=false){requested ||= force;if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{const work=requested;requested=false;void update(work)})}
new MutationObserver(()=>queue()).observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','data-verse-id','data-db-compact-verse-id']});
doc.addEventListener('change',ev=>{
 const m=/^(mt|lxx)\.(original|transliteration|literal|direct)$/.exec(ev.target.dataset?.toggle||'');
 if(m&&active&&state.enabled&&!syncingLayers&&visibleNative().includes(m[1])){
  const next=new Set(state.layers);if(ev.target.checked)next.add(m[2]);else next.delete(m[2]);
  state.layers=dssLayers.filter(k=>next.has(k));applySharedLayers();reflect();queue(true);return;
 }
 queue();
});
doc.addEventListener('db-compact-text-painted',()=>queue());
doc.addEventListener('directbible-study-layers-default',()=>{if(active&&state.enabled){state.layers=[...dssLayers];applySharedLayers();reflect();queue(true)}});queue();
