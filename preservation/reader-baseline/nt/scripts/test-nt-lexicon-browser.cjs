const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
// Keep the regression tied to the actual release cache, not a duplicated version.
const expectedCache=readFileSync(join(__dirname,'../sw.js'),'utf8').match(/^const CACHE=['"]([^'"]+)['"];$/m)?.[1];
assert.match(expectedCache||'',/^dgtbible-v\d+$/,'Service worker cache version missing');
const base='http://127.0.0.1:8766/';
(async()=>{
 const browser=await chromium.launch({headless:true});
 let server=spawn('python',['-m','http.server','8766','--bind','127.0.0.1'],{stdio:'ignore'});
 try{
  for(let n=0;;n++){try{if((await fetch(base)).ok)break}catch{}if(n>=100)throw Error('Offline-test server did not start');await new Promise(r=>setTimeout(r,100))}
  const ctx=await browser.newContext({viewport:{width:1200,height:900}});
  await ctx.route('https://**/*',route=>route.abort());
  const page=await ctx.newPage();
  page.on('pageerror',e=>console.log('Reader error:',e.message));
  page.on('requestfailed',r=>console.log('Reader request failed:',r.url(),r.failure()?.errorText));
  await page.goto(base+'#john.1.1');
  const word=page.locator('#greek .align-token[data-ids="w5"]'),box=page.locator('#quickWordInfo');
  await word.click();
  await box.locator('.lexicon-meaning').first().waitFor();
  assert.match(await box.locator('.lexicon-meaning').first().innerText(),/λ[όό]γος/i);
  const link=box.getByRole('link',{name:'Strong’s G3056',exact:true});
  assert.equal(await link.getAttribute('href'),'https://biblehub.com/greek/3056.htm');
  assert.equal(await link.getAttribute('target'),'_blank');
  const step=box.getByRole('link',{name:'STEP Bible word study',exact:true});
  const stepUrl=new URL(await step.getAttribute('href'));
  assert.equal(stepUrl.origin,'https://www.stepbible.org');
  assert.equal(stepUrl.searchParams.get('q'),'version=SBLG|strong=G3056');
  assert.equal(await step.getAttribute('target'),'_blank');
  await box.locator('.lexicon-definition summary').first().click();
  assert.ok(await box.locator('.lexicon-definition[open]>div').first().innerText());
  await box.getByRole('button',{name:'Close',exact:true}).click();
  // Ensure service worker completed the new cache, not merely in-memory fetch.
  await page.waitForFunction(async()=>!!navigator.serviceWorker.controller&&!!await caches.match(new URL('nt-lexicon.json',location.href).href)&&!!await caches.match(new URL('concordance-index.json',location.href).href),{},{timeout:90000});
  const cached=await page.evaluate(async expectedCache=>{
   const reg=await navigator.serviceWorker.ready;
   const names=await caches.keys();
   if(!names.includes(expectedCache))throw Error('Expected activated cache '+expectedCache+'; found '+names.join(', '));
   const cache=await caches.open(expectedCache);
   const result={scope:reg.scope,controller:navigator.serviceWorker.controller?.scriptURL};
   for(const path of ['./','index.html','app.js','concordance.js','concordance-index.json','nt-lexicon.json','data/john/01.json']){
    const response=await cache.match(new URL(path,reg.scope).href);
    result[path]=response?{status:response.status,url:response.url,type:response.type}:null;
   }
   return result;
  },expectedCache);
  console.log('Activated service worker cache:',JSON.stringify(cached));
  for(const path of ['./','index.html','app.js','concordance.js','concordance-index.json','nt-lexicon.json','data/john/01.json'])assert.equal(cached[path]?.status,200,'Missing cache asset: '+path);
  const probe=await ctx.newPage();
  const onlineResponse=await probe.goto(base+'?online-probe=1#john.1.1');
  assert.ok(onlineResponse?.fromServiceWorker(),'Fresh online navigation not intercepted by active worker');
  await probe.close();
  // Stop a dedicated HTTP server. This tests actual network failure, without
  // DevTools offline emulation's inconsistent treatment of navigation requests.
  const stopped=once(server,'exit');server.kill();await stopped;
  await assert.rejects(fetch(base+'?uncached-probe=1',{cache:'no-store'}));
  const cachedFetch=await page.evaluate(async()=>{
   const r=await fetch('nt-lexicon.json',{cache:'no-store'});
   return {status:r.status,hasLogos:!!(await r.json()).entries.G3056};
  });
  assert.deepEqual(cachedFetch,{status:200,hasLogos:true});
  console.log('Dictionary fetched from service worker after server stopped');
  const offline=await ctx.newPage();
  offline.on('requestfailed',r=>console.log('Offline request failed:',r.url(),r.failure()?.errorText));
  offline.on('pageerror',e=>console.log('Offline reader error:',e.message));
  const response=await offline.goto(base+'?offline-test=1#john.1.1',{waitUntil:'domcontentloaded'});
  assert.ok(response?.fromServiceWorker(),'Offline navigation must be served by the service worker');
  const offlineWord=offline.locator('#greek .align-token[data-ids="w5"]'),offlineBox=offline.locator('#quickWordInfo');
  await offlineWord.click();await offlineBox.locator('.lexicon-meaning').first().waitFor();
  assert.match(await offlineBox.locator('.lexicon-meaning').first().innerText(),/λ[όό]γος/i);
  assert.ok(await offlineBox.getByRole('button',{name:'Find all related forms',exact:true}).count());
  await offline.reload({waitUntil:'domcontentloaded'});
  await offlineWord.click();await offlineBox.locator('.lexicon-meaning').first().waitFor();
  console.log('Verified dictionary lookup, external link, cold offline navigation and offline reload with HTTP server stopped');
  await offline.goto(base+'#acts.19.21');
  await offline.waitForFunction(()=>document.querySelector('#reference')?.textContent.includes('Acts 19:21'));
  const rome=offline.locator('#greek .align-token[data-ids="w29"]');
  await rome.click();
  await offlineBox.getByRole('button',{name:'Show map: Rome',exact:true}).click();
  await offline.frameLocator('#geographyFrame').locator('#map[data-place-name="Rome"]').waitFor({state:'visible',timeout:30000});
  await offline.locator('#closeGeography').click();
  await offline.locator('#showManuscript').check();
  await offline.waitForFunction(()=>document.querySelector('#manuscriptContent')?.textContent.includes('Manuscript unavailable'));
  assert.ok(await rome.isVisible());
  await offline.locator('#showManuscript').uncheck();
  console.log('Offline unread chapter, map and graceful manuscript failure passed');
  const timeline=await ctx.newPage();
  const timelineResponse=await timeline.goto(base+'timeline/index.html?ref=acts.19.21');
  assert.ok(timelineResponse?.fromServiceWorker());
  await timeline.locator('#chart text').first().waitFor();
  assert.match(await timeline.locator('#summary').innerText(),/Estimated composition/);
  await timeline.close();
  await assert.rejects(offline.evaluate(()=>fetch('missing-offline-test.json',{cache:'no-store'})));
  console.log('Offline timeline query and missing resource handling passed');
  server=spawn('python',['-m','http.server','8766','--bind','127.0.0.1'],{stdio:'ignore'});
  for(let n=0;;n++){try{if((await fetch(base)).ok)break}catch{}if(n>=100)throw Error('Recovery server did not start');await new Promise(r=>setTimeout(r,100))}
  await offline.reload({waitUntil:'domcontentloaded'});
  await offline.locator('#greek .align-token').first().waitFor();
  assert.ok(await offline.evaluate(async()=>{const r=await fetch('nt-lexicon.json',{cache:'no-store'});return r.ok&&!!(await r.json()).entries.G3056}));
  console.log('Reader recovered after network returned');
 }finally{if(server.exitCode===null&&server.signalCode===null)server.kill();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
