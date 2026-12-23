const APP_VERSION='v0.157';

(function initTypography(){
 const families={gentium:'"Gentium Plus","Gentium Book Plus","Noto Serif",Georgia,serif',sbl:'"SBL Greek","Noto Serif",Georgia,serif',noto:'"Noto Serif",Georgia,serif',georgia:'Georgia,"Noto Serif",serif',times:'"Times New Roman","Liberation Serif","Noto Serif",serif',sans:'"Noto Sans",Arial,system-ui,sans-serif',mono:'"DejaVu Sans Mono",monospace',atkinson:'"Atkinson Hyperlegible",system-ui,sans-serif'};
 const root=document.documentElement, ids=['greekFont','englishFont','greekSize','englishSize'];
 const defaults={greekFont:'default',englishFont:'default',greekSize:'100',englishSize:'100'};
 let prefs={...defaults};try{Object.assign(prefs,JSON.parse(localStorage.getItem('dgt-typography')||'{}'))}catch{}
 function apply(){
  for(const key of ['greekFont','englishFont']){
   const el=document.getElementById(key),value=String(prefs[key]);
   el.value=[...el.options].some(o=>o.value===value)?value:'default';prefs[key]=el.value;
   const prop=key==='greekFont'?'--reader-greek-font':'--reader-english-font';
   if(el.value==='default')root.style.removeProperty(prop);else root.style.setProperty(prop,families[el.value]);
  }
  for(const key of ['greekSize','englishSize']){
   const el=document.getElementById(key),n=Number(prefs[key]);el.value=Number.isFinite(n)?Math.max(75,Math.min(175,n)):100;prefs[key]=el.value;
   document.getElementById(key+'Value').textContent=el.value+'%';
   root.style.setProperty(key==='greekSize'?'--reader-greek-scale':'--reader-english-scale',String(Number(el.value)/100));
  }
 }
 for(const key of ids){const el=document.getElementById(key);el.addEventListener('input',()=>{prefs[key]=el.value;apply();try{localStorage.setItem('dgt-typography',JSON.stringify(prefs))}catch{}})}
 document.getElementById('resetTypography').addEventListener('click',()=>{prefs={...defaults};apply();try{localStorage.removeItem('dgt-typography')}catch{}});
 apply();
})();

const closeTextualVariantNote=initTextualVariantNotes();
const state={book:'John',slug:'john',chapter:1,verse:1,data:null,mode:localStorage.getItem('dgt-mode')||'study'};
let rangeRows=[],rangeLookup='',rangeGeneration=0;
let books=[],availableChapters=[],paragraphStarts={},editorialNotes={},audioPlayer,readingDashboard;
const $=id=>document.getElementById(id);
// Source-derived geography: compact index; atlas and terrain load only when opened.
const geoLinks=$('geographyLinks'),geoDialog=$('geographyDialog'),geoFrame=$('geographyFrame');
function closeGeography(){if(geoDialog.open)geoDialog.close();geoFrame.removeAttribute('src')}
$('closeGeography').addEventListener('click',closeGeography);
geoDialog.addEventListener('close',()=>{if(!geoDialog.open)geoFrame.removeAttribute('src')});
let ntGeography=null;
const ntGeographyReady=fetch('geography/generated/nt-index.json').then(r=>{if(!r.ok)throw Error('Geography unavailable');return r.json()}).then(d=>{if(d.schema!==1||!d.places||!d.verseLinks)throw Error('Invalid geography index');ntGeography=d;if(placesDialog.open)renderPlaces();if(state.data&&state.mode==='study'&&!geoDialog.open)refreshGeography(false)}).catch(()=>{});
// Word-level maps use only positively reviewed, occurrence-specific Greek positions.
async function wordGeography(ref,positions){
 await ntGeographyReady;
 if(!ntGeography||!positions.length)return [];
 const chosen=new Set(positions),seen=new Set();
 return (ntGeography.verseLinks[ref]||[]).flatMap(link=>{
  const p=ntGeography.places[link.id];
  if(!p?.candidates?.length||seen.has(link.id)||!['greek-reviewed','greek-cross-checked'].includes(link.reviewStatus)||!link.greekTokenIndices?.some(i=>chosen.has(i)))return [];
  seen.add(link.id);return [{id:link.id,name:p.name}];
 });
}
function wordGeographyUrl(ref,p){return 'geography/nt.html?'+new URLSearchParams({place:p.id,ref,name:p.name,v:APP_VERSION})}
function openWordGeography(ref,p){
 const url=wordGeographyUrl(ref,p);
 if(typeof geoDialog.showModal!=='function'){location.href=url;return}
 geoFrame.src=url+'&embed=1';if(!geoDialog.open)geoDialog.showModal();
}
function refreshGeography(close=true){
 if(close)closeGeography();geoLinks.replaceChildren();
 const ref=state.slug+'.'+state.chapter+'.'+state.verse;
 const places=ntGeography?(ntGeography.verseLinks[ref]||[]).map(l=>({id:l.id,name:ntGeography.places[l.id].name})):globalThis.DgtGeographyLinks?.[ref]||[];
 geoLinks.hidden=!places.length;
 const options=places.length>1?[{id:'',name:'All places ('+places.length+')',all:true},...places]:places;
 for(const p of options){
  const a=document.createElement('a');a.textContent='Map: '+p.name;a.className='geography-link';a.title=p.all?'Show all associated places on one map':'Geographical association; identification may be uncertain';
  const url='geography/nt.html?'+new URLSearchParams(p.all?{ref,all:'1',v:APP_VERSION}:{place:p.id,ref,name:p.name,v:APP_VERSION});
  a.href=url;
  a.addEventListener('click',e=>{
   if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||typeof geoDialog.showModal!=='function')return;
   e.preventDefault();geoFrame.src=url+'&embed=1';geoDialog.showModal();
  });
  geoLinks.append(a);
 }
 if(places.length){const a=document.createElement('button');a.type='button';a.className='ghost';a.textContent='Places in verse';a.onclick=()=>openPlaces('verse');geoLinks.append(a)}
}

