(() => {
 const explore=[...document.querySelectorAll('.lab-tools button')].find(b=>b.textContent==='Explore');
 const panel=document.getElementById('labPanel');
 if(!explore||!panel)return;
 const section=document.createElement('section');
 section.innerHTML='<details><summary>Statistics</summary><label>Scope <select><option value="verse">Verse</option><option value="selected">Selected passage</option><option value="chapter">Chapter</option><option value="book">Book</option><option value="nt">New Testament</option><option value="bible">Bible (NT only available)</option></select></label><label>Passage <input placeholder="John 1:1–18"></label><button type="button">Calculate</button><div role="status" aria-live="polite"></div></details>';
 
 const style=document.createElement('style');
 style.textContent=`
 #labPanel .stats-panel{width:100%;flex-basis:100%;margin-top:.6rem}
 .stats-panel details>summary{font-weight:600;padding:.65rem 0;cursor:pointer}
 .stats-panel label{display:flex;flex-direction:column;gap:.35rem;margin:.65rem 0;font-size:.85rem}
 .stats-panel input,.stats-panel select{width:100%;box-sizing:border-box;padding:.55rem .7rem;font:inherit;border:1px solid currentColor;border-radius:.5rem;background:transparent;color:inherit}
 .stats-panel button{padding:.55rem 1rem;margin:.5rem 0}
 .stats-panel table{width:100%;border-collapse:collapse;margin-top:1rem;font-size:.9rem;table-layout:fixed}
 .stats-panel th,.stats-panel td{padding:.55rem .4rem;border-bottom:1px solid color-mix(in srgb,currentColor 14%,transparent);text-align:right;vertical-align:top;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
 .stats-panel th:first-child,.stats-panel td:first-child{text-align:left;width:40%;font-weight:500}
 .stats-panel th{font-weight:650}
 .stats-panel tr:last-child td:not(:first-child){text-align:left;line-height:1.6}
 .stats-panel [hidden]{display:none!important}
 `;document.head.append(style);
 section.className='stats-panel';
 const group=[...panel.querySelectorAll('.lab-group')].find(g=>g.querySelector('#openPlaces'));
 if(!group)return;group.append(section);
 const details=section.querySelector('details'),scope=section.querySelector('select'),passage=section.querySelector('input'),button=section.querySelector('button'),out=section.querySelector('[role=status]');
 explore.addEventListener('click',()=>{scope.value=state.mode==='range'?'selected':state.mode==='study'?'verse':'chapter';passage.value=state.mode==='range'?rangeLookup:'';out.replaceChildren();});
 const passageLabel=passage.closest('label');
 function syncScope(){passageLabel.hidden=scope.value!=='selected';}
 scope.addEventListener('change',syncScope);explore.addEventListener('click',syncScope);syncScope();
 const cache=new Map();
 let indexPromise;
 async function precomputed(kind,slug,chapter){
  if(!['chapter','book','nt','bible'].includes(kind))return null;
  try{
   indexPromise??=fetch('gui-lab/statistics-index.json').then(r=>{if(!r.ok)throw Error('Index unavailable');return r.json()}).catch(e=>{indexPromise=null;throw e});
   const index=await indexPromise;
   if(index.schema!==1)return null;
   return kind==='chapter'?index.chapters[slug+'/'+chapter]:kind==='book'?index.books[slug]:index.nt;
  }catch{return null}
 }
 async function calculate(query){
  const refs=expandScriptureSelection(scriptureSelection(query,books,state.slug),await loadScriptureIndex(),books);
  const keys=[...new Set(refs.map(r=>r.slug+'/'+r.chapter))];
  for(let i=0;i<keys.length;i+=8){
   await Promise.all(keys.slice(i,i+8).map(async key=>{
    if(cache.has(key))return;
    const [slug,ch]=key.split('/');
    const response=await fetch('data/'+slug+'/'+ch.padStart(2,'0')+'.json');
    if(!response.ok)throw Error('Unavailable chapter '+key);
    const data=await response.json();cache.set(key,new Map(data.verses.map(v=>[v.v,v])));
   }));
  }
  return DgtStatistics.summarize(refs.map(ref=>({ref,v:cache.get(ref.slug+'/'+ref.chapter).get(ref.verse)})));
 }
 button.onclick=async()=>{
  button.disabled=true;scope.disabled=true;passage.disabled=true;out.textContent='Calculating…';
  const kind=scope.value,slug=state.slug,chapter=state.chapter;
  try{
   const query=scope.value==='selected'?passage.value:scope.value==='verse'?state.book+' '+state.chapter+':'+state.verse:scope.value==='chapter'?state.book+' '+state.chapter:scope.value==='book'?state.book:'NT';
   const queries=[query];
   const results=[];for(const q of queries)results.push(await precomputed(kind,slug,chapter) || await calculate(q));
   const table=document.createElement('table');
   function row(values,head=false){const tr=table.insertRow();for(const value of values){const cell=document.createElement(head?'th':'td');cell.textContent=value;tr.append(cell);}}
   row(['Statistic',...queries],true);
   const metrics=[['Verses',s=>s.verses],['Chapters represented',s=>s.chapters],['Greek words',s=>s.counts.greek],['Transliteration words',s=>s.counts.translit],['Literal English words',s=>s.counts.literal],['DGT English words',s=>s.counts.dgt],['Literal / Greek',s=>(s.counts.literal/s.counts.greek).toFixed(2)],['DGT / Greek',s=>(s.counts.dgt/s.counts.greek).toFixed(2)],['Distinct Greek forms',s=>s.uniqueGreek],['Greek words / verse',s=>(s.counts.greek/s.verses).toFixed(1)],['Shortest verse',s=>s.shortest.label+' ('+s.shortest.count+')'],['Longest verse',s=>s.longest.label+' ('+s.longest.count+')'],['Frequent Greek forms',s=>s.frequent.map(([w,n])=>w+' ('+n+')').join(', ')]];
   for(const [label,fn] of metrics)row([label,...results.map(fn)]);
   out.replaceChildren(table);
   if(kind==='bible')out.append('Partial coverage: New Testament only.');
  }catch(e){out.textContent=e.message;}finally{button.disabled=false;scope.disabled=false;passage.disabled=false;cache.clear();}
 };
})();
