/* Text-only static publication. All mapped and physical rows come from the
   independently reviewed witness corpus, never from the base NT. */
import {createPapyrusReader,resolveWitnessSource,publicationValues,publicationCorrectionNotes,sourceNotice,hasSurvivingLetters,isExplicitAbsence,isMetadataOnly} from './reader.mjs';
import {normalizeNativeId,nativeLabel,papyrusLayers,layerLabels,isPapyrusWitness} from './state.mjs';
const el=(d,t,text)=>{const e=d.createElement(t);if(text!==undefined)e.textContent=text;return e;};
const normalizedName=s=>String(s).toLowerCase().replace(/[\s_-]+/g,'');
let nativeResources;
async function resources(){
 return nativeResources??=(Promise.all(['../nt/data/books.json','../nt/scripture-index.json'].map(async p=>{
  const r=await fetch(new URL(p,import.meta.url));if(!r.ok)throw Error('Native NT reference index unavailable.');return r.json();
 })).then(([books,scriptureIndex])=>({books,scriptureIndex})).catch(e=>{nativeResources=null;throw e;}));
}
export async function publicationNativeIds(target,provided=null){
 const {books,scriptureIndex}=provided??await resources();const t=String(target).trim().replace(/[–—]/g,'-');
 const m=/^(.+?)\s+(\d+)(?::(\d+))?(?:\s*-\s*(\d+)(?::(\d+))?)?$/.exec(t);
 const entry=books.books.find(x=>[x.name,x.slug,...(x.aliases??[])].some(n=>normalizedName(n)===normalizedName(m?.[1]??t)));
 if(!entry)throw Error('Choose a supported native NT book or same-book passage.');
 const all=scriptureIndex[entry.slug];if(!Array.isArray(all)||!all.length)throw Error('Native NT reference index unavailable.');
 const start=m?Number(m[2]):1,end=m?(m[4]?(m[3]&&!m[5]?start:Number(m[4])):start):all.length;
 const from=m?.[3]?Number(m[3]):null,to=m?.[4]?(m[3]&&!m[5]?Number(m[4]):m[5]?Number(m[5]):null):from;
 if(start<1||end<start||end>all.length)throw Error('Unsupported native chapter range.');
 const verseList=c=>Array.isArray(all[c-1])?all[c-1]:Number.isInteger(all[c-1])?Array.from({length:all[c-1]},(_,i)=>i+1):[];
 if((from!==null&&!verseList(start).includes(from))||(to!==null&&!verseList(end).includes(to))||(start===end&&from!==null&&to!==null&&from>to))throw Error('Unsupported native verse selection.');
 const ids=[];for(let c=start;c<=end;c++)for(const v of verseList(c))if((c!==start||from===null||v>=from)&&(c!==end||to===null||v<=to))ids.push('nt/'+entry.slug+'/'+c+'/'+v);
 if(!ids.length)throw Error('No native NT verse labels in this selection.');
 return ids;
}
export async function loadPapyrusPublication(corpus,{witness,nativeIds=[],physical=false}){
 if(!isPapyrusWitness(witness))throw Error('Choose an admitted individual papyrus witness.');
 const index=await corpus.index(),data=await corpus.witness(witness),source=resolveWitnessSource(index,data);
 const ids=[...new Set(nativeIds.map(normalizeNativeId).filter(Boolean))],wanted=new Set(ids);
 if(!physical&&(!ids.length||ids.length!==new Set(nativeIds).size))throw Error('Select verified native NT verse labels.');
 const groups=data.groups.filter(g=>physical||wanted.has(g.nativeId));
 const surviving=new Set(groups.filter(hasSurvivingLetters).map(g=>g.nativeId).filter(Boolean));
 return {witness,source,physical,selectedIds:ids,missingIds:physical?[]:ids.filter(id=>!surviving.has(id)),groups:groups.map(g=>({
  id:g.id,nativeId:g.nativeId,reference:g.reference??nativeLabel(g.nativeId),physical:g.physical,sourceRef:g.sourceRef,surviving:hasSurvivingLetters(g),explicitlyAbsent:isExplicitAbsence(g),metadataOnly:isMetadataOnly(g),values:publicationValues(g),notes:[g.translationNote,...publicationCorrectionNotes(g),...(g.notes??[]),...(g.physical?.notes?[g.physical.notes]:[])].filter(Boolean),raw:g.raw
 }))};
}
function physicalDescription(p){
 const loc=x=>x?.pageOrdinal>0?'source page '+x.pageOrdinal+(x.columnOrdinal>0?', column '+x.columnOrdinal:'')+(x.lineOrdinal>0?', line '+x.lineOrdinal:''):'';
 const a=loc(p?.start),b=loc(p?.end);return [a,b&&b!==a?b:''].filter(Boolean).join(' – ');
}
export function renderPapyrusPublication(doc,parent,data,{layers=papyrusLayers,greekOriginalStyle=null,includeNotes=true,parallelLayers=false}={}){
 const names=layers.map((v,i)=>typeof v==='boolean'?(v?papyrusLayers[i]:null):v).filter(Boolean);
 if(!names.length||names.some(n=>!papyrusLayers.includes(n)))throw Error('Choose at least one papyrus publication layer.');
 const section=el(doc,'section');section.className='papyrus-publication';
 section.append(el(doc,'h2','Ancient witness — '+data.witness),sourceNotice(doc,data.source,data.witness));
 // These text and translation adaptations are separately licensed from the app.
 if(/CC BY-SA/i.test(data.source.license))section.append(el(doc,'p','Papyrus source-derived text, transformed encoding, transliteration and derived translation material in this section are redistributed under '+data.source.license+'. Other Scripture editions retain their own terms.'));
 section.append(el(doc,'p','Individual source witness; '+(data.physical?'physical source order, including unassigned source labels.':'mapped native NT selection in source physical order.')+' No SBLGNT words are substituted. [ ] restored text; […] lacuna; ⟨unresolved sacred abbreviation⟩ editorial non-translation label; ⟦ ⟧ mixed surviving/restored; under-dot or ⟨?⟩ uncertain; □ unreadable source character. Source-based AI review and reconciliation is not human scholarly certification.'));
 if(!data.physical){const p=el(doc,'p',data.selectedIds.length+' selected verse labels; '+data.missingIds.length+' have no identifiable surviving text in '+data.witness+'.');section.append(p);
  if(data.missingIds.length)section.append(el(doc,'p','Labels without surviving evidence: '+data.missingIds.map(nativeLabel).join(', ')));
 }
 if(!data.groups.length)section.append(el(doc,'p','No indexed source groups for this witness and selection. No missing words are supplied.'));
 for(const g of data.groups){
  const article=el(doc,'section');article.id='papyrus-export-'+g.id;article.className='papyrus-publication-group';
  article.append(el(doc,'h3',g.reference+' · '+data.witness));
  const loc=physicalDescription(g.physical);if(loc)article.append(el(doc,'small',loc));
  article.append(el(doc,'small','Source group: '+g.id+' · Native reference: '+(g.nativeId??'unassigned')));
  if(g.explicitlyAbsent)article.append(el(doc,'p','Source explicitly marks this passage absent.'));
  else if(g.metadataOnly)article.append(el(doc,'p','No surviving primary text admitted. Later-state source evidence has not been separately translated or reviewed; raw evidence is available when notes are included.'));
  else if(!g.surviving)article.append(el(doc,'p','No surviving identifiable letters; any bracketed words are editorial restoration.'));
  const layersHost=el(doc,'div');layersHost.className='layers'+(parallelLayers&&names.length>1?' parallel':'');
  for(const [i,k] of papyrusLayers.entries())if(names.includes(k)){
   const p=el(doc,'p'),value=el(doc,'span',g.values[i]);p.append(el(doc,'small',layerLabels[k]),value);
   if(k==='original'){value.lang='grc';p.className='original-papyrus';if(greekOriginalStyle)greekOriginalStyle(value);}
   if(k==='transliteration')value.lang='grc-Latn';
   if(k==='original'||k==='transliteration')value.dir='ltr';
   layersHost.append(p);
  }
  article.append(layersHost);
  if(includeNotes)for(const n of g.notes)article.append(el(doc,'small','Editorial note: '+(Array.isArray(n)?n.join(' · '):String(n))));
  section.append(article);
 }
 if(!doc.getElementById('db-papyrus-publication-css')){
  const css=el(doc,'style','.papyrus-publication-group{break-inside:auto;overflow-wrap:anywhere;margin:.75em 0}.papyrus-publication-group small{text-transform:none;letter-spacing:normal;overflow-wrap:anywhere}.original-papyrus{direction:ltr;text-align:left}.papyrus-publication .db-papyrus-source{font-size:.85em}');css.id='db-papyrus-publication-css';doc.head.append(css);
 }
 parent.append(section);return section;
}
// Keeps manuscript choices independent of Greek NT selection and only exposes
// them when the current native reference has surviving indexed evidence.
export function mountPapyrusPublicationControls({anchor,input,corpus=createPapyrusReader(),selectedWitness='',selectedOnly=false,baseControl=null,onChange=()=>{}}){
 const doc=anchor.ownerDocument,box=el(doc,'div');box.id='db-papyrus-publication-controls';box.hidden=true;
 const base=baseControl??el(doc,'input');base.type='checkbox';base.disabled=false;base.checked=!selectedOnly;base.id='db-papyrus-publication-base';
 const baseLabel=baseControl?.closest('label')??el(doc,'label','');if(!baseControl)baseLabel.append(base,' Greek NT');box.append(baseLabel);
 const enabled=el(doc,'input');enabled.type='checkbox';enabled.id='db-papyrus-publication-enabled';enabled.checked=isPapyrusWitness(selectedWitness);
 const enLabel=el(doc,'label','');enLabel.append(enabled,' Ancient papyrus text — one witness');box.append(enLabel);
 const pick=el(doc,'select');pick.id='db-papyrus-publication-witness';pick.setAttribute('aria-label','Papyrus witness');
 const pickLabel=el(doc,'label','Manuscript ');pickLabel.append(pick);box.append(pickLabel);
 const scope=el(doc,'select');scope.id='db-papyrus-publication-scope';scope.setAttribute('aria-label','Papyrus publication scope');
 for(const [v,l] of [['passage','Mapped passage (source order)'],['physical','Entire selected physical witness']]){const o=el(doc,'option',l);o.value=v;scope.append(o);}
 const scopeLabel=el(doc,'label','Papyrus text selection ');scopeLabel.append(scope);box.append(scopeLabel);
 const status=el(doc,'p');status.setAttribute('role','status');box.append(status);anchor.append(box);
 let serial=0,available=[],ids=[],ready=false,desired=selectedWitness;
 function reflected(){pickLabel.hidden=scopeLabel.hidden=!enabled.checked;pick.disabled=scope.disabled=!enabled.checked||!ready;onChange();}
 async function refresh(){
  const token=++serial;ready=false;pick.disabled=true;box.dataset.ready='false';box.dataset.target=input.value.trim();
  try{
   const nextIds=await publicationNativeIds(input.value);const nextAvailable=await corpus.choices(nextIds);if(token!==serial)return;ids=nextIds;available=nextAvailable;ready=true;
   box.hidden=!available.length&&!enabled.checked;pick.replaceChildren();
   const opts=available;
   if(!opts.length){const o=el(doc,'option','No surviving indexed witness');o.value='';pick.append(o);}
   for(const n of opts){const o=el(doc,'option',n);o.value=n;pick.append(o);}
   if(opts.includes(desired))pick.value=desired;
   else if(enabled.checked){enabled.checked=false;base.checked=true;desired='';}
   status.textContent=available.length?'Text only; no absent words are supplied.':'No surviving papyrus text available for this selection.';
  }catch(e){if(token!==serial)return;available=[];ids=[];enabled.checked=false;base.checked=true;box.hidden=true;status.textContent=e.message;}
  box.dataset.ready='true';reflected();
 }
 input.addEventListener('input',refresh);enabled.onchange=()=>{if(!enabled.checked)base.checked=true;else if(!pick.value&&available.length)pick.value=available[0];desired=pick.value;reflected();};
 base.onchange=()=>{if(!base.checked&&!enabled.checked){base.checked=true;}reflected();};
 pick.onchange=()=>{desired=pick.value;reflected();};scope.onchange=reflected;
 void refresh();
 return {box,refresh,selection(){if(box.hidden)return {native:true,papyrus:false};if(enabled.checked&&(!ready||!available.includes(pick.value)))throw Error('Choose an available reviewed papyrus witness.');return {native:base.checked,papyrus:enabled.checked,witness:pick.value,nativeIds:[...ids],physical:scope.value==='physical'};},async load(){const s=this.selection();if(!s.papyrus)return null;return loadPapyrusPublication(corpus,s);}};
}
