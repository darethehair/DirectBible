// Disposable local staged sites only. See docs/ot-startup-local-review.md.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync,renameSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

const args=process.argv.slice(2);
const mode=args[0];
const root=args[1];
const dir=args[2]; // staged fixture for exact-text / link oracles
assert.match(root||'',/^http:\/\/(?:localhost|127\.0\.0\.1):\d+\/$/);
const browser=await chromium.launch({headless:true});
const url=(route='')=>root+route;
const timeout=65000;
const routes={isa:'#ot/isaiah/53/11',gen:'#ot/genesis/1/1',jer:'#ot/jeremiah/1/1'};
const ids={isa:'mt/wlc/Isa/53/11',gen:'mt/wlc/Gen/1/1',jer:'mt/wlc/Jer/1/1'};
const idSel=id=>'[data-verse-id="'+id+'"]';
const frame=p=>p.frameLocator('#reader');
const mobile={viewport:{width:412,height:915},deviceScaleFactor:2.625,isMobile:true,hasTouch:true};
async function client(serviceWorkers='block',throttle=false) {
 const context=await browser.newContext({...mobile,serviceWorkers});
 const page=await context.newPage();
 await page.addInitScript(()=>{
  self.longTasks=[];
  new PerformanceObserver(l=>self.longTasks.push(...l.getEntries().map(e=>[Math.round(e.startTime),Math.round(e.duration)]))).observe({type:'longtask',buffered:true});
  performance.setResourceTimingBufferSize(1000);
 });
 const cdp=await context.newCDPSession(page);
 const records=new Map(),swRequests=[];
 let instant;
 await cdp.send('Network.enable');
 const shape=async()=>{
  await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:120,downloadThroughput:625000,uploadThroughput:187500});
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 };
 if(throttle)await shape();
 cdp.on('Network.requestWillBeSent',e=>{instant??=e.timestamp;records.set(e.requestId,{url:e.request.url,start:e.timestamp,kind:e.type});});
 cdp.on('Network.requestServedFromCache',e=>{const row=records.get(e.requestId);if(row)row.http=true;});
 cdp.on('Network.responseReceived',e=>{const row=records.get(e.requestId);if(row)Object.assign(row,{headers:e.timestamp,http:!!(row.http||e.response.fromDiskCache),sw:e.response.fromServiceWorker,status:e.response.status});});
 cdp.on('Network.loadingFinished',e=>{const row=records.get(e.requestId);if(row)Object.assign(row,{end:e.timestamp,bytes:e.encodedDataLength});});
 context.on('request',r=>{if(r.serviceWorker())swRequests.push(r.url());});
 return {context,page,records,swRequests,shape,
   waterfall:()=>[...records.values()].map(({start,end,...r})=>({...r,start:Math.round((start-instant)*1000),end:end?Math.round((end-instant)*1000):null}))};
}
const go=(p,hash)=>p.goto(url(hash),{waitUntil:'domcontentloaded',timeout});
const exact=async(p,id,standalone=false)=>{
 const result=await p.waitForFunction(({id,standalone})=>{
  const f=document.querySelector('#reader'),d=standalone?document:f?.contentDocument;
  if(!d||(!standalone&&f.hidden))return false;
  const v=d.querySelector('.study-card:not([hidden]) [data-verse-id="'+id+'"]:not([hidden]) .layer-direct:not([hidden])');
  return v?.textContent.trim()&&v.getClientRects().length?performance.now():false;
 },{id,standalone},{timeout});
 return result.jsonValue();
};
async function snap(p){
 return p.evaluate(()=>{
  const f=document.querySelector('#reader')?.contentWindow||window;
  const perf=w=>w.performance.getEntriesByType('resource').map(e=>({url:e.name,ms:e.responseEnd,bytes:e.transferSize,worker:e.workerStart>0}));
  return {time:performance.now(),longTasks:window.longTasks||[],
      scriptReady:f.directBibleFirstScripture??null,controlled:!!f.navigator.serviceWorker?.controller,
      offline:f.document.querySelector('#offline-status')?.textContent,
      shell:perf(window),frame:f===window?[]:perf(f)};
 });
}
const now=p=>p.evaluate(()=>performance.now());
const direct=async(c,key)=>{
 await go(c.page,routes[key]);const text=await exact(c.page,ids[key]);
 const s=await snap(c.page);return {text,s,traffic:c.waterfall()};
};
async function picker(c){
 const p=c.page;
 await go(p,'');await p.locator('#quick-picker').click();
 const grid=p.locator('#picker-grid');
 await grid.getByRole('button',{name:'Old Testament',exact:true}).click();
 const t=await now(p);
 await grid.getByRole('button',{name:'Isaiah',exact:true}).click();
 const chapter=grid.getByRole('button',{name:'53',exact:true});
 await chapter.waitFor({timeout});const chapterMs=(await now(p))-t;await chapter.click({timeout});
 const verse=grid.getByRole('button',{name:'11',exact:true});
 await verse.waitFor({timeout});const verseMs=(await now(p))-t;await verse.click({timeout});
 const text=(await exact(p,ids.isa))-t;
 return {text,chapterMs,verseMs,s:await snap(p),traffic:c.waterfall()};
}
async function ready(p){
 await p.waitForFunction(()=>{
  const f=document.querySelector('#reader')?.contentWindow||window;
  return !!f.navigator.serviceWorker.controller&&f.document.querySelector('#offline-status')?.textContent.includes('Offline Scripture ready');
 },{},{timeout:90000});return now(p);
}
async function bench(){
 const out={};
 let c=await client('block',true);
 try{
  out.isa=await direct(c,'isa');
  let t=await now(c.page);
  await frame(c.page).locator('#verse-select').selectOption('12');
  out.within=(await exact(c.page,'mt/wlc/Isa/53/12'))-t;
  t=await now(c.page);
  await frame(c.page).locator('#book-select').selectOption('Jeremiah');
  out.switchJer=(await exact(c.page,ids.jer))-t;
  await c.page.goto('about:blank');out.warm=await direct(c,'isa');
 }finally{await c.context.close();}
 for(const key of ['picker','gen','jer']){
  c=await client('block',true);
  try{out[key]=key==='picker'?await picker(c):await direct(c,key);}
  finally{await c.context.close();}
 }
 c=await client('allow');
 try{
  out.workerCold=await direct(c,'isa');
  out.workerReady=await ready(c.page);
  out.earlyWorkerRequests=c.swRequests.length;
  await c.shape();await c.page.reload({waitUntil:'domcontentloaded',timeout});
  out.workerReload={text:await exact(c.page,ids.isa),s:await snap(c.page),traffic:c.waterfall()};
  await c.context.setOffline(true);
  const t=await now(c.page);
  await frame(c.page).locator('#book-select').selectOption('Obadiah');
  out.workerOffline=(await exact(c.page,'mt/wlc/Obad/1/1'))-t;
  const newTab=await c.context.newPage();
  await newTab.goto(url('ot/#ref=Isaiah+53%3A11'),{waitUntil:'domcontentloaded',timeout});
  out.standaloneOfflineRestart=await exact(newTab,ids.isa,true);
 }finally{await c.context.close();}
 return out;
}
function corpusRows(idList) {
 const corpus=join(dir,'ot','corpus');
 const idx=JSON.parse(readFileSync(join(corpus,'index.json')));
 const seen=new Map();
 for(const id of idList){
  const pos=idx.navigation.findIndex(v=>v.id===id);
  const filename=idx.parts.verses[idx.passageParts[pos]].file;
  if(!seen.has(filename))seen.set(filename,JSON.parse(gunzipSync(readFileSync(join(corpus,filename)))));
  assert.ok(seen.get(filename).some(v=>v.id===id));
 }
 return {idx,rows:[...seen.values()].flat().filter(v=>idList.includes(v.id))};
}
async function links(p,row){
 const f=frame(p), section=f.locator(idSel(row.id));
 assert.equal(await section.locator('.layer-direct').textContent(),row.layers.direct.text);
 assert.equal(await section.locator('.layer-original').textContent(),row.source_text);
 const components=row.source_tokens.flatMap(t=>t.components?.length?t.components:[t]);
 const direct=new Set(row.layers.direct.tokens.filter(t=>t.kind!=='punctuation').map(t=>t.id));
 const original=new Set(components.filter(t=>t.kind!=='punctuation').map(t=>t.id));
 const edge=row.edges.find(e=>e.target_layer==='direct'&&e.source_ids.some(id=>original.has(id))&&e.target_ids.some(id=>direct.has(id)));
 assert.ok(edge);
 const source=edge.source_ids.find(id=>original.has(id)),target=edge.target_ids.find(id=>direct.has(id));
 const sourceBtn=section.locator('[data-token="'+source+'"]');
 const targetBtn=section.locator('[data-token="'+target+'"]');
 await sourceBtn.focus();assert.match(await targetBtn.getAttribute('class'),/\bactive\b/);
 await targetBtn.focus();assert.match(await sourceBtn.getAttribute('class'),/\bactive\b/);
}
async function prove(){
 const both=[ids.isa,'lxx/swete/Isa/53/11'];
 const {idx,rows}=corpusRows(both);
 const exactName=idx.parts.verses[idx.passageParts[idx.navigation.findIndex(v=>v.id===ids.isa)]].file;
 const blocked=[],requests=[],check=[];
 let c=await client();
 try{
  await c.context.route('**/*',r=>{
   const file=new URL(r.request().url()).pathname.split('/').at(-1);
   if(/^verses-/.test(file)&&file!==exactName||/alexandrinus|leningrad|ot-lexicon/.test(file)&&file!=='lexicon.mjs'){blocked.push(file);return r.abort();}
   if(/^verses-/.test(file))requests.push(file);return r.continue();
  });
  await direct(c,'isa');
  for(const row of rows)await links(c.page,row);
  assert.deepEqual(requests,[exactName]);assert.deepEqual(blocked,[]);
  assert.equal(c.waterfall().filter(r=>r.url.endsWith('/corpus/index.json')).length,1);
  check.push('exact text and both alignment directions for Hebrew and Greek; one index and one selected shard, unrelated requests forbidden');
 }finally{await c.context.close();}
 c=await client();
 try{
  const seen=[];
  await c.context.route('**/corpus/verses-*.json.gz',r=>{
   const name=new URL(r.request().url()).pathname.split('/').at(-1);
   seen.push(name);
   return name===exactName?r.continue():r.abort();
  });
  await picker(c);
  assert.deepEqual(seen,[exactName]);
  check.push('cold picker shows Isaiah while every Genesis shard is forbidden');
 }finally{await c.context.close();}
 c=await client();
 try{
  await go(c.page,'#ot/joel/3/1');await exact(c.page,'mt/wlc/Joel/3/1');
  await frame(c.page).locator(idSel('lxx/swete/Joel/2/28')).waitFor({timeout});
  const range='#ot/range?'+new URLSearchParams({ref:'Genesis 50:26, Exodus 1:1',reading:'parallel',tradition:'mt'});
  await go(c.page,range);
  for(const id of ['mt/wlc/Gen/50/26','lxx/swete/Gen/50/26','mt/wlc/Exod/1/1','lxx/swete/Exod/1/1'])await frame(c.page).locator(idSel(id)).waitFor({timeout});
  await c.page.waitForFunction(()=>location.hash.startsWith('#ot/range?'));
  await c.page.reload({waitUntil:'domcontentloaded',timeout});
  for(const id of ['mt/wlc/Gen/50/26','lxx/swete/Gen/50/26','mt/wlc/Exod/1/1','lxx/swete/Exod/1/1'])await frame(c.page).locator(idSel(id)).waitFor({timeout});
  check.push('differing native verse labels, plus reloadable native mapping in a two-book range');
 }finally{await c.context.close();}
 for(const error of ['missing','corrupt']){
  c=await client();
  try{
   await c.context.route('**/'+exactName,async r=>{
    if(error==='missing')return r.fulfill({status:404,body:'not found'});
    const row={...rows[0],layers:{direct:{text:'corrupt text'}}};
    const {gzipSync}=await import('node:zlib');
    return r.fulfill({status:200,body:gzipSync(JSON.stringify([row]))});
   });
   await go(c.page,routes.isa);
   const message=frame(c.page).locator('#scripture-loading');
   await message.getByRole('button',{name:'Retry'}).waitFor({timeout});
   assert.match(await message.innerText(),error==='missing'?/HTTP 404/:/checksum mismatch/);
   assert.equal(await frame(c.page).locator(idSel(ids.isa)).count(),0);
   check.push('required shard '+error+' rejected before any verse rendered');
  }finally{await c.context.close();}
 }
 c=await client();
 try{
  let started,release;
  const sent=new Promise(r=>started=r),held=new Promise(r=>release=r);
  await c.context.route('**/'+exactName,async r=>{started();await held;return r.continue();});
  await go(c.page,routes.isa);await Promise.race([sent,new Promise((_,rej)=>setTimeout(()=>rej(Error('Isaiah not requested')),10000).unref())]);
  await frame(c.page).locator('#book-select').selectOption('Jeremiah');
  await exact(c.page,ids.jer);
  const isDone=c.page.waitForResponse(r=>r.url().endsWith(exactName));
  release();
  await isDone;
  await c.page.waitForTimeout(150);
  assert.equal(await frame(c.page).locator(idSel(ids.isa)).count(),0);
  check.push('held obsolete Isaiah response cannot replace newer Jeremiah selection');
 }finally{await c.context.close();}
 c=await client();
 try{
  await c.context.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/,r=>r.abort()); // no external manuscript-photo dependency
  await go(c.page,'#ot/isaiah/53/11?manuscripts=leningrad,alexandrinus');await exact(c.page,ids.isa);
  for(const label of ['Codex Alexandrinus manuscript','Leningrad Codex manuscript'])
   await frame(c.page).locator('[aria-label="'+label+'"]').waitFor({timeout});
  await c.page.waitForFunction(()=>{
   const d=document.querySelector('#reader')?.contentDocument;
   return [...d.querySelectorAll('.ms-panel[aria-label]')].filter(x=>x.textContent&&!/Locating manuscript|Loading independent/.test(x.textContent)).length>=2;
  },{},{timeout:12000});
  check.push('both enabled manuscript viewers initialized without blocking Scripture; external image bytes intentionally not tested');
 }finally{await c.context.close();}
 c=await client();
 try{
  let release;const held=new Promise(r=>release=r);
  await c.context.route('**/manuscript-engine/alexandrinus.mjs',async r=>{await held;return r.continue();});
  await c.context.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/,r=>r.abort());
  await go(c.page,'#ot/isaiah/53');await exact(c.page,ids.isa);
  await frame(c.page).locator('#show-leningrad').check();
  await frame(c.page).locator('#show-alexandrinus').check();
  for(const tr of ['mt','lxx']){
   const slots=frame(c.page).locator('.study-card [data-tradition="'+tr+'"] .db-inline-manuscript');
   assert.ok(await slots.count()>1);
   assert.ok(await slots.evaluateAll(nodes=>nodes.every(n=>n.dataset.nativeId===n.parentElement.dataset.verseId)));
  }
  release();
  check.push('native chapter manuscript slots mount for both traditions even while the optional Greek module is held');
 }finally{await c.context.close();}
 console.log(check.map(x=>'PASS '+x).join('\n'));
}
async function offlineLifecycle(){
 // Insert a deterministic interrupted-install fault into a disposable worker
 // after its first cache batch. No deployed worker is modified.
 assert.match(dir,/^\/tmp\//);
 const profile=mkdtempSync(join(tmpdir(),'directbible-offline-profile-'));
 const workerFile=join(dir,'ot','sw.js');
 const original=readFileSync(workerFile,'utf8');
 const swap=text=>{writeFileSync(workerFile+'.test-new',text);renameSync(workerFile+'.test-new',workerFile);};
 let context;
 const launch=()=>chromium.launchPersistentContext(profile,{...mobile,headless:true});
 try{
  context=await launch();const p=context.pages()[0];
  const workerRequests=[];
  context.on('request',r=>{if(r.serviceWorker())workerRequests.push(r.url())});
  await p.goto(url('ot/#ref=Isaiah+53%3A11'),{waitUntil:'domcontentloaded',timeout});
  await exact(p,ids.isa,true);
  const readyBefore=await p.locator('#offline-status').innerText();
  assert.doesNotMatch(readyBefore,/Offline Scripture ready/);
  await ready(p);
  const complete=await p.evaluate(async()=>{
   const names=await caches.keys();const name=names.find(n=>n.includes('-startup-'));
   return {name,keys:(await (await caches.open(name)).keys()).length};
  });
  assert.ok(complete.keys>200);
  assert.ok(workerRequests.some(x=>x.endsWith('/ot-lexicon-g.json')));
  const anchor="await cache.addAll(CORE.slice(i,i+4).map(url=>new Request(url,{cache:'reload'})));";
  assert.ok(original.includes(anchor));
  const replacement=original.replace(/-startup-([0-9a-f]+)-reader-/,'-startup-interrupted-test-$1-reader-')
     .replace(anchor,anchor+";await new Promise(resolve=>setTimeout(resolve,4500));throw Error('disposable interrupted-install test');");
  assert.notEqual(replacement,original);
  swap(replacement);
  await p.evaluate(async()=>{
   const registration=await navigator.serviceWorker.getRegistration();
   window.testReplacementState='waiting for update';
   const watch=()=>{
    const worker=registration.installing;
    if(worker){window.testReplacementState=worker.state;worker.addEventListener('statechange',()=>window.testReplacementState=worker.state);}
   };
   registration.addEventListener('updatefound',watch);
   await registration.update();
   if(window.testReplacementState==='waiting for update')watch();
  });
  await p.waitForFunction(()=>window.testReplacementState==='installing',{},{timeout:10000});
  assert.equal(await p.evaluate(name=>caches.has(name),complete.name),true);
  await p.waitForFunction(()=>window.testReplacementState==='redundant',{},{timeout:16000});
  assert.deepEqual(await p.evaluate(()=>caches.keys()),[complete.name]);
  await context.close();context=null;
  swap(original);
  // Restart the browser process using the same profile and disconnect network.
  context=await launch();await context.setOffline(true);
  const hold=context.pages()[0];
  await hold.goto(url('ot/#ref=Isaiah+53%3A11'),{waitUntil:'domcontentloaded',timeout});
  await exact(hold,ids.isa,true);
  await hold.locator('#book-select').selectOption('Obadiah');
  await exact(hold,'mt/wlc/Obad/1/1',true);
  console.log('PASS offline status remained pending, installed '+complete.keys+' entries, failed update preserved last complete cache, independent offline browser restart showed Isaiah and an unvisited book.');
 }finally{
  await context?.close();
  swap(original);rmSync(profile,{force:true,recursive:true});
 }
}
try{
 if(mode==='bench') {
  const out=await bench();
  writeFileSync(args[2],JSON.stringify(out,null,2));
  console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k,v])=>[k,typeof v==='object'?v.text:v])),null,2));
 } else if(mode==='prove') await prove();
 else if(mode==='offline') await offlineLifecycle();
 else throw Error('Choose bench, prove or offline');
}finally{await browser.close();}
