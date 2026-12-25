// Shared browser-only manuscript geometry and provider contract.
export function rect(x,y,w,h){if(![x,y,w,h].every(Number.isFinite)||x<0||y<0||w<=0||h<=0||x+w>1.000001||y+h>1.000001)throw Error('Invalid normalized rectangle');return {x,y,w,h};}
export function page(id,url,width,height,regions,metadata={}){if(!id||!url||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Invalid page');return {id,url,width,height,regions:regions.map(r=>({...r,...rect(r.x,r.y,r.w,r.h)})),metadata};}
export function crops(p){const groups=[];for(const r of p.regions){const g=groups.at(-1);const overlap=g&&Math.min(g.x+g.w,r.x+r.w)-Math.max(g.x,r.x);const same=g&&((r.column!=null&&g.column===r.column)||(r.column==null&&g.column==null&&overlap>0&&r.y>=g.lastY-.01&&r.y<=g.y+g.h+.035));if(same){const x=Math.min(g.x,r.x),y=Math.min(g.y,r.y),right=Math.max(g.x+g.w,r.x+r.w),bottom=Math.max(g.y+g.h,r.y+r.h);Object.assign(g,{x,y,w:right-x,h:bottom-y,lastY:r.y});}else groups.push({...r,lastY:r.y});}return groups;}
export function padded(r,pad=.004){const x=Math.max(0,r.x-pad),y=Math.max(0,r.y-pad);return rect(x,y,Math.min(1,r.x+r.w+pad)-x,Math.min(1,r.y+r.h+pad)-y);}
export function createEngine(providers){let epoch=0;const cache=new Map();return {cancel(){epoch++},async lookup(id,ref,{enabled=false}={}){const ticket=++epoch;if(!enabled)return {status:'disabled',pages:[]};const provider=providers[id];if(!provider)return {status:'unavailable',pages:[]};const key=JSON.stringify([id,ref]);try{let result=cache.get(key);if(!result){result=await provider.lookup(ref);if(result.status==='ok'){cache.set(key,result);if(cache.size>80)cache.delete(cache.keys().next().value)}}return ticket===epoch?result:{status:'stale',pages:[]};}catch(e){return ticket===epoch?{status:'error',pages:[],message:String(e.message||e)}:{status:'stale',pages:[]};}},clear(){epoch++;cache.clear();}};}
export function result(pages,metadata={}){return {status:pages.length?'ok':'unavailable',pages,metadata};}

// Fit the widest crop to the available column, but never magnify a narrow
// fragment as if it were a whole manuscript column. All crops of a page
// use the same scale, independent of their individual bounding boxes.
export function cropLayout(p){
 const groups=p.metadata.passage?passageGroups(p):crops(p);
 // Estimate typical glyph/line height from the original zones, not the
 // height of merged multi-line crops. Keep horizontal scaling unchanged.
 const heights=p.regions.map(r=>r.h).filter(h=>h>0&&h<=.065).sort((a,b)=>a-b);
 const line=heights.length?heights[Math.floor(heights.length/2)]:.025;
 const topPad=Math.max(.004,Math.min(.025,line*.45));
 const bottomPad=Math.max(.004,Math.min(.035,line*.65));
 const boxes=groups.map(r=>{
  const b=padded(r);
  const y=Math.max(0,r.y-topPad),bottom=Math.min(1,r.y+r.h+bottomPad);
  return rect(b.x,y,b.w,bottom-y);
 });
 const widest=Math.max(0,...boxes.map(b=>b.w));
 // Page columns vary in width. A single crop can contain an entire verse:
 // classify by source line geometry, not by the number of merged crops.
 const substantial=groups.some(g=>g.w>=.12||g.h>=.055);
 const referenceWidth=substantial?widest:Math.max(.20,widest);
 return boxes.map(box=>({box,ratio:box.w/referenceWidth,maxWidth:substantial?null:160*box.w/widest}));
}

// Derive a bounded IIIF region request only from a known full-page IIIF URL.
// Use the same photograph and orientation as the existing CSS crop.
// DirectBible: verified IA Presentation manifest lists all 1,595 page
// canvases with this identical file-name and 4096 × 6144 geometry.
export function alexandrinusIIIFUrl(p){
 const m=String(p.url).match(/^https:\/\/archive\.org\/download\/codex-alexandrinus\/page\/n(\d+)\.jpg$/);
 if(!m||p.id!=='n'+m[1]||Number(m[1])>=1595||p.width!==4096||p.height!==6144)return null;
 return 'https://iiif.archive.org/image/iiif/3/codex-alexandrinus%2FCodexAlexandrinus_jp2.zip%2FCodexAlexandrinus_jp2%2FCodexAlexandrinus_'+m[1].padStart(4,'0')+'.jp2/full/max/0/default.jpg';
}
export function iiifCropUrl(p,b,targetWidth=1100){
 let url;
 try{url=new URL(alexandrinusIIIFUrl(p)||p.url)}catch{return null}
 if(url.protocol!=='https:'||url.hostname!=='iiif.archive.org'||!/^\/image\/iiif\/[23]\//.test(url.pathname)||!/\/full\/(?:max|full)\/0\/default\.jpg$/.test(url.pathname))return null;
 const x=Math.floor(b.x*p.width),y=Math.floor(b.y*p.height);
 const right=Math.min(Math.floor(p.width),Math.ceil((b.x+b.w)*p.width));
 const bottom=Math.min(Math.floor(p.height),Math.ceil((b.y+b.h)*p.height));
 const w=right-x,h=bottom-y;
 if(w<=0||h<=0||!Number.isFinite(targetWidth)||targetWidth<=0)return null;
 const width=Math.min(w,Math.max(1,Math.round(targetWidth)));
 url.pathname=url.pathname.replace(/\/full\/(?:max|full)\/0\/default\.jpg$/,'/'+[x,y,w,h].join(',')+'/'+width+',/0/default.jpg');
 return url.href;
}

// Intersect original verse zones with an inline crop and express them in
// crop-relative coordinates. Separate line fragments remain separate.
export function cropVerseRegions(p,b){
 const regions=[];
 for(const r of p.regions){
  const x=Math.max(b.x,r.x),y=Math.max(b.y,r.y);
  const right=Math.min(b.x+b.w,r.x+r.w),bottom=Math.min(b.y+b.h,r.y+r.h);
  if(right<=x||bottom<=y)continue;
  regions.push({x:(x-b.x)/b.w,y:(y-b.y)/b.h,w:(right-x)/b.w,h:(bottom-y)/b.h});
 }
 return regions;
}

// Combine only supplied locations, never interpolate missing verses or fill
// entire pages. Original zones remain available for the viewer's union mask.
// Keep page order by first occurrence in the selected native text.
export function combinePassageResults(items){
 const pages=new Map(),missingReferences=[];
 let located=0;
 for(const {label,result:r} of items){
  const valid=(r?.pages||[]).filter(p=>!p.metadata.pageOnly&&p.regions.length);
  if(!valid.length||valid.length!==(r?.pages||[]).length)missingReferences.push(label);
  if(valid.length)located++;
  for(const p of valid){
   const key=p.url+'|'+p.id;
   let g=pages.get(key);
   if(!g){g={page:p,regions:[],seen:new Set(),methods:new Set(),sources:new Set(),approximate:false,unverified:false};pages.set(key,g);}
   g.methods.add(p.metadata.coordinateMethod||'Indexed zones');
   if(p.metadata.coordinateSource)g.sources.add(p.metadata.coordinateSource);
   g.approximate||=!!p.metadata.approximate;
   g.unverified||=!!p.metadata.unverifiedAssociation;
   for(const zone of p.regions){
    const k=[zone.x,zone.y,zone.w,zone.h].join(',');
    if(!g.seen.has(k)){g.seen.add(k);g.regions.push(zone);}
   }
  }
 }
 return result([...pages.values()].map(g=>page(g.page.id,g.page.url,g.page.width,g.page.height,g.regions,{
  ...g.page.metadata,passage:true,coordinateMethod:[...g.methods].join(' / '),
  coordinateSource:g.sources.has('dgt')?'dgt':g.sources.has('dgt-gap')?'dgt-gap':undefined,
  approximate:g.approximate,unverifiedAssociation:g.unverified
 })),{passage:true,selected:items.length,located,missingReferences});
}
export async function collectPassage(refs,lookup){
 const items=[];
 for(const ref of refs){
  let r;
  try{r=ref.unsupported?result([]):await lookup(ref)}catch{r=result([]);}
  items.push({label:ref.label,result:r});
 }
 return combinePassageResults(items);
}
// Merge overlapping/nearby same-column boxes for the display crop only.
// A separate region in another column or a substantial vertical gap remains
// separate. First-occurrence order preserves right-to-left Hebrew columns.
function passageGroups(p){
 const groups=[];
 for(const r of p.regions){
  let g={x:r.x,y:r.y,w:r.w,h:r.h},first=groups.length;
  for(let i=0;i<groups.length;){
   const a=groups[i];
   const horizontal=Math.min(a.x+a.w,g.x+g.w)-Math.max(a.x,g.x);
   const vertical=Math.min(a.y+a.h,g.y+g.h)-Math.max(a.y,g.y);
   if(horizontal>0&&vertical>=-.012){
    const x=Math.min(a.x,g.x),y=Math.min(a.y,g.y);
    g={x,y,w:Math.max(a.x+a.w,g.x+g.w)-x,h:Math.max(a.y+a.h,g.y+g.h)-y};
    first=Math.min(first,i);groups.splice(i,1);i=0;
   }else i++;
  }
  groups.splice(Math.min(first,groups.length),0,g);
 }
 return groups;
}
