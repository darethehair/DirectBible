// Individual, pinned DSS witnesses. Publication requires reconciled source groups.
import {checkedCatalog,sourcePin,catalogBookForReference,witnessProfile,witnessOptionLabel,witnessTypeCounts,nativeName} from './book-catalog.mjs';
export {catalogBookForReference,witnessProfile,witnessOptionLabel,witnessTypeCounts};
const translit={א:'ʾ',ב:'b',ג:'g',ד:'d',ה:'h',ו:'w',ז:'z',ח:'ḥ',ט:'ṭ',י:'y',כ:'k',ך:'k',ל:'l',מ:'m',ם:'m',נ:'n',ן:'n',ס:'s',ע:'ʿ',פ:'p',ף:'p',צ:'ṣ',ץ:'ṣ',ק:'q',ר:'r',ש:'š',ת:'t'};
export const consonantal=s=>s.replace(/[א-ת]/gu,c=>translit[c]??c).replace(/\(\^\s*/gu,'⟨').replace(/\s*\^\)/gu,'⟩');
// The reading typography is intentionally distinct from the diplomatic source.
// ETCBC's pinned feature documentation defines ?/#/#?/## as FOUR suffix
// uncertainty levels; standalone ? and # are uncertain signs, and epsilon is
// a missing sign. Bracket-adjacent spaces are edition notation, not word
// boundaries. The original marked token, precise levels, IDs and raw sequence
// remain available in notes; never synthesize letters, vowels or separators.
export function displayDssMarked(surface,{roman=false}={}){
 let text=String(surface||'…')
   // Use the same supralinear angle brackets as the Great Isaiah Scroll.
   .replace(/\(\^\s*/gu,'⟨').replace(/\s*\^\)/gu,'⟩')
   .replace(/\(<<\s*/gu,'⟪').replace(/\s*>>\)/gu,'⟫')
   // The paired (# #) denotes a degree-2 uncertainty cluster (not a
   // missing sign or supralinear correction). Distinguish it visibly.
   .replace(/\(#\s*/gu,'⸢').replace(/\s*#\)/gu,'⸣')
   .replace(/([א-ת])[#?]+|([#?]+)/gu,(_,letter)=>letter?letter+'?':'…?')
   .replace(/ε/gu,'…')
   // Strip edition-added ASCII space only next to editorial delimiters;
   // preserve the actual inter-token 'after' separator and intra-word NBSP.
   .replace(/[ \t]*([\[\]{}⟨⟩⟪⟫⸢⸣])[ \t]*/gu,'$1');
 if(roman)text=consonantal(text).replace(/׳/gu,'·').replace(/׃/gu,':').replace(/־/gu,'-');
 return text;
}
const marksNote='Consonantal transcription: no vowels supplied. Square brackets enclose edition restorations; ? after a letter marks uncertain reading (the source encodes four degrees); … marks a missing sign, …? an uncertain unidentifiable sign, ⸢…⸣ a degree-2 uncertainty cluster, ⟨…⟩ a supralinear addition, and ⟪…⟫ an ancient correction in this transcription. The Roman middle dot represents the edition’s geresh/morpheme-boundary punctuation. Raw source notation and exact uncertainty levels are kept in the notes and word information. Brackets may begin or end in another physical group.';
const e=(doc,tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const allLayers=['original','transliteration','literal','direct'];
const title={original:'Original',transliteration:'Consonantal transliteration',literal:'Literal English',direct:'Direct English'};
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
// Keep all repetitive bibliography behind an accessible, initially collapsed
// details control. The same helper is used for native, grouped and physical
// view witness menus.
export function renderWitnessDetails(root,id,{links=true}={}){
 const wasOpen=root.open&&root.dataset.witness===id;
 root.replaceChildren();root.classList.add('db-dss-provenance-details');
 if(!id){delete root.dataset.witness;delete root.dataset.witnessType;root.hidden=true;root.open=false;return root}
 const profile=witnessProfile(id),doc=root.ownerDocument;
 root.hidden=false;root.dataset.witness=id;root.dataset.witnessType=profile.type;
 root.append(e(doc,'summary','Manuscript information · '+id),renderWitnessProvenance(e(doc,'p'),id,{links}));
 root.open=!!wasOpen;return root;
}
// Shared layout; layer classes match MT/LXX and Great Isaiah Scroll controls.
// Only the line receives the font/scale. Linked words inherit it once; no
// separate [lang=he] size multiplier (which formerly enlarged each word again).
function installReadingStyle(doc){
 if(doc.getElementById('db-dss-reading-style'))return;
 const css=e(doc,'style',`
 .db-dss-group{min-width:0;text-align:start;overflow-wrap:anywhere}
 .db-dss-group>h3{font:700 1.25rem/1.35 Georgia,serif;margin:0 0 .4rem;color:var(--ink)}
 .chapter-mode .db-dss-group>h3{font:700 .85rem/1.4 system-ui,sans-serif;color:var(--muted)}
 .db-dss-group+.db-dss-group{margin-top:.8rem;padding-top:.75rem;border-top:1px solid var(--line)}
 .db-dss-group .db-dss-profile-label{display:block;font-size:.76rem;line-height:1.35;color:var(--muted);margin:0 0 .35rem}
 .db-dss-group .layer-label{display:block;margin:.55rem 0 .12rem;font-size:.68rem;font-weight:750;letter-spacing:.09em;text-transform:uppercase;color:var(--muted)}
 .db-dss-group [data-dss-layer]>p{min-width:0;margin:.2rem 0 .65rem;overflow-wrap:anywhere}
 .db-dss-group [data-dss-layer=original]>p{direction:rtl;text-align:left;font-style:normal}
 .db-dss-group [data-dss-layer=transliteration]>p{direction:ltr;text-align:start}
 .db-dss-group .db-dss-token-group{display:inline-block;white-space:nowrap;max-width:100%;unicode-bidi:isolate}
 html[data-db-large-text=true] .db-dss-group .db-dss-token-group,[data-dss-large=true] .db-dss-group .db-dss-token-group{white-space:normal;overflow-wrap:anywhere}
 .db-dss-group .db-dss-word{font:inherit;background:transparent;color:inherit;border:0;padding:0;min-width:0;min-height:0!important;cursor:pointer;display:inline;white-space:normal;text-align:inherit;overflow-wrap:anywhere;text-decoration:underline dotted color-mix(in srgb,var(--accent,#397c60) 50%,transparent);text-underline-offset:.17em}
 .db-dss-group [data-dss-layer=original] .db-dss-word{font-style:normal}
 .db-dss-group .db-dss-word.dss-mixed,.db-dss-group .db-dss-word.dss-reconstructed{text-decoration:underline dotted color-mix(in srgb,currentColor 50%,transparent)}
 .db-dss-group .db-dss-word.dss-uncertain,.db-dss-group .db-dss-word.dss-unrenderable{text-decoration:underline dashed color-mix(in srgb,currentColor 65%,transparent)}
 .db-dss-group .db-dss-word.dss-active{background:#ffd268!important;color:#251900!important}
 .db-dss-group .db-dss-word:focus-visible{outline:2px solid currentColor}
 .db-dss-group .db-dss-meta{font-size:.82rem;line-height:1.4;color:var(--muted);margin:.35rem 0}
 .db-dss-group .db-dss-meta:empty{display:none}
 .db-dss-group .db-dss-notes,.db-dss-provenance-details{font-size:.82rem;line-height:1.5;margin:.35rem 0;color:var(--muted)}
 .db-dss-group .db-dss-notes p,.db-dss-provenance-details p{margin:.35rem 0;line-height:1.5;overflow-wrap:anywhere}
 .db-dss-group .db-dss-notes summary,.db-dss-provenance-details summary{cursor:pointer;color:var(--accent);font-weight:650}
 .db-dss-group .db-dss-raw{white-space:pre-wrap;overflow-wrap:anywhere;direction:rtl;text-align:left}
 /* The native frame defines the existing layer font scales. Root-only
    physical and grouped views use the established grouped appearance vars. */
 :is(#db-dss-browser,#db-grouped-dss-output) .db-dss-group .layer-original{font-family:var(--hebrew-font,var(--cc-otHebrew,"Noto Serif Hebrew",Georgia,serif));font-size:calc(1.48rem * var(--hebrew-scale,var(--cc-otHebrew-scale,1)));line-height:1.7}
 :is(#db-dss-browser,#db-grouped-dss-output) .db-dss-group .layer-transliteration{font-family:var(--english-font,var(--cc-otEnglish,Inter,system-ui,sans-serif));font-size:calc(1.02rem * var(--english-scale,var(--cc-otEnglish-scale,1)));line-height:1.6;color:var(--muted);font-style:italic}
 :is(#db-dss-browser,#db-grouped-dss-output) .db-dss-group .layer-literal{font-family:var(--english-font,var(--cc-otEnglish,Georgia,serif));font-size:calc(1.06rem * var(--english-scale,var(--cc-otEnglish-scale,1)));line-height:1.62;background:var(--paper,var(--card));border-inline-start:3px solid var(--accent);padding:.35rem .55rem}
 :is(#db-dss-browser,#db-grouped-dss-output) .db-dss-group .layer-direct{font-family:var(--english-font,var(--cc-otEnglish,Georgia,serif));font-size:calc(1.23rem * var(--english-scale,var(--cc-otEnglish-scale,1)));line-height:1.65}
 @media(max-width:540px){:is(#db-dss-browser,#db-grouped-dss-output) .db-dss-group .layer-original{font-size:calc(1.3rem * var(--hebrew-scale,var(--cc-otHebrew-scale,1)))}}
 `);css.id='db-dss-reading-style';doc.head.append(css)
}
export function renderGroup(root,g,{layers=allLayers,showDraft=true}={}){
 const doc=root.ownerDocument;installOutside(doc);installReadingStyle(doc);root.replaceChildren();root.classList.add('db-dss-group');
 root.dataset.dssGroup=g.id;
 const h=e(doc,'h3',g.witness+' · '+g.fragment+' · '+(g.ref.startsWith('line:')?'unassigned physical '+g.ref:g.book+' '+g.ref));root.append(h);
 const profile=witnessProfile(g.witness);if(profile.short!==witnessProfile('').short){const badge=e(doc,'small',profile.short);badge.className='db-dss-profile-label';root.append(badge)}
 // Draft warnings are safety-critical and are never tucked away.
 if(!g.reviewReceipt&&showDraft)root.append(e(doc,'p',g.draftComplete?'Draft translation — independent review pending.':'Translation incomplete — source text shown without filling omissions.'));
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
 const layer=(type,p)=>{
   const section=e(doc,'section');section.dataset.dssLayer=type;section.hidden=!layers.includes(type);
   p.classList.add('layer-'+type);
   const language=sourceLanguage(g.words);
   const label=e(doc,'small',type==='original'?(language==='arc'?'Aramaic · DSS':language==='he'?'Hebrew · DSS':'Hebrew / Aramaic · DSS'):title[type]);
   label.className='layer-label';section.append(label,p);root.append(section)
 };
 const original=e(doc,'p'),roman=e(doc,'p');original.dir='rtl';roman.dir='ltr';
 const lang=sourceLanguage(g.words);if(lang){original.lang=lang;roman.lang=(lang==='arc'?'arc':'hbo')+'-Latn'}
 roman.title='Consonantal transcription; vowels and unpointed shin/sin are not reconstructed. See manuscript notes for exact source marks.';
 let headGroup=null,romanGroup=null,separator='';
 for(const w of g.words){
   const status=wordStatus(w);
   const surface=w.marked||'…',note=[editorialNote([w]),'Raw source: '+surface,w.metadata?.uncertaintyDegrees&&'Uncertainty degrees: '+[...new Set(Object.values(w.metadata.uncertaintyDegrees))].join(', ')].filter(Boolean).join(' · ');
   // Use actual source 'after' spacing and keep attached morpheme tokens
   // in one visual word, without deleting occurrence links.
   const joins=headGroup&&(separator===''||surface==='׃'||surface==='׃׃');
   if(!joins){
     if(separator){original.append(doc.createTextNode(separator));roman.append(doc.createTextNode(separator))}
     headGroup=e(doc,'span');romanGroup=e(doc,'span');headGroup.className=romanGroup.className='db-dss-token-group';original.append(headGroup);roman.append(romanGroup)
   }
   const head=linked(displayDssMarked(surface),[w.node],status,note),latin=linked(displayDssMarked(surface,{roman:true}),[w.node],status,note);
   head.dataset.rawSource=latin.dataset.rawSource=surface;
   if(/[א-ת]/u.test(surface)){head.lang=w.metadata.lang==='a'?'arc':'he';latin.lang=w.metadata.lang==='a'?'arc-Latn':'hbo-Latn'}
   headGroup.append(head);romanGroup.append(latin);separator=w.metadata.after??'';
 }
 if(separator){original.append(doc.createTextNode(separator));roman.append(doc.createTextNode(separator))}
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
 const details=e(doc,'details');details.className='db-dss-notes';details.append(e(doc,'summary','Manuscript & translation notes'));
 details.append(renderWitnessProvenance(e(doc,'p'),g.witness,{links:false}));
 details.append(e(doc,'p','Physical fragment/column '+g.fragment+' · lines '+g.lines.join(', ')+' · '+(g.mt?'Native MT comparator: '+nativeName(g.mt):g.extraComparator?'Additional source-tagged comparison: '+nativeName(g.extraComparator.mt):'No canonical MT assignment')+(g.lxx.length?' · Swete comparator: '+g.lxx.map(nativeName).join(', '):g.extraComparator?.lxx.length?' · Swete comparator: '+g.extraComparator.lxx.map(nativeName).join(', '):' · No mapped Swete passage')));
 if(g.reviewReceipt)details.append(e(doc,'p','Source-based AI review and correction reconciliation complete; not a human scholarly certification.'));
 details.append(e(doc,'p',marksNote),e(doc,'p','⟦…⟧ marks English dependent on mixed surviving/restored material; bracketed English may also denote supplied words (see notes). Double braces {{…}} indicate an ancient deletion; ⟪…⟫ identifies a larger English span containing an ancient deletion, not an unqualified corrected reading; ⦃…⦄ marks modern editorial deletion. Source and English notes distinguish these from modern reconstruction. Unrenderable source IDs retain explicit accounting. No missing text is inserted from MT or LXX.'));
 for(const d of g.translation)if(d.note)details.append(e(doc,'p',d.note));
 const raw=e(doc,'details');raw.className='db-dss-raw-note';
 const rawText=e(doc,'p',g.words.map(w=>(w.marked||'…')+(w.metadata.after??'')).join(''));rawText.className='db-dss-raw';rawText.dir='rtl';
 raw.append(e(doc,'summary','Exact diplomatic source notation'),rawText,e(doc,'p','? / # / #? / ## after a sign encode uncertainty degrees 1–4; standalone ? and # denote uncertain signs; ε denotes a missing sign. Original source bracket boundaries and separators above are unchanged. Native physical group ID: '+g.id));
 details.append(raw);
 root.append(details);
 root.onpointerleave=ev=>{if(ev.pointerType!=='touch'&&mode==='hover')clear()};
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
 // PDF/EPUB retain the diplomatic edition notation (rather than silently
 // changing downloadable source records). Reading view only is normalized.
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
