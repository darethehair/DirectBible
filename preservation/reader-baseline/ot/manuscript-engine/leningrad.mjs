import {page,result,createEngine,collectPassage} from './engine.mjs';
import {mountViewer,syncPassageViewer} from './viewer.mjs';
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
const active=new Map();
export function syncManuscripts(sections,enabled,refFor){
 const desired=new Set(enabled?sections:[]);
 for(const [section,state] of active)if(!desired.has(section)){state.engine.cancel();state.viewer.clear();state.root.remove();active.delete(section)}
 for(const section of desired){
  if(active.has(section))continue;
  const ref=refFor(section);if(!ref)continue;
  const root=document.createElement('div');root.className='ms-panel';root.dir='ltr';root.setAttribute('aria-label','Leningrad Codex manuscript');
  section.append(root);
  const engine=createEngine({leningrad:{lookup}}),viewer=mountViewer(root,options);
  const state={root,engine,viewer};active.set(section,state);
  root.textContent='Locating manuscript…';
  engine.lookup('leningrad',ref,{enabled:true}).then(r=>{if(active.get(section)===state&&r.status!=='stale')viewer.show(r)});
 }
}

export function syncLeningradPassage(root,refs,enabled){
 syncPassageViewer(root,refs,enabled,options,rs=>collectPassage(rs,lookup));
}
