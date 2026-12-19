import {page,result,collectPassage} from './engine.mjs';
import {mountViewer,syncPassageViewer} from './viewer.mjs';
import bundledIndex from './alexandrinus-index.mjs';
import gapIndex from './alexandrinus-gap-index.mjs';

const active=new Map();
let independentPromise;
function loadIndependent(){
 if(!independentPromise)independentPromise=import('./alexandrinus-dgt-index.mjs').then(m=>m.default).catch(e=>{independentPromise=undefined;throw e});
 return independentPromise;
}
export function independentLookup(ref,index){
 if(!index||index.schema!==1||ref.oldGreek||ref.dgtEligible!==true)return [];
 if(!Object.hasOwn(index.referenceIds,ref.book))return [];
 const key=ref.book+'|'+ref.chapter+'|'+ref.verse;
 return (index.verses[key]||[]).map(([n,...zones])=>page('n'+n,'https://archive.org/download/codex-alexandrinus/page/n'+n+'.jpg',4096,6144,zones.map(([x,y,w,h])=>({x:x/10000,y:y/10000,w:w/10000,h:h/10000})),{coordinateMethod:'DGTBible alignment · experimental contextual crop',coordinateSource:'dgt',approximate:true,unverifiedAssociation:true}));
}
export function gapLookup(ref){
 if(ref.oldGreek||ref.dgtEligible!==true)return [];
 const key=ref.book+'|'+ref.chapter+'|'+ref.verse;
 return (gapIndex.verses[key]||[]).map(([n,...zones])=>page('n'+n,'https://archive.org/download/codex-alexandrinus/page/n'+n+'.jpg',4096,6144,zones.map(([x,y,w,h])=>({x:x/10000,y:y/10000,w:w/10000,h:h/10000})),{coordinateMethod:gapIndex.manual.includes(key)?'DGTBible gap recovery · manually located contextual crop':Object.hasOwn(gapIndex.gpu?.characterAgreement||{},key)?'DGTBible targeted GPU recovery · visually reviewed contextual crop':'DGTBible gap recovery · visually reviewed contextual crop',coordinateSource:'dgt-gap',approximate:true,unverifiedAssociation:true}));
}
function overlaps(a,b){return a.id===b.id&&a.regions.some(r=>b.regions.some(s=>Math.min(r.x+r.w,s.x+s.w)>Math.max(r.x,s.x)&&Math.min(r.y+r.h,s.y+s.h)>Math.max(r.y,s.y)))}

