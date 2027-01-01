// The browser derives all passage and witness options from the verified index.
// It never infers a canonical reference for an unlabelled physical fragment.
import {createDssReader,renderGroup,witnessOptionLabel,witnessTypeCounts,renderWitnessDetails} from './reader.mjs';
const corpus=createDssReader();
let serial=0;
import {nativeBooks,nativeName,rootHref,parseNativeId} from './book-catalog.mjs';
// A physical manuscript has no dedicated appearance picker. Adopt the saved
// OT reader preferences without writing or changing them. The grouped view
// has its own --cc-* appearance controls; only the physical host is styled.
function physicalAppearance(host){
 let storage,prefs={},projection={},sharedEnglish;
 try{storage=host.ownerDocument.defaultView?.localStorage;prefs=JSON.parse(storage?.getItem('dgt-ot-fonts')||'{}');projection=JSON.parse(storage?.getItem('directbible.reading.projection.ot')||'{}');sharedEnglish=storage?.getItem('directbible.shared.english')}catch{}
 const fonts={noto:'"Noto Serif",Georgia,serif',georgia:'Georgia,serif',sans:'"Noto Sans",system-ui,sans-serif',mono:'"DejaVu Sans Mono",monospace',sblh:'"SBL Hebrew","Noto Serif Hebrew",serif',literata:'"DirectBible Literata",Georgia,serif',ebgaramond:'"DirectBible EB Garamond",Georgia,serif','atkinson-bundled':'"DirectBible Atkinson Hyperlegible",system-ui,sans-serif'};
 let large=false;
 for(const lang of ['hebrew','english']){
  const key=(lang==='english'&&sharedEnglish)||prefs?.[lang+'Font'];
  const family=Object.hasOwn(fonts,key)?fonts[key]:null;
  if(family)host.style.setProperty('--'+lang+'-font',family+(lang==='hebrew'?', "Noto Serif Hebrew", serif':''));else host.style.removeProperty('--'+lang+'-font');
  const projected=Number(projection?.[lang]),stored=Number(prefs?.[lang+'Size']);
  const size=projected>175&&projected<=400?projected:Number.isFinite(stored)?Math.min(175,Math.max(75,stored)):100;
  host.style.setProperty('--'+lang+'-scale',String(size/100));large||=size>175;
 }
 host.dataset.dssLarge=String(large);
}
function style(host){
 if(host.ownerDocument.getElementById('db-dss-browser-style'))return;
 const n=host.ownerDocument.createElement('style');n.id='db-dss-browser-style';n.textContent=`
 #db-dss-browser .db-dss-toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:.5rem;margin:.8rem 0}
 #db-dss-browser label{display:flex;align-items:center;gap:.3rem;max-width:100%}#db-dss-browser select{max-width:100%;min-width:0}
 #db-dss-browser .db-dss-group{border:1px solid var(--line);padding:.75rem;border-radius:.6rem;overflow-wrap:anywhere}
 #db-dss-browser .db-dss-passage-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(7rem,1fr));gap:.3rem}
 #db-dss-browser h2[tabindex="-1"]{scroll-margin-top:5rem}
 #db-dss-browser a{color:var(--accent)}#db-dss-browser .db-dss-meta{font-size:.85em}
 `;host.ownerDocument.head.append(n);
}
export async function mountPhysicalDss(host,{query=new URLSearchParams(),onRoute=()=>{}}={}){
 const tick=++serial,doc=host.ownerDocument,m=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 style(host);physicalAppearance(host);host.replaceChildren(m('h1','Dead Sea Scrolls: surviving passages'),m('p','Loading witness inventory…'));
 const [i,catalog]=await Promise.all([corpus.index(),corpus.catalog()]);if(tick!==serial||host.hidden)return;
 host.replaceChildren();host.append(m('h1','Dead Sea Scrolls: surviving passages'),m('p','Only identifiable surviving letters count toward passage coverage; these are not counts of complete verses. Select an individual witness to explore its physical order. No photos are bundled.'));
 const bar=m('div');bar.className='db-dss-toolbar';host.append(bar);
 const book=m('select');book.id='db-dss-browser-book';
 const codes=Object.keys(nativeBooks).filter(k=>Object.hasOwn(catalog.books,k));
 for(const k of codes){const o=m('option',catalog.books[k].name);o.value=k;book.append(o)}
 if(!codes.length){host.append(m('p','No reviewed DSS book catalog is available.'));return}
 book.value=codes.includes(query.get('book'))?query.get('book'):codes[0];
 const bookLabel=m('label','Book: ');bookLabel.append(book);bar.append(bookLabel);
 const ids=Object.keys(i.verses).filter(id=>id.startsWith('mt/wlc/'+book.value+'/')).sort((a,b)=>{const x=parseNativeId(a),y=parseNativeId(b);return +x.chapter- +y.chapter||+x.verse- +y.verse});
 const surviving=ids.filter(id=>i.verses[id].some(g=>g.surviving));
 const witnesses=[...catalog.books[book.value].witnesses].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 const witness=m('select');witness.id='db-dss-browser-witness';let empty=m('option','All witness evidence');empty.value='';witness.append(empty);
 for(const w of witnesses){let o=m('option',witnessOptionLabel(w));o.value=w;witness.append(o)}
 witness.value=witnesses.includes(query.get('witness'))?query.get('witness'):'';
 const witnessLabel=m('label','Manuscript: ');witnessLabel.append(witness);bar.append(witnessLabel);
 const route=(state)=>{const q=new URLSearchParams(query);for(const [k,v] of Object.entries(state)){if(v)q.set(k,v);else q.delete(k)}onRoute(q)};
 book.onchange=()=>route({book:book.value,witness:'',group:'',ref:''});
 witness.onchange=()=>route({book:book.value,witness:witness.value,group:'',ref:''});
 const stats=m('p',book.options[book.selectedIndex].text+': '+surviving.length+' of '+catalog.books[book.value].totalMtVerses.toLocaleString('en-US')+' MT verse labels have some surviving identifiable evidence across '+witnesses.length+' witness labels.');
 host.append(stats,m('p','Composition types in this inventory: '+witnessTypeCounts(witnesses)+'. Selected biblical passages in ritual texts are distinguished from continuous scrolls. Classification does not authenticate every fragment.'));
 if(witness.value)host.append(renderWitnessDetails(m('details'),witness.value));
 const archive=m('p');const link=m('a','Explore the Israel Antiquities Authority archive');link.href='https://www.deadseascrolls.org.il/explore-the-archive/';link.target='_blank';link.rel='noopener noreferrer';archive.append(link,' · Use the displayed witness and physical fragment/column identifiers to find the original catalogue entries.');host.append(archive);
 const selectedRef=query.get('ref'),matches=selectedRef&&i.verses[selectedRef]||[];
 let resultHeading;
 const refs=m('details');refs.append(m('summary','Find surviving passages ('+(witness.value?surviving.filter(id=>i.verses[id].some(g=>g.surviving&&g.witness===witness.value)).length:surviving.length)+')'));refs.open=!witness.value&&!matches.length;
 const grid=m('div');grid.className='db-dss-passage-grid';const selectable=surviving.filter(id=>!witness.value||i.verses[id].some(g=>g.witness===witness.value&&g.surviving));
 for(const id of selectable){
   const b=m('button',nativeName(id));b.type='button';b.setAttribute('aria-pressed',String(id===selectedRef));b.onclick=()=>{if(witness.value)route({book:book.value,witness:witness.value,ref:id,group:''});else route({book:book.value,witness:'',ref:id,group:''})};grid.append(b)
 }
 refs.append(grid);host.append(refs);
 if(!witness.value){
  if(matches.length){resultHeading=m('h2',nativeName(selectedRef)+' · manuscript evidence');host.append(resultHeading);for(const g of matches){const b=m('button',witnessOptionLabel(g.witness)+' · '+(g.surviving?'surviving evidence':'no identifiable surviving letters'));b.type='button';b.onclick=()=>route({book:book.value,witness:g.witness,group:g.id});host.append(b)}}
 }else{
  const data=await corpus.witness(witness.value);if(tick!==serial||host.hidden)return;
  const groups=data.groups;const selectedGroups=selectedRef?groups.filter(g=>g.mt===selectedRef):groups;
  const wanted=query.get('group')||selectedGroups[0]?.id||groups[0]?.id,idx=Math.max(0,groups.findIndex(g=>g.id===wanted)),g=groups[idx];if(!g)return;
  const nav=m('div');nav.className='db-dss-toolbar';resultHeading=m('h2',witness.value+' · native physical order');host.append(resultHeading,nav);
  const select=m('select');select.id='db-dss-physical-group';select.setAttribute('aria-label','Physical group in manuscript order');for(const [pos,record] of groups.entries()){
    const o=m('option',(pos+1)+'. '+record.fragment+' · lines '+record.lines.join(',')+' · '+(record.mt?nativeName(record.mt):record.book==='UNASSIGNED'?'unassigned text '+record.ref:record.book+' '+record.ref));o.value=record.id;select.append(o)
  }
  select.value=g.id;select.onchange=()=>route({group:select.value,ref:''});
  const prev=m('button','Previous group'),next=m('button','Next group');prev.disabled=idx===0;next.disabled=idx===groups.length-1;prev.onclick=()=>route({group:groups[idx-1].id,ref:''});next.onclick=()=>route({group:groups[idx+1].id,ref:''});nav.append(prev,select,next);
  if(selectedGroups.length>1&&selectedRef){const same=m('p','This reference occurs in '+selectedGroups.length+' separate physical groups: ');for(const x of selectedGroups){const b=m('button',x.fragment+' · lines '+x.lines.join(','));b.onclick=()=>route({group:x.id,ref:selectedRef});same.append(b)}host.append(same)}
  const box=m('article');host.append(box);renderGroup(box,g);const href=rootHref(g.mt,witness.value);if(href){const a=m('a','Open parallel Bible reader');a.href=href;host.append(a)}else if(g.extraComparator){const a=m('a','Open additional native 2 Samuel 23:7 comparison');a.href='#ot/2-samuel/23/7';host.append(a)}
  host.append(m('p','Physical group '+(idx+1)+' of '+groups.length+' · stable ID '+g.id));
 }
 const credit=m('p',i.credits+' ');const source=m('a','Source and modifications');source.href=new URL('source.json',import.meta.url).href;source.target='_blank';source.rel='noopener noreferrer';const license=m('a','CC BY-NC 4.0');license.href='https://creativecommons.org/licenses/by-nc/4.0/';license.target='_blank';license.rel='noopener noreferrer';credit.append(source,' · ',license);host.append(credit);
 // A passage click used to render its results beneath hundreds of buttons.
 // Keep the picker available but reveal and focus the result for keyboard/touch.
 if(resultHeading&&(matches.length||query.has('group'))){resultHeading.tabIndex=-1;resultHeading.focus({preventScroll:true});resultHeading.scrollIntoView({block:'start'});}
}
