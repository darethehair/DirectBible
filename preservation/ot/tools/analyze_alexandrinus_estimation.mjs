// Experimental range and estimation analysis. No upstream code copied,
// no production data written. All results are diagnostics, not a coordinate index.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {parse} from 'acorn';
import * as walk from 'acorn-walk';
const out='alexandrinus-estimation-analysis';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1600,height:1100}});
const page=await context.newPage();
const pending=[],resources=new Map(),htr=new Map(),texts=new Map(),observations=[];
let release=null;
page.on('response',r=>{
 const u=new URL(r.url());
 if(u.hostname!=='www.masoretica.org'||resources.has(u.href))return;
 const isHtr=/\/htr\/alexandrinus\/n\d+\.json$/.test(u.pathname);
 const isText=/\/text\/lxx\/[^/]+\.json$/.test(u.pathname);
 const isFinder=/\/assets\/finder-.*\.js$/.test(u.pathname);
 if(!isHtr&&!isText&&!isFinder)return;
 const rec={url:u.href,status:r.status()};resources.set(u.href,rec);
 pending.push((async()=>{try{
  if(isHtr){
   const d=await r.json();htr.set(d.page,d);
   release=u.searchParams.get('release')||release;
   Object.assign(rec,{page:d.page,start:d._meta?.start,end:d._meta?.end,folio:d.folio,verseCount:Object.keys(d.verses||{}).length,imageSize:d._meta?.report?.imageSize});
  }else if(isText){
   const d=await r.json();texts.set(d.book,d);
   const chapters=d.chapters;
   const first=Array.isArray(chapters)?chapters[0]:Object.values(chapters||{})[0];
   Object.assign(rec,{book:d.book,chapterKeys:Object.keys(first||{}).slice(0,12),verseShape:JSON.stringify(first).slice(0,0)});
  }else{
   const js=await r.text();rec.bytes=js.length;
   // Parse the public client asset and describe literal mapping objects
   // and candidate functions structurally; do not copy source code.
   const ast=parse(js,{ecmaVersion:'latest',sourceType:'module'});
   const mappings=[],functions=[];
   walk.ancestor(ast,{
    ObjectExpression(n,anc){
     if(mappings.length>=12)return;
     const props=n.properties.filter(p=>p.type==='Property'&&p.value?.type==='Literal');
     const values=props.map(p=>String(p.value.value));
     if(values.some(v=>/^n152$|^Vol\. 1 · 70r$|^Leviticus 11:44$|^Leviticus 13:8$/.test(v))){
      mappings.push({keys:n.properties.map(p=>p.key?.name??p.key?.value??'?').slice(0,25),
       scalarFields:Object.fromEntries(props.filter(p=>String(p.value.value).length<100).map(p=>[p.key?.name??p.key?.value,p.value.value])),
       container:anc.at(-2)?.type});
     }
    },
    Literal(n,anc){
     if(typeof n.value!=='string'||!/^(verse-zone|verse-highlight-approx|Approx\. verse area)$/i.test(n.value))return;
     const fn=[...anc].reverse().find(a=>/FunctionExpression|FunctionDeclaration|ArrowFunctionExpression/.test(a.type));
     if(!fn||functions.some(f=>f.start===fn.start))return;
     const constants=[],calls=[],members=[];
     walk.simple(fn,{Literal(x){if(typeof x.value==='number')constants.push(x.value)},CallExpression(x){calls.push(x.callee?.name??x.callee?.property?.name??'?')},MemberExpression(x){if(x.property?.name)members.push(x.property.name)}});
     functions.push({start:fn.start,bytes:fn.end-fn.start,numericConstants:[...new Set(constants)].slice(0,40),calls:[...new Set(calls)].slice(0,30),members:[...new Set(members)].slice(0,40)});
    }
   });
   rec.mappingObjects=mappings;rec.approxFunctionStructure=functions;
  }
 }catch(e){rec.error=String(e.message).slice(0,250)}console.log('RESOURCE ANALYSIS',JSON.stringify(rec))})());
});
async function visit(book,chapter,verse){
 const url=new URL('https://www.masoretica.org/');
 url.search=new URLSearchParams({book,chapter:String(chapter),verse:String(verse),manuscript:'alexandrinus'});
 try{
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:35000});
  await page.locator('img[src*="/api/scan"]').first().waitFor({timeout:12000});
  await page.waitForTimeout(1500);
  const o=await page.evaluate(()=>{
   const scan=[...document.images].find(i=>i.src.includes('/api/scan')&&i.src.includes('alexandrinus'));
   const zone=[...document.querySelectorAll('.verse-zone')].find(e=>/approx/i.test(e.textContent));
   const style=zone?.style;
   const text=document.body.innerText;
   const ranges=[...new Set(text.match(/(?:Genesis|Exodus|Leviticus)\s+\d+:\d+\s*[–—-]\s*(?:(?:Genesis|Exodus|Leviticus)\s+)?\d+:\d+/g)||[])];
   return {title:document.title,page:scan?new URL(scan.src).searchParams.get('page'):null,
    range:ranges[0]||null,approx:style?[style.left,style.top,style.width,style.height].map(parseFloat):null,
    unavailable:text.includes('No textual highlighting available for this verse.'),imageSize:scan?[scan.naturalWidth,scan.naturalHeight]:null};
  });
  const entry={book,chapter,verse,...o};observations.push(entry);console.log('ESTIMATE OBSERVATION',JSON.stringify(entry));
 }catch(e){console.log('NAVIGATION ERROR',book,chapter,verse,String(e.message).slice(0,180))}
}
try{
 // Multiple positions within the original page, neighboring pages and
 // independent books. No individual full-corpus browser scraping.
 for(const v of [1,2,3,4,5,6,7,8])await visit('Leviticus',12,v);
 for(const [b,c,v] of [['Leviticus',11,41],['Leviticus',13,8],['Leviticus',13,10],['Genesis',1,6],['Genesis',1,10],['Exodus',1,4],['Exodus',1,8]])await visit(b,c,v);
 await Promise.allSettled(pending);
 // Probe a small neighborhood of published HTR files, including known empty
 // pages, to see whether range metadata survives missing HTR verse matches.
 const ids=[22,23,88,89,149,150,151,152,153,154,155,156];
 for(const id of ids){
  const u='https://www.masoretica.org/htr/alexandrinus/n'+id+'.json?release='+encodeURIComponent(release||'685');
  try{
   const res=await context.request.get(u,{timeout:20000});
   if(!res.ok()){console.log('PAGE RANGE',JSON.stringify({id,status:res.status()}));continue}
   const d=await res.json();htr.set(d.page,d);
   console.log('PAGE RANGE',JSON.stringify({id,start:d._meta?.start,end:d._meta?.end,folio:d.folio,range:d._meta?.report?.range,verses:Object.keys(d.verses||{}).length,size:d._meta?.report?.imageSize}));
  }catch(e){console.log('PAGE RANGE ERROR',id,String(e.message).slice(0,150))}
 }
 // Extract only reference identifiers and normalized Greek letter counts
 // from the public reference text. No reference text is redistributed.
 function verseLengths(d){
  const result=new Map();
  const arrayEntries=(a,kind)=>{
   const offset=a[0]==null?0:1;
   return a.flatMap((v,i)=>v==null?[]:[[typeof v==='object'?(v[kind]??v.number??i+offset):i+offset,v]]);
  };
  const chapters=Array.isArray(d.chapters)?arrayEntries(d.chapters,'chapter'):Object.entries(d.chapters||{});
  for(const [ch,c] of chapters){
   if(c==null)continue;
   const vs=c.verses??c;
   const entries=Array.isArray(vs)?arrayEntries(vs,'verse'):Object.entries(vs||{});
   for(const [n,v] of entries){
    if(v==null)continue;
    const value=typeof v==='string'?v:v.text??v.greek??v.content??'';
    if(typeof value==='string'&&/^\d+$/.test(String(ch))&&/^\d+$/.test(String(n))&&+ch>0&&+n>0)result.set(ch+':'+n,(value.normalize('NFD').match(/\p{Script=Greek}/gu)||[]).length);
   }
  }
  const first=Array.isArray(d.chapters)?d.chapters.find(c=>c!=null):Object.values(d.chapters||{}).find(c=>c!=null);
  const vs=first?.verses??first;
  console.log('TEXT STRUCTURE',JSON.stringify({book:d.book,chaptersArray:Array.isArray(d.chapters),chapterZeroNull:d.chapters?.[0]==null,verseArray:Array.isArray(vs),verseZeroNull:vs?.[0]==null,firstVerseTypes:Array.isArray(vs)?vs.slice(0,4).map(v=>v==null?'null':typeof v):[],lengths:result.size,firstReferences:[...result.keys()].slice(0,5)}));
  return result;
 }
 const comparisons=[];
 const lengthCache=new Map();
 const ref=s=>{const m=String(s).match(/(\d+):(\d+)/);return m?[+m[1],+m[2]]:null};
 const number=s=>{const a=ref(s);return a?a[0]*10000+a[1]:-1};
 for(const o of observations.filter(o=>o.approx&&o.page)){
  const d=htr.get('n'+o.page);
  const t=[...texts.values()].find(x=>String(x.book).toLowerCase()===o.book.toLowerCase());
  if(!d||!t)continue;
  if(!lengthCache.has(o.book))lengthCache.set(o.book,verseLengths(t));
  const lens=lengthCache.get(o.book),start=number(d._meta?.start),end=number(d._meta?.end);
  const keys=[...lens.keys()].filter(k=>number(k)>=start&&number(k)<=end&&lens.get(k)>0).sort((a,b)=>number(a)-number(b));
  const i=keys.indexOf(o.chapter+':'+o.verse);
  if(i<0)continue;
  const total=keys.reduce((a,k)=>a+lens.get(k),0);
  const before=keys.slice(0,i).reduce((a,k)=>a+lens.get(k),0);
  const observedColumn=o.approx[0]>45?1:0;
  comparisons.push({book:o.book,ref:o.chapter+':'+o.verse,page:o.page,observed:o.approx,
   observedColumn,ordinalMid:(i+.5)/keys.length,letterMid:(before+lens.get(keys[i])/2)/total,
   ordinalStart:i/keys.length,letterStart:before/total,verses:keys.length,letters:total});
 }
 console.log('MODEL COMPARISON',JSON.stringify(comparisons));
 await writeFile(out+'/analysis.json',JSON.stringify({release,resources:[...resources.values()],observations,comparisons},null,2));
 console.log('ESTIMATION SUMMARY',JSON.stringify({release,observations:observations.length,approximate:observations.filter(o=>o.approx).length,rangePages:htr.size,comparisons:comparisons.length}));
 if(!observations.some(o=>o.chapter===12&&o.verse===8&&o.approx))throw Error('Target approximate highlight was not reproduced');
 if(!comparisons.length)throw Error('No valid verse-length comparisons; inspect reference text structure');
}finally{await browser.close()}
