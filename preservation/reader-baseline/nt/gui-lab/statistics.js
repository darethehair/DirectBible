/* Pure statistics helpers. No changes to Scripture records. */
(function(root){
 const layers=['greek','translit','literal','dgt'];
 const words=s=>String(s??'').normalize('NFC').match(/[\p{L}\p{M}\p{N}]+(?:['’\-][\p{L}\p{M}\p{N}]+)*/gu)||[];
 function summarize(rows){
  const counts=Object.fromEntries(layers.map(k=>[k,0]));
  const forms=new Map(), seen=new Set(), chapters=new Set();
  let shortest=null,longest=null;
  for(const {ref,v} of rows){
   if(seen.has(ref.key))continue;
   seen.add(ref.key);chapters.add(ref.slug+'/'+ref.chapter);
   for(const k of layers){
    const source=k==='translit'?v.alignment?.translit?.map(t=>t.text+(t.after??' ')).join(''):v[k];
    if(typeof source!=='string')throw Error('Missing '+k+' at '+ref.label);
    const tokens=words(source);counts[k]+=tokens.length;
    if(k==='greek'){
     for(const token of tokens){const form=token.toLocaleLowerCase('el');forms.set(form,(forms.get(form)||0)+1)}
     const item={label:ref.label,count:tokens.length};
     if(!shortest||item.count<shortest.count)shortest=item;
     if(!longest||item.count>longest.count)longest=item;
    }
   }
  }
  return {counts,verses:seen.size,chapters:chapters.size,uniqueGreek:forms.size,shortest,longest,frequent:[...forms].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'el')).slice(0,10)};
 }
 root.DgtStatistics={words,summarize};
})(globalThis);