const placesDialog=document.createElement('dialog');
placesDialog.id='placesDialog';
placesDialog.setAttribute('aria-label','Biblical Places Index');
placesDialog.style.cssText='width:min(94vw,48rem);max-height:85vh;overflow:auto;color:inherit;background:var(--panel,Canvas);border:1px solid #888;border-radius:.6rem;padding:1rem';
placesDialog.innerHTML='<div class="verse-head"><strong>Biblical Places Index</strong><button type="button" id="placesClose">Close</button></div><p>References distinguish individual Greek review, automated Greek cross-checking, and pending verification. Map identifications may be uncertain.</p><label>Search <input id="placesSearch" type="search" placeholder="Place name or type"></label> <label>Scope <select id="placesScope"><option value="all">Entire NT</option><option value="book">Current book</option><option value="chapter">Current chapter</option><option value="verse">Current verse</option></select></label><p id="placesCount" role="status"></p><div id="placesResults"></div>';
document.body.append(placesDialog);
const placesButton=document.createElement('button');
placesButton.type='button';placesButton.id='openPlaces';placesButton.className='ghost audio-launch';placesButton.textContent='Places';
$('openTodayReading').before(placesButton);
const normalizePlace=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
function renderPlaces(){
 const out=$('placesResults');out.replaceChildren();
 if(!ntGeography){$('placesCount').textContent='Geography index unavailable or still loading. Try again when online.';return}
 const scope=$('placesScope').value,q=normalizePlace($('placesSearch').value.trim());
 const prefix=scope==='book'?state.slug+'.':scope==='chapter'?state.slug+'.'+state.chapter+'.':null;
 const exact=state.slug+'.'+state.chapter+'.'+state.verse;
 const byPlace=new Map(), order=new Map(books.map((b,i)=>[b.slug,i]));
 for(const [ref,links] of Object.entries(ntGeography.verseLinks)){
  if((prefix&&!ref.startsWith(prefix))||(scope==='verse'&&ref!==exact))continue;
  for(const link of links){if(!byPlace.has(link.id))byPlace.set(link.id,new Map());byPlace.get(link.id).set(ref,link)}
 }
 const entries=Object.entries(ntGeography.places).filter(([id,p])=>(scope==='all'||byPlace.has(id))&&normalizePlace([p.name,p.greek,p.type].join(' ')).includes(q)).sort((a,b)=>a[1].name.localeCompare(b[1].name));
 $('placesCount').textContent=entries.length+' places';
 for(const [id,p] of entries){
  const refs=[...(byPlace.get(id)||new Map()).entries()].sort((a,b)=>{const x=a[0].split('.'),y=b[0].split('.');return (order.get(x[0])??999)-(order.get(y[0])??999)||(+x[1]-+y[1])||(+x[2]-+y[2])});
  const detail=document.createElement('details');detail.style.cssText='padding:.5rem 0;border-bottom:1px solid #8885';
  const summary=document.createElement('summary');summary.textContent=p.name+(p.greek?' · '+p.greek:'')+' ('+refs.length+' references)';detail.append(summary);
  const reviewed=refs.filter(x=>x[1].reviewStatus==='greek-reviewed').length,checked=refs.filter(x=>x[1].reviewStatus==='greek-cross-checked').length;const info=document.createElement('p');info.textContent=[p.type,reviewed+checked?reviewed+' individually reviewed · '+checked+' automatically cross-checked':refs.length?'Verification pending':'No associated verses',p.candidates?.length?'':'No mapped coordinates'].filter(Boolean).join(' · ');detail.append(info);
  if(p.candidates?.length){const map=document.createElement('a');map.textContent='Open map';map.href='geography/nt.html?'+new URLSearchParams({place:id,name:p.name,...(refs.length?{ref:refs[0][0]}:{}),v:APP_VERSION});map.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();placesDialog.close();geoFrame.src=map.getAttribute('href')+'&embed=1';geoDialog.showModal()};detail.append(map)}
  const list=document.createElement('p');
  for(const [ref,link] of refs){const [slug,ch,v]=ref.split('.');const a=document.createElement('a');a.href='#'+ref;a.textContent=(books.find(b=>b.slug===slug)?.name||slug)+' '+ch+':'+v;a.title=link.reviewStatus==='greek-reviewed'?'Individually Greek-reviewed':link.reviewStatus==='greek-cross-checked'?'Automatically Greek cross-checked':'Verification pending';a.style.cssText='display:inline-block;margin:.25rem .65rem .25rem 0';a.onclick=async e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();placesDialog.close();setMode('study');if(slug===state.slug)await show(+ch,+v,true,false);else await selectBook(slug,+ch,+v,true)};list.append(a)}
  detail.append(list);out.append(detail)
 }
}
function openPlaces(scope='all'){$('placesScope').value=scope;renderPlaces();placesDialog.showModal();$('placesSearch').focus()}
placesButton.onclick=()=>openPlaces();
$('placesClose').onclick=()=>placesDialog.close();
$('placesSearch').oninput=renderPlaces;
$('placesScope').onchange=renderPlaces;

// Optional manuscript display: no module, coordinate index or photo fetch while off.
let manuscriptModule=null,manuscriptViewer=null,manuscriptTicket=0,manuscriptKey='';
const manuscriptToggle=$('showManuscript'),manuscriptPanel=$('manuscriptPanel'),manuscriptContent=$('manuscriptContent');
if(manuscriptToggle)manuscriptToggle.checked=false;
const rangeManuscriptToggle=$('showRangeManuscript'),rangeManuscriptPanel=$('rangeManuscriptPanel'),rangeManuscriptContent=$('rangeManuscriptContent');
if(rangeManuscriptToggle)rangeManuscriptToggle.checked=false;
let rangeManuscriptViewer=null,rangeManuscriptTicket=0,rangeManuscriptKey='';
function clearStudyManuscript(){
 manuscriptTicket++;manuscriptKey='';manuscriptViewer?.clear();
 if(manuscriptPanel)manuscriptPanel.hidden=true;
 if(manuscriptContent)manuscriptContent.replaceChildren();
}
async function refreshStudyManuscript(){
 if(!manuscriptToggle||!manuscriptPanel||!manuscriptContent)return;
 if(!manuscriptToggle.checked||state.mode!=='study'||!state.data){clearStudyManuscript();return}
 const ref={slug:state.slug,book:state.book,chapter:state.chapter,verse:state.verse};
 const key=ref.slug+'/'+ref.chapter+'/'+ref.verse;
 if(key===manuscriptKey&&!manuscriptPanel.hidden)return;
 const ticket=++manuscriptTicket;manuscriptKey=key;
 manuscriptPanel.hidden=false;manuscriptViewer?.clear();manuscriptContent.textContent='Locating manuscript…';
 try{
  if(!manuscriptModule)manuscriptModule=import('./manuscript-engine/study.mjs').catch(e=>{manuscriptModule=null;throw e});
  const mod=await manuscriptModule;
  if(ticket!==manuscriptTicket||!manuscriptToggle.checked||state.mode!=='study')return;
  if(!manuscriptViewer)manuscriptViewer=mod.mountStudyManuscript(manuscriptContent);
  await manuscriptViewer.show(ref);
 }catch(e){
  if(ticket===manuscriptTicket){manuscriptContent.textContent='Manuscript unavailable. Bible text remains available.';manuscriptKey='';console.warn('Manuscript:',e)}
 }
}
// DirectBible: retain the native Sinaiticus viewer and load excerpts near the viewport.
const inlineNT=new Map();
let inlineNTObserver=null;
let combinedChapterViewer=null,combinedChapterTicket=0,combinedChapterKey='';
const chapterCombinedRoot=$('db-nt-chapter-combined');
const chapterLayout=$('db-nt-chapter-manuscript-layout'),rangeLayout=$('db-nt-range-manuscript-layout');
function clearCombinedChapter(){
 combinedChapterTicket++;combinedChapterKey='';combinedChapterViewer?.clear();
 chapterCombinedRoot.hidden=true;chapterCombinedRoot.replaceChildren();
}
async function showCombinedChapter(){
 const refs=(state.data?.verses||[]).map(v=>({slug:state.slug,chapter:state.chapter,verse:v.v,label:state.book+' '+state.chapter+':'+v.v}));
 const key=JSON.stringify(refs);if(key===combinedChapterKey&&!chapterCombinedRoot.hidden)return;
 clearCombinedChapter();const ticket=combinedChapterTicket;combinedChapterKey=key;chapterCombinedRoot.hidden=false;
 if(refs.length>50){chapterCombinedRoot.textContent='Combined manuscript display supports at most 50 verses. Choose Inline to view the entire chapter.';return}
 chapterCombinedRoot.textContent='Locating passage manuscript regions…';
 try{
  if(!manuscriptModule)manuscriptModule=import('./manuscript-engine/study.mjs').catch(e=>{manuscriptModule=null;throw e});
  const mod=await manuscriptModule;if(ticket!==combinedChapterTicket)return;
  combinedChapterViewer=mod.mountStudyManuscript(chapterCombinedRoot);await combinedChapterViewer.show({refs});
 }catch(e){if(ticket===combinedChapterTicket)chapterCombinedRoot.textContent='Manuscript passage unavailable. Bible text remains available.'}
}
chapterLayout.onchange=rangeLayout.onchange=()=>refreshRangeManuscript();
const chapterManuscriptToggle=$('showChapterManuscript');
function clearInlineNT(){
 inlineNTObserver?.disconnect();
 for(const item of inlineNT.values()){item.viewer?.clear();item.root.remove()}
 inlineNT.clear();
}
function renderInlineNT(){
 clearInlineNT();
 if(!['chapter','range'].includes(state.mode)||!rangeManuscriptToggle?.checked)return;
 const rows=state.mode==='range'?rangeRows.map(({ref})=>[document.getElementById('range-'+ref.key),ref]):(state.data?.verses||[]).map(v=>[document.getElementById('v'+v.v),{slug:state.slug,book:state.book,chapter:state.chapter,verse:v.v}]);
 const load=async item=>{
  if(item.loading||!inlineNT.has(item.root))return;
  item.loading=true;
  try{
   if(!manuscriptModule)manuscriptModule=import('./manuscript-engine/study.mjs').catch(e=>{manuscriptModule=null;throw e});
   const mod=await manuscriptModule;
   if(inlineNT.get(item.root)!==item)return;
   item.viewer=mod.mountStudyManuscript(item.root);
   await item.viewer.show(item.ref);
  }catch(e){if(inlineNT.get(item.root)===item)item.root.textContent='Manuscript unavailable. Bible text remains available.'}
 };
 inlineNTObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){inlineNTObserver.unobserve(entry.target);const item=inlineNT.get(entry.target);if(item)void load(item)}
 },{rootMargin:'300px 0px'}):null;
 for(const [article,ref] of rows){
  if(!article)continue;
  const root=document.createElement('div');root.className='ms-panel db-inline-manuscript';root.dataset.nativeId=ref.slug+'/'+ref.chapter+'/'+ref.verse;
  root.style.minHeight='2rem';root.textContent='Codex Sinaiticus · loads when nearby';
  article.append(root);const item={root,ref};inlineNT.set(root,item);
  if(inlineNTObserver)inlineNTObserver.observe(root);else void load(item);
 }
}
chapterManuscriptToggle?.addEventListener('change',()=>{
 rangeManuscriptToggle.checked=chapterManuscriptToggle.checked;
 rangeManuscriptToggle.dispatchEvent(new Event('change',{bubbles:true}));
});

