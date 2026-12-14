// Experimental independently calculated estimates from native Swete text.
// Seven page ranges observed in authorized Masoretica HTR JSON (release 685).
// No upstream reference text, program code or approximate rectangles copied.
// Boundary verses can occupy either page; retain both eligible page estimates.
import {page} from './engine.mjs';
const pilot=[
 ['n150',10,14,11,20],['n151',11,20,11,43],
 ['n152',11,43,13,8],['n153',13,8,13,32],
 ['n154',13,32,13,54],['n155',13,54,14,16],
 ['n156',14,16,14,37]
];
const key=(c,v)=>c*10000+v;
const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'');
const count=s=>(String(s).normalize('NFD').match(/\p{Script=Greek}/gu)||[]).length;
let estimates=new Map();
export function estimateRanges(verses,ranges=pilot){
 const letters=new Map(),duplicate=new Set();
 for(const v of verses){
  const m=String(v.native_reference||'').match(/^(?:Lev|Leviticus)\s+(\d+):(\d+)$/i);
  if(!m||!v.source_tokens?.some(t=>t.language==='grc')||v.id?.includes('/swete-old-greek/'))continue;
  const k=key(+m[1],+m[2]),n=count(v.source_text||v.source_tokens.map(t=>t.surface).join(''));
  if(!n)continue;
  if(letters.has(k)){duplicate.add(k);continue}
  letters.set(k,n);
 }
 const byRef=new Map(),all=[...letters.keys()].sort((a,b)=>a-b);
 for(const [id,sc,sv,ec,ev] of ranges){
  const a=key(sc,sv),b=key(ec,ev);
  const refs=all.filter(k=>k>=a&&k<=b);
  if(!refs.length||refs[0]!==a||refs.at(-1)!==b||refs.some(k=>duplicate.has(k)))continue;
  // Never estimate from a missing verse within the sampled page range.
  if(refs.some((k,i)=>i>0&&k!==refs[i-1]+1&&!(k%10000===1&&Math.floor(k/10000)===Math.floor(refs[i-1]/10000)+1)))continue;
  const total=refs.reduce((n,k)=>n+letters.get(k),0);
  let before=0;
  for(const k of refs){
   const from=before/total,to=(before+letters.get(k))/total;
   before+=letters.get(k);
   // Reading order: left column then right. Full column-width crops
   // with generous context; no claim of word-level alignment.
   const regions=[];
   for(let col=0;col<2;col++){
    const lo=Math.max(from,col/2),hi=Math.min(to,(col+1)/2);
    if(hi<=lo)continue;
    const top=.13+1.48*(lo-col/2),bottom=.13+1.48*(hi-col/2);
    const y=Math.max(.10,top-.055),end=Math.min(.92,Math.max(bottom+.05,y+.12));
    regions.push({x:col===0?.085:.535,y,w:.375,h:end-y,column:col+1});
   }
   if(!regions.length)continue;
   const p=page(id,'https://archive.org/download/codex-alexandrinus/page/'+id+'.jpg',4096,6144,regions,{
    coordinateMethod:'Approximate verse location — estimated from Greek text length',
    approximate:true,source:'Masoretica HTR page-range metadata, release 685',
    range:'Leviticus '+sc+':'+sv+'–'+ec+':'+ev
   });
   const ref='leviticus|'+Math.floor(k/10000)+'|'+k%10000;
   if(!byRef.has(ref))byRef.set(ref,[]);
   byRef.get(ref).push(p);
  }
 }
 return byRef;
}
export function prepareAlexandrinusEstimates(verses){estimates=estimateRanges(verses);return estimates.size}
export function approximateLookup(ref){
 if(ref.oldGreek||norm(ref.book)!=='leviticus')return [];
 return estimates.get('leviticus|'+ref.chapter+'|'+ref.verse)||[];
}
