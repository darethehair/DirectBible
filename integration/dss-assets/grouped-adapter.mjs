import {createDssReader,renderGroup,witnessOptionLabel,renderWitnessProvenance} from './reader.mjs';
import {dssState,storeDssState,dssLayers,isDssNativeId,writeDssQuery} from './state.mjs';
import {catalogNativeId} from './book-catalog.mjs';
const corpus=createDssReader();
let mounted=null,seq=0,observer=null;
export function clearGroupedDss(){
 ++seq;observer?.disconnect();observer=null;
 if(mounted){mounted.panel.remove();mounted.output.remove();mounted=null;}
}
export async function mountGroupedDss({anchor,cards,refs,query=new URLSearchParams(),onChange=()=>{}}){
 clearGroupedDss();const token=seq;
 const candidates=[...new Set(refs.filter(isDssNativeId))];if(!candidates.length)return;
 const catalog=await corpus.catalog();if(token!==seq||!anchor.isConnected)return;
 const ids=candidates.filter(id=>catalogNativeId(id,catalog));if(!ids.length)return;
 const doc=anchor.ownerDocument,make=(tag,text)=>{let n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const state=dssState(query),panel=make('fieldset'),output=make('div');panel.id='db-grouped-dss';output.id='db-grouped-dss-output';
 if(!doc.getElementById('db-dss-grouped-css')){
 const css=make('style',`
 #db-grouped-dss{margin:.5rem 0;padding:.6rem;min-width:0;border:1px solid var(--line);border-radius:.6rem}
 #db-grouped-dss label{display:inline-flex;align-items:center;margin:.25rem;gap:.25rem}
 #db-grouped-dss select{max-width:100%}
 #db-grouped-dss-output .db-dss-group{border:1px solid var(--line);padding:.7rem;margin:.5rem 0;overflow-wrap:anywhere}
 #db-grouped-dss-output .db-dss-group p{line-height:1.75}
 #db-grouped-dss-output .db-dss-group [lang=he]{font-size:1.25em;text-align:left}
 #db-grouped-dss-output .db-dss-word{background:transparent;color:inherit;border:0;padding:.1rem .08rem;cursor:pointer;font:inherit;display:inline;white-space:normal}
 #db-grouped-dss-output .dss-active{background:#ffd268!important;color:#251900!important}
 #db-grouped-dss-output .db-dss-meta{font-size:.85em}
 #db-grouped-dss-output .db-dss-word:focus-visible{outline:2px solid currentColor}
 `);css.id='db-dss-grouped-css';doc.head.append(css)
 }
 panel.append(make('legend','Dead Sea Scrolls: selected passages'));
 const label=make('label'),enabled=make('input');enabled.type='checkbox';enabled.checked=state.enabled;label.append(enabled,' Supplementary witness');panel.append(label);
 const picker=make('select');picker.id='db-grouped-dss-witness';picker.setAttribute('aria-label','Individual DSS witness');panel.append(picker);
 const options=make('div');for(const l of dssLayers){let row=make('label'),c=make('input');c.type='checkbox';c.value=l;c.checked=state.layers.includes(l);row.append(c,l);options.append(row);c.onchange=()=>{state.layers=[...options.querySelectorAll(':checked')].map(x=>x.value);changed()}}
 panel.append(options);const status=make('p','');status.setAttribute('role','status');const provenance=make('p');provenance.id='db-grouped-dss-provenance';provenance.hidden=true;panel.append(status,provenance);
 anchor.after(panel);cards.after(output);mounted={panel,output,state};
 picker.onchange=()=>{state.name=picker.value;changed()};enabled.onchange=()=>{state.enabled=enabled.checked;changed()};
 function reflect(){panel.dataset.dbDssState=JSON.stringify(state);storeDssState(state)}
 function changed(){reflect();onChange(state);void update()}
 async function update(){
  const ticket=++seq;
  observer?.disconnect();observer=null;output.replaceChildren();picker.disabled=true;reflect();options.hidden=!state.enabled;
  if(!state.enabled){status.textContent='';renderWitnessProvenance(provenance,'');return}
  status.textContent='Finding individual witnesses…';
  try{
   const choices=(await Promise.all(ids.map(id=>corpus.choices(id)))).flat();
   if(ticket!==seq||!panel.isConnected)return;
   const names=[...new Set(choices.map(x=>x.witness))];
   picker.replaceChildren();const prompt=make('option','Choose a witness');prompt.value='';picker.append(prompt);
   for(const name of names){const opt=make('option',witnessOptionLabel(name));opt.value=name;picker.append(opt)}
   if(state.name&&!names.includes(state.name)){const opt=make('option',witnessOptionLabel(state.name)+' (not indexed here)');opt.value=state.name;picker.append(opt)}
   picker.value=state.name||'';picker.disabled=names.length===0;renderWitnessProvenance(provenance,state.name);status.textContent=names.length?names.length+' individual witness labels have indexed material for these passages.':'No DSS material indexed here.';
   if(!state.name||!names.includes(state.name))return;
   const data=(await Promise.all(ids.map(id=>corpus.groups(id,state.name)))).flat();
   if(ticket!==seq||!panel.isConnected)return;
   const unique=[...new Map(data.map(g=>[g.id,g])).values()];
   output.append(make('h2',state.name+' · supplementary DSS readings'),renderWitnessProvenance(make('p'),state.name));
   for(const g of unique){
    const box=make('article');output.append(box);
    if(unique.length>12&&typeof IntersectionObserver==='function'){
      box.textContent=g.witness+' · '+g.fragment+' · '+g.ref+' (loads when nearby)';
      if(!observer)observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);entry.target._dssLoad?.()}},{rootMargin:'250px 0px'});
      box._dssLoad=()=>{if(ticket===seq&&box.isConnected)renderGroup(box,g,{layers:state.layers})};
      observer.observe(box);
    }else renderGroup(box,g,{layers:state.layers})
   }
   // Count each native link, not duplicate references; group identity remains physical.
   status.textContent=unique.length+' distinct physical group(s) shown for '+state.name+'. MT/LXX/NT passages remain unchanged.';
  }catch(err){if(ticket===seq&&panel.isConnected)status.textContent='Supplementary DSS text unavailable. Native passages remain unchanged.'}
 }
 await update();
}