function clearRangeManuscript(){
 clearInlineNT();clearCombinedChapter();
 rangeManuscriptTicket++;rangeManuscriptKey='';rangeManuscriptViewer?.clear();
 if(rangeManuscriptPanel)rangeManuscriptPanel.hidden=true;
 rangeManuscriptContent?.replaceChildren();
}
async function refreshLegacyRangeManuscript(){
 if(!rangeManuscriptToggle||!rangeManuscriptPanel||!rangeManuscriptContent)return;
 if(!rangeManuscriptToggle.checked||state.mode!=='range'||!rangeRows.length){clearRangeManuscript();return;}
 const refs=rangeRows.map(({ref})=>({slug:ref.slug,chapter:ref.chapter,verse:ref.verse,label:ref.label}));
 const key=JSON.stringify(refs);
 if(key===rangeManuscriptKey&&!rangeManuscriptPanel.hidden)return;
 const ticket=++rangeManuscriptTicket;rangeManuscriptKey=key;
 rangeManuscriptViewer?.clear();rangeManuscriptPanel.hidden=false;
 if(refs.length>50){rangeManuscriptContent.textContent='Select at most 50 verses for manuscript passage viewing.';return;}
 rangeManuscriptContent.textContent='Locating passage manuscript regions…';
 try{
  if(!manuscriptModule)manuscriptModule=import('./manuscript-engine/study.mjs').catch(e=>{manuscriptModule=null;throw e});
  const mod=await manuscriptModule;
  if(ticket!==rangeManuscriptTicket||!rangeManuscriptToggle.checked||state.mode!=='range')return;
  if(!rangeManuscriptViewer)rangeManuscriptViewer=mod.mountStudyManuscript(rangeManuscriptContent);
  await rangeManuscriptViewer.show({refs});
 }catch(e){
  if(ticket===rangeManuscriptTicket){rangeManuscriptContent.textContent='Manuscript passage unavailable. Bible text remains available.';rangeManuscriptKey='';console.warn('Manuscript:',e)}
 }
}
function refreshRangeManuscript(){
 if(state.mode==='range'&&rangeManuscriptToggle.checked&&rangeLayout.value==='combined'){
  clearInlineNT();clearCombinedChapter();void refreshLegacyRangeManuscript();return;
 }
 if(rangeManuscriptPanel){rangeManuscriptTicket++;rangeManuscriptKey='';rangeManuscriptViewer?.clear();rangeManuscriptPanel.hidden=true;rangeManuscriptContent.replaceChildren()}
 if(state.mode==='chapter'&&rangeManuscriptToggle.checked&&chapterLayout.value==='combined'){clearInlineNT();void showCombinedChapter();return}
 clearCombinedChapter();renderInlineNT();
}
manuscriptToggle?.addEventListener('change',()=>{if(rangeManuscriptToggle)rangeManuscriptToggle.checked=manuscriptToggle.checked;if(chapterManuscriptToggle)chapterManuscriptToggle.checked=manuscriptToggle.checked;void refreshStudyManuscript()});
rangeManuscriptToggle?.addEventListener('change',()=>{if(manuscriptToggle)manuscriptToggle.checked=rangeManuscriptToggle.checked;if(chapterManuscriptToggle)chapterManuscriptToggle.checked=rangeManuscriptToggle.checked;void refreshRangeManuscript()});
window.addEventListener('online',()=>{manuscriptKey='';rangeManuscriptKey='';if(state.mode==='range')void refreshRangeManuscript();else void refreshStudyManuscript()});
// Shared preference for continuous reading; keep verse elements and audio anchors intact.
(function initContinuousVerseNumbers(){
 const controls=[...document.querySelectorAll('[data-continuous-verse-numbers]')];
 let show=true;try{show=localStorage.getItem('dgt-continuous-verse-numbers')!=='off'}catch{}
 function apply(){
  document.documentElement.classList.toggle('continuous-verse-numbers-hidden',!show);
  controls.forEach(control=>control.checked=show);
 }
 for(const control of controls)control.addEventListener('change',()=>{
  show=control.checked;apply();
  try{localStorage.setItem('dgt-continuous-verse-numbers',show?'on':'off')}catch{}
 });
 apply();
})();
const layerDefaults={greek:true,translit:false,literal:false,dgt:true,notes:false};
const layers={...layerDefaults,...JSON.parse(localStorage.getItem('dgt-layers')||'{}')};
const themeMedia=matchMedia('(prefers-color-scheme: dark)');
function themePreference(){return localStorage.getItem('dgt-theme')||'system'}
function applyTheme(pref=themePreference()){
 const dark=pref==='dark'||(pref==='system'&&themeMedia.matches);
 document.documentElement.dataset.theme=dark?'dark':'light';
 document.documentElement.dataset.themePreference=pref;
 const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=dark?'#0b110e':'#18251f';
 const select=$('themeSelect');if(select)select.value=pref;
}
function setTheme(pref){localStorage.setItem('dgt-theme',pref);applyTheme(pref)}
themeMedia.addEventListener?.('change',()=>{if(themePreference()==='system')applyTheme('system')});

