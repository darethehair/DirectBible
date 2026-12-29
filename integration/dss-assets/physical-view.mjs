// The browser derives all passage and witness options from the verified index.
// It never infers a canonical reference for an unlabelled physical fragment.
import {createDssReader,renderGroup} from './reader.mjs';
const corpus=createDssReader();
let serial=0;
const nativeName=id=>id.replace(/^mt\/wlc\/Gen\//,'Genesis ').replace(/^mt\/wlc\/Ps\//,'Psalms ').replace(/(\d+)\//,'$1:');
const rootHref=(id,w)=>{const m=id?.match(/^mt\/wlc\/(Gen|Ps)\/(\d+)\/(\d+)$/);return m?'#ot/'+(m[1]==='Gen'?'genesis':'psalms')+'/'+m[2]+'/'+m[3]+'?dss='+encodeURIComponent(w):null};
function style(host){
 if(host.ownerDocument.getElementById('db-dss-browser-style'))return;
 const n=host.ownerDocument.createElement('style');n.id='db-dss-browser-style';n.textContent=`
 #db-dss-browser .db-dss-toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:.5rem;margin:.8rem 0}
 #db-dss-browser label{display:flex;align-items:center;gap:.3rem;max-width:100%}#db-dss-browser select{max-width:100%;min-width:0}
 #db-dss-browser .db-dss-group{border:1px solid var(--line);padding:.75rem;border-radius:.6rem;overflow-wrap:anywhere}
 #db-dss-browser .db-dss-group [lang=he]{font-size:1.25em;text-align:left}
 #db-dss-browser .db-dss-word{background:transparent;color:inherit;border:0;padding:.1rem .08rem;cursor:pointer;font:inherit;display:inline;white-space:normal}
 #db-dss-browser .db-dss-group p{line-height:1.8}
 #db-dss-browser .dss-active{background:#ffd268!important;color:#251900!important}
 #db-dss-browser .db-dss-word:focus-visible{outline:2px solid currentColor}
 #db-dss-browser .dss-reconstructed,#db-dss-browser .dss-mixed{text-decoration:underline dotted}
 #db-dss-browser .dss-uncertain{text-decoration:underline dashed}
 #db-dss-browser .db-dss-passage-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(7rem,1fr));gap:.3rem}
 #db-dss-browser a{color:var(--accent)}#db-dss-browser .db-dss-meta{font-size:.85em}
 `;host.ownerDocument.head.append(n);
}
export async function mountPhysicalDss(host,{query=new URLSearchParams(),onRoute=()=>{}}={}){
 const tick=++serial,doc=host.ownerDocument,m=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 style(host);host.replaceChildren(m('h1','Dead Sea Scrolls: surviving passages'),m('p','Loading witness inventory…'));
 const i=await corpus.index();if(tick!==serial||host.hidden)return;
 host.replaceChildren();host.append(m('h1','Dead Sea Scrolls: surviving passages'),m('p','Only identifiable surviving letters count toward passage coverage; these are not counts of complete verses. Select an individual witness to explore its physical order. No photos are bundled.'));
 const bar=m('div');bar.className='db-dss-toolbar';host.append(bar);
 const book=m('select');book.id='db-dss-browser-book';for(const [k,n] of [['Gen','Genesis'],['Ps','Psalms']]){const o=m('option',n);o.value=k;book.append(o)}
 book.value=query.get('book')==='Ps'?'Ps':'Gen';
 const bookLabel=m('label','Book: ');bookLabel.append(book);bar.append(bookLabel);
 const ids=Object.keys(i.verses).filter(id=>id.startsWith('mt/wlc/'+book.value+'/'));
 const surviving=ids.filter(id=>i.verses[id].some(g=>g.surviving));
 const witnesses=[...new Set(ids.flatMap(id=>i.verses[id].map(g=>g.witness)))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 const witness=m('select');witness.id='db-dss-browser-witness';let empty=m('option','All witness evidence');empty.value='';witness.append(empty);
 for(const w of witnesses){let o=m('option',w);o.value=w;witness.append(o)}
 witness.value=witnesses.includes(query.get('witness'))?query.get('witness'):'';
 const witnessLabel=m('label','Manuscript: ');witnessLabel.append(witness);bar.append(witnessLabel);
 const route=(state)=>{const q=new URLSearchParams(query);for(const [k,v] of Object.entries(state)){if(v)q.set(k,v);else q.delete(k)}onRoute(q)};
 book.onchange=()=>route({book:book.value,witness:'',group:'',ref:''});
 witness.onchange=()=>route({book:book.value,witness:witness.value,group:'',ref:''});
 const stats=m('p',book.options[book.selectedIndex].text+': '+surviving.length+' of '+(book.value==='Gen'?'1,533':'2,527')+' MT verse labels have some surviving identifiable evidence across '+witnesses.length+' witness labels.');
 host.append(stats);
 const archive=m('p');const link=m('a','Explore the Israel Antiquities Authority archive');link.href='https://www.deadseascrolls.org.il/explore-the-archive/';link.target='_blank';link.rel='noopener noreferrer';archive.append(link,' · Use the displayed witness and physical fragment/column identifiers to find the original catalogue entries.');host.append(archive);
 const refs=m('details');refs.append(m('summary','Find surviving passages ('+(witness.value?surviving.filter(id=>i.verses[id].some(g=>g.surviving&&g.witness===witness.value)).length:surviving.length)+')'));refs.open=!witness.value;
 const grid=m('div');grid.className='db-dss-passage-grid';const selectable=surviving.filter(id=>!witness.value||i.verses[id].some(g=>g.witness===witness.value&&g.surviving));
 for(const id of selectable){
   const b=m('button',nativeName(id));b.type='button';b.onclick=()=>{if(witness.value)route({book:book.value,witness:witness.value,ref:id,group:''});else route({book:book.value,witness:'',ref:id,group:''})};grid.append(b)
 }
 refs.append(grid);host.append(refs);
 const selectedRef=query.get('ref'),matches=selectedRef&&i.verses[selectedRef]||[];
 if(!witness.value){
  if(matches.length){host.append(m('h2',nativeName(selectedRef)));for(const g of matches){const b=m('button',g.witness+' · '+(g.surviving?'surviving evidence':'no identifiable surviving letters'));b.type='button';b.onclick=()=>route({book:book.value,witness:g.witness,group:g.id});host.append(b)}}
 }else{
  const data=await corpus.witness(witness.value);if(tick!==serial||host.hidden)return;
  const groups=data.groups;const selectedGroups=selectedRef?groups.filter(g=>g.mt===selectedRef):groups;
  const wanted=query.get('group')||selectedGroups[0]?.id||groups[0]?.id,idx=Math.max(0,groups.findIndex(g=>g.id===wanted)),g=groups[idx];if(!g)return;
  const nav=m('div');nav.className='db-dss-toolbar';host.append(m('h2',witness.value+' · native physical order'),nav);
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
}
