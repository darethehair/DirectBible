const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const base='http://127.0.0.1:8767/';
async function start(){
 const child=spawn('python3',['-m','http.server','8767','--bind','127.0.0.1','--directory','preview'],{stdio:'ignore'});
 for(let n=0;;n++){
  try{if((await fetch(base)).ok)return child}catch{}
  if(n>=100){child.kill();throw Error('Preview server failed to start')}
  await new Promise(r=>setTimeout(r,100));
 }
}
(async()=>{
 const browser=await chromium.launch({headless:true});
 let server;
 try{
  server=await start();
  const ctx=await browser.newContext({viewport:{width:1200,height:900}});
  await ctx.route('https://**/*',r=>r.abort());
  const page=await ctx.newPage();
  page.on('pageerror',e=>console.log('OT page error:',e.message));
  await page.goto(base);
  await page.locator('#reader-controls').waitFor({state:'visible'});
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:180000});
  const cacheInfo=await page.evaluate(async()=>{
   const reg=await navigator.serviceWorker.ready;
   const keys=(await caches.keys()).filter(k=>k.startsWith('dgt-ot-core-'));
   const cache=await caches.open(keys[0]);
   const index=await cache.match(new URL('corpus/index.json',reg.scope).href);
   if(!index)throw Error('Missing corpus index');
   const parts=Object.values((await index.json()).parts).flat();
   const missing=[];
   for(const part of parts)if(!await cache.match(new URL('corpus/'+part.file,reg.scope).href))missing.push(part.file);
   return {scope:reg.scope,parts:parts.length,missing};
  });
  assert.ok(cacheInfo.parts>0);assert.deepEqual(cacheInfo.missing,[]);
  console.log('All OT corpus partitions cached:',JSON.stringify(cacheInfo));
  assert.ok(await page.evaluate(async()=>!!await caches.match('ot-lexicon-h.json')&&!!await caches.match('ot-lexicon-g.json')),'Both dictionary files must be cached');
  const stopped=once(server,'exit');server.kill();await stopped;
  await assert.rejects(fetch(base+'?offline-probe=1',{cache:'no-store'}));
  const offline=await ctx.newPage();
  const response=await offline.goto(base+'?offline-test=1');
  assert.ok(response?.fromServiceWorker());
  await offline.locator('#reader-controls').waitFor({state:'visible'});
  await offline.locator('#passage-query').fill('Exodus 1:1');
  await offline.locator('#find-passage').click();
  await offline.waitForFunction(()=>/Exo(?:dus)?\s+1:1/i.test(document.querySelector('.study-card:not([hidden])')?.innerText||''),{},{timeout:30000});
  await offline.locator('#reading-mode').selectOption('parallel');
  const box=offline.locator('#quickWordInfo');
  for(const tr of ['mt','lxx']){
   const section=offline.locator('.study-card:not([hidden]) section[data-tradition="'+tr+'"]:not([hidden])').first();
   const word=section.locator('.layer-original button[data-token]').first();
   await word.click();await box.locator('.word-detail-entry').first().waitFor();
   assert.ok(await box.getByRole('button',{name:'Find this exact word',exact:true}).count());
   await box.getByRole('button',{name:'Close',exact:true}).click();
  }
  const word=offline.locator('.study-card:not([hidden]) section[data-tradition="mt"] .layer-original button[data-token]').first();
  await word.click();await box.getByRole('button',{name:'Find this exact word',exact:true}).first().click();
  await offline.waitForFunction(()=>/matching native verses/.test(document.querySelector('#word-status')?.textContent||''),{},{timeout:120000});
  console.log('Offline OT cold startup, unread book, parallel MT/LXX word study and whole-corpus search passed');
  const dict=await offline.evaluate(async()=>Promise.all(['h','g'].map(async k=>{const r=await fetch('ot-lexicon-'+k+'.json');const d=await r.json();return r.ok&&d.schema===1&&Object.keys(d.entries).length>4000})));
  assert.deepEqual(dict,[true,true]);console.log('Both OT dictionaries retrieved with server stopped');
  await offline.reload();await offline.locator('#reader-controls').waitFor({state:'visible'});
  await offline.locator('.study-card:not([hidden]) .layer-original button[data-token]').first().waitFor();
  server=await start();
  await offline.reload();await offline.locator('#reader-controls').waitFor({state:'visible'});
  const version=await offline.evaluate(async()=>{const r=await fetch('version.json',{cache:'no-store'});return r.ok&&(await r.json()).commit});
  assert.match(version,/^[a-f0-9]{40}$/);
  console.log('OT offline reload and reconnection passed');
 }finally{if(server&&server.exitCode===null&&server.signalCode===null)server.kill();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