function esc(s){return String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function transliterateGreek(s){
 const map={'α':'a','β':'b','γ':'g','δ':'d','ε':'e','ζ':'z','η':'ē','θ':'th','ι':'i','κ':'k','λ':'l','μ':'m','ν':'n','ξ':'x','ο':'o','π':'p','ρ':'r','σ':'s','ς':'s','τ':'t','υ':'y','φ':'ph','χ':'ch','ψ':'ps','ω':'ō','Α':'A','Β':'B','Γ':'G','Δ':'D','Ε':'E','Ζ':'Z','Η':'Ē','Θ':'Th','Ι':'I','Κ':'K','Λ':'L','Μ':'M','Ν':'N','Ξ':'X','Ο':'O','Π':'P','Ρ':'R','Σ':'S','Τ':'T','Υ':'Y','Φ':'Ph','Χ':'Ch','Ψ':'Ps','Ω':'Ō'};
 return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').split('').map(c=>map[c]??c).join('');
}
function hashRef(){return '#'+state.slug+'.'+state.chapter+'.'+state.verse}
function rememberLocation(hash=hashRef()){try{localStorage.setItem('dgt-last-reference',hash)}catch{}}
function savedLocation(){try{return localStorage.getItem('dgt-last-reference')||''}catch{return ''}}
function parseHash(hash=location.hash){
 const m=hash.match(/^#([^.]+)\.(\d+)\.(\d+)$/i);if(!m)return null;
 const slug=m[1].toLowerCase();return books.some(b=>b.slug===slug)?{slug,chapter:+m[2],verse:+m[3]}:null;
}
async function loadCatalog(){
 const r=await fetch('data/books.json');if(!r.ok)throw new Error('Book catalog unavailable');
 books=(await r.json()).books||[];$('book').innerHTML=books.map(b=>`<option value="${esc(b.slug)}">${esc(b.name)}</option>`).join('');
}
async function fetchBookResources(slug){
 const b=books.find(x=>x.slug===slug);if(!b)throw new Error('Unknown book');
 const base=`data/${b.slug}`;
 const [mr,pr,nr]=await Promise.all([fetch(base+'/manifest.json'),fetch(base+'/paragraphs.json'),fetch(base+'/editorial-notes.json')]);
 if(!mr.ok)throw new Error(b.name+' manifest unavailable');
 const [manifest,paragraphs,notes]=await Promise.all([mr.json(),pr.ok?pr.json():{},nr.ok?nr.json():{}]);
 return {book:b,manifest,paragraphs,notes};
}
function applyBookResources({book:b,manifest,paragraphs,notes}){
 if(state.slug!==b.slug)state.data=null;
 state.slug=b.slug;state.book=b.name;$('book').value=b.slug;
 availableChapters=(manifest.chapters||[]).map(x=>Number(x.chapter)).filter(Number.isInteger).sort((a,b)=>a-b);
 paragraphStarts=paragraphs.chapters||{};editorialNotes=notes.notes||{};
 $('chapter').innerHTML=availableChapters.map(ch=>`<option value="${ch}">${ch}</option>`).join('');
}
async function loadBookResources(slug){applyBookResources(await fetchBookResources(slug))}
async function dbCompressedChapter(path){
 const response=await fetch(path+'.gz');
 if(!response.ok||!response.body)throw Error('Chapter unavailable: '+path);
 return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
}
async function loadChapter(ch,slug=state.slug,notes=editorialNotes){
 const data=await dbCompressedChapter(`data/${slug}/${String(ch).padStart(2,'0')}.json`);for(const v of data.verses||[]){const extra=notes[`${ch}:${v.v}`]||[];if(extra.length)v.notes=[...(v.notes||[]),...extra.filter(n=>!(v.notes||[]).includes(n))]}return data;
}
function scrollToVerse(id,toolbarClass,behavior='smooth'){const target=$(id);if(!target)return;const h=document.querySelector(toolbarClass)?.getBoundingClientRect().height||0;window.scrollTo({top:Math.max(0,window.scrollY+target.getBoundingClientRect().top-h-12),behavior})}
function setMode(mode,restore=true){
 if(mode==='range'&&!rangeRows.length)mode='study';
 if(mode!=='range')++rangeGeneration;
 queueMicrotask(()=>window.refreshDgtGrammar?.());
 const changed=state.mode!==mode;
 if(changed&&state.mode==='range'&&mode!=='range'&&state.data){$('ref').value=refText();rememberLocation();if(location.hash.startsWith('#range='))history.replaceState(null,'',hashRef());}
 state.mode=mode;if(mode!=='study')clearStudyManuscript();if(mode!=='range')clearRangeManuscript();localStorage.setItem('dgt-mode',mode==='range'?'study':mode);$('rangeView').hidden=mode!=='range';$('studyView').hidden=mode!=='study';$('chapterView').hidden=mode!=='chapter';$('compactView').hidden=mode!=='compact';$('chronologicalView').hidden=mode!=='chronological';$('chapterVerseSelector').hidden=mode==='chronological'||mode==='range';
 document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));
 if(state.data){if(mode==='range'){renderRange()}else if(mode==='chapter'){renderChapter();requestAnimationFrame(()=>scrollToVerse('v'+state.verse,'.chapter-toolbar'))}else if(mode==='compact'){renderCompact();requestAnimationFrame(()=>scrollToVerse('compact-v'+state.verse,'.compact-toolbar'))}else if(mode==='chronological'){void enterChronological(changed&&restore)}else renderStudy();audioPlayer?.mark();readingDashboard?.mark();if(changed)audioPlayer?.syncPassage()}
}
function saveLayers(){localStorage.setItem('dgt-layers',JSON.stringify(layers));document.querySelectorAll('[data-layer]').forEach(cb=>cb.checked=!!layers[cb.dataset.layer]);if(state.mode==='range')renderRange();else renderChapter();audioPlayer?.mark();readingDashboard?.mark()}
function renderLayerControls(){document.querySelectorAll('[data-layer]').forEach(cb=>{cb.checked=!!layers[cb.dataset.layer];cb.onchange=()=>{layers[cb.dataset.layer]=cb.checked;saveLayers()}})}
function clearAlignment(){document.querySelectorAll('.align-token.active').forEach(el=>el.classList.remove('active'))}
function highlightAlignment(ids,sourceIsPhrase=false){clearAlignment();if(!ids?.length)return;document.querySelectorAll('.align-token').forEach(el=>{if(!sourceIsPhrase&&el.classList.contains('phrase-token'))return;const mine=(el.dataset.ids||'').split(',');if(mine.some(id=>ids.includes(id)))el.classList.add('active')})}
function renderAligned(container,key,verse,fallback){
 const items=verse.alignment?.[key];if(!items?.length){container.textContent=fallback;return}
 container.innerHTML=items.map(item=>{const ids=(item.ids||[]).join(',');if(ids)return `<span class="align-token" tabindex="0" data-ids="${ids}">${esc(item.text)}</span>${esc(item.after||'')}`;if(item.phraseIds?.length){const maxPhrase=Math.max(4,Math.ceil((verse.alignment?.greek?.length||0)*0.35));if(item.phraseIds.length>maxPhrase)return `<span class="unaligned-token broad-phrase-token" title="Broad phrase alignment suppressed to avoid over-highlighting">${esc(item.text)}</span>${esc(item.after||'')}`;const pids=item.phraseIds.join(',');return `<span class="align-token phrase-token" tabindex="0" data-ids="${pids}" title="Phrase-aligned: highlights the authored Greek source span">${esc(item.text)}</span>${esc(item.after||'')}`;}return `<span class="unaligned-token" title="No high-confidence automatic Greek link">${esc(item.text)}</span>${esc(item.after||'')}`}).join('');
 const activate=e=>{
  const el=e.target.closest?.('.align-token');
  if(!el||!container.contains(el))return;
  highlightAlignment((el.dataset.ids||'').split(',').filter(Boolean),el.classList.contains('phrase-token'));
 };
 container.onmouseover=activate;
 container.onclick=activate;
 container.onfocusin=activate;
}
function alignedHtml(key,verse,fallback){
 const items=verse.alignment?.[key];
 if(!items?.length)return esc(fallback);
 return items.map(item=>{
  const ids=(item.ids||[]).join(',');
  if(ids)return `<span class="align-token" tabindex="0" data-ids="${ids}">${esc(item.text)}</span>${esc(item.after||'')}`;
  if(item.phraseIds?.length){const maxPhrase=Math.max(4,Math.ceil((verse.alignment?.greek?.length||0)*0.35));if(item.phraseIds.length>maxPhrase)return `<span class="unaligned-token broad-phrase-token" title="Broad phrase alignment suppressed to avoid over-highlighting">${esc(item.text)}</span>${esc(item.after||'')}`;const pids=item.phraseIds.join(',');return `<span class="align-token phrase-token" tabindex="0" data-ids="${pids}" title="Phrase-aligned: highlights the authored Greek source span">${esc(item.text)}</span>${esc(item.after||'')}`;}
  return `<span class="unaligned-token" title="No high-confidence automatic Greek link">${esc(item.text)}</span>${esc(item.after||'')}`;
 }).join('');
}
function highlightWithin(container,ids,sourceIsPhrase=false){
 container.querySelectorAll('.align-token.active').forEach(el=>el.classList.remove('active'));
 if(!ids?.length)return;
 container.querySelectorAll('.align-token').forEach(el=>{
  if(!sourceIsPhrase&&el.classList.contains('phrase-token'))return;
  const mine=(el.dataset.ids||'').split(',');
  if(mine.some(id=>ids.includes(id)))el.classList.add('active');
 });
}
function variantMarker(v){return textualVariantMarker(state.slug,state.chapter,v)}
function refText(v=state.verse){return `${state.book} ${state.chapter}:${v}`}
function refreshTimeline(chapter=false){
 const heading=$(chapter?'chapterHeading':'reference');if(!heading)return;
 const id=chapter?'chapterTimelineLink':'studyTimelineLink';let link=$(id);
 if(!link){link=document.createElement('a');link.id=id;link.className='geography-link';link.textContent='Timeline';link.style.marginInlineStart='.5rem';heading.after(link)}
 link.hidden=localStorage.getItem('dgt-timeline')!=='on';
 link.href='timeline/index.html?'+new URLSearchParams({ref:[state.slug,state.chapter,...(chapter?[]:[state.verse])].join('.')});
}
const timelineSetting=document.createElement('label');timelineSetting.style.display='block';const timelineToggle=document.createElement('input');timelineToggle.type='checkbox';timelineToggle.checked=localStorage.getItem('dgt-timeline')==='on';timelineSetting.append(timelineToggle,' Show historical timeline (pilot)');$('appearancePanel').append(timelineSetting);timelineToggle.onchange=()=>{localStorage.setItem('dgt-timeline',timelineToggle.checked?'on':'off');if(state.data){if(state.mode==='study')refreshTimeline();if(state.mode==='chapter')refreshTimeline(true)}};
function renderStudy(){
 queueMicrotask(()=>window.refreshDgtGrammar?.());
 closeTextualVariantNote();
 const verse=state.data.verses.find(x=>x.v===state.verse);if(!verse)return;$('verseCard').hidden=false;$('reference').innerHTML=esc(refText())+variantMarker(verse.v);
 renderAligned($('greek'),'greek',verse,verse.greek);renderAligned($('translit'),'translit',verse,transliterateGreek(verse.greek));renderAligned($('literal'),'literal',verse,verse.literal);renderAligned($('english'),'dgt',verse,verse.dgt);
 const notes=verse.notes||[];$('notesWrap').hidden=!notes.length;$('notes').innerHTML=notes.map(n=>`<p>${esc(n)}</p>`).join('');
 const ai=$('alignmentNotice');ai.hidden=!!verse.alignment;ai.textContent=verse.alignment?'':'Word alignment for this verse has not yet been manually curated.';
 const ci=availableChapters.indexOf(state.chapter),first=state.data.verses[0].v,last=state.data.verses.at(-1).v;$('prevVerse').disabled=ci===0&&state.verse===first;$('nextVerse').disabled=ci===availableChapters.length-1&&state.verse===last;$('studyPosition').textContent=refText();
 refreshGeography();
 refreshTimeline();
 void refreshStudyManuscript();
}
function goToChapterVerse(v){
 state.verse=v;$('ref').value=refText();renderGrid();rememberLocation();history.pushState(null,'',hashRef());
 requestAnimationFrame(()=>document.getElementById('v'+v)?.scrollIntoView({behavior:'smooth',block:'start'}));
}
function renderGrid(){const selector=$('verse');const values=state.data.verses.map(x=>String(x.v));if(selector.options.length!==values.length||values.some((v,i)=>selector.options[i].value!==v)){selector.replaceChildren(...values.map(v=>new Option(v,v)))}selector.value=String(state.verse);selector.disabled=false;const g=$('verseGrid');g.innerHTML='';for(const x of state.data.verses){const b=document.createElement('button');b.textContent=x.v;b.className=x.v===state.verse?'active':'';b.onclick=()=>state.mode==='chapter'?goToChapterVerse(x.v):show(state.chapter,x.v,true,true);g.appendChild(b)}}
function updateChapterNav(){
 const i=availableChapters.indexOf(state.chapter),pd=i<=0,nd=i<0||i>=availableChapters.length-1;
 for(const id of ['prevChapterTop','prevChapterBottom','prevCompactChapterTop','prevCompactChapterBottom']){const el=$(id);if(el)el.disabled=pd}
 for(const id of ['nextChapterTop','nextChapterBottom','nextCompactChapterTop','nextCompactChapterBottom']){const el=$(id);if(el)el.disabled=nd}
 for(const id of ['chapterPositionTop','chapterPositionBottom','compactPositionTop','compactPositionBottom']){const el=$(id);if(el)el.textContent=`${state.book} ${state.chapter}`}
}
async function moveChapter(delta){const i=availableChapters.indexOf(state.chapter),next=i+delta;if(next<0||next>=availableChapters.length)return;const ch=availableChapters[next],d=await loadChapter(ch);await show(ch,d.verses[0].v,true,false);window.scrollTo({top:0,behavior:'smooth'})}
function renderCompact(){
 closeTextualVariantNote();
 if(!state.data)return;$('compactHeading').textContent=`${state.book} ${state.chapter}`;updateChapterNav();const starts=new Set((paragraphStarts[String(state.chapter)]||[state.data.verses[0]?.v]).map(Number));let html='',open=false;
 for(const v of state.data.verses){if(starts.has(v.v)||!open){if(open)html+='</p>';html+='<p class="compact-paragraph">';open=true}else html+=' ';const marker=variantMarker(v.v);html+=`<span class="compact-verse" id="compact-v${v.v}">${marker?'<span class="variant-number">':''}<button class="compact-number" data-compact-study="${v.v}" title="Study ${esc(refText(v.v))}">${v.v}</button>${marker}${marker?'</span>':''}<span class="compact-text">${esc(v.dgt)}</span></span>`}
 if(open)html+='</p>';$('compactReading').innerHTML=html;document.querySelectorAll('[data-compact-study]').forEach(b=>b.onclick=()=>{state.verse=+b.dataset.compactStudy;setMode('study');show(state.chapter,state.verse)});
}
function renderChapter(){
 queueMicrotask(()=>window.refreshDgtGrammar?.());
 closeTextualVariantNote();
 if(!state.data)return;$('chapterHeading').textContent=`${state.book} ${state.chapter}`;updateChapterNav();refreshTimeline(true);
 $('chapterReading').innerHTML=state.data.verses.map(v=>`<article class="chapter-verse" id="v${v.v}"><button class="verse-number" title="Study ${esc(refText(v.v))}" data-study="${v.v}">${v.v}</button>${variantMarker(v.v)}${layers.greek?`<div class="cv-greek">${alignedHtml('greek',v,v.greek)}</div>`:''}${layers.translit?`<div class="cv-translit">${alignedHtml('translit',v,transliterateGreek(v.greek))}</div>`:''}${layers.literal?`<div class="cv-literal">${alignedHtml('literal',v,v.literal)}</div>`:''}${layers.dgt?`<div class="cv-dgt">${alignedHtml('dgt',v,v.dgt)}</div>`:''}${layers.notes&&v.notes?.length?`<div class="cv-notes">${v.notes.map(n=>`<p>${esc(n)}</p>`).join('')}</div>`:''}</article>`).join('');
 document.querySelectorAll('[data-study]').forEach(b=>b.onclick=()=>{state.verse=+b.dataset.study;setMode('study');show(state.chapter,state.verse)});
 document.querySelectorAll('.chapter-verse').forEach(article=>{
  const activate=e=>{
   const el=e.target.closest?.('.align-token');
   if(!el||!article.contains(el))return;
   highlightWithin(article,(el.dataset.ids||'').split(',').filter(Boolean),el.classList.contains('phrase-token'));
  };
  article.onmouseover=activate;
  article.onclick=e=>{
   if(e.target.closest?.('[data-study], .variant-marker'))return;
   const el=e.target.closest?.('.align-token');
   if(el)activate(e);else article.querySelectorAll('.align-token.active').forEach(x=>x.classList.remove('active'));
  };
  article.onfocusin=activate;
  article.onmouseleave=()=>article.querySelectorAll('.align-token.active').forEach(x=>x.classList.remove('active'));
 });
 if(state.mode==='chapter')refreshRangeManuscript();
}

