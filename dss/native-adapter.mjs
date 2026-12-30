/* Supplementary independent DSS text only. Same iframe/DOM boundary as Isaiah.
   Private prototype; no source, image or native-reader mutation. */
import {createDssReader,renderGroup} from './reader.mjs';
import {dssState,storeDssState,dssLayers,isDssNativeId} from './state.mjs';
const corpus=createDssReader();
const doc=document;
const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const layers=dssLayers;
let observer,mounted=new Map(),scheduled=false,generation=0,previous='',requested=false;
let incoming=new URLSearchParams();try{incoming=new URLSearchParams(doc.documentElement.dataset.dbDssRoute||'')}catch{}
const state=dssState(incoming);delete doc.documentElement.dataset.dbDssRoute;
function reflect(){controls.dataset.dbDssState=JSON.stringify(state);storeDssState(state);}
let controls,choose,status,enabled,layerSet,allChoices=[];
function mount(){
 if(controls?.isConnected)return true;
 const anchor=doc.getElementById('reader-controls')?.querySelector('.db-ot-layer-grid')||doc.getElementById('reader-controls');
 if(!anchor)return false;
 controls=el('fieldset');controls.id='db-dss-controls';controls.hidden=true;controls.append(el('legend','Dead Sea Scrolls (Genesis and Psalms)'));
 const label=el('label');enabled=el('input');enabled.type='checkbox';enabled.id='db-dss-enabled';enabled.checked=state.enabled;label.append(enabled,' Supplementary witness');controls.append(label);
 choose=el('select');choose.id='db-dss-witness';choose.setAttribute('aria-label','Individual manuscript witness');choose.disabled=true;controls.append(choose);
 layerSet=el('div');for(const name of layers){const l=el('label'),cb=el('input');cb.type='checkbox';cb.checked=state.layers.includes(name);cb.value=name;l.append(cb,name);layerSet.append(l);cb.onchange=()=>{state.layers=[...layerSet.querySelectorAll(':checked')].map(x=>x.value);reflect();queue(true)}}
 controls.append(layerSet);status=el('p','');status.setAttribute('role','status');controls.append(status);
 enabled.onchange=()=>{state.enabled=enabled.checked;reflect();queue(true)};
 choose.onchange=()=>{state.name=choose.value;reflect();queue(true)};
 anchor.append(controls);reflect();
 if(!doc.getElementById('db-dss-prototype-css')){const css=el('style',`
 #db-dss-controls{grid-column:1/-1;min-width:0}#db-dss-controls[hidden]{display:none!important}#db-dss-controls label{display:inline-flex;align-items:center;margin:.25rem;gap:.25rem}#db-dss-controls select{max-width:100%}
 .db-dss-supplement{grid-column:1/-1;min-width:0;border-top:1px solid var(--line);padding:.4rem}
 .db-dss-group p{margin:.4rem 0;line-height:1.8;overflow-wrap:anywhere}.db-dss-word{font:inherit;background:transparent;color:inherit;border:0;padding:0 .08rem;cursor:pointer;display:inline;white-space:normal}.db-dss-word.dss-mixed,.db-dss-word.dss-reconstructed{font-style:italic;text-decoration:underline dotted}.dss-uncertain{text-decoration:underline dashed}.dss-active{background:#ffd268!important;color:#251900!important}.db-dss-word:focus-visible{outline:2px solid currentColor}.db-dss-meta{min-height:1.3rem;font-size:.8em}.db-dss-group [lang=he]{font-size:1.25em;text-align:left}
 `);css.id='db-dss-prototype-css';doc.head.append(css)}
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
async function update(force=false){
 scheduled=false;if(!mount())return;
 const cards=currentCards();controls.hidden=!cards.length;
 const signature=JSON.stringify([cards.map(([,ids])=>ids),enabled.checked,state]);
 if(!force&&signature===previous&&[...mounted.keys()].every(grid=>grid.isConnected&&mounted.get(grid)?.isConnected))return;
 previous=signature;const ticket=++generation;
 if(!cards.length||!enabled.checked){clear();choose.disabled=true;status.textContent='';controls.dataset.dbDssReady='true';return}
 try{
  const list=await Promise.all([...new Set(cards.flatMap(([,ids])=>ids))].map(id=>corpus.choices(id)));
  if(ticket!==generation)return;
  allChoices=[...new Set(list.flat().map(x=>x.witness))];
  const old=state.name;
  choose.replaceChildren();
  const initial=el('option','Choose a witness');initial.value='';choose.append(initial);
  for(const name of allChoices){const opt=el('option',name);opt.value=name;choose.append(opt)}
  choose.disabled=!allChoices.length;
  if(old&&!allChoices.includes(old)){const unavailable=el('option',old+' (not indexed here)');unavailable.value=old;choose.append(unavailable)}
  choose.value=old||'';reflect();
  previous=JSON.stringify([cards.map(([,ids])=>ids),enabled.checked,state]);
  status.textContent=allChoices.length?allChoices.length+' available dataset witness labels in this passage.':'No DSS source is indexed for this passage.';
  clear();
  controls.dataset.dbDssReady='true';
  if(!state.name||!allChoices.includes(state.name))return;
  const name=state.name;
  for(const [grid,ids] of cards){
   const groups=(await Promise.all(ids.map(id=>corpus.groups(id,name)))).flat();
   if(ticket!==generation)return;
   const unique=[...new Map(groups.map(g=>[g.id,g])).values()];
   if(!unique.length)continue;
   const section=el('div');section.className='db-dss-supplement';section.setAttribute('aria-label',name+' supplementary source');
   for(const group of unique){
    const r=el('article');section.append(r);
    // A long chapter does not create every token button before the reader
    // approaches it. A single study verse remains immediate.
    if((cards.length>12||unique.length>12)&&typeof IntersectionObserver==='function'){
      r.textContent=name+' · '+group.fragment+' · '+group.ref+' (loads when nearby)';
      if(!observer)observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);entry.target._dssLoad?.()}},{rootMargin:'250px 0px'});
      r._dssLoad=()=>{if(ticket===generation&&r.isConnected)renderGroup(r,group,{layers:state.layers})};
      observer.observe(r);
    }else renderGroup(r,group,{layers:state.layers});
   }
   if(grid.id==='compact-prose')grid.after(section);else grid.append(section);mounted.set(grid,section);
  }
 }catch(err){if(ticket===generation){clear();status.textContent='DSS text not available. Original Bible text remains unchanged.';controls.dataset.dbDssReady='true'}}
}
function queue(force=false){requested ||= force;if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{const work=requested;requested=false;void update(work)})}
new MutationObserver(()=>queue()).observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','data-verse-id','data-db-compact-verse-id']});
doc.addEventListener('change',()=>queue(),true);queue();
