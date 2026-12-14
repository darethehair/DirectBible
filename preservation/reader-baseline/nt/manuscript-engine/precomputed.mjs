// Approximate, source-photo-specific geometry. Never apply it to an
// alternate photograph or a changed image aspect ratio.
export const SOURCE_BLOB='29cc37dcaa2216d16a5a6945c05e5813e147fb96';
const validCol=c=>c&&[c.x,c.width,c.top,c.bottom].every(Number.isFinite)&&c.x>=0&&c.width>0&&c.x+c.width<=1000.00001&&c.top>=0&&c.bottom<=1000&&c.bottom>c.top&&['precomputed','visual-calibration','horizontal-only'].includes(c.quality)&&(
 c.quality==='horizontal-only'?!c.rows:Array.isArray(c.rows)&&c.rows.length>=2&&c.rows.length<=49&&c.rows.every((v,i)=>Number.isFinite(v)&&v>=0&&v<=1000&&(!i||v>c.rows[i-1]))&&c.rows[0]===c.top&&c.rows.at(-1)===c.bottom);
export function matchGeometry(index,pid,url,width,height,fallback){
 if(index?.schema!==1||index.source_blob!==SOURCE_BLOB)return null;
 const p=index.pages?.[pid];
 if(!p||p.url!==url||p.image_size?.[0]!==width||p.image_size?.[1]!==height||!Array.isArray(p.columns))return null;
 const base=Array.from({length:4},(_,i)=>fallback.columns?.[i]||{x:fallback.xs[i],width:fallback.width,top:fallback.top,bottom:fallback.bottom});
 const good=p.columns.filter(c=>validCol(c)&&c.quality==='precomputed'&&c.rows.length===49);
 const median=a=>{const b=[...a].sort((x,y)=>x-y);return b[Math.floor(b.length/2)]};
 const columns=base.map((b,i)=>{
  const c=p.columns[i];
  const backup={...b,quality:'estimated'};
  if(!validCol(c))return backup;
  if(c.quality==='horizontal-only'){
   const top=good.length?median(good.map(z=>z.top)):b.top,bottom=good.length?median(good.map(z=>z.bottom)):b.bottom;
   return {...c,top,bottom,fallback:backup};
  }
  return {...c,fallback:backup};
 });
 return {...fallback,columns};
}
export function columnForLine(c,line){
 if(Array.isArray(c.rows)&&line>=c.rows.length)return c.fallback||null;
 return c;
}
export function geometryLabel(c){
 switch(c?.quality){
 case 'visual-calibration':return 'visually calibrated lines (approximate)';
 case 'precomputed':return 'precomputed ink lines (approximate)';
 case 'horizontal-only':return 'precomputed columns / estimated rows';
 default:return 'estimated layout (approximate)';
 }
}