function renderRange(){
 closeTextualVariantNote();
 $('rangeHeading').textContent=rangeLookup;
 $('rangeCount').textContent=rangeRows.length+' verse'+(rangeRows.length===1?'':'s');
 $('rangeReading').innerHTML=rangeRows.map(({ref,v})=>`<article class="chapter-verse range-verse" id="range-${ref.key}" data-range-key="${ref.key}"><div class="range-reference"><button type="button" data-range-study="${ref.key}">${esc(ref.label)}</button>${textualVariantMarker(ref.slug,ref.chapter,ref.verse)}</div>${layers.greek?`<div class="cv-greek">${alignedHtml('greek',v,v.greek)}</div>`:''}${layers.translit?`<div class="cv-translit">${alignedHtml('translit',v,transliterateGreek(v.greek))}</div>`:''}${layers.literal?`<div class="cv-literal">${alignedHtml('literal',v,v.literal)}</div>`:''}${layers.dgt?`<div class="cv-dgt">${alignedHtml('dgt',v,v.dgt)}</div>`:''}${layers.notes&&v.notes?.length?`<div class="cv-notes">${v.notes.map(n=>`<p>${esc(n)}</p>`).join('')}</div>`:''}</article>`).join('');
 for(const article of $('rangeReading').querySelectorAll('.range-verse')){
  const activate=e=>{const el=e.target.closest?.('.align-token');if(el&&article.contains(el))highlightWithin(article,(el.dataset.ids||'').split(',').filter(Boolean),el.classList.contains('phrase-token'))};
  article.onmouseover=activate;article.onfocusin=activate;article.onclick=e=>{if(e.target.closest('[data-range-study],.variant-marker'))return;activate(e)};article.onmouseleave=()=>article.querySelectorAll('.align-token.active').forEach(el=>el.classList.remove('active'));
 }
 queueMicrotask(()=>window.refreshDgtGrammar?.());
 void refreshRangeManuscript();
}
async function openRange(lookup, push=true){
 const generation=++rangeGeneration;
 const refs=expandScriptureSelection(scriptureSelection(lookup,books,state.slug),await loadScriptureIndex(),books);
 if(!refs.length)throw Error('No verses selected.');
 if(refs.length>500)throw Error('Select at most 500 verses for the aligned range view. Use Chapter or Compact mode for longer reading.');
 const resources=new Map(), chapters=new Map();
 for(const slug of new Set(refs.map(r=>r.slug)))resources.set(slug,await fetchBookResources(slug));
 await Promise.all([...new Set(refs.map(r=>r.slug+'/'+r.chapter))].map(async key=>{const [slug,ch]=key.split('/');chapters.set(key,await loadChapter(+ch,slug,resources.get(slug).notes.notes||{}))}));
 if(generation!==rangeGeneration)return;
 const rows=refs.map(ref=>({ref,v:chapters.get(ref.slug+'/'+ref.chapter).verses.find(v=>v.v===ref.verse)}));
 if(rows.some(row=>!row.v))throw Error('A requested verse is unavailable.');
 const first=refs[0];applyBookResources(resources.get(first.slug));Object.assign(state,{chapter:first.chapter,verse:first.verse,data:chapters.get(first.slug+'/'+first.chapter)});
 rangeRows=rows;rangeLookup=lookup.trim();$('ref').value=rangeLookup;$('chapter').value=String(first.chapter);$('status').textContent='';renderGrid();setMode('range');audioPlayer?.syncPassage();
 const hash='#range='+encodeURIComponent(rangeLookup);rememberLocation(hash);
 if(push&&location.hash!==hash)history.pushState(null,'',hash);
 $('rangeView').scrollIntoView({block:'start'});
}
$('rangeReading').addEventListener('click',async e=>{const key=e.target.closest('[data-range-study]')?.dataset.rangeStudy;if(!key)return;const [slug,ch,v]=key.split('/');setMode('study');await selectBook(slug,+ch,+v)});
$('rangeCopy').onclick=async()=>{await navigator.clipboard.writeText(location.href);$('rangeCopy').textContent='Copied';setTimeout(()=>$('rangeCopy').textContent='Copy link',1200)};

