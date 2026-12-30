/* Contextual, passive witness discovery in the unified readers.
 * Index contains admitted surviving evidence only, never guessed verse matches.
 * A marker click does not change reading preferences: only explicit Compare.
 */
const SCROLL='1QIsa-a';
const OT=Object.freeze(Object.fromEntries([
 ['Gen','Genesis'],['Exod','Exodus'],['Lev','Leviticus'],['Num','Numbers'],['Deut','Deuteronomy'],['Josh','Joshua'],['Judg','Judges'],['Ruth','Ruth'],['1Sam','1 Samuel'],['2Sam','2 Samuel'],['1Kgs','1 Kings'],['2Kgs','2 Kings'],['1Chr','1 Chronicles'],['2Chr','2 Chronicles'],['Ezra','Ezra'],['Neh','Nehemiah'],['Esth','Esther'],['Job','Job'],['Ps','Psalms'],['Prov','Proverbs'],['Eccl','Ecclesiastes'],['Song','Song of Songs'],['Isa','Isaiah'],['Jer','Jeremiah'],['Lam','Lamentations'],['Ezek','Ezekiel'],['Dan','Daniel'],['Hos','Hosea'],['Joel','Joel'],['Amos','Amos'],['Obad','Obadiah'],['Jonah','Jonah'],['Mic','Micah'],['Nah','Nahum'],['Hab','Habakkuk'],['Zeph','Zephaniah'],['Hag','Haggai'],['Zech','Zechariah'],['Mal','Malachi']
]));
const NT=Object.freeze(Object.fromEntries([
 'Matthew','Mark','Luke','John','Acts','Romans','1 Corinthians','2 Corinthians','Galatians','Ephesians','Philippians','Colossians','1 Thessalonians','2 Thessalonians','1 Timothy','2 Timothy','Titus','Philemon','Hebrews','James','1 Peter','2 Peter','1 John','2 John','3 John','Jude','Revelation'
].map(name=>[name.toLowerCase().replace(/\s/g,''),name])));
const ntrx=/^nt\/([a-z0-9]+)\/([1-9]\d*)\/([1-9]\d*)$/;
const otrx=/^(mt\/wlc|lxx\/swete(?:-old-greek)?)\/([^/]+)\/([1-9]\d*)\/(\d+[a-z]?)(?:\/(p[1-9]\d*))?$/;
const msrx=/^[A-Za-z0-9][A-Za-z0-9/ ._-]{0,49}$/;
export function canonicalNtId(ref) {
 if(typeof ref!=='string')return null;
 let m=ref.match(ntrx);
 if(m&&NT[m[1]])return ref;
 // Existing grouped cards carry the app's canonical human label.
 m=ref.match(/^(?:nt:)?(.+?) (\d+):([1-9]\d*)$/);
 if(!m)return null;
 const slug=m[1].toLowerCase().replace(/\s/g,'');
 return NT[slug]&&+m[2]>0?'nt/'+slug+'/'+Number(m[2])+'/'+m[3]:null;
}
function validOt(id) {
 const m=typeof id==='string'&&id.match(otrx);
 return !!(m&&OT[m[2]]&&!(m[1]==='mt/wlc'&&(m[5]||!/^\d+$/.test(m[4])))&&!(m[1].startsWith('lxx/')&&(m[2]==='Dan')!==(m[1]==='lxx/swete-old-greek')));
}
export function validIndex(value,testament) {
 if(value?.schema!==1||!value.witnesses||Array.isArray(value.witnesses)||!value.pins||typeof value.sourceCommit!=='string')throw Error('Invalid ancient witness availability');
 const map=value.witnesses;
 for(const [id,names] of Object.entries(map)) {
  if(!(testament==='nt'?canonicalNtId(id)===id:validOt(id))||!Array.isArray(names)||!names.length||
     names.some(n=>typeof n!=='string'||!(testament==='nt'?/^P[1-9]\d*$/i.test(n):msrx.test(n)))||new Set(names).size!==names.length)
     throw Error('Invalid ancient witness availability reference');
 }
 return value;
}
const promiseCache=new Map();
export function loadAvailability(kind,fetcher=globalThis.fetch){
 if(!promiseCache.has(kind)){
  const p=fetcher(new URL(kind+'-availability.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Witness availability index unavailable');return r.json()}).then(v=>validIndex(v,kind)).catch(e=>{promiseCache.delete(kind);throw e});
  promiseCache.set(kind,p);
 }
 return promiseCache.get(kind);
}
export function nativeLabel(id) {
 let m=id.match(ntrx);
 if(m)return (NT[m[1]]||m[1])+' '+m[2]+':'+m[3];
 m=id.match(otrx);
 return m?(OT[m[2]]||m[2])+' '+m[3]+':'+m[4]+(m[5]?' (paragraph '+m[5].slice(1)+')':'')+' · '+(m[1]==='mt/wlc'?'MT':m[1]==='lxx/swete-old-greek'?'Old Greek':'LXX'):id;
}
const el=(doc,tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e};
const visible=e=>!!(e?.isConnected&&!e.closest('[hidden]')&&e.getClientRects().length);
function findCompactOtId(button,index) {
 // The native OT compact reader sets title to the precise native_reference.
 // Complex/split labels are resolved from pinned navigation aliases instead
 // of truncating to a numeric verse. Explicit exact DOM IDs take precedence.
 const section=button.closest('#compact-prose > section');if(!section)return null;
 const heading=section.querySelector('h3')?.textContent;
 const edition=heading==='Hebrew MT'?'mt':heading==='Greek LXX'?'lxx':null;if(!edition)return null;
 for(let n=button.nextElementSibling;n;n=n.nextElementSibling){
  if(n.matches('button.compact-inline-number'))break;
  if(n.hasAttribute('data-db-compact-verse-id'))return n.dataset.dbCompactVerseId;
  // Never walk past unrelated elements to a later verse.
  if(!n.matches('.db-verse-connection,.db-ancient-marker'))break;
 }
 const title=button.title;
 const alias=index?.compactAliases?.[edition+':'+title];
 if(alias)return alias;
 const m=title.match(/^([A-Za-z0-9-]+) (\d+):(\d+[a-z]?)$/);
 if(!m||!OT[m[1]])return null;
 const prefix=edition==='mt'?'mt/wlc':m[1]==='Dan'?'lxx/swete-old-greek':'lxx/swete';
 const id=prefix+'/'+m[1]+'/'+m[2]+'/'+m[3];
 return validOt(id)?id:null;
}
function ntCandidates(doc) {
 const out=[],book=doc.getElementById('book')?.value,ch=doc.getElementById('chapter')?.value;
 const title=doc.querySelector('#verseCard #reference');
 if(visible(title)){
  // First text node is the native reference; existing variant marker buttons
  // may contribute supplementary text to textContent.
  const native=canonicalNtId(title.firstChild?.textContent?.trim());
  if(native)out.push({anchor:title,inside:true,ids:[native]});
 }
 for(const e of doc.querySelectorAll('#chapterReading [data-study],#compactReading [data-compact-study],#rangeReading [data-range-study],#chronologyReading .chronology-verse [data-chronology-study]')){
  if(!visible(e))continue;
  const key=e.dataset.rangeStudy||e.dataset.chronologyStudy||(book&&ch?(book+'/'+ch+'/'+(e.dataset.study||e.dataset.compactStudy)):null);
  const id=key&&canonicalNtId('nt/'+key);if(id)out.push({anchor:e,inside:false,ids:[id]});
 }
 return out;
}
function otCandidates(doc,index) {
 const out=[];
 for(const card of doc.querySelectorAll('#passages .study-card')){
  if(!visible(card))continue;
  const ids=[...new Set([...card.querySelectorAll('section[data-verse-id]')].filter(visible).map(x=>x.dataset.verseId).filter(validOt))];
  if(!ids.length)continue;
  const number=card.querySelector('.chapter-number'),header=card.querySelector('.verse-header');
  // Chapter number is positioned in left margin. Anchor beside it using a
  // separate marker wrapper, not a nested interactive button.
  const anchor=visible(number)?number:visible(header)?header:null;
  if(anchor)out.push({anchor,inside:anchor===header,ids,chapter:anchor===number});
 }
 for(const e of doc.querySelectorAll('#compact-prose:not([hidden]) .compact-inline-number')){
  if(!visible(e))continue;
  const id=findCompactOtId(e,index);if(id)out.push({anchor:e,inside:false,ids:[id]});
 }
 return out;
}
function groupedCandidates(doc) {
 const out=[];
 for(const card of doc.querySelectorAll('#db-christ-chart:not([hidden]) article[data-native-id]')){
  if(!visible(card))continue;
  const kind=card.dataset.nativeKind,raw=card.dataset.nativeId;
  const id=kind==='nt'?canonicalNtId(raw):validOt(raw)?raw:null;
  const heading=card.querySelector(':scope > h3');
  if(id&&heading)out.push({anchor:heading,inside:true,ids:[id]});
 }
 return out;
}
function icon(doc) {
 const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 20 20');svg.setAttribute('aria-hidden','true');
 const path=doc.createElementNS(svg.namespaceURI,'path');
 path.setAttribute('d','M5 2.5h9.2a2.3 2.3 0 0 1 2.3 2.3v9.5H7.8a3.1 3.1 0 0 0-3 2.9H3.5V5a2.5 2.5 0 0 1 2.5-2.5m-1 14.7a2 2 0 0 0 2 1.3h8.9M7.2 6h6.5M7.2 9.4h5.1');
 path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.45');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');
 svg.append(path);return svg;
}
const CSS=`
 button.db-ancient-marker{position:relative;display:inline-flex!important;align-items:center;justify-content:center;min-width:1.45rem!important;min-height:1.35rem!important;width:1.45rem!important;height:1.35rem!important;margin:0 .08rem!important;padding:0!important;background:transparent!important;border:0!important;color:var(--accent,#725c24)!important;vertical-align:baseline;line-height:1!important;cursor:pointer;font:normal 1rem system-ui!important;border-radius:4px!important}
 .db-ancient-marker svg{width:16px;height:16px;display:block;pointer-events:none}
 .db-ancient-marker:hover,.db-ancient-marker:focus-visible{background:color-mix(in srgb,currentColor 11%,transparent)!important;outline:2px solid currentColor;outline-offset:1px}
 .chapter-mode .study-card:has(.db-ancient-marker[data-ancient-placement="chapter"]){min-block-size:4.65rem}
 .chapter-mode .study-card .db-ancient-marker[data-ancient-placement="chapter"]{position:absolute;inset-inline-start:.2rem;top:3rem}
 .db-ancient-dialog{box-sizing:border-box;width:min(26rem,calc(100vw - 1.5rem));max-height:min(76vh,36rem);overflow:auto;padding:1rem;color:var(--ink,#232323);background:var(--paper,var(--card,#fff));border:1px solid var(--line,#8e8e8e);border-radius:.7rem;box-shadow:0 5px 24px #0004;font:400 .9rem/1.45 system-ui,sans-serif;text-align:left}
 .db-ancient-dialog::backdrop{background:rgba(0,0,0,.22)}
 .db-ancient-dialog h2{font:700 1.12rem/1.25 system-ui;margin:.1rem 0 .5rem}
 .db-ancient-dialog h3{font:600 .87rem/1.4 system-ui;margin:.85rem 0 .3rem}
 .db-ancient-dialog p{margin:.25rem 0;font:400 .85rem/1.4 system-ui;color:inherit}
 .db-ancient-dialog .db-ancient-row{border-top:1px solid var(--line,#ddd);padding:.5rem 0;display:grid;grid-template-columns:1fr auto;gap:.2rem .6rem;align-items:center}
 .db-ancient-dialog .db-ancient-row small{grid-column:1;font-size:.75rem;color:var(--muted,var(--ink,#444))}
 .db-ancient-dialog .db-ancient-row a{grid-column:1;color:var(--accent,#725c24);font-size:.78rem;overflow-wrap:anywhere;text-decoration:underline}
 .db-ancient-dialog button{border:1px solid var(--line,#888);background:var(--card,var(--paper,#fff));color:var(--ink,#232323);border-radius:.4rem;font:600 .8rem/1.3 system-ui;min-height:2rem;padding:.35rem .55rem;cursor:pointer}
 .db-ancient-dialog button:focus-visible,.db-ancient-dialog a:focus-visible{outline:2px solid var(--accent,#725c24);outline-offset:1px}
 .db-ancient-dialog .db-ancient-compare{grid-column:2;grid-row:1/3}
 .db-ancient-dialog #db-ancient-status:not(:empty){border:1px solid var(--line,#888);padding:.45rem;margin:.4rem 0}
 .db-ancient-dialog #db-ancient-close{margin-top:.45rem}
 @media(pointer:coarse){button.db-ancient-marker{min-width:1.7rem!important;width:1.7rem!important;min-height:1.45rem!important;height:1.45rem!important}.db-ancient-dialog button{min-height:2.65rem}}
 .db-ot-quote-leadin-row > .db-ancient-marker{float:inline-start}
 @media(prefers-reduced-motion:reduce){.db-ancient-dialog{scroll-behavior:auto}}
`;
function waitFor(doc,probe,ms=7000){
 return new Promise(resolve=>{
  let result=probe();if(result)return resolve(result);
  const win=doc.defaultView;let observer,timeout;
  const finish=result=>{observer?.disconnect();win.clearTimeout(timeout);resolve(result)};
  observer=new win.MutationObserver(()=>{const r=probe();if(r)finish(r)});
  observer.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','disabled','value','data-db-dss-ready']});
  timeout=win.setTimeout(()=>finish(null),ms);
 });
}
const fireChange=(doc,node)=>node.dispatchEvent(new doc.defaultView.Event('change',{bubbles:true}));
async function chooseOt(doc,witness,ref,mode,index,navigate) {
 const grouped=mode==='grouped';
 const routeFallback=()=>{
  if(!navigate)return false;
  const m=ref.match(otrx);if(!m||!OT[m[2]]||m[5]||!/^\d+$/.test(m[4]))return false;
  const mt=m[1]==='mt/wlc',slug=OT[m[2]].toLowerCase().replace(/\s+/g,'-');
  const q=new URLSearchParams({reading:mt?'mt':'lxx',tradition:mt?'mt':'lxx',...(mt?{}:{view:'range'}),dss:witness,dssonly:'off'});
  navigate('#ot/'+slug+'/'+m[3]+'/'+m[4]+'?'+q);
  return true;
 };
 if(witness===SCROLL){
  const toggle=grouped?doc.querySelector('#cc-scroll-controls input[type="checkbox"]'):doc.getElementById('db-reading-scroll');
  // Grouped Scroll checkbox is the first checkbox inside own fieldset.
  let option=toggle;
  if(grouped&&!option)option=doc.querySelector('#cc-scroll-controls input');
  if(option?.isConnected&&!option.disabled&&!(grouped?doc.getElementById('cc-scroll-controls')?.hidden:doc.getElementById('db-reading-witnesses')?.hidden)){if(!option.checked){option.checked=true;fireChange(doc,option)}return true}
  // Compact/other unavailable modes can enter exact native comparator only
  // after explicit selection, with a documented correspondence. No guessed
  // split or equal-number mapping.
  const targets=ref.startsWith('mt/wlc/Isa/')?[ref]:index?.scrollComparators?.[ref]||[];
  if(targets.length!==1)return false;
  const target=targets[0].match(/^mt\/wlc\/Isa\/(\d+)\/(\d+)$/);
  if(!target||!navigate)return false;
  const q=new URLSearchParams({reading:'mt',tradition:'mt',witnesses:'mt,scroll',scrolllayers:'original,transliteration,literal,direct',dss:'off'});
  navigate('#ot/isaiah/'+target[1]+'/'+target[2]+'?'+q);
  return true;
 }
 const enabled=grouped?()=>doc.querySelector('#db-grouped-dss > label:first-of-type input'):()=>doc.getElementById('db-dss-reading-dss');
 const input=await waitFor(doc,()=>enabled()?.isConnected?enabled():null,3000);
 if(!input||input.disabled||(!grouped&&doc.documentElement.dataset.dbDssSupported!=='true'))return routeFallback();
 if(!input.checked){input.checked=true;fireChange(doc,input)}
 const pickerId=grouped?'db-grouped-dss-witness':'db-dss-witness';
 const picker=await waitFor(doc,()=>{
  const p=doc.getElementById(pickerId);
  return p&&!p.disabled&&[...p.options].some(o=>o.value===witness&&!o.textContent.includes('(not indexed here)'))?p:null;
 });
 if(!picker)return routeFallback();
 picker.value=witness;fireChange(doc,picker);return true;
}
const mounts=new WeakMap();
export function mountAncientMarkers({doc=document,kind,navigate,load=loadAvailability}={}) {
 if(!doc?.body||!['ot','nt','grouped'].includes(kind))return;
 if(mounts.has(doc))return mounts.get(doc);
 const win=doc.defaultView,style=el(doc,'style',CSS);style.id='db-ancient-marker-css';doc.head.append(style);
 const dialog=el(doc,'dialog');dialog.className='db-ancient-dialog';dialog.id='db-ancient-witness-dialog';dialog.setAttribute('aria-labelledby','db-ancient-title');doc.body.append(dialog);
 let ot,nt,scheduled=false,disposed=false,activeMarker=null,selecting=false,dialogGeneration=0;
 const markers=new Map();
 function close(){
  ++dialogGeneration;selecting=false;
  if(dialog.open)dialog.close();
 }
 dialog.addEventListener('close',()=>{
  if(activeMarker){activeMarker.setAttribute('aria-expanded','false');if(visible(activeMarker))activeMarker.focus({preventScroll:true})}
  activeMarker=null;selecting=false;
 });
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
 function route(hash){close();if(navigate)navigate(hash);else if(kind==='grouped')win.location.hash=hash;else win.parent.location.hash=hash}
 const lookup=id=>((id.startsWith('nt/')?nt:ot)?.witnesses?.[id]||[]);
 function open(marker,ids) {
  if(!ids.some(id=>lookup(id).length))return;
  if(dialog.open)close();
  const generation=++dialogGeneration;activeMarker=marker;marker.setAttribute('aria-expanded','true');dialog.replaceChildren();
  const title=el(doc,'h2','Ancient witnesses');title.id='db-ancient-title';
  dialog.append(title,el(doc,'p','Surviving evidence is indexed here, not necessarily a complete verse. Select one witness to compare.'));
  const status=el(doc,'p');status.id='db-ancient-status';status.setAttribute('role','status');
  const uniqueIds=[...new Set(ids)].filter(id=>lookup(id).length);
  const grouped=new Map();
  for(const id of uniqueIds){
   const m=id.match(otrx);
   // Identical labels AND witness inventories may share a display group.
   // Distinct native IDs still remain in the marker dataset and are never
   // aliased during lookup or navigation.
   const key=m?m.slice(2).join('/')+'|'+lookup(id).join('|'):id;
   if(!grouped.has(key))grouped.set(key,[]);
   grouped.get(key).push(id);
  }
  for(const refs of grouped.values()){
   const id=refs.find(r=>r.startsWith('mt/'))||refs[0];
   dialog.append(el(doc,'h3',refs.length>1?nativeLabel(id).replace(/ · MT$/,' · MT/LXX comparators'):nativeLabel(id)));
   const names=lookup(id);
   for(const witness of names){
    const scroll=witness===SCROLL,ntWitness=id.startsWith('nt/');
    const row=el(doc,'div');row.className='db-ancient-row';
    const name=el(doc,'strong',scroll?'Great Isaiah Scroll (1QIsaᵃ)':witness);
    const label=el(doc,'small',scroll?'Text · separate manuscript photographs':'Text · photos not included');
    const compare=el(doc,'button','Compare');compare.type='button';compare.className='db-ancient-compare';
    compare.dataset.ancientWitness=witness;compare.dataset.ancientReference=id;
    compare.setAttribute('aria-label','Compare '+(scroll?'Great Isaiah Scroll':witness)+' with '+nativeLabel(id));
    compare.onclick=async()=>{
     if(selecting)return;
     selecting=true;compare.disabled=true;status.textContent='Opening witness…';
     let ok=false;
     try{
      if(ntWitness){
       const ev=new win.CustomEvent('db-ancient-witness-select',{cancelable:true,detail:{witness,reference:id,kind:'papyrus',mode:'parallel'}});
       ok=!doc.dispatchEvent(ev);
      }else ok=await chooseOt(doc,witness,id,kind,ot,route);
     }catch{}
     if(generation!==dialogGeneration||!dialog.open)return;
     selecting=false;compare.disabled=false;
     if(ok)close();else status.textContent='This witness is indexed, but could not be opened here. Check Offline availability or try the manuscript details.';
    };
    row.append(name,label,compare);
    let about;
    if(scroll)about='#charts/manuscripts/great-isaiah';
    else if(ntWitness)about='#charts/manuscripts/'+witness.toLowerCase();
    else {
     const m=id.match(otrx);
     const q=new URLSearchParams({book:m[2],witness,...(id.startsWith('mt/')?{ref:id}:{})});about='#resources/dss?'+q;
    }
    const link=el(doc,'a','Manuscript details');link.href=about;link.onclick=e=>{e.preventDefault();route(about)};row.append(link);dialog.append(row);
   }
  }
  dialog.append(status);
  const done=el(doc,'button','Close');done.type='button';done.id='db-ancient-close';done.onclick=close;dialog.append(done);
  dialog.showModal();done.focus({preventScroll:true});
 }
 function refresh(){
  scheduled=false;if(disposed)return;
  const items=kind==='nt'?ntCandidates(doc):kind==='ot'?otCandidates(doc,ot):groupedCandidates(doc);
  const keep=new Set();
  for(const item of items){
   const ids=item.ids.filter(id=>lookup(id).length);
   if(!ids.length)continue;
   const anchor=item.anchor;
   const signature=ids.join('|')+';'+ids.map(id=>lookup(id).join(',')).join(';');
   let record=markers.get(anchor);
   if(!record||!record.button.isConnected||record.signature!==signature){
    if(record?.button===activeMarker)close();
    record?.button.remove();
    const button=el(doc,'button');button.type='button';button.className='db-ancient-marker';button.append(icon(doc));
    button.dataset.ancientReference=ids.join(' ');
    button.dataset.ancientPlacement=item.chapter?'chapter':item.inside?'heading':'inline';
    const count=new Set(ids.flatMap(lookup)).size;
    const label=count+' ancient witness'+(count===1?'':'es')+' for '+ids.map(nativeLabel).join('; ');
    button.title=label;button.setAttribute('aria-label',label);button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls',dialog.id);
    button.onclick=e=>{e.preventDefault();e.stopPropagation();open(button,ids)};
    if(item.inside)anchor.append(button);
    else {
     // Existing connection marker must remain immediately after its verse
     // number; otherwise its legacy refresh would insert duplicates.
     const after=anchor.nextElementSibling?.matches('button.db-verse-connection')?anchor.nextElementSibling:anchor;
     after.after(button);
    }
    record={button,signature};markers.set(anchor,record);
   }
   keep.add(anchor);
  }
  for(const [anchor,record] of markers)if(!keep.has(anchor)){if(record.button===activeMarker)close();record.button.remove();markers.delete(anchor)}
  doc.documentElement.dataset.dbAncientMarkerReady=String((kind==='ot'&&!!ot)||(kind==='nt'&&!!nt)||(kind==='grouped'&&(!!ot||!!nt)));
 }
 function queue(){if(!scheduled&&!disposed){scheduled=true;win.requestAnimationFrame(refresh)}}
 const observer=new win.MutationObserver(queue);observer.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','data-verse-id','data-db-compact-verse-id','data-native-id','class']});
 for(const name of ['directbible-route-settled','db-compact-text-painted','change'])doc.addEventListener(name,queue,true);
 async function indexes(){
  if(kind!=='nt'&&!ot){try{ot=await load('ot');queue()}catch{}}
  if(kind!=='ot'&&!nt){try{nt=await load('nt');queue()}catch{}}
 }
 win.addEventListener('online',indexes);
 void indexes();queue();
 const dispose=()=>{disposed=true;observer.disconnect();win.removeEventListener('online',indexes);for(const name of ['directbible-route-settled','db-compact-text-painted','change'])doc.removeEventListener(name,queue,true);for(const x of markers.values())x.button.remove();markers.clear();dialog.remove();style.remove();mounts.delete(doc)};
 mounts.set(doc,dispose);return dispose;
}
