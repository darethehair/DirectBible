import {page,result,collectPassage} from './engine.mjs';
const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
const chapters=new Map();
async function lookup(ref){
 const key=norm(ref.book)+'-'+ref.chapter;
 if(!chapters.has(key)){
  const response=await fetch(new URL('./data/'+key+'.json',import.meta.url));
  if(response.status===404)return result([]);
  if(!response.ok)throw Error('Manuscript index unavailable');
  const data=await response.json();
  chapters.set(key,data);
  if(chapters.size>20)chapters.delete(chapters.keys().next().value);
 }
 const data=chapters.get(key);
 const pages=data.verses.filter(v=>v[0]===ref.verse).map(([,id,regions,confidence])=>{
  const [url,w,h]=data.pages[id];
  return page(id,url,w,h,regions.map(([x,y,w,h])=>({x,y,w,h})),{coordinateMethod:'Published HTR verse zones',confidence});
 });
 return result(pages);
}
const options={name:'Leningrad Codex',credits:[
 ['Leningrad Codex TEI (MIT)','https://github.com/charlesLoder/leningrad-codex-tei'],
 ['Masoretica HTR','https://www.masoretica.org/htr/leningrad/'],
 ['Photographs: West Semitic Research / ABMC · Internet Archive','https://archive.org/details/Leningrad_Codex_Color_Images'],
 ['Full credits','https://github.com/darethehair/DGTBible-OT/blob/main/docs/OT-MANUSCRIPTS.md']
]};

const active=new Map(), rangeTickets=new WeakMap();
function sourceLink(label,url){
 const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
}
function archived(url){
 try{const u=new URL(url);return u.protocol==='https:'&&(u.hostname==='archive.org'||(u.hostname==='iiif.archive.org'&&u.pathname.startsWith('/image/iiif/3/Leningrad_Codex_Color_Images%2F')))}catch{return false}
}
function showLinks(root,result){
 root.replaceChildren();
 const note=document.createElement('p');note.textContent='Leningrad Codex photographs open at the attributed source; no image is loaded here.';
 root.append(note);
 for(const page of new Map((result?.pages||[]).map(p=>[p.id,p])).values())if(archived(page.url)){
  const p=document.createElement('p');p.append(sourceLink('Leningrad folio '+page.id+' · source photograph',page.url));root.append(p);
 }
 for(const [label,url] of options.credits){
  const p=document.createElement('p');p.append(sourceLink(label,url));root.append(p);
 }
}
export function syncManuscripts(sections,enabled,refFor){
 const desired=new Set(enabled?sections:[]);
 for(const [section,state] of active)if(!desired.has(section)){state.root.remove();active.delete(section)}
 for(const section of desired){
  if(active.has(section))continue;
  const ref=refFor(section);if(!ref)continue;
  const root=document.createElement('div');root.className='ms-panel';root.dir='ltr';
  root.setAttribute('aria-label','Leningrad Codex source links');
  section.append(root);const state={root};active.set(section,state);showLinks(root);
  lookup(ref).then(r=>{if(active.get(section)===state)showLinks(root,r)}).catch(()=>{});
 }
}
export function syncLeningradPassage(root,refs,enabled){
 const key=enabled?JSON.stringify(refs):null;
 if(rangeTickets.get(root)?.key===key)return;
 const ticket={key};rangeTickets.set(root,ticket);
 root.replaceChildren();root.hidden=!enabled;if(!enabled)return;
 showLinks(root);
 if(!refs.length||refs.length>50)return;
 collectPassage(refs,lookup).then(r=>{if(rangeTickets.get(root)===ticket)showLinks(root,r)}).catch(()=>{});
}
