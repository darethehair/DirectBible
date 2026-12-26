import {fields,modes,spans,parentRomanSpans,splitReference,normalize,identityMatch} from './word-search-core.mjs';
const base=new URL('./',import.meta.url),reader=document.getElementById('reader');
const labels={mt:'Hebrew/Aramaic MT',lxx:'Greek LXX',scroll:'Great Isaiah Scroll',nt:'Greek NT'};
const layerNames={direct:'Direct English',literal:'Literal English',original:'Original language',transliteration:'Transliteration',identity:'Dictionary identity',all:'All searchable layers'};
const otBooks=['Gen:Genesis:genesis','Exod:Exodus:exodus','Lev:Leviticus:leviticus','Num:Numbers:numbers','Deut:Deuteronomy:deuteronomy','Josh:Joshua:joshua','Judg:Judges:judges','Ruth:Ruth:ruth','1Sam:1 Samuel:1-samuel','2Sam:2 Samuel:2-samuel','1Kgs:1 Kings:1-kings','2Kgs:2 Kings:2-kings','1Chr:1 Chronicles:1-chronicles','2Chr:2 Chronicles:2-chronicles','Ezra:Ezra:ezra','Neh:Nehemiah:nehemiah','Esth:Esther:esther','Job:Job:job','Ps:Psalms:psalms','Prov:Proverbs:proverbs','Eccl:Ecclesiastes:ecclesiastes','Song:Song of Songs:song-of-songs','Isa:Isaiah:isaiah','Jer:Jeremiah:jeremiah','Lam:Lamentations:lamentations','Ezek:Ezekiel:ezekiel','Dan:Daniel:daniel','Hos:Hosea:hosea','Joel:Joel:joel','Amos:Amos:amos','Obad:Obadiah:obadiah','Jonah:Jonah:jonah','Mic:Micah:micah','Nah:Nahum:nahum','Hab:Habakkuk:habakkuk','Zeph:Zephaniah:zephaniah','Hag:Haggai:haggai','Zech:Zechariah:zechariah','Mal:Malachi:malachi'];
const ot=new Map(otBooks.map(s=>{const [a,b,c]=s.split(':');return [a,[b,c]]}));
const ntNames={matthew:'Matthew',mark:'Mark',luke:'Luke',john:'John',acts:'Acts',romans:'Romans','1corinthians':'1 Corinthians','2corinthians':'2 Corinthians',galatians:'Galatians',ephesians:'Ephesians',philippians:'Philippians',colossians:'Colossians','1thessalonians':'1 Thessalonians','2thessalonians':'2 Thessalonians','1timothy':'1 Timothy','2timothy':'2 Timothy',titus:'Titus',philemon:'Philemon',hebrews:'Hebrews',james:'James','1peter':'1 Peter','2peter':'2 Peter','1john':'1 John','2john':'2 John','3john':'3 John',jude:'Jude',revelation:'Revelation'};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const btn=(text,fn)=>{const n=el('button',text);n.type='button';n.onclick=fn;return n};
const positions=new Map();
function reference(id){const r=splitReference(id);const book=r.w==='nt'?ntNames[r.book]??r.book:ot.get(r.book)?.[0]??r.book;return {...r,label:`${book} ${r.chapter}:${r.verse}`}}
function route(id){
 const r=reference(id),ref=r.label;
 if(r.w==='nt')return '#nt/'+r.book+'/'+r.chapter+'/'+r.verse;
 const p=new URLSearchParams({ref,view:'range',reading:r.w==='lxx'?'lxx':'mt',tradition:r.w==='lxx'?'lxx':'mt',manuscripts:'none'});
 if(r.w==='scroll'){p.set('witnesses','scroll');p.set('scrolllayers','original,transliteration,literal,direct');p.set('scrollphoto','off')}
 else p.set(r.w+'layers','original,transliteration,literal,direct');
 return '#ot/range?'+p;
}
function mergeSpans(xs){const out=[];for(const [a,b] of xs.sort((x,y)=>x[0]-y[0]||x[1]-y[1])){if(out.length&&a<=out.at(-1)[1])out.at(-1)[1]=Math.max(out.at(-1)[1],b);else out.push([a,b])}return out}
function marked(p,text,marks){let i=0;for(const [a,b] of mergeSpans(marks)){p.append(document.createTextNode(text.slice(i,a)),el('mark',text.slice(a,b)));i=b}p.append(document.createTextNode(text.slice(i)))}
const dialog=el('dialog');dialog.id='db-word-search';dialog.setAttribute('aria-label','Word Study / Concordance');
const css=el('style',`
#db-word-search{color:var(--ink,CanvasText);background:var(--paper,Canvas);box-sizing:border-box;width:min(95vw,58rem);max-height:92dvh;overflow:auto;border:1px solid var(--line,#888);border-radius:12px;padding:1rem}
#db-word-search::backdrop{background:#0007}
#db-word-search .ws-bar{display:flex;flex-wrap:wrap;align-items:center;gap:.55rem;justify-content:space-between}
#db-word-search .ws-bar h2{margin:.2rem 0}#db-word-search form{display:grid;gap:.65rem}
#db-word-search input[type=search]{min-width:0;width:100%;box-sizing:border-box;padding:.7rem;border:1px solid var(--line,#888);border-radius:6px;background:transparent;color:inherit;font:inherit}
#db-word-search select,#db-word-search button{font:inherit;color:inherit;background:transparent;border:1px solid var(--line,#888);border-radius:6px;padding:.5rem .75rem;min-height:38px}
#db-word-search button:disabled{opacity:.5}
#db-word-search fieldset{border:1px solid var(--line,#888);border-radius:6px;display:flex;flex-wrap:wrap;gap:.55rem;padding:.65rem;margin:0}
#db-word-search label{display:inline-flex;align-items:center;gap:.4rem}#db-word-search fieldset label{min-height:35px}
#db-word-search .ws-card{border:1px solid var(--line,#888);border-radius:8px;padding:.7rem;margin:.6rem 0;overflow-wrap:anywhere}
#db-word-search .ws-card p{margin:.38rem 0;line-height:1.55}
#db-word-search .ws-badge{font-size:.82rem;color:var(--muted,inherit)}
#db-word-search .ws-layer{font-size:.8rem;font-weight:600;opacity:.8}#db-word-search .ws-layerText{margin-top:0}
#db-word-search .ws-token{display:inline;font:inherit;border:0;background:transparent;padding:0;min-height:0;border-bottom:1px dotted currentColor;border-radius:0;cursor:pointer}
#db-word-search .ws-token.active{background:#efc955;color:#111;border-radius:2px}#db-word-search mark{background:#efc955;color:#111}
#db-word-search .ws-actions{display:flex;gap:.5rem;flex-wrap:wrap;align-items:center}
#db-word-search .ws-linked{padding:.5rem;border-top:1px solid var(--line,#888);margin-top:.5rem}
#db-word-search .ws-coverage{font-size:.9rem;display:grid;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr));gap:.25rem .6rem;padding:.4rem 0}
@media(max-width:550px){#db-word-search{width:96vw;padding:.65rem}#db-word-search button,#db-word-search select{min-height:44px}#db-word-search .ws-coverage{grid-template-columns:1fr}}
`);document.head.append(css);
const title=el('div',undefined,'ws-bar');title.append(el('h2','Word Study / Concordance'),btn('Done',dismiss));dialog.append(title);
const form=el('form'),query=el('input');query.type='search';query.id='db-word-query';query.placeholder='Word, exact phrase or dictionary ID';query.setAttribute('aria-label','Word or phrase');query.required=true;
const mode=el('select');mode.id='db-word-type';mode.setAttribute('aria-label','Search type');for(const k of ['all','direct','literal','original','transliteration','identity']){const o=el('option',layerNames[k]);o.value=k;mode.append(o)}
const row=el('div',undefined,'ws-actions');const submit=el('button','Search');submit.type='submit';const cancel=btn('Cancel search',()=>worker?.postMessage({event:'cancel',id:seq}));cancel.disabled=true;row.append(mode,submit,cancel);
const filters=el('fieldset');filters.append(el('legend','Witnesses · entire Bible'));const checks={};for(const w of ['mt','lxx','nt','scroll']){const l=el('label'),c=el('input');c.type='checkbox';c.checked=true;c.value=w;c.dataset.witness=w;checks[w]=c;l.append(c,document.createTextNode(labels[w]));filters.append(l)}
const explain=el('p','Matches exact words or consecutive words, not equivalent meanings. Dictionary identities are witness-specific; the Scroll has no verified dictionary identity index.','ws-badge');
form.append(query,filters,row,explain);dialog.append(form);
const status=el('p','Enter a word or phrase.');status.id='db-word-status';status.setAttribute('role','status');const coverage=el('div',undefined,'ws-coverage');coverage.id='db-word-coverage';const results=el('div');results.id='db-word-results';const navigation=el('div',undefined,'ws-actions');const prev=btn('Previous results',()=>page(Math.max(0,offset-40))),next=btn('Next results',()=>page(offset+40));prev.disabled=next.disabled=true;const pageLabel=el('span');navigation.append(prev,pageLabel,next);dialog.append(status,coverage,results,navigation);document.body.append(dialog);
let worker,seq=0,total=0,offset=0,busy=false,activeQuery='',activeMode='all',lastCoverage={};
function getWorker(){if(!worker){worker=new Worker(new URL('word-search-worker.mjs',base),{type:'module'});worker.onmessage=onMessage;worker.onerror=e=>{busy=false;cancel.disabled=true;status.textContent='Search unavailable: '+e.message;worker.terminate();worker=null}}return worker}
function paintCoverage(data){lastCoverage=data;coverage.replaceChildren();for(const [w,c] of Object.entries(data)){const t=c.expected===c.searched?'Complete':c.searched?'Partial':'Not searched';const note=c.identityUnavailable?' · identity unavailable':'';coverage.append(el('span',`${labels[w]}: ${t} (${c.searched.toLocaleString()}/${c.expected.toLocaleString()}) · ${c.matches} matches${note}`))}}
function paintPaging(){prev.disabled=offset===0||busy;next.disabled=offset+40>=total||busy;pageLabel.textContent=total?`${offset+1}–${Math.min(offset+40,total)} of ${total}`:''}
function begin(){
 const witnesses=Object.entries(checks).filter(([,c])=>c.checked).map(([w])=>w);
 if(!query.value.trim()||!witnesses.length){status.textContent='Enter a word and select at least one witness.';return}
 activeQuery=query.value.trim();activeMode=mode.value;seq++;total=offset=0;busy=true;cancel.disabled=false;coverage.replaceChildren();results.replaceChildren();positions.clear();status.textContent='Searching selected witnesses…';paintPaging();
 getWorker().postMessage({event:'search',id:seq,query:activeQuery,mode:activeMode,witnesses,offline:!navigator.onLine});
}
form.addEventListener('submit',e=>{e.preventDefault();begin()});
function page(n){offset=n;results.replaceChildren(el('p','Loading results…'));positions.clear();getWorker().postMessage({event:'page',id:seq,offset:n})}
// The modal has its own joint-session-history entry, without replacing the
// shareable passage URL. Going Back from a verse therefore restores the exact
// existing results DOM (including paged/aligned results), not a fresh search.
let savedView=null,dismissPending=false;
const inHistory=()=>history.state?.dbWordSearch===true;
function rememberView(){
 savedView={scroll:dialog.scrollTop,focus:dialog.contains(document.activeElement)?document.activeElement:null};
}
function showSearch(restore=false){
 if(dialog.open)return;
 dialog.showModal();
 if(restore&&savedView){
  if(savedView.focus?.isConnected&&dialog.contains(savedView.focus))savedView.focus.focus({preventScroll:true});
  dialog.scrollTop=savedView.scroll;
 }else query.focus();
}
function dismiss(){
 if(!dialog.open||dismissPending)return;
 rememberView();
 if(inHistory()){
  dismissPending=true;history.back();
 }else dialog.close();
}
function restoreHistory(){
 dismissPending=false;
 if(inHistory())showSearch(true);
 else if(dialog.open){rememberView();dialog.close()}
}
window.addEventListener('popstate',restoreHistory);
// A focused input[type=search] may consume Escape before the browser emits
// the dialog cancel event. Capture it before that native input action or any
// background chart/reader shortcuts, using exactly the Done history path.
function escapeSearch(e){
 if(e.key!=='Escape'||!dialog.open||e.isComposing)return;
 e.preventDefault();e.stopImmediatePropagation();dismiss();
}
window.addEventListener('keydown',escapeSearch,true);
dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
function go(id){
 rememberView();dialog.close();
 const target=route(id);
 // A result that is already the current URL still needs a separate entry so
 // the browser's Back action restores the modal rather than skipping it.
 if(location.hash===target)history.pushState(null,'',location.href);
 else location.hash=target;
}
function renderHit(hit){
 const ref=reference(hit.id),card=el('article',undefined,'ws-card');card.dataset.nativeId=hit.id;
 const link=el('a',ref.label+' · '+labels[ref.w]);link.href=route(hit.id);link.onclick=e=>{e.preventDefault();go(hit.id)};
 card.append(link,el('p','Matches: '+hit.kinds.map(k=>layerNames[k]).join(', '),'ws-badge'));
 if(hit.row){
  for(const k of [...new Set(['direct',...hit.kinds.filter(k=>fields[k])])]){
   const text=hit.row[fields[k]]??'';if(!text)continue;const layer=el('p',layerNames[k],'ws-layer');const p=el('p',undefined,'ws-layerText');if(k==='original'&&['mt','scroll'].includes(ref.w))p.dir='rtl';
   const marks=hit.kinds.includes(k)?spans(text,activeQuery,k,ref.w):[];
   if(k==='transliteration'&&hit.kinds.includes(k))marks.push(...parentRomanSpans(hit.row,activeQuery,ref.w));
   marked(p,text,marks);card.append(layer,p);
  }
 }else card.append(el('p','Preview not available in the current offline cache.'));
 const linked=el('div',undefined,'ws-linked');linked.hidden=true;positions.set(hit.id,linked);
 const details=btn('Aligned words',()=>{if(!linked.hidden){linked.hidden=true;details.textContent='Aligned words';return}linked.hidden=false;details.textContent='Hide aligned words';linked.replaceChildren(el('p','Loading exact native occurrence links…'));getWorker().postMessage({event:'details',id:seq,ref:hit.id})});
 const acts=el('div',undefined,'ws-actions');acts.append(details,btn('Open verse',()=>go(hit.id)));card.append(acts,linked);return card;
}
function onMessage(e){
 const m=e.data;if(m.id!==seq)return;
 if(m.event==='progress'){paintCoverage(m.coverage);status.textContent=`Searching… ${m.total} matching native verses`;return}
 if(m.event==='done'){busy=false;cancel.disabled=true;total=m.total;offset=0;paintCoverage(m.coverage);status.textContent=`${m.cancelled?'Search cancelled · ':''}${total} matching native verse${total!==1?'s':''}`;results.replaceChildren(...m.first.map(renderHit));paintPaging();return}
 if(m.event==='page'){offset=m.offset;results.replaceChildren(...m.results.map(renderHit));paintPaging();return}
 if(m.event==='details'){const target=positions.get(m.ref);if(target)renderAligned(target,m.w,m.row,m.ref);return}
 if(m.event==='detailError'){const t=positions.get(m.ref);if(t)t.textContent='Native aligned verse unavailable: '+m.message;return}
 if(m.event==='error'){busy=false;cancel.disabled=true;status.textContent='Search unavailable: '+m.message;paintPaging()}
}
function renderAligned(target,w,row,ref){
 target.replaceChildren();const nativeMeta=new Map();const entries=[];
 if(w==='nt'){
  const a=row.alignment;
  for(const t of a.greek)for(const id of t.ids??[])nativeMeta.set(id,{surface:t.text,lemma:t.strongs,morph:t.morph});
  for(const [k,name] of [['greek','original'],['translit','transliteration'],['literal','literal'],['dgt','direct']])entries.push([name,a[k].map(t=>({surface:t.text,after:t.after??'',owners:t.ids??[]}))]);
 }else if(w==='scroll'){
  const v=row.witness,meta=v.alignment.source;
  const trans={'א':'ʾ','ב':'b','ג':'g','ד':'d','ה':'h','ו':'w','ז':'z','ח':'ḥ','ט':'ṭ','י':'y','כ':'k','ך':'k','ל':'l','מ':'m','ם':'m','נ':'n','ן':'n','ס':'s','ע':'ʿ','פ':'p','ף':'p','צ':'ṣ','ץ':'ṣ','ק':'q','ר':'r','ש':'š','ת':'t'};
  for(const t of v.tokens)nativeMeta.set(t.id,{surface:t.marked,lemma:meta[t.id]?.lemma,morph:meta[t.id]?.grammar});
  entries.push(['original',v.tokens.map(t=>({surface:t.marked,after:t.after??'',owners:[t.id]}))]);
  entries.push(['transliteration',v.tokens.map(t=>({surface:t.marked.replace(/[א-ת]/gu,x=>trans[x]??x),after:t.after??'',owners:[t.id]}))]);
  entries.push(['literal',(row.literalSpans??[]).map(t=>({surface:t.text,after:'',owners:t.tokens??[]}))]);
  entries.push(['direct',v.alignment.spans.map(t=>({surface:t.text,after:'',owners:t.tokens??[]}))]);
 }else{
  const comps=row.source_tokens.flatMap(t=>t.components??[]).filter(c=>c.language);
  for(const c of comps)nativeMeta.set(c.id,{surface:c.surface,lemma:c.lemma_id,morph:c.morphology});
  const seg=(text,items,owners)=>{let at=0;const chars=Array.from(text),list=[];for(const t of items){if(t.start>at)list.push({surface:chars.slice(at,t.start).join(''),owners:[],after:''});list.push({surface:t.surface,owners:owners(t),after:''});at=t.end}if(at<chars.length)list.push({surface:chars.slice(at).join(''),owners:[],after:''});return list};
  entries.push(['original',seg(row.source_text,comps,t=>[t.id])]);
  for(const k of ['transliteration','literal','direct']){
   const l=row.layers[k],map=new Map();
   for(const edge of row.edges)if(edge.target_layer===k)for(const id of edge.target_ids)map.set(id,[...(map.get(id)??[]),...edge.source_ids.flatMap(s=>nativeMeta.has(s)?[s]:comps.filter(c=>c.parent_id===s).map(c=>c.id))]);
   entries.push([k,seg(l.text,l.tokens,t=>map.get(t.id)??[])]);
  }
 }
 const elements=[],info=el('p',undefined,'ws-badge');info.setAttribute('role','status');
 const activate=owners=>{const ids=new Set(owners);for(const [node,links] of elements)node.classList.toggle('active',links.some(x=>ids.has(x)));info.replaceChildren();for(const id of ids){const m=nativeMeta.get(id);if(!m)continue;info.append(el('span',[m.surface,m.lemma,m.morph].filter(Boolean).join(' · ')),document.createElement('br'))}};
 for(const [k,ts] of entries){
  target.append(el('span',layerNames[k],'ws-layer'));const p=el('p');if(k==='original'&&['mt','scroll'].includes(w))p.dir='rtl';
  for(const t of ts){if(!t.owners.length){p.append(document.createTextNode(t.surface+t.after));continue}const b=btn(t.surface,()=>activate(t.owners));b.className='ws-token';b.onpointerenter=()=>activate(t.owners);b.onfocus=()=>activate(t.owners);elements.push([b,t.owners]);p.append(b,document.createTextNode(t.after))}
  target.append(p);
 }
 target.append(info);
 const initial=[...nativeMeta].filter(([,m])=>identityMatch(m.lemma,activeQuery,w)).map(([id])=>id);
 if(initial.length)activate(initial);
}
function open(value=null,type=null,witness=null){
 if(value!==null){query.value=value;if(type)mode.value=type;if(witness)Object.entries(checks).forEach(([k,c])=>c.checked=k===witness);begin()}
 if(!inHistory())history.pushState({...history.state,dbWordSearch:true},'',location.href);
 showSearch();
 query.focus();
}
window.dbOpenWordSearch=open;
// Reloading a modal entry can reopen the form; only live in-memory results
// are restored, never silently re-run a query.
if(inHistory())showSearch(true);
// The picker is available even with only the optional compact search package
// prepared offline. Do not add another fixed control to reader pages.
const picker=document.getElementById('picker'),pickerTitle=document.getElementById('picker-title');
if(picker&&pickerTitle&&!document.getElementById('db-picker-word-search')){
 const b=btn('Word Study / Concordance',()=>open());b.id='db-picker-word-search';b.style.margin='.5rem 0';pickerTitle.after(b);
}