let chronologyRender = 0;
let visibleEvent;
let visibleChronologyPassage='';
const chronologyParagraphCache=new Map();
function chronologyParagraphs(slug){
 if(!chronologyParagraphCache.has(slug))chronologyParagraphCache.set(slug,fetch(`data/${slug}/paragraphs.json`).then(r=>{if(!r.ok)throw Error('Paragraph data unavailable');return r.json()}).then(d=>d.chapters||{}).catch(()=>{chronologyParagraphCache.delete(slug);return {}}));
 return chronologyParagraphCache.get(slug);
}
function chronologyGroupLabel(group){const first=group[0],last=group.at(-1);return first.label+(first.key===last.key?'':first.chapter===last.chapter?'–'+last.verse:'–'+last.chapter+':'+last.verse);}
let chronologyEventIndex;
const chronologyPositionKey = 'dgt-chronology-position';
const verseKey = () => `${state.slug}/${state.chapter}/${state.verse}`;

async function enterChronological(restore) {
 const saved = restore && localStorage.getItem(chronologyPositionKey);
 if (saved && saved !== verseKey()) {
  const [slug, chapter, verse] = saved.split('/');
  if (books.some(book => book.slug === slug)) {
   await selectBook(slug, +chapter, +verse);
   return;
  }
 }
 await renderChronological();
 audioPlayer?.syncPassage();
 audioPlayer?.mark();
 readingDashboard?.mark();
}

