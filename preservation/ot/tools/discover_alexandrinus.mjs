// Observe publicly requested Masoretica data; no guessing or bulk crawling.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const dir='alexandrinus-discovery';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true});
const context=await browser.newContext();
const page=await context.newPage();
const records=new Map(), pending=[];
page.on('response',r=>{
 const url=new URL(r.url());
 if(url.hostname!=='www.masoretica.org'&&url.hostname!=='masoretica.org')return;
 const type=r.headers()['content-type']||'';
 if(!/json/i.test(type)&&!url.pathname.endsWith('.json'))return;
 pending.push((async()=>{
  const key=url.href;
  try{
   const data=await r.json();
   const report=data?._meta?.report;
   const record={url:key,status:r.status(),keys:Object.keys(data||{}).slice(0,25)};
   if(report?.manuscript==='alexandrinus'&&/^n\d+$/.test(data.page)&&data.verses){
    record.page=data.page;record.verses=Object.keys(data.verses).length;
    await writeFile(dir+'/'+data.page+'.json',JSON.stringify(data));
   }
   records.set(key,record);
   console.log(JSON.stringify(record));
  }catch(e){console.log('Non-JSON response',url.pathname,String(e.message).slice(0,180))}
 })());
});
try{
 for(const [book,chapter,verse] of [['Genesis',1,1],['Genesis',2,1],['Exodus',1,1]]){
  const url=new URL('https://www.masoretica.org/');
  url.search=new URLSearchParams({book,chapter:String(chapter),verse:String(verse),manuscript:'alexandrinus'});
  console.log('Opening',url.href);
  try{await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:35000});await page.waitForTimeout(12000)}
  catch(e){console.log('Navigation error:',String(e.message).slice(0,250))}
 }
 await Promise.allSettled(pending);
}finally{
 await writeFile(dir+'/requests.json',JSON.stringify([...records.values()],null,2));
 await browser.close();
}
if(![...records.values()].some(r=>r.page))throw Error('No validated Alexandrinus page JSON observed; inspect request inventory.');
