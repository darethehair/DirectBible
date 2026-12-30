/* Individual source-pinned Greek papyri, not a reconstructed continuous Bible.
   Only independently reconciled source groups may enter the production reader. */
import {normalizeNativeId,nativeLabel,papyrusLayers,layerLabels,isPapyrusWitness} from './state.mjs';
export {papyrusLayers,layerLabels,nativeLabel,normalizeNativeId};
const allowedStatus=new Set(['clear','uncertain','mixed','reconstructed','gap','variant']);
const statuses=Object.freeze({
 clear:'Surviving identifiable letters',uncertain:'Uncertain surviving letters',mixed:'Surviving and restored or uncertain letters',reconstructed:'Editorial reconstruction; no surviving letters in this word',gap:'Lacuna — letters not supplied',variant:'Distinct scribal or editorial reading'
});
const hashPattern=/^[0-9a-f]{64}$/;
const safeName=/^[A-Za-z0-9._-]+\.json(?:\.gz)?$/;
const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const sourceValid=s=>isObject(s)&&typeof s.name==='string'&&s.name.trim()&&typeof s.revision==='string'&&s.revision.trim()&&typeof s.license==='string'&&s.license.trim()&&typeof s.url==='string'&&/^https:\/\//i.test(s.url);
const getSource=(idx,entry,doc)=>doc?.source??entry?.source??idx?.source;
export const isExplicitAbsence=g=>g.raw?.trim()==='-' && (g.words??[]).length>0 && g.words.every(w=>w.metadata?.negativeFlag===true && !(w.glyphs??[]).length);
export const isMetadataOnly=g=>g.sourceDisplayPolicy==='metadata-only-primary-unadmitted'&&g.counts?.survivingIdentifiable===0;
export const hasSurvivingLetters=g=>isExplicitAbsence(g)||isMetadataOnly(g)?false:typeof g.surviving==='boolean'?g.surviving:Number.isFinite(g.counts?.survivingIdentifiable)?g.counts.survivingIdentifiable>0:(g.words??[]).some(w=>['clear','mixed','uncertain','variant'].includes(w.status)&&/[\u0370-\u03ff\u1f00-\u1fff]/u.test(w.original??''));
export function validatePapyrusIndex(x){
 if(x?.schema!==1||x.draft!==false||x.admitted!==true||!isObject(x.witnesses)||!isObject(x.verses))throw Error('Papyrus corpus is not a reviewed publication.');
 for(const [name,w] of Object.entries(x.witnesses)){
  if(!isPapyrusWitness(name)||!isObject(w)||!safeName.test(w.file)||!hashPattern.test(w.sha256)||!Number.isSafeInteger(w.bytes)||w.bytes<1||!sourceValid(w.source??x.source))throw Error('Invalid papyrus witness index entry: '+name);
 }
 for(const [ref,matches] of Object.entries(x.verses)){
  if(normalizeNativeId(ref)!==ref||!Array.isArray(matches)||matches.some(g=>!Object.hasOwn(x.witnesses,g.witness)||typeof g.id!=='string'||typeof g.surviving!=='boolean'))throw Error('Invalid papyrus reference index: '+ref);
 }
 return x;
}
export function validatePapyrusWitness(x,name,entry,idx){
 if(x?.schema!==1||x.publicationStatus!=='reviewed-reconciled'||x.witness!==name||!Array.isArray(x.groups)||!sourceValid(getSource(idx,entry,x)))throw Error('Invalid source witness payload: '+name);
 if(Number.isInteger(entry.groups)&&entry.groups!==x.groups.length)throw Error('Witness group count mismatch: '+name);
 const groups=new Map();
 for(const g of x.groups){
  if(typeof g.id!=='string'||groups.has(g.id)||!g.id.startsWith('papyrus/')||!Array.isArray(g.words)||(!g.words.length&&!isMetadataOnly(g))||!isObject(g.reviewReceipt)||!hashPattern.test(g.reviewReceipt.finalSha256??'')||!hashPattern.test(g.reviewReceipt.reviewSHA256??'')||!g.reviewReceipt.reviewerProvenance||!g.reviewReceipt.adjudicatorProvenance||g.reviewReceipt.reviewerProvenance===g.reviewReceipt.adjudicatorProvenance||g.reviewReceipt.draft===true)throw Error('Unreviewed or duplicate source group: '+g.id);
  if(g.nativeId!=null&&normalizeNativeId(g.nativeId)!==g.nativeId)throw Error('Invalid native reference: '+g.id);
  if(g.sourceDisplayPolicy!=null&&(!isMetadataOnly(g)||!(g.corrections??[]).some(c=>c.variants?.some(v=>v.hand!==c.primaryHand&&v.words?.length))))throw Error('Invalid primary metadata hold: '+g.id);
  const ids=new Set();
  for(const w of g.words){
   if(typeof w.id!=='string'||ids.has(w.id)||!allowedStatus.has(w.status)||typeof w.original!=='string'||typeof w.transliteration!=='string')throw Error('Invalid/duplicate source word: '+g.id);
   ids.add(w.id);
  }
  for(const layer of ['literal','direct']){
   if(!Array.isArray(g[layer]))throw Error('Missing reconciled '+layer+' layer: '+g.id);
   const covered=new Set();for(const span of g[layer]){if(typeof span.text!=='string'||!Array.isArray(span.nodes)||!span.nodes.length||span.nodes.some(n=>!ids.has(n))||(span.status&&!allowedStatus.has(span.status)))throw Error('Invalid source-alignment span: '+g.id);span.nodes.forEach(n=>covered.add(n));}
   if(covered.size!==ids.size)throw Error('Source alignment coverage incomplete: '+g.id);
  }
  for(const layer of papyrusLayers)papyrusLayerRows(g,layer);
  groups.set(g.id,g);
 }
 for(const [id,matches] of Object.entries(idx.verses))for(const match of matches.filter(m=>m.witness===name)){
  const g=groups.get(match.id);
  if(!g||g.nativeId!==id||match.surviving!==hasSurvivingLetters(g))throw Error('Witness index/source mismatch: '+match.id);
 }
 return x;
}
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
export function createPapyrusReader({base=new URL('./data/',import.meta.url),fetcher=globalThis.fetch,expectedIndexSha256=null}={}){
 const cache=new Map();let idxPromise;
 const load=async(path,pin=null,bytesExpected=null)=>{
  const r=await fetcher(new URL(path,base));if(!r.ok)throw Error('Papyrus offline/online data not available: '+r.status);
  const bytes=await r.arrayBuffer();if(bytesExpected!==null&&bytes.byteLength!==bytesExpected)throw Error('Papyrus witness byte count mismatch.');
  if(pin&&await sha(bytes)!==pin)throw Error('Papyrus witness digest mismatch.');
  if(path.endsWith('.gz')){
   if(typeof DecompressionStream!=='function')throw Error('Papyrus compressed data is unsupported by this browser.');
   return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 };
 const index=()=>idxPromise??=(load('index.json',expectedIndexSha256).then(validatePapyrusIndex).catch(err=>{idxPromise=null;throw err}));
 async function witness(name){const idx=await index(),entry=Object.hasOwn(idx.witnesses,name)&&idx.witnesses[name];if(!entry)throw Error('Unknown/unadmitted papyrus witness.');
  if(!cache.has(name)){cache.clear();let pending;pending=load(entry.file,entry.sha256,entry.bytes).then(x=>validatePapyrusWitness(x,name,entry,idx)).catch(err=>{if(cache.get(name)===pending)cache.delete(name);throw err});cache.set(name,pending);}
  return cache.get(name);
 }
 async function matches(ref,{survivingOnly=true}={}){const i=await index();return (i.verses[normalizeNativeId(ref)]??[]).filter(x=>!survivingOnly||x.surviving);}
 async function groups(ref,name){const ids=new Set((await matches(ref,{survivingOnly:false})).filter(x=>x.witness===name).map(x=>x.id));if(!ids.size)return [];return(await witness(name)).groups.filter(x=>ids.has(x.id));}
 async function choices(refs){const rows=await Promise.all(refs.map(ref=>matches(ref)));return [...new Set(rows.flat().map(r=>r.witness))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));}
 return {index,witness,matches,groups,choices};
}
const make=(d,t,text)=>{const n=d.createElement(t);if(text!==undefined)n.textContent=text;return n;};
const wordDisplay=(w,layer)=>(layer==='original'?w.original:w.transliteration).replace(/\ufffd/g,'□');
const unresolvedAbbreviation=text=>text==='[unresolved sacred abbreviation]';
function mark(text,status,english=false){
 if(english&&unresolvedAbbreviation(text))return '⟨unresolved sacred abbreviation⟩';
 if(!text)return status==='gap'?'[…]':'';
 // Source flags remain visible even when an editor's display omitted brackets.
 if(status==='gap')return /^\[.*\]$/u.test(text)||/[⋯…]/u.test(text)?text:'[…]' ;
 if(status==='reconstructed'&&!/^[\[⟦].*[\]⟧]$/u.test(text))return '['+text+']';
 if(status==='mixed'&&(english?!/^⟦.*⟧$/u.test(text):!/[\[\]⟦⟧?◌̣]/u.test(text)))return '⟦'+text+'⟧';
 if(status==='uncertain'&&(english?!/⟨\?⟩/u.test(text):!/[?̣]/u.test(text)))return text+' ⟨?⟩';
 return text;
}
function spanStatus(span,byId){
 if(span.status)return span.status;
 const types=span.nodes.map(id=>byId.get(id)?.status);
 if(types.every(x=>x==='gap'))return 'gap';
 if(types.every(x=>x==='reconstructed'))return 'reconstructed';
 if(types.some(x=>['gap','mixed','reconstructed'].includes(x)))return 'mixed';
 if(types.some(x=>x==='uncertain'))return 'uncertain';
 if(types.some(x=>x==='variant'))return 'variant';
 return 'clear';
}
function spacing(token){return typeof token.after==='string'?token.after:typeof token.metadata?.after==='string'?token.metadata.after:' ';}
function formNote(w){
 const m=w.metadata??{},items=[];
 for(const [keys,label] of [[['nominaSacra','nomenSacrum'],'Sacred-name abbreviation'],[['correction','corrector','scribe'],'Scribal correction'],[['lexical','lemma','lexeme'],'Lexical data'],[['morphology','morpho','grammar'],'Grammatical data'],[['note','notes'],'Source note']]){
  for(const key of keys)if(m[key]!=null&&m[key]!==false&&m[key]!==''){const val=m[key];items.push(label+': '+(typeof val==='string'?val:val===true?'yes':JSON.stringify(val)));break;}
 }
 if(m.alternates?.length)items.push('Source alternatives: '+m.alternates.map(v=>typeof v==='string'?v:JSON.stringify(v)).join('; '));
 if(m.vidFlag)items.push('Source supplies an apparent reading (vid.)');
 if(m.questionable)items.push('Questionable text in source');
 if(m.suppliedFlag)items.push('Source/editorial supplied word; not surviving letters');
 if((w.glyphs??[]).some(g=>g.char==='\ufffd'))items.push('Unreadable character(s) in source; □ is not a restored letter.');
 return items.join(' · ');
}
function correctionDescriptions(g){
 const entries=[];
 for(const c of g.corrections??[]){
  const variants=c.variants??[];
  const main=variants.find(v=>v.hand===c.primaryHand)??variants[0];
  if(!main)continue;
  const reading=v=>(v.words??[]).map(w=>wordDisplay(w,'original')).join(' ')||'No words';
  const label=v=>v.hand==='0'?'first hand':v.hand==='1'?'original scribe corrected':'later hand '+v.hand;
  const text=label(main)+': '+reading(main)+'; '+variants.filter(v=>v!==main).map(v=>label(v)+': '+reading(v)).join('; ');
  entries.push({ids:(main.words??[]).map(w=>w.id),text});
 }
 return entries;
}
function location(g){const p=g.physical??{};const pieces=[];const pos=x=>x&&x.pageOrdinal>0?'source page '+x.pageOrdinal+(x.columnOrdinal>0?', column '+x.columnOrdinal:'')+(x.lineOrdinal>0?', line '+x.lineOrdinal:''):'';
 if(p.start||p.end){const actualStart=g.words.flatMap(w=>w.glyphs??[]).find(v=>v.pageOrdinal>0)??p.start;const a=pos(actualStart),b=pos(p.end);if(a)pieces.push(a+(b&&a!==b?' – '+b:''));else if(b)pieces.push(b);}
 else if(p.pageLabel!=null)pieces.push('page '+p.pageLabel);else if(p.pageOrdinal!=null)pieces.push('source page '+p.pageOrdinal);
 if(p.lines?.length)pieces.push('lines '+p.lines.join(', '));if(p.fragment)pieces.push('fragment '+p.fragment);return pieces.join(' · ');}