async function renderChronological(following = false) {
 const generation = ++chronologyRender;
 const key = verseKey();
 const active = () => state.mode === 'chronological' && generation === chronologyRender;
 try {
  const {events, eventByVerse} = await loadChronology(books);
  const index = eventByVerse.get(key);
  const event = events[index];
  if (!active() || !event) return;
  if (visibleEvent !== event.id) {
   const chapters = new Map();
   for (const {slug, chapter} of event.verses) {
    const id = `${slug}/${chapter}`;
    if (!chapters.has(id)) chapters.set(id, loadChapter(chapter, slug, {}));
   }
   const rows = new Map(), paragraphMaps=new Map();
   await Promise.all([...new Set(event.verses.map(v=>v.slug))].map(async slug=>paragraphMaps.set(slug,await chronologyParagraphs(slug))));
   await Promise.all([...chapters].map(async ([id, request]) => {
    for (const verse of (await request).verses) rows.set(`${id}/${verse.v}`, verse.dgt);
   }));
   if (!active()) return;
   $('chronologyReading').innerHTML = event.groups.map(group => {
    const first=group[0],label=chronologyGroupLabel(group);
    const paragraphs=[];let previous=null;
    for(const verse of group){
     const starts=paragraphMaps.get(verse.slug)?.[String(verse.chapter)]||[];
     if(!previous||previous.slug!==verse.slug||previous.chapter!==verse.chapter||starts.some(n=>Number(n)===verse.verse))paragraphs.push([]);
     const marker=textualVariantMarker(verse.slug,verse.chapter,verse.verse);
     paragraphs.at(-1).push(`<span class="chronology-verse" id="chronology-${verse.key}">${marker?'<span class="variant-number">':''}<button type="button" class="compact-number" data-chronology-study="${verse.key}" title="Study ${esc(verse.label)}" aria-label="Study ${esc(verse.label)}">${verse.verse}</button>${marker}${marker?'</span>':''}<span class="compact-text">${esc(rows.get(verse.key))}</span></span>`);
     previous=verse;
    }
    return `<section class="chronology-clump"><h3 class="chronology-reference"><button type="button" data-chronology-study="${first.key}" title="Study ${esc(first.label)}">${esc(label)}</button></h3>${paragraphs.map(p=>`<p class="compact-paragraph">${p.join(' ')}</p>`).join('')}</section>`;
   }).join('');
   visibleChronologyPassage=event.groups.map(chronologyGroupLabel).join(', ');
   renderChronologyEras(events,index);
   visibleEvent = event.id;
   $('chronologyHeading').textContent = event.title;
   $('chronologyDate').textContent = event.date || '';
   $('chronologyPosition').textContent = `${index+1} / ${events.length}`;
   for (const suffix of ['', 'Bottom']) {
    $('chronologyPrev'+suffix).disabled = index === 0;
    $('chronologyNext'+suffix).disabled = index === events.length-1;
   }
  }
  chronologyEventIndex = index;
  localStorage.setItem(chronologyPositionKey, key);
  if (!following) requestAnimationFrame(() => {
   if (active()) scrollToVerse('chronology-'+key,'#chronologicalView .compact-toolbar','auto');
  });
 } catch (error) {
  if (active()) $('status').textContent = error.message;
 }
}

const chronologyEras = [
 ['prologues','Gospel prologues'],
 ['birth-announcements','Birth and childhood'],
 ['baptist','Jesus’ ministry'],
 ['bethany','Final week and resurrection'],
 ['jerusalem','The church in Acts'],
 ['philippians','Letters and Revelation'],
];

function renderChronologyEras(events, current) {
 const starts = chronologyEras.map(([id]) => events.findIndex(event => event.id === id));
 $('chronologyEras').innerHTML = chronologyEras.map(([id,label],i) => {
  const active = current >= starts[i] && current < (starts[i+1] ?? events.length);
  return `<li><button type="button" data-era="${id}"${active?' aria-current="location"':''}>${esc(label)}</button></li>`;
 }).join('');
}

$('chronologyEras').onclick = async event => {
 const era = event.target.closest('[data-era]')?.dataset.era;
 if (!era) return;
 const {events} = await loadChronology(books);
 const target = events.find(passage=>passage.id===era)?.verses[0];
 if (!target) return;
 await selectBook(target.slug,target.chapter,target.verse);
 if (state.mode==='chronological') $('chronologyHeading').focus({preventScroll:true});
};

async function moveChronological(delta) {
 const {events} = await loadChronology(books);
 const target = events[chronologyEventIndex+delta]?.verses[0];
 if (target) await selectBook(target.slug,target.chapter,target.verse);
}
for (const suffix of ['', 'Bottom']) {
 $('chronologyPrev'+suffix).onclick = () => moveChronological(-1);
 $('chronologyNext'+suffix).onclick = () => moveChronological(1);
}
$('chronologyReading').onclick = async event => {
 const key = event.target.closest('[data-chronology-study]')?.dataset.chronologyStudy;
 if (!key) return;
 const [slug, chapter, verse] = key.split('/');
 localStorage.setItem(chronologyPositionKey,key);
 setMode('study');
 await selectBook(slug,+chapter,+verse);
};