const credits={name:'Codex Alexandrinus',credits:[
 ['British Library · Codex Alexandrinus','https://searcharchives.bl.uk/catalog/040-001614686'],
 ['Public-domain British Museum facsimile · Internet Archive','https://archive.org/details/codex-alexandrinus'],
 ['Masoretica HTR','https://www.masoretica.org/']
]};
const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
export function parsePage(data, coordinateMethod='Masoretica HTR zones'){
 const report=data?._meta?.report;
 const id=data?.page;
 if(report?.manuscript!=='alexandrinus'||report.page!==id||!/^n\d+$/.test(id)||!Array.isArray(report.imageSize)||report.imageSize.length!==2||!data.verses)throw Error('Not an Alexandrinus HTR page');
 const [w,h]=report.imageSize;
 const url='https://archive.org/download/codex-alexandrinus/page/'+id+'.jpg';
 const entries=new Map();
 for(const [key,entry] of Object.entries(data.verses)){
  const m=key.match(/^(.+)\|(\d+)\|(\d+)$/);
  if(!m||!Array.isArray(entry?.z)||!entry.z.length)continue;
  const regions=entry.z.map(z=>{
   if(!Array.isArray(z)||z.length!==4||!z.every(Number.isFinite))throw Error('Invalid verse rectangle');
   const [x,y,w,h]=z.map(n=>n/100);return {x,y,w,h};
  });
  entries.set(norm(m[1])+'|'+Number(m[2])+'|'+Number(m[3]),page(id,url,w,h,regions,{coordinateMethod:coordinateMethod+' — unverified verse association',confidence:entry.c,unverifiedAssociation:true}));
 }
 return {id,entries};
}
export function loadBundledIndex(index){
 const pages=new Map();
 for(const item of index){
  const p=parsePage({page:item.page,_meta:{report:{manuscript:'alexandrinus',page:item.page,imageSize:item.imageSize}},verses:item.verses},'Masoretica HTR zones (bundled index)');
  if(pages.has(p.id))throw Error('Duplicate Alexandrinus page '+p.id);
  pages.set(p.id,p);
 }
 return pages;
}
const bundled=loadBundledIndex(bundledIndex);
export const bundledCoverage={pages:bundled.size,verses:new Set([...bundled.values()].flatMap(p=>[...p.entries.keys()])).size};
function makeLink(label,url){const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
// n628 left column: visually reviewed full-line locations, not word boundaries.
const malachiN628={
 1:[.270,.373], 2:[.365,.444], 3:[.431,.476],
 4:[.469,.508], 5:[.504,.545], 6:[.540,.589],
};
function reviewedMalachi(ref){
 if(ref.dgtEligible!==true||norm(ref.book)!=='malachi'||ref.chapter!==4||
    !Number.isInteger(ref.verse)||!Object.hasOwn(malachiN628,ref.verse))return null;
 const [top,bottom]=malachiN628[ref.verse];
 return page('n628','https://archive.org/download/codex-alexandrinus/page/n628.jpg',
   4096,6144,[{x:.072,y:top,w:.394,h:bottom-top}],{
    coordinateMethod:'DirectBible visual review · contextual left-column crop',
    coordinateSource:'dgt-gap',approximate:true,unverifiedAssociation:false
   });
}

export function lookup(ref,independentIndex,{compact=true}={}){
     if(ref.oldGreek)return result([]);
     const reviewed=reviewedMalachi(ref);
     if(reviewed)return result([reviewed]);
     const key=norm(ref.book)+'|'+ref.chapter+'|'+ref.verse;
     // Export lookups retain the independent-only policy. Compact permissions are reader-only.
     const indexed=compact?[...bundled.values()].filter(p=>p.id!=='n152').map(p=>p.entries.get(key)).filter(Boolean):[];
     const independent=independentLookup(ref,independentIndex);
     const selected=indexed.length?indexed.map(p=>{
      if(!independent.length)return p;
      const same=independent.some(q=>q.id===p.id),overlap=independent.some(q=>overlaps(p,q));
      return {...p,metadata:{...p.metadata,coordinateMethod:p.metadata.coordinateMethod+
       (overlap?' · DGTBible candidate overlaps':same?' · DGTBible region differs':' · DGTBible page differs'),
       comparison:overlap?'overlap':same?'disjoint':'different-page'}};
     }):independent.length?independent:gapLookup(ref);
     const unique=[...new Map(selected.map(p=>[p.id,p])).values()];
     return result(unique.sort((a,b)=>Number(a.id.slice(1))-Number(b.id.slice(1))));
    }
    async function draw(state){
 const {root,ref,viewer}=state;
 viewer.clear();
 const head=document.createElement('div');head.className='ms-note';
 if(ref.oldGreek){
  head.textContent='Alexandrinus preserves a different Greek Daniel tradition (Theodotion); it is not a direct manuscript witness to our Old Greek text. ';
  head.append(makeLink('Browse Codex Alexandrinus','https://www.masoretica.org/?manuscript=alexandrinus'));
  root.append(head);return;
 }
 let index=null,loadFailed=false;
 if(ref.dgtEligible){
  head.textContent='Loading independent Alexandrinus coordinates…';root.append(head);
  try{index=await loadIndependent()}catch{loadFailed=true}
  if(active.get(state.section)!==state)return;
  head.remove();
 }
 const r=lookup(ref,index);
 if(r.status==='ok')viewer.show(r);
 else {head.textContent='No indexed crop is available here. The external source lookup is still available. ';root.append(head);}
 if(loadFailed){const warning=document.createElement('small');warning.className='ms-note';warning.textContent='Independent DGTBible coordinates could not be loaded. Use the external source lookup below.';root.append(warning);}
 const link=document.createElement('small');link.className='ms-note';
 const q=new URLSearchParams({book:ref.book,chapter:String(ref.chapter),verse:String(ref.verse),manuscript:'alexandrinus'});
 link.append(makeLink('Look up '+ref.book+' '+ref.chapter+':'+ref.verse+' in Masoretica','https://www.masoretica.org/?'+q),' (external reference numbering may differ).');
 root.append(link);
}
export function syncAlexandrinus(sections,enabled,refFor){
 const desired=new Set(enabled?sections:[]);
 for(const [section,state] of active)if(!desired.has(section)){state.viewer.clear();state.root.remove();active.delete(section)}
 for(const section of desired){
  if(active.has(section))continue;
  const ref=refFor(section);if(!ref)continue;
  const root=document.createElement('div');root.className='ms-panel';root.dir='ltr';root.setAttribute('aria-label','Codex Alexandrinus manuscript');
  section.append(root);
  const state={section,root,ref,viewer:mountViewer(root,credits)};active.set(section,state);draw(state);
 }
}

export function syncAlexandrinusPassage(root,refs,enabled){
 syncPassageViewer(root,refs,enabled,credits,async rs=>{
  let index=null;
  if(rs.some(r=>r.dgtEligible&&!r.oldGreek))try{index=await loadIndependent()}catch{}
  return collectPassage(rs,ref=>lookup(ref,index));
 });

     if(enabled&&refs.length&&!root.querySelector('.ms-external-source')){
      const r=refs.find(ref=>!ref.oldGreek);
      const p=document.createElement('p');p.className='ms-note ms-external-source';
      const q=r?new URLSearchParams({book:r.book,chapter:String(r.chapter),verse:String(r.verse),manuscript:'alexandrinus'}):null;
      p.append(makeLink(r?'Look up the first eligible passage reference at Masoretica':'Browse Codex Alexandrinus at Masoretica',q?'https://www.masoretica.org/?'+q:'https://www.masoretica.org/?manuscript=alexandrinus'),' (external reference numbering may differ).');
      root.append(p);
     }
    }
