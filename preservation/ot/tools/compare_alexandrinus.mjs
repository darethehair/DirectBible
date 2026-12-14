// Compare nominal reference keys and normalized geometries; not a gold-standard accuracy test.
import masoretica from '../pilot/demo/manuscript-engine/alexandrinus-index.mjs';
import dgt from '../pilot/demo/manuscript-engine/alexandrinus-dgt-index.mjs';
const m=new Map();
for(const p of masoretica)for(const [key,v] of Object.entries(p.verses)){
 if(!Object.hasOwn(dgt.referenceIds,key.split('|')[0]))continue;
 if(!m.has(key))m.set(key,[]);
 m.get(key).push({p:+p.page.slice(1),z:v.z.map(r=>r.map(n=>n*100))});
}
function stats(keys){
 const s={masoretica:0,dgt:0,both:0,samePage:0,differentPage:0,regionOverlap:0,regionDisjoint:0,exactPageSet:0,masoreticaOnly:0,dgtOnly:0};
 for(const k of keys){
  const ms=m.get(k)||[],ds=dgt.verses[k]||[];
  if(ms.length)s.masoretica++;if(ds.length)s.dgt++;
  if(!ms.length){s.dgtOnly++;continue}if(!ds.length){s.masoreticaOnly++;continue}
  s.both++;const same=ms.filter(x=>ds.some(y=>y[0]===x.p));
  if(!same.length){s.differentPage++;continue}
  s.samePage++;
  if(new Set(ms.map(x=>x.p)).size===new Set(ds.map(x=>x[0])).size&&ms.every(x=>ds.some(y=>y[0]===x.p)))s.exactPageSet++;
  const overlap=same.some(x=>ds.filter(y=>y[0]===x.p).some(y=>y.slice(1).some(([a,b,w,h])=>x.z.some(([c,d,e,f])=>Math.min(a+w,c+e)>Math.max(a,c)&&Math.min(b+h,d+f)>Math.max(b,d)))));
  s[overlap?'regionOverlap':'regionDisjoint']++;
 }
 return s;
}
const keys=[...new Set([...m.keys(),...Object.keys(dgt.verses)])];
const first14=new Set(['Genesis','Exodus','Leviticus','Numbers','Deuteronomy','Joshua','Judges','Ruth','1 Samuel','2 Samuel','1 Kings','2 Kings','1 Chronicles','2 Chronicles']);
console.log(JSON.stringify({warning:'Nominal verse numbering may differ; overlap is not accuracy.',all:stats(keys),first14:stats(keys.filter(k=>first14.has(k.split('|')[0]))),perBook:Object.fromEntries(Object.keys(dgt.referenceIds).map(b=>[b,stats(keys.filter(k=>k.startsWith(b+'|')))]))},null,2));
