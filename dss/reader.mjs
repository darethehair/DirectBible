// Individual, pinned DSS witnesses. Publication requires reconciled source groups.
import {checkedCatalog,sourcePin,catalogBookForReference,witnessProfile,witnessOptionLabel,witnessTypeCounts} from './book-catalog.mjs';
export {catalogBookForReference,witnessProfile,witnessOptionLabel,witnessTypeCounts};
const translit={א:'ʾ',ב:'b',ג:'g',ד:'d',ה:'h',ו:'w',ז:'z',ח:'ḥ',ט:'ṭ',י:'y',כ:'k',ך:'k',ל:'l',מ:'m',ם:'m',נ:'n',ן:'n',ס:'s',ע:'ʿ',פ:'p',ף:'p',צ:'ṣ',ץ:'ṣ',ק:'q',ר:'r',ש:'š',ת:'t'};
export const consonantal=s=>s.replace(/[א-ת]/gu,c=>translit[c]??c).replace(/\(\^\s*/gu,'⟨').replace(/\s*\^\)/gu,'⟩');
const e=(doc,tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const allLayers=['original','transliteration','literal','direct'];
const title={original:'Original Hebrew / Aramaic',transliteration:'Consonantal transliteration',literal:'Literal English',direct:'Direct English'};
export function createDssReader({base=new URL('./data/',import.meta.url),fetcher=fetch}={}){
 let indexPromise,catalogPromise;const cache=new Map();
 const load=async (path,expected=null)=>{
   const response=await fetcher(new URL(path,base));if(!response.ok)throw Error('DSS local data unavailable: '+response.status);
   if(!expected)return response.json();
   const bytes=await response.arrayBuffer();
   const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
   if(actual!==expected)throw Error('DSS witness digest mismatch');
   if(path.endsWith('.gz')){
     if(typeof DecompressionStream!=='function')throw Error('This browser cannot decompress DSS witness text.');
     return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
   }
   return JSON.parse(new TextDecoder().decode(bytes));
 };
 const catalog=()=>catalogPromise??=(load('../catalog.json').then(checkedCatalog).catch(err=>{catalogPromise=null;throw err}));
 const index=()=>indexPromise??=(load('index.json').then(i=>{if(i?.schema!==1||i.sourceCommit!==sourcePin||!i.verses||!i.lxxVerses||!i.witnesses)throw Error('Invalid DSS witness index');return i}).catch(err=>{indexPromise=null;throw err}));
 async function witness(name) {
   const i=await index();const record=i.witnesses[name];if(!record)throw Error('Unknown DSS witness');
   if(!cache.has(name))cache.set(name,load(record.file,record.sha256).catch(err=>{cache.delete(name);throw err}));
   return cache.get(name);
 }
 async function choices(nativeId){
   const i=await index();return i.verses[nativeId]??i.lxxVerses[nativeId]??[];
 }
 return {index,catalog,witness,choices,async groups(nativeId,name){
    const found=(await choices(nativeId)).filter(x=>x.witness===name);
    const ids=new Set(found.map(x=>x.id));
    if(!ids.size)return [];
    return (await witness(name)).groups.filter(g=>ids.has(g.id));
 }};
}
let selectedTouch;
function clearTouch(){selectedTouch?.clear();selectedTouch=null;}
const installed=new WeakSet();
function installOutside(doc){
 if(installed.has(doc))return;installed.add(doc);
 doc.addEventListener('pointerdown',ev=>{if(selectedTouch&&!selectedTouch.button.contains(ev.target))clearTouch()},true);
}
const wordStatus=w=>{const c=w.classes;return c.includes('R')?(/[CU]/.test(c)?'mixed':'reconstructed'):c.includes('U')?'uncertain':c.includes('C')?'clear':'unrenderable'};
const grammarLabels={sp:{adjv:'adjective',numr:'numeral',pron:'pronoun',ptcl:'particle',subs:'noun',suff:'suffix',verb:'verb'},gn:{m:'masculine',f:'feminine',c:'common gender',b:'both genders'},nu:{s:'singular',p:'plural',d:'dual'},st:{a:'absolute',c:'construct',d:'determined'},vt:{perf:'perfect',impf:'imperfect',impv:'imperative',infa:'infinitive absolute',infc:'infinitive construct',ptca:'active participle',ptcp:'passive participle',wayy:'wayyiqtol'}};
const annotated=(m,k,label)=>m[k]&&m[k]!=='unknown'?label+' '+(grammarLabels[k]?.[m[k]]??m[k]):'';
const statusTitle={clear:'Surviving identifiable text',uncertain:'Uncertain surviving text',reconstructed:'Edition reconstruction, not surviving letters',mixed:'Partially reconstructed or uncertain source',unrenderable:'Unrenderable or nonlexical source notation'};
function editorialNote(words){
 const ancient=words.filter(w=>w.metadata?.ancientDeletedSigns?.length);
 const modern=words.filter(w=>w.metadata?.modernDeletedSigns?.length);
 const corrections=words.filter(w=>w.metadata?.ancientCorrectedSigns?.length||w.metadata?.ancientSupralinearSigns?.length);
 return [ancient.length?'Ancient deletion: '+ancient.map(w=>w.marked).join(' '):'',modern.length?'Modern editorial deletion: '+modern.map(w=>w.marked).join(' '):'',corrections.length?'Ancient correction or supralinear addition: '+corrections.map(w=>w.marked).join(' '):''].filter(Boolean).join(' · ');
}
function markReading(text,status,words){
 let out=markEnglish(text,status);
 const ancient=words.filter(w=>w.metadata?.ancientDeletedSigns?.length);
 const modern=words.filter(w=>w.metadata?.modernDeletedSigns?.length);
 if(ancient.length&&!out.includes('{{')&&!out.includes('⟪'))out=ancient.length===words.length?'{{'+out+'}}':'⟪'+out+'⟫';
 if(modern.length&&!out.includes('⦃'))out='⦃'+out+'⦄';
 return out;
}
function markEnglish(text,status){
 if(status==='reconstructed'&&!/^\[.*\]$/u.test(text))return '['+text+']';
 if(status==='mixed'&&!/^⟦.*⟧$/u.test(text))return '⟦'+text+'⟧';
 if(status==='uncertain'&&!text.endsWith('?'))return text+' ⟨?⟩';
 return text;
}
// This works in the reader, grouped/physical views, and in a separate print
// document. Bibliographic links remain ordinary links, with no image request.
export function renderWitnessProvenance(root,id,{links=true}={}){
 root.replaceChildren();root.classList.add('db-dss-provenance');
 if(!id){root.hidden=true;return root}
 const profile=witnessProfile(id),doc=root.ownerDocument;
 root.hidden=false;root.dataset.witness=id;root.dataset.witnessType=profile.type;
 root.append(e(doc,'strong',profile.short+': '),doc.createTextNode(profile.description));
 if(links&&profile.sources.length){
   root.append(doc.createTextNode(' Sources (online): '));
   profile.sources.forEach((s,i)=>{if(i)root.append(doc.createTextNode(' · '));const a=e(doc,'a',s.title);a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';root.append(a)});
 }
 return root;
}
export function renderGroup(root,g,{layers=allLayers,showDraft=true}={}){
 const doc=root.ownerDocument;installOutside(doc);root.replaceChildren();root.classList.add('db-dss-group');
 const h=e(doc,'h3',g.witness+' · '+g.fragment+' · '+(g.ref.startsWith('line:')?'unassigned physical '+g.ref:g.book+' '+g.ref));root.append(h);
 const profile=witnessProfile(g.witness);if(profile.description!==witnessProfile('').description){root.append(renderWitnessProvenance(e(doc,'p'),g.witness,{links:false}))}else root.append(e(doc,'small',profile.short));
 root.append(e(doc,'p','Physical lines '+g.lines.join(', ')+' · '+(g.mt?'Native MT comparator: '+g.mt.replace('mt/wlc/',''):g.extraComparator?'Additional source-tagged comparison: '+g.extraComparator.mt.replace('mt/wlc/',''):'No canonical MT assignment')+(g.lxx.length?' · Swete comparator: '+g.lxx.map(x=>x.replace(/^lxx\/swete(?:-old-greek)?\//,'')).join(', '):g.extraComparator?.lxx.length?' · Swete comparator: '+g.extraComparator.lxx.map(x=>x.replace(/^lxx\/swete(?:-old-greek)?\//,'')).join(', '):' · No mapped Swete passage')));
 if(g.reviewReceipt)root.append(e(doc,'p','Source-based AI review and correction reconciliation complete; not a human scholarly certification.'));else if(showDraft)root.append(e(doc,'p',g.draftComplete?'Draft translation — independent review pending.':'Translation incomplete — source text shown without filling omissions.'));
 const metadata=e(doc,'p','');metadata.className='db-dss-meta';metadata.setAttribute('role','status');metadata.setAttribute('aria-live','polite');
 const registry=new Map(),words=new Map(g.words.map(w=>[w.node,w])), notes=new Map();
 let active=null,mode=null;
 function highlight(ids){
   for(const x of root.querySelectorAll('.dss-active'))x.classList.remove('dss-active');
   const shown=[];
   for(const n of new Set(ids)){
     for(const x of registry.get(n)??[])x.classList.add('dss-active');
     const w=words.get(n);if(!w)continue;
     const m=w.metadata??{}, tags=[m.lex_utf8_etcbc&&'ETCBC lexical annotation '+m.lex_utf8_etcbc,m.morpho&&'Source morphology '+m.morpho,annotated(m,'sp','Part of speech:'),annotated(m,'gn','Gender:'),annotated(m,'nu','Number:'),annotated(m,'ps','Person:'),annotated(m,'st','State:'),annotated(m,'vs','Stem:'),annotated(m,'vt','Form:'),m.script&&'Source script: '+m.script,editorialNote([w]),m.alternativeSigns?.length?'Source alternative reading marked':'',m.uncertaintyDegrees&&'Source uncertainty flag(s): '+[...new Set(Object.values(m.uncertaintyDegrees))].join(', ')].filter(Boolean);
     shown.push([w.marked,'node '+n,statusTitle[wordStatus(w)],...tags,...(notes.get(n)??[])].filter(Boolean).join(' · '));
   }
   metadata.textContent=shown.join(' | ');
 }
 function clear(btn){if(btn&&active!==btn)return;active=null;mode=null;highlight([])}
 function linked(text,ids,status,extra=''){
   const b=e(doc,'button',text);b.type='button';b.className='db-dss-word dss-'+status;b.title=[statusTitle[status],extra].filter(Boolean).join(' · ');b.dataset.sourceNodes=ids.join(' ');
   for(const n of ids){if(!registry.has(n))registry.set(n,[]);registry.get(n).push(b)}
   let pointer='';
   const show=x=>{active=b;mode=x;highlight(ids)};
   b.onpointerenter=ev=>{if(ev.pointerType!=='touch')show('hover')};
   b.onpointerleave=ev=>{if(ev.pointerType!=='touch'&&mode==='hover')clear(b)};
   b.onpointerdown=ev=>{pointer=ev.pointerType};
   b.onfocus=()=>{if(b.matches(':focus-visible'))show('keyboard')};
   b.onblur=()=>{if(mode!=='touch')clear(b)};
   b.onclick=ev=>{if(ev.detail===0){show('keyboard');return}if(pointer==='touch'){if(selectedTouch?.button===b){clearTouch();return}clearTouch();show('touch');selectedTouch={button:b,clear:()=>clear(b)}}};
   b.onkeydown=ev=>{if(ev.key==='Escape'){if(selectedTouch?.button===b)clearTouch();else clear(b)}};
   return b;
 }
 const layer=(type,p)=>{const section=e(doc,'section');section.dataset.dssLayer=type;section.hidden=!layers.includes(type);section.append(e(doc,'small',title[type]),p);root.append(section)};
 const original=e(doc,'p'),roman=e(doc,'p');original.dir='rtl';
 const lang=sourceLanguage(g.words);if(lang){original.lang=lang;roman.lang=(lang==='arc'?'arc':'hbo')+'-Latn'}
 for(const w of g.words){
   const status=wordStatus(w);
   const surface=w.marked||'…';
   const head=linked(surface,[w.node],status,editorialNote([w])),latin=linked(consonantal(surface),[w.node],status,editorialNote([w]));
   if(/[א-ת]/u.test(surface)){head.lang=w.metadata.lang==='a'?'arc':'he';latin.lang=w.metadata.lang==='a'?'arc-Latn':'hbo-Latn'}
   original.append(head,doc.createTextNode(w.metadata.after??''));roman.append(latin,doc.createTextNode(w.metadata.after??''));
 }
 layer('original',original);layer('transliteration',roman);
 for(const k of ['literal','direct']){
   const p=e(doc,'p');
   for(const d of g.translation){
     for(const span of d[k]){
       for(const n of span.nodes)if(span.note){if(!notes.has(n))notes.set(n,[]);notes.get(n).push(span.note)}
       if(!span.text)continue;
       if(p.childNodes.length)p.append(doc.createTextNode(' '));
       const ws=span.nodes.map(n=>words.get(n));
       p.append(linked(markReading(span.text,span.status,ws),span.nodes,span.status,[span.note,editorialNote(ws)].filter(Boolean).join(' · ')));
     }
   }
   if(!p.childNodes.length)p.textContent='No independently drafted translation for this group.';
   layer(k,p)
 }
 root.append(metadata);
 const details=e(doc,'details');details.append(e(doc,'summary','Translation notes and marks'),e(doc,'p','Source brackets denote edition reconstruction. # and ? denote uncertainty; ⟨…⟩ denotes ancient supralinear additions in the transliteration. ⟦…⟧ marks English dependent on mixed surviving/restored material; bracketed English may also denote supplied words (see notes). Double braces {{…}} indicate an ancient deletion; ⟪…⟫ identifies a larger English span containing an ancient deletion, not an unqualified corrected reading; ⦃…⦄ marks modern editorial deletion. Source and English notes distinguish these from modern reconstruction. Unrenderable source IDs retain explicit accounting. No missing text is inserted from MT or LXX.'));
 for(const d of g.translation)if(d.note)details.append(e(doc,'p',d.note));
 root.append(details);
 root.addEventListener('pointerleave',ev=>{if(ev.pointerType!=='touch'&&mode==='hover')clear()});
 return root;
}

// Text export adapter: a physical record has independent source and English
// rows, rather than inventing missing verse content. A future production
// caller must require a source-based editorial receipt for each group.
function sourceLanguage(words){
 const lexical=words.filter(w=>/[א-ת]/u.test(w.marked||''));
 if(!lexical.length)return null;
 const tags=new Set(lexical.map(w=>w.metadata?.lang==='a'?'arc':'he'));return tags.size===1?[...tags][0]:null;
}
export function dssPublicationRecord(g,{allowPrivateDraft=false}={}){
 if(!g.draftComplete)throw Error('Incomplete DSS translation: '+g.id);
 if(!allowPrivateDraft&&!g.reviewReceipt)throw Error('DSS publication blocked: independent editorial review missing: '+g.id);
 if(!g.words?.length||!g.translation?.length)throw Error('Invalid DSS group: '+g.id);
 const original=g.words.map(w=>(w.marked||'…')+(w.metadata.after??'')).join('');
 const words=new Map(g.words.map(w=>[w.node,w]));
 const join=k=>g.translation.flatMap(d=>d[k]).filter(s=>s.text).map(s=>markReading(s.text,s.status,s.nodes.map(n=>words.get(n)))).join(' ');
 const literal=join('literal'),direct=join('direct');
 const surviving=g.words.some(w=>/[CU]/.test(w.classes));
 const missing=!g.words.some(w=>/[CRU]/.test(w.classes));
 return {id:g.id,ref:g.mt?g.mt.replace('mt/wlc/','').replace(/\/(\d+)\/(\d+)$/,' $1:$2'):g.witness+' '+g.fragment+' '+g.ref,
   location:'Witness '+g.witness+' · physical fragment/column '+g.fragment+' · line(s) '+g.lines.join(', ')+(g.extraComparator?' · Additional source-tagged comparator '+g.extraComparator.mt+' / '+g.extraComparator.lxx.join(', '):''),
   missing,surviving,language:sourceLanguage(g.words),values:[original,consonantal(original),literal||'[No renderable text]',direct||'[No renderable text]'],
   notes:[editorialNote(g.words),...g.translation.map(d=>d.note).filter(Boolean),...new Set(g.translation.flatMap(d=>['literal','direct'].flatMap(k=>d[k].filter(s=>s.note).map(s=>s.note))))].filter(Boolean),
   witness:g.witness,witnessProfile:witnessProfile(g.witness),mt:g.mt,lxx:g.lxx,extraComparator:g.extraComparator};
}
export async function loadDssPublication(corpus,{witness,nativeIds,physical=false,allowPrivateDraft=false}){
 if(typeof witness!=='string'||!witness)throw Error('Choose one actual manuscript witness; composites are not allowed.');
 const source=await corpus.witness(witness);
 let groups=source.groups;
 if(!physical){
   if(!Array.isArray(nativeIds)||!nativeIds.length)throw Error('Choose native passage references or the full physical witness.');
   const set=new Set(nativeIds);
   groups=groups.filter(g=>set.has(g.mt)||g.lxx.some(id=>set.has(id)));
 }
 // Deliberately return physical order with all repeated verse occurrences.
 return groups.map(g=>dssPublicationRecord(g,{allowPrivateDraft}));
}