function mount(){
 try{
  const d=reader.contentDocument,bar=d?.getElementById('db-settings-tools');if(!bar||d.getElementById('db-unified-word-search'))return;
  // Handle Escape if focus is still in the embedded reader during opening.
  // When the search is closed, native reader keyboard handling is unchanged.
  d.defaultView.addEventListener('keydown',escapeSearch,true);
  const b=d.createElement('button');b.type='button';b.id='db-unified-word-search';b.textContent='Word Study / Concordance';b.onclick=()=>open();
  const label=bar.querySelector('.db-settings-label');if(label)label.after(b);else bar.prepend(b);
  // The primary concordance is whole-Bible. Keep a clearly scoped local
  // occurrence tool for original reader controls, with an explicit bridge.
  for(const old of d.querySelectorAll('.lab-tools button'))if(old.textContent.trim()==='Word study'){
   old.textContent='Current-reader word details';old.title='Native occurrence-level study for this reader';old.dataset.dbNativeWordDetails='true';
   old.addEventListener('click',()=>queueMicrotask(()=>{
    const panel=d.getElementById('labPanel'),heading=panel?.querySelector('h2');
    if(panel?.open&&heading&&/^Word study/i.test(heading.textContent))heading.textContent='Current-reader word details';
   }));
  }
  const native=d.getElementById('word-study')||d.getElementById('wordStudy');
  if(native){
   const summary=native.querySelector(':scope > summary');if(summary)summary.textContent='Current-reader word details';
   if(!native.querySelector('#db-native-to-whole-search')){
    const link=d.createElement('button');link.type='button';link.id='db-native-to-whole-search';link.textContent='Search the whole Bible';
    const note=d.createElement('p');note.textContent='Results here are limited to the current Testament. For all four witnesses:';note.append(' ',link);if(summary)summary.after(note);else native.prepend(note);
    link.onclick=()=>{
     const value=d.querySelector('#word-query,#wordQuery')?.value.trim()||'';
     const panel=d.getElementById('labPanel');if(panel?.open)panel.close();
     Object.values(checks).forEach(c=>c.checked=true);mode.value='all';
     if(value)open(value,'all');else open();
    };
   }
  }
  for(const o of d.querySelectorAll('#wordKind option'))if(o.textContent.trim()==='DGT English word')o.textContent='Direct English word';
 }catch{}
}
reader?.addEventListener('load',()=>{mount();setTimeout(mount,150);setTimeout(mount,800)});mount();