export function sourceNotice(doc,source,witness){
 const root=make(doc,'p');root.className='db-papyrus-source';
 if(!sourceValid(source)){root.textContent='Source attribution is unavailable.';return root;}
 const attribution=source.credit??source.attribution??source.name;
 root.append(doc.createTextNode(witness+' · '+attribution+' · '));
 const link=make(doc,'a',source.name+' ('+source.revision+')');link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';root.append(link,doc.createTextNode(' · '+source.license+'. DirectBible adapted the source encoding for display and supplies independent translations and transliterations.'+(source.modifications?' '+source.modifications:'')));
 const licenseURL=source.licenseUrl??source.licenseURL;
 if(typeof licenseURL==='string'&&/^https:\/\//i.test(licenseURL)){const a=make(doc,'a','License terms');a.href=licenseURL;a.target='_blank';a.rel='noopener noreferrer';root.append(' ',a);}
 return root;
}
// The MES * and & events mark verse/line remnants in a lacuna. Do not
// reconstruct unspecified boundary text or mistake source page breaks for words.
const isLacunaEvent=e=>(['*','&'].includes(e.marker)||['/','|','\\'].includes(e.marker)&&Number.isInteger(e.count)&&e.count>=0)&&Array.isArray(e.sourceOffset);
// Bare line/column/page transitions have no lexical or lacuna meaning.
// Keep their source IDs in evidence and correction notes, not as clickable text.
const isPureLayout=w=>w.status==='gap'&&!(w.glyphs??[]).length&&(w.events??[]).length>0&&w.events.every(e=>['/','|','\\'].includes(e.marker)&&e.count==null)&&!(w.metadata?.negativeFlag);
function lacunaLayout(g){
 const marks=new Set(),inside=new Map(),words=g.words;
 for(const [i,w] of words.entries()){
  const glyphs=w.glyphs??[],first=glyphs[0]?.sourceOffset?.[0],last=glyphs.at(-1)?.sourceOffset?.[1];
  for(const e of w.events??[]){
   if(!isLacunaEvent(e))continue;
   const at=e.sourceOffset[0];
   if(first===undefined||at<first)marks.add(i);
   else if(last===undefined||at>=last)marks.add(i+1);
   else {if(!inside.has(i))inside.set(i,new Set());inside.get(i).add(at);}
  }
 }
 return {bounds:[...marks].sort((a,b)=>a-b),inside};
}
export function papyrusLacunaPositions(g){return lacunaLayout(g).bounds;}
const romanGlyphs=Object.fromEntries([..."αβγδεζηθικλμνξοπρσςτυφχψω"].map((c,i)=>[c,"a b g d e z ē th i k l m n x o p r s s t u ph ch ps ō".split(' ')[i]]));
Object.assign(romanGlyphs,{'ϛ':'stigma','ϟ':'koppa','⳨':'⳨','ϗ':'kai','\ue001':'mou','¯':'ⁿ','͵':'͵','�':'…'});
function formatGlyphs(w,glyphs,layer){
 let text='',previous='';
 for(const g of glyphs){const condition=w.metadata?.allSupplied?'missing':g.condition;let t=layer==='transliteration'?(romanGlyphs[g.char]??g.char):g.char;if(layer==='original'&&(w.metadata?.nomenSacrum||w.metadata?.numericAbbreviation)&&g.char!=='¯')t+='\u0305';if(condition==='damaged')t=[...t].map(c=>/\p{L}/u.test(c)?c+'\u0323':c).join('');if(condition==='missing'&&previous!=='missing')text+='[';if(condition!=='missing'&&previous==='missing')text+=']';text+=t;previous=condition;}
 if(previous==='missing')text+=']';return text.replace(/\ufffd/g,'□');
}
function glyphSegments(w,positions,layer){
 const points=[...positions].sort((a,b)=>a-b),parts=Array.from({length:points.length+1},()=>[]);
 for(const g of w.glyphs)parts[points.filter(x=>x<g.sourceOffset[0]).length].push(g);
 if(parts.some(x=>x.length===0))throw Error('Ambiguous source gap segmentation: '+w.id);
 // The same immutable glyph list must reproduce the previous display before we permit segmentation.
 if(formatGlyphs(w,w.glyphs,layer)!==wordDisplay(w,layer))throw Error('Glyph rendering mismatch: '+w.id);
 return parts.map(part=>{const c=part.map(x=>w.metadata?.allSupplied?'missing':x.condition);const status=c.every(x=>x==='missing')?'reconstructed':c.some(x=>x==='missing')?'mixed':c.some(x=>x!=='present')||w.metadata?.questionable?'uncertain':'clear';return {text:formatGlyphs(w,part,layer),status};});
}
// Each segment is ordered by physical source location. A translation may
// reorder words inside a segment, but must never merge across a lacuna.
// Distinct consecutive * and & flags at one boundary are one visual lacuna.
export function papyrusLayerRows(g,layer){
 const words=g.words,byId=new Map(words.map((w,i)=>[w.id,{word:w,index:i}])),{bounds,inside}=lacunaLayout(g),inner=bounds.filter(n=>n>0&&n<words.length),segment=i=>inner.filter(n=>n<=i).length;
 const corrections=correctionDescriptions(g);
 const correctionNote=ids=>corrections.filter(c=>c.ids.some(id=>ids.includes(id))).map(c=>c.text).join(' · ');
 const spans=layer==='original'||layer==='transliteration'
  ?words.map(w=>({text:wordDisplay(w,layer),nodes:[w.id],status:w.status,note:[formNote(w),correctionNote([w.id])].filter(Boolean).join(' · '),after:spacing(w)}))
  :(g[layer]??[]).map(v=>({...v,status:spanStatus(v,new Map(words.map(w=>[w.id,w]))),note:[v.note,correctionNote(v.nodes)].filter(Boolean).join(' · '),after:spacing(v)}));
 const segments=Array.from({length:inner.length+1},()=>[]);
 for(const span of spans){
  const slots=span.nodes.map(id=>byId.get(id)?.index);if(slots.length&&slots.every(i=>i!==undefined&&isPureLayout(words[i]))){if(span.text)throw Error('Nonlexical layout token has a lexical rendering: '+g.id);continue;}if(!slots.length||slots.some(n=>n===undefined))throw Error('Invalid lacuna-aligned source span: '+g.id);
  const a=segment(Math.min(...slots)),b=segment(Math.max(...slots));
  if(a!==b)throw Error('Translation span crosses a source lacuna; split the source alignment before publication: '+g.id+' '+layer);
  const intraword=slots.filter(n=>inside.has(n));
  if(intraword.length){
   if(slots.length!==1)throw Error('Translation span crosses an internal-word source lacuna: '+g.id+' '+layer);
   const i=intraword[0],w=words[i];
   const note='Source explicitly skips physical material within this word; the reconstructed lexical reading is provisional and does not assert continuous surviving text.';
   if(layer==='original'||layer==='transliteration'){
    const parts=glyphSegments(w,inside.get(i),layer);
    parts.forEach((part,j)=>{if(j)segments[a].push({gap:true});segments[a].push({...span,...part,note:[span.note,note].filter(Boolean).join(' · ')});});
   }else {segments[a].push({...span,note:[span.note,note].filter(Boolean).join(' · ')});segments[a].push({gap:true,intraword:true});}
  } else segments[a].push(span);
 }
 const rows=[];if(bounds.includes(0))rows.push({gap:true});
 for(const [i,segmentRows] of segments.entries()){
  if(i>0)rows.push({gap:true});
  rows.push(...segmentRows);
 }
 if(bounds.includes(words.length))rows.push({gap:true});
 return rows;
}
const paintRegistry=new WeakMap();
function installSelection(doc){
 if(paintRegistry.has(doc))return paintRegistry.get(doc);
 let active=null;
 const state={clear(){active?.clear();active=null},set(next){if(active?.button!==next.button)state.clear();active=next},get current(){return active}};
 doc.addEventListener('pointerdown',e=>{if(active&&!active.button.contains(e.target))state.clear()},true);doc.addEventListener('keydown',e=>{if(e.key==='Escape')state.clear()});
 paintRegistry.set(doc,state);return state;
}
export function renderPapyrusGroup(root,g,{layers=papyrusLayers,source,showReference=true,showNotes=true,heading=null}={}){
 if(!g.reviewReceipt)throw Error('Cannot display an unreconciled papyrus source group.');
 const doc=root.ownerDocument,state=installSelection(doc),byId=new Map(g.words.map(w=>[w.id,w]));
 root.replaceChildren();root.classList.add('db-papyrus-group');root.dataset.papyrusGroup=g.id;
 const name=g.witness??g.id.split('/')[2],headingText=heading??(name+(showReference?' · '+(g.reference||nativeLabel(g.nativeId)||'Physical fragment'):''));
 if(headingText)root.append(make(doc,'h3',headingText));
 if(isExplicitAbsence(g))root.append(make(doc,'p','Source explicitly marks this passage absent. This is not a reconstruction or a claim about the base edition.'));
 else if(isMetadataOnly(g))root.append(make(doc,'p','No surviving primary text admitted here. Later scribal evidence is recorded separately in the notes.')); 
 else if(!hasSurvivingLetters(g))root.append(make(doc,'p','No surviving identifiable letters in this group. Any bracketed words are editorial restoration.'));
 const registry=new Map(),metadata=make(doc,'output');metadata.className='db-papyrus-word-note';metadata.hidden=true;metadata.setAttribute('aria-live','polite');
 let activeButton=null,kind=null;
 const clear=()=>{for(const e of root.querySelectorAll('.db-papyrus-active'))e.classList.remove('db-papyrus-active');activeButton=null;kind=null;metadata.textContent='';metadata.hidden=true;};
 function highlight(ids,b,mode){
  clear();activeButton=b;kind=mode;
  for(const id of ids)for(const el of registry.get(id)??[])el.classList.add('db-papyrus-active');
  const notes=[...new Set(ids.map(id=>byId.get(id)).filter(Boolean).map(w=>[wordDisplay(w,'original'),statuses[w.status],formNote(w)].filter(Boolean).join(' · ')))];
  if(b.dataset.sourceNote)notes.push(b.dataset.sourceNote);
  if(notes.length){metadata.textContent=notes.join(' | ');metadata.hidden=false;}
 }
 function word(text,ids,status,note='',english=false){
  const b=make(doc,'button',mark(text,status,english));b.type='button';b.className='db-papyrus-token papyrus-'+status;b.dataset.sourceNodes=ids.join(' ');b.dataset.sourceNote=note||'';
  const editorial=english&&unresolvedAbbreviation(text);if(editorial)b.classList.add('papyrus-editorial-label');b.title=[editorial?'Editorial non-translation label; source signs identifiable, expansion unresolved':statuses[status],note].filter(Boolean).join(' · ');b.setAttribute('aria-label',b.textContent+' — '+(editorial?'Editorial non-translation label':statuses[status]));
  for(const id of ids){if(!registry.has(id))registry.set(id,[]);registry.get(id).push(b);}
  let pointer='';
  b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'&&e.pointerType!=='pen'&&kind!=='touch'){state.set({button:b,clear});highlight(ids,b,'hover')}});
  b.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch'&&e.pointerType!=='pen'&&kind==='hover'&&activeButton===b)state.clear()});
  b.addEventListener('pointerdown',e=>{pointer=e.pointerType});
  b.addEventListener('pointercancel',()=>{pointer=''});
  b.addEventListener('focus',()=>{if(b.matches(':focus-visible')){state.set({button:b,clear});highlight(ids,b,'keyboard')}});
  b.addEventListener('blur',()=>{if(kind==='keyboard'&&activeButton===b)state.clear()});
  b.addEventListener('click',e=>{const mode=(e.detail!==0&&(pointer==='touch'||pointer==='pen'))?'touch':'keyboard';pointer='';if(state.current?.button===b&&activeButton===b&&kind===mode){state.clear();return}state.set({button:b,clear});highlight(ids,b,mode)});
  return b;
 }
 for(const layer of papyrusLayers){
  const s=make(doc,'section');s.dataset.papyrusLayer=layer;s.hidden=!layers.includes(layer);
  const label=make(doc,'small',layerLabels[layer]),p=make(doc,'p');label.className='db-papyrus-label';p.className='db-papyrus-line';
  if(layer==='original')p.lang='grc';else if(layer==='transliteration')p.lang='grc-Latn';
  const gap=row=>{const n=make(doc,'span',row.intraword?'[gap inside source word]':'[…]');n.className='db-papyrus-lacuna';n.title=row.intraword?'Physical gap inside the corresponding Greek word, not an inferred English word boundary.':'Source marks missing material or skipped physical units at this boundary.';return n;};
  const rows=isExplicitAbsence(g)||isMetadataOnly(g)?[]:papyrusLayerRows(g,layer);
  for(const [i,row] of rows.entries()){
   if(row.gap)p.append(gap(row));
   else p.append(word(row.text,row.nodes,row.status,row.note??'',layer==='literal'||layer==='direct'));
   if(i<rows.length-1)p.append(doc.createTextNode(row.gap||rows[i+1].gap?' ':row.after??' '));
  }
  if(!rows.length)p.textContent=isExplicitAbsence(g)?'— Source marks absent':isMetadataOnly(g)?'— Primary text not admitted':'No translatable surviving words in this source group.';
  s.append(label,p);root.append(s);
 }
 root.append(metadata);
 if(showNotes){
  const notes=make(doc,'details');notes.className='db-papyrus-notes';notes.append(make(doc,'summary','Manuscript & translation notes'));
  const loc=location(g);if(loc)notes.append(make(doc,'p',loc));
  notes.append(make(doc,'p','Source group: '+g.id),make(doc,'p','Native reference: '+(g.nativeId??'No native verse label')+'. Reference labels are navigation aids, not ancient verse numbering.'));
  const raw=make(doc,'details');raw.append(make(doc,'summary','Raw source notation'),make(doc,'pre',g.raw??g.words.map(w=>w.raw??w.original).join(' ')));notes.append(raw);
  notes.append(make(doc,'p','[ ] = editorially reconstructed text; […] = lacuna without supplied words; ⟨unresolved sacred abbreviation⟩ = editorial non-translation label, no inferred expansion; ⟦ ⟧ = mixed surviving/restored material; ⟨?⟩ or under-dot = uncertain reading. □ = unreadable character in the source transcription. Source abbreviations and corrections are kept distinct (hover/focus/tap for details).'));
  if(g.physical?.notes)notes.append(make(doc,'p',Array.isArray(g.physical.notes)?g.physical.notes.join(' · '):String(g.physical.notes)));
  if(g.translationNote)notes.append(make(doc,'p',g.translationNote));
  for(const c of correctionDescriptions(g))notes.append(make(doc,'p',(isMetadataOnly(g)?'Raw later-state source notation (not separately translated or reviewed): ':'Scribal variation: ')+c.text));
  for(const n of g.notes??[])if(typeof n==='string')notes.append(make(doc,'p',n));
  notes.append(make(doc,'p','Source-based AI translation review and reconciliation; not human scholarly certification. The source witness is not filled with SBLGNT text.'));
  if(source)notes.append(sourceNotice(doc,source,name));
  root.append(notes);
 }
 return root;
}
export function resolveWitnessSource(index,witnessData){return getSource(index,index.witnesses[witnessData.witness],witnessData);}
export function publicationCorrectionNotes(g){return correctionDescriptions(g).map(c=>(isMetadataOnly(g)?'Raw later-state source notation (not separately translated or reviewed): ':'Scribal variation: ')+c.text);}
export function publicationValues(g){
 if(isExplicitAbsence(g))return papyrusLayers.map(()=>'— Source marks absent');
 if(isMetadataOnly(g))return papyrusLayers.map(()=>'— Primary text not admitted');
 return papyrusLayers.map(layer=>{const rows=papyrusLayerRows(g,layer);return rows.map((r,i)=>(r.gap?(r.intraword?'[gap inside source word]':'[…]'):mark(r.text,r.status,layer==='literal'||layer==='direct'))+(i===rows.length-1?'':r.gap||rows[i+1].gap?' ':r.after??' ')).join('')});
}