async function show(ch,v,push=true,scroll=true,{valid=()=>true,keepLookup=false,following=false,chapterData=null}={}){
 try{
  const sameChapter=state.data&&ch===state.chapter;
  const data=chapterData||(sameChapter?state.data:await loadChapter(ch));
  if(!valid())return;
  if(!data.verses.some(x=>x.v===v))throw new Error(`${state.book} ${ch}:${v} is not loaded.`);
  Object.assign(state,{data,chapter:ch,verse:v});
  $('status').textContent='';
  $('ref').value=refText();rememberLocation();
  $('chapter').value=String(ch);$('chapterTitle').textContent=`${state.book} ${ch}`;
  renderGrid();
  if(state.mode==='study')renderStudy();
  else if(state.mode==='chronological')await renderChronological(following);
  else if(!following||!sameChapter){
   if(state.mode==='chapter')renderChapter();else renderCompact();
  }
  audioPlayer?.mark();
  readingDashboard?.mark();
  audioPlayer?.syncPassage(following);
  if(push&&location.hash!==hashRef())history.pushState(null,'',hashRef());
  else if(following)history.replaceState(null,'',hashRef());
  if(scroll){
   if(state.mode==='study')$('verseCard').scrollIntoView({behavior:'smooth',block:'start'});
   else if(state.mode==='chapter')requestAnimationFrame(()=>scrollToVerse('v'+state.verse,'.chapter-toolbar'));
   else if(state.mode==='compact')requestAnimationFrame(()=>scrollToVerse('compact-v'+state.verse,'.compact-toolbar'));
  }
 }catch(e){if(valid())$('status').textContent=e.message}
}
async function followRecording(verse,valid){
 try{
  if(state.mode==='range'&&rangeRows.some(row=>row.ref.key===verse.key)){if(valid())audioPlayer?.mark();return}
  if(state.mode==='range')setMode('study');
  const options={valid,following:true};
  if(verse.slug!==state.slug){
   const resources=await fetchBookResources(verse.slug);
   if(!valid())return;
   options.chapterData=await loadChapter(verse.chapter,verse.slug,resources.notes.notes||{});
   if(!valid())return;
   applyBookResources(resources);
  }
  if(valid())await show(verse.chapter,verse.verse,false,false,options);
 }catch(e){if(valid())$('status').textContent=e.message}
}
function markRecording(verse,scroll){
 if(state.mode!=='range'&&(verse.slug!==state.slug||verse.chapter!==state.chapter))return;
 const id=state.mode==='range'?'range-'+verse.key:state.mode==='study'?(verse.verse===state.verse?'verseCard':null)
  :state.mode==='chapter'?'v'+verse.verse:state.mode==='chronological'?'chronology-'+verse.key:'compact-v'+verse.verse;
 const node=id&&$(id);
 if(!node)return;
 node.classList.add('audio-current');
 node.setAttribute('aria-current','true');
 if(!scroll)return;
 requestAnimationFrame(()=>{
  if(!node.classList.contains('audio-current'))return;
  const toolbar=state.mode==='range'?'#rangeView .chapter-toolbar':state.mode==='chapter'?'.chapter-toolbar':state.mode==='chronological'?'#chronologicalView .compact-toolbar':state.mode==='compact'?'.compact-toolbar':null;
  const top=toolbar?(document.querySelector(toolbar)?.offsetHeight||0)+12:12;
  const bounds=node.getBoundingClientRect();
  const bottom=window.innerHeight-$('audioDock').offsetHeight-12;
  if(bounds.top<top||bounds.bottom>bottom){
   const behavior=matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
   window.scrollTo({top:window.scrollY+bounds.top-top,behavior});
  }
 });
}
async function selectBook(slug,ch=1,v=1,push=true){if(state.mode==='range')setMode('study');await loadBookResources(slug);const targetCh=availableChapters.includes(ch)?ch:availableChapters[0],d=await loadChapter(targetCh);await show(targetCh,d.verses.some(x=>x.v===v)?v:d.verses[0].v,push,false,{chapterData:d})}
async function moveVerse(delta){
 let ch=state.chapter;const ci=availableChapters.indexOf(ch),verses=state.data?.verses||[],vi=verses.findIndex(x=>x.v===state.verse);if(vi<0)return;const ni=vi+delta;
 if(ni>=0&&ni<verses.length){await show(ch,verses[ni].v);return}if(ni<0&&ci>0){ch=availableChapters[ci-1];const d=await loadChapter(ch);await show(ch,d.verses.at(-1).v);return}if(ni>=verses.length&&ci>=0&&ci<availableChapters.length-1){ch=availableChapters[ci+1];const d=await loadChapter(ch);await show(ch,d.verses[0].v)}
}
$('refForm').addEventListener('submit',async e=>{
 e.preventDefault();
 try{
  const lookup=$('ref').value;
  const references=scriptureSelection(lookup,books,state.slug);
  const {slug,start,finish}=references[0];
  const single=references.length===1&&start&&start===finish&&start.verse!==null;
  if(!single){
   await openRange(lookup);
  }else{
   setMode('study');
   if(slug!==state.slug)await selectBook(slug,start.chapter,start.verse);
   else await show(start.chapter,start.verse);
  }
 }catch(error){$('status').textContent=error.message}
});
$('verse').addEventListener('change',async e=>{const v=Number(e.target.value);if(state.mode==='range'||state.mode==='chronological')setMode('study');if(state.mode==='chapter')goToChapterVerse(v);else await show(state.chapter,v,true,true)});
$('book').addEventListener('change',async e=>selectBook(e.target.value));$('chapter').addEventListener('change',async e=>{if(state.mode==='range')setMode('study');const ch=+e.target.value,d=await loadChapter(ch);show(ch,d.verses[0].v,true,false)});
$('copyLink').onclick=async()=>{await navigator.clipboard.writeText(location.href);$('copyLink').textContent='Copied';setTimeout(()=>$('copyLink').textContent='Copy link',1200)};
const verseCard=$('verseCard');
verseCard.addEventListener('mouseleave',clearAlignment);
verseCard.addEventListener('click',e=>{if(!e.target.closest('.align-token'))clearAlignment()});
$('prevVerse').onclick=()=>moveVerse(-1);$('nextVerse').onclick=()=>moveVerse(1);
for(const id of ['prevChapterTop','prevChapterBottom','prevCompactChapterTop','prevCompactChapterBottom']){const el=$(id);if(el)el.onclick=()=>moveChapter(-1)}for(const id of ['nextChapterTop','nextChapterBottom','nextCompactChapterTop','nextCompactChapterBottom']){const el=$(id);if(el)el.onclick=()=>moveChapter(1)}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));$('themeSelect').addEventListener('change',e=>setTheme(e.target.value));applyTheme();document.addEventListener('keydown',e=>{if(state.mode!=='study'||document.querySelector('dialog[open]')||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName))return;if(e.key==='ArrowLeft')moveVerse(-1);if(e.key==='ArrowRight')moveVerse(1)});
let touchX=null;$('studyView').addEventListener('touchstart',e=>touchX=e.changedTouches[0].clientX,{passive:true});$('studyView').addEventListener('touchend',e=>{if(touchX==null)return;const dx=e.changedTouches[0].clientX-touchX;touchX=null;if(Math.abs(dx)>70)moveVerse(dx>0?-1:1)},{passive:true});
window.addEventListener('hashchange',async()=>{if(location.hash.startsWith('#range=')){try{await openRange(decodeURIComponent(location.hash.slice(7)),false)}catch(e){$('status').textContent=e.message}return}if(state.mode==='range')setMode('study');const h=parseHash();if(!h)return;if(h.slug!==state.slug)await selectBook(h.slug,h.chapter,h.verse,false);else show(h.chapter,h.verse,false,false)});
(async()=>{$('appVersion').textContent=APP_VERSION;if('serviceWorker'in navigator&&!(()=>{try{return parent!==window&&parent.location.origin===location.origin&&parent.directBibleUnifiedOffline}catch{return false}})())navigator.serviceWorker.register('sw.js');await loadCatalog();const registry=createNarratorRegistry();await registry.restore().catch(()=>{});const audioSource=recordedAudioSource(AUDIO_BASE,registry);audioPlayer=createRecordedAudio({books,registry,source:audioSource,reader:{follow:followRecording,mark:markRecording},reference:()=>({slug:state.slug,text:state.mode==='range'?rangeLookup:state.mode==='chronological'?(visibleChronologyPassage||refText()):state.mode==='study'?refText():`${state.book} ${state.chapter}`})});readingDashboard=createReadingDashboard({books,registry,mode:()=>state.mode,
 currentVerse:()=>state.data&&({key:verseKey(),slug:state.slug,chapter:state.chapter}),
 openVerse:async (verse,mode)=>{
  setMode(mode,false);
  await selectBook(verse.slug,verse.chapter,verse.verse);
  if(mode==='study' && verse.key===verseKey()) $('verseCard').scrollIntoView({block:'start'});
 },
 playAssignment:(...args)=>audioPlayer.playAssignment(...args),
 stopAssignment:()=>audioPlayer.stopAssignment()});
 renderLayerControls();const initialHash=location.hash||savedLocation();const h=parseHash(initialHash);await loadBookResources(h?.slug||'john');setMode(state.mode);await show(h?.chapter||availableChapters[0],h?.verse||1,false,false);if(initialHash.startsWith('#range=')){try{await openRange(decodeURIComponent(initialHash.slice(7)),false)}catch(e){$('status').textContent=e.message}}if(!location.hash)history.replaceState(null,'',state.mode==='range'?'#range='+encodeURIComponent(rangeLookup):hashRef());await readingDashboard.ready;
 createOfflineAudioManager({source:audioSource,books,reference:()=>state,assignmentKeys:readingDashboard.assignmentKeys});
 createPersonalAudioManager(registry,books);
 $('openTodayReading').disabled=false})();
