// Shared browser-only manuscript geometry and provider contract.
export function rect(x,y,w,h){if(![x,y,w,h].every(Number.isFinite)||x<0||y<0||w<=0||h<=0||x+w>1.000001||y+h>1.000001)throw Error('Invalid normalized rectangle');return {x,y,w,h};}
export function page(id,url,width,height,regions,metadata={}){if(!id||!url||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Invalid page');return {id,url,width,height,regions:regions.map(r=>({...r,...rect(r.x,r.y,r.w,r.h)})),metadata};}
export function crops(p){const groups=[];for(const r of p.regions){const g=groups.at(-1);const overlap=g&&Math.min(g.x+g.w,r.x+r.w)-Math.max(g.x,r.x);const same=g&&((r.column!=null&&g.column===r.column)||(r.column==null&&g.column==null&&overlap>0&&r.y>=g.lastY-.01&&r.y<=g.y+g.h+.035));if(same){const x=Math.min(g.x,r.x),y=Math.min(g.y,r.y),right=Math.max(g.x+g.w,r.x+r.w),bottom=Math.max(g.y+g.h,r.y+r.h);Object.assign(g,{x,y,w:right-x,h:bottom-y,lastY:r.y});}else groups.push({...r,lastY:r.y});}return groups;}
export function padded(r,pad=.004){const x=Math.max(0,r.x-pad),y=Math.max(0,r.y-pad);return rect(x,y,Math.min(1,r.x+r.w+pad)-x,Math.min(1,r.y+r.h+pad)-y);}
export function createEngine(providers){let epoch=0;const cache=new Map();return {cancel(){epoch++},async lookup(id,ref,{enabled=false}={}){const ticket=++epoch;if(!enabled)return {status:'disabled',pages:[]};const provider=providers[id];if(!provider)return {status:'unavailable',pages:[]};const key=JSON.stringify([id,ref]);try{let result=cache.get(key);if(!result){result=await provider.lookup(ref);if(result.status==='ok'){cache.set(key,result);if(cache.size>80)cache.delete(cache.keys().next().value)}}return ticket===epoch?result:{status:'stale',pages:[]};}catch(e){return ticket===epoch?{status:'error',pages:[],message:String(e.message||e)}:{status:'stale',pages:[]};}},clear(){epoch++;cache.clear();}};}
export function result(pages,metadata={}){return {status:pages.length?'ok':'unavailable',pages,metadata};}


// Passage geometry: deduplicate physical lines, preserve page and column order,
// and never invent the coordinates of missing verses.
export function combineSinaiticusPassage(items){
 const pages=new Map(),missingReferences=[],correctionReferences=[],missingPages=new Set();
 let located=0;
 for(const {ref,result:r} of items){
  const label=ref.label||ref.slug+' '+ref.chapter+':'+ref.verse;
  const available=(r?.pages||[]).filter(p=>p.regions.length);
  if(!available.length||r?.metadata?.missing?.length||available.length!==(r?.pages||[]).length)missingReferences.push(label);
  if(available.length)located++;
  if(r?.metadata?.correctionOnly)correctionReferences.push(label);
  for(const id of r?.metadata?.missing||[])missingPages.add(id);
  for(const p of available){
   const key=p.id+'|'+p.url;
   let g=pages.get(key);
   if(!g){g={p,regions:new Map(),methods:new Set()};pages.set(key,g);}
   if(p.width!==g.p.width||p.height!==g.p.height)throw Error('Inconsistent photograph dimensions');
   g.methods.add(p.metadata.coordinateMethod);
   for(const z of p.regions){
    const id=z.column!=null&&z.line!=null?z.column+':'+z.line:[z.x,z.y,z.w,z.h].join(',');
    if(!g.regions.has(id))g.regions.set(id,z);
   }
  }
 }
 return result([...pages.values()].map(g=>page(g.p.id,g.p.url,g.p.width,g.p.height,
  [...g.regions.values()].sort((a,b)=>(a.column??0)-(b.column??0)||(a.line??0)-(b.line??0)||a.y-b.y),
  {...g.p.metadata,passage:true,coordinateMethod:[...g.methods].filter(Boolean).join(' + ')})),
  {passage:true,selected:items.length,located,missingReferences,correctionReferences,missing:[...missingPages]});
}
// Consecutive physical lines only. Do not bridge skipped lines in a
// disjoint reference selection, even when they share a manuscript column.
export function passageCrops(p){
 const groups=[];
 for(const z of p.regions){
  const g=groups.at(-1);
  if(g&&z.column!=null&&g.column===z.column&&Number.isInteger(z.line)&&z.line===g.lastLine+1){
   const x=Math.min(g.x,z.x),y=Math.min(g.y,z.y),right=Math.max(g.x+g.w,z.x+z.w),bottom=Math.max(g.y+g.h,z.y+z.h);
   Object.assign(g,{x,y,w:right-x,h:bottom-y,lastLine:z.line});
  }else groups.push({...z,lastLine:z.line});
 }
 return groups;
}
