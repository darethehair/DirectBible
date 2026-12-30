import {mountPapyrusPhoto} from './photos.mjs';
import {createPapyrusReader,renderPapyrusGroup,resolveWitnessSource} from './reader.mjs';
import {papyrusState,papyrusLayers,normalizeNativeId,nativeLabel,isPapyrusWitness} from './state.mjs';
import {createPapyrusControls} from './controls.mjs';
import {installPapyrusStyle,mountParallel,clearParallel} from './presentation.mjs';
let current=null;
const el=(doc,tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n};
export function clearGroupedPapyrus(){current?.destroy();current=null;}
export function readGroupedPapyrusState(){return current?.state()??null;}
export async function mountGroupedPapyrus({anchor,cards,refs=[],query='',onChange=()=>{},corpus=createPapyrusReader()}){
 clearGroupedPapyrus();if(!anchor||!cards)throw Error('Grouped cards/anchor missing');
 const doc=cards.ownerDocument,ids=new Set(refs.map(normalizeNativeId).filter(Boolean));
 if(!ids.size)return;
 let state=papyrusState(query),serial=0,destroyed=false,scheduled=false,activeGrid=new Set(),observer,focusRef=null,lastPaint=null;
 const snapshot=()=>({...state,layers:[...state.layers]});
 installPapyrusStyle(doc);
 function update(name,mode){state={...state,name:mode!=='base'&&isPapyrusWitness(name)?name:'',mode:mode!=='base'&&isPapyrusWitness(name)?(mode==='only'?'only':'parallel'):'base'};reflect(true);queue();}
 const controls=createPapyrusControls(doc,{onSelect:update,onLayers:layers=>{state={...state,layers:layers.filter(k=>papyrusLayers.includes(k))};reflect(true);queue();}});
 controls.box.id='db-grouped-papyrus-controls';anchor.before(controls.box);
 function reflect(notify=false){controls.box.dataset.dbPapyrusState=JSON.stringify(state);if(notify)onChange(snapshot());}
 function clear(){for(const grid of activeGrid)if(grid.isConnected)clearParallel(grid);activeGrid.clear();}
 const visibleCards=()=>[...cards.querySelectorAll(':scope > article[data-native-kind=nt]')].map(card=>[card,normalizeNativeId(card.dataset.nativeId)]).filter(([,id])=>id&&ids.has(id));
 function paintSnapshot(){return visibleCards().map(([card,id])=>{const grid=card.querySelector(':scope > .db-papyrus-grid'),node=grid?.querySelector(':scope > .db-papyrus-native > .native-fragment')??card.querySelector(':scope > .native-fragment');return {card,id,grid,node,text:node?.textContent};});}
 function samePaint(rows,selected,error){return lastPaint&&lastPaint.selected===selected&&lastPaint.error===error&&lastPaint.rows.length===rows.length&&rows.every((b,i)=>{const a=lastPaint.rows[i];return a.card===b.card&&a.id===b.id&&a.grid===b.grid&&a.node===b.node&&a.text===b.text});}
 function queue(){if(scheduled||destroyed)return;scheduled=true;doc.defaultView.requestAnimationFrame(()=>{scheduled=false;void refresh()});}
 observer=new doc.defaultView.MutationObserver(records=>{if(records.some(r=>!(r.target.nodeType===1?r.target:r.target.parentElement)?.closest('.db-papyrus-panel,.db-papyrus-controls')))queue()});
 function observe(){if(!destroyed)observer.observe(cards,{childList:true,subtree:true});}
 async function refresh(){
  const token=++serial;let index=null,data=null,choices=[],error='';
  const selected=JSON.stringify(state);
  try{index=await corpus.index();choices=await corpus.choices([...ids]);if(state.name&&state.mode!=='base')data=await corpus.witness(state.name);}
  catch(e){error=e?.message??'Papyrus source unavailable';}
  if(destroyed||token!==serial||JSON.stringify(state)!==selected)return;
  if(samePaint(paintSnapshot(),selected,error)&&!focusRef)return;
  observer.disconnect();
  try{
   clear();controls.update(state,choices,state.name&&error?error:'');if(!state.name||state.mode==='base')return;
   const source=data&&resolveWitnessSource(index,data),groups=data?.groups??[];
   for(const [card,id] of visibleCards()){
    const fragment=card.querySelector(':scope > .native-fragment');if(!fragment)continue;
    const matches=groups.filter(g=>g.nativeId===id);
    if(!matches.length&&state.mode==='parallel'&&!error)continue;
    const panel=mountParallel(card,[fragment],{only:state.mode==='only'});if(!panel)continue;activeGrid.add(panel.parentElement);
    if(!matches.length){const p=el(doc,'p',error?'Selected papyrus unavailable: '+error:'No surviving identifiable text from '+state.name+' at '+nativeLabel(id)+'.');p.className='db-papyrus-empty';panel.append(p);}
    for(const g of matches){const article=el(doc,'article');panel.append(article);renderPapyrusGroup(article,g,{layers:state.layers,source});void mountPapyrusPhoto(article,g,{autoOpen:ids.size===1&&matches.length===1||focusRef===id});if(focusRef===id){article.scrollIntoView({block:'nearest'});focusRef=null;}}
   }
  }finally{lastPaint={selected,error,rows:paintSnapshot()};observe();}
 }
 function select(e){const detail=e.detail;if(detail?.kind&&detail.kind!=='papyrus')return;const id=normalizeNativeId(detail?.reference);if(!ids.has(id)||!isPapyrusWitness(detail?.witness))return;e.preventDefault();focusRef=id;update(detail.witness,detail.mode==='only'?'only':'parallel');}
 doc.addEventListener('db-ancient-witness-select',select);
 current={state:snapshot,refresh:queue,destroy(){destroyed=true;serial++;observer.disconnect();clear();controls.box.remove();doc.removeEventListener('db-ancient-witness-select',select);}};
 reflect();observe();await refresh();return current;
}
