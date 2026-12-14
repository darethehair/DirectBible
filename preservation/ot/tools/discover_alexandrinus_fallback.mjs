// Observe public browser requests and rendered approximate verse areas.
// Store diagnostics only, not redistributable copies of site code or text.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const dir='alexandrinus-fallback-discovery';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1600,height:1100}});
const page=await context.newPage();
const records=new Map(),pending=[],observations=[];
const needles=/approx.{0,20}verse|verse.{0,20}approx|no textual highlighting|verseArea|pageRanges|verseRange|estimateVerse|fallbackHighlight/gi;
page.on('response',r=>{
 const url=new URL(r.url());
 if(!['www.masoretica.org','masoretica.org'].includes(url.hostname))return;
 const type=r.headers()['content-type']||'';
 if(!/json|javascript|ecmascript|text\/html/i.test(type)&&!/\.(json|m?js)$/.test(url.pathname))return;
 if(records.has(url.href))return;
 const record={url:url.href,status:r.status(),type};records.set(url.href,record);
 pending.push((async()=>{
 try{
  const body=await r.text();record.bytes=body.length;
  if(/json/i.test(type)||url.pathname.endsWith('.json')){
   const data=JSON.parse(body);record.keys=Object.keys(data||{}).slice(0,20);
   const report=data?._meta?.report;
   if(report?.manuscript==='alexandrinus'&&data.verses){
    record.page=data.page;record.verseCount=Object.keys(data.verses).length;
    record.hasLev128=Object.hasOwn(data.verses,'Leviticus|12|8');
   }
   // Identify structure and candidate mapping records without mirroring the dataset.
   const hits=[];
   function inspect(v,path=[],depth=0){
    if(depth>8||hits.length>=12||v==null||typeof v!=='object')return;
    if(!Array.isArray(v)){
     const entries=Object.entries(v);
     const small=entries.filter(([k,x])=>typeof x==='string'||typeof x==='number');
     const s=JSON.stringify(Object.fromEntries(small));
     if(/Leviticus/i.test(s)&&(/11:44|13:8|12:8|n152|70 recto/i.test(s)||(/11|12|13/.test(s)&&/alexandrinus/i.test(s))))hits.push({path:path.join('.'),fields:Object.fromEntries(small.filter(([k,x])=>String(x).length<180))});
    }
    for(const [k,x] of Object.entries(v)){
     if(hits.length>=12)break;
     if(x&&typeof x==='object')inspect(x,[...path,k],depth+1);
    }
   }
   inspect(data);if(hits.length)record.mappingHits=hits;
  }else{
   // Record identifiers and short matching labels, not source-code excerpts.
   record.symbols=[...new Set([...body.matchAll(needles)].map(m=>m[0]))].slice(0,30);
  }
 }catch(e){record.error=String(e.message).slice(0,180)}
 console.log('RESOURCE',JSON.stringify(record));
 })());
});
try{
 for(const [chapter,verse] of [[11,44],[12,1],[12,4],[12,8],[13,3],[13,8]]){
  const url=new URL('https://www.masoretica.org/');
  url.search=new URLSearchParams({book:'Leviticus',chapter:String(chapter),verse:String(verse),manuscript:'alexandrinus'});
  try{
   await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:35000});
   await page.getByText(/APPROX\. VERSE AREA|No textual highlighting available/i).first().waitFor({timeout:8000}).catch(()=>{});
   await page.waitForTimeout(2500);
   const observed=await page.evaluate(()=>{
    const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};
    const labels=[...document.querySelectorAll('body *')].filter(e=>e.children.length===0&&/^(APPROX\. VERSE AREA|No textual highlighting available for this verse\.?)$/i.test(e.textContent.trim())).map(e=>({text:e.textContent.trim(),ancestors:[e,e.parentElement,e.parentElement?.parentElement,e.parentElement?.parentElement?.parentElement].filter(Boolean).map(a=>({tag:a.tagName,id:a.id,classes:a.getAttribute('class'),style:a.getAttribute('style'),rect:rect(a),position:getComputedStyle(a).position,background:getComputedStyle(a).backgroundColor}))}));
    const images=[...document.images].filter(e=>e.naturalWidth>500&&e.naturalHeight>500).map(e=>({src:e.currentSrc,native:[e.naturalWidth,e.naturalHeight],rect:rect(e)}));
    const overlays=[...document.querySelectorAll('[class*="highlight" i],[class*="approx" i],[id*="highlight" i],svg rect')].filter(e=>{const r=e.getBoundingClientRect();return r.width>5&&r.height>5}).slice(0,40).map(e=>({tag:e.tagName,id:e.id,classes:e.getAttribute('class'),style:e.getAttribute('style'),rect:rect(e),background:getComputedStyle(e).backgroundColor}));
    const ranges=[...new Set(document.body.innerText.match(/Leviticus\s+\d+:\d+\s*[–—-]\s*(?:Leviticus\s+)?\d+:\d+/g)||[])];
    const folios=[...new Set(document.body.innerText.match(/Volume\s+\d+\s*[·•]\s*folio\s+\d+\s+(?:recto|verso)/gi)||[])];
    return {title:document.title,labels,images,overlays,ranges,folios};
   });
   const entry={chapter,verse,...observed};observations.push(entry);
   console.log('OBSERVATION',JSON.stringify(entry));
  }catch(e){observations.push({chapter,verse,error:String(e.message)});console.log('NAVIGATION ERROR',chapter,verse,String(e.message).slice(0,200))}
 }
 await Promise.allSettled(pending);
}finally{
 await writeFile(dir+'/resources.json',JSON.stringify([...records.values()],null,2));
 await writeFile(dir+'/observations.json',JSON.stringify(observations,null,2));
 await browser.close();
}
console.log('FALLBACK SUMMARY',JSON.stringify({observations:observations.length,approximate:observations.filter(o=>o.labels?.some(l=>/approx/i.test(l.text))).length,resources:records.size,mappingCandidates:[...records.values()].filter(r=>r.mappingHits?.length).map(r=>r.url)}));
if(!observations.some(o=>o.labels?.some(l=>/approx/i.test(l.text))))throw Error('No approximate-area label observed; inspect diagnostics.');
