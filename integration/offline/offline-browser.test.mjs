import {verifyDssOffline} from './dss-offline-browser.test.mjs';
import {execFileSync} from 'node:child_process';
import {createServer,request as httpRequest} from 'node:http';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRecordedFixtures,removeRecordedFixtures,verifyDownloadBooks,verifyDownloadedPlayback} from './recorded-offline.test.mjs';
import {verifyPronunciationFinal} from '../pronunciation-final.test.mjs';
import {verifyUnifiedSearch} from './word-search-browser.test.mjs';
import {verifyLookupResolver,verifyGroupedOfflineIO} from './grouped-lookup.test.mjs';
import {gunzipSync} from 'node:zlib';
import {verifyFinalReaderParity} from './reader-parity-final.test.mjs';
import {verifyCorrectedStreams} from '../official-stream.test.mjs';
import {verifyOfflineWelcomeIntro} from '../welcome-intro.test.mjs';
import {verifyOfflineScrollPublication} from '../scroll-publication-browser.test.mjs';
import {verifyGreekReader} from '../greek-script-browser.test.mjs';
import {verifyEnglishReader} from '../english-font-browser.test.mjs';
import {verifyBuiltinEnglish} from '../builtin-english-browser.test.mjs';
// The browser's emulation alone can leak network access through service-worker
// requests after opening/closing a PDF popup. Give the selective OT test its
// own exact-byte gateway and actually close its listener after cache preparation.
async function verifyOfflineQuickViews(frame,initial){
 const mode=frame.locator('#db-quick-view'),focus=frame.locator('#db-focus-reading');
 await mode.filter({hasText:initial}).waitFor();await focus.click();await frame.locator('body.db-focus-reading').waitFor();
 await mode.click();await mode.filter({hasText:initial==='Study'?'Compact':'Study'}).waitFor();
 await mode.click();await mode.filter({hasText:initial}).waitFor();await focus.click();await frame.locator('body:not(.db-focus-reading)').waitFor();
}
async function createOfflineBoundary(sourceRoot){
 const source=new URL(sourceRoot);assert.equal(source.protocol,'http:');
 const server=createServer((req,res)=>{
  try{
   const target=new URL(req.url,source);assert.equal(target.origin,source.origin);
   const upstream=httpRequest(target,{method:req.method,headers:{...req.headers,host:source.host}},r=>{
    res.writeHead(r.statusCode,r.headers);r.pipe(res);
   });
   upstream.on('error',()=>res.destroy());res.on('close',()=>upstream.destroy());req.pipe(upstream);
  }catch{res.destroy()}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 const url='http://127.0.0.1:'+server.address().port+'/';
 let disconnected=false;
 return {url,disconnect:async()=>{
  if(disconnected)return;disconnected=true;
  await new Promise(resolve=>{server.close(resolve);server.closeAllConnections()});
 }};
}
async function assertOfflineBoundary(page){
 const reachable=await page.evaluate(async()=>{try{await fetch('uncached-offline-test-probe-'+Date.now(),{cache:'no-store'});return true}catch{return false}});
 assert.equal(reachable,false,'Disconnected test unexpectedly reached an uncached network resource');
}
// Runs on the exact final staged app after the existing native/editorial and
// live narration tests. Does not modify or replace any of those checks.
console.log(execFileSync(process.execPath,['integration/offline/model-files.test.mjs'],{encoding:'utf8'}).trim());
console.log(execFileSync('python3',['integration/offline/native-prerequisites.test.py'],{encoding:'utf8'}).trim());
const root=process.env.DIRECTBIBLE_URL;
assert.ok(root,'Expected existing CI HTTP fixture');
// Deterministic resolver checks run against the actual final staged corpus.
const sourceBase=root.endsWith('/')?root:root+'/';
const fetchChecked=async p=>{const r=await fetch(new URL(p,sourceBase));assert.ok(r.ok,'staged '+p);return r};
const [stagedHTML,stagedNT,stagedBooks,stagedOT]=await Promise.all([
 fetchChecked('index.html').then(r=>r.text()),fetchChecked('nt/scripture-index.json').then(r=>r.json()),fetchChecked('nt/data/books.json').then(r=>r.json()),fetchChecked('ot/corpus/index.json').then(r=>r.json())
]);
const stagedMappings=(await Promise.all(stagedOT.parts.correspondence.map(async part=>{const r=await fetchChecked('ot/corpus/'+part.file),b=Buffer.from(await r.arrayBuffer()),rows=JSON.parse(b[0]===0x1f?gunzipSync(b):b);assert.equal(rows.length,part.count);return rows}))).flat();
assert.equal(verifyLookupResolver(stagedHTML,stagedNT,stagedBooks,stagedOT,stagedMappings),15);
assert.equal(await verifyGroupedOfflineIO(stagedHTML,stagedNT,stagedOT),true);

const browser=await chromium.launch({headless:true});
// The reader is the ordinary entry point; welcome/quick picker no longer
// duplicate the full panel. Keep the independent warning recovery path.
async function openReaderOffline(p,base=root){
 await p.goto(base+'#nt/jude/1?view=compact');
 const f=p.frameLocator('#reader');await f.getByText(/Jude, a servant of Jesus Christ/).filter({visible:true}).first().waitFor({timeout:30000});
 const settings=f.locator('#db-settings');await settings.waitFor({timeout:30000});
 if(!await settings.evaluate(x=>x.open))await settings.locator(':scope > summary').click();
 const box=settings.locator('#db-offline-availability');await box.waitFor({timeout:30000});
 if(!await box.evaluate(x=>x.open))await box.locator(':scope > summary').click();
 return box;
}

try{
 await verifyCorrectedStreams(browser,sourceBase);
 const ntBoundary=await createOfflineBoundary(root);const ntRoot=ntBoundary.url;
 const partial=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'allow'});
 try{
  const p=await partial.newPage();p.on('dialog',d=>d.accept());await p.goto(ntRoot);await p.getByRole('button',{name:/Continue reading/}).waitFor();
  assert.equal(await p.locator('#db-offline-availability').count(),0,'Welcome page should not contain a standalone panel');
  await p.goto(ntRoot+'#picker');await p.locator('#picker:not([hidden])').waitFor();assert.equal(await p.locator('#db-offline-availability').count(),0,'Picker should not contain a standalone panel');
  const box=await openReaderOffline(p,ntRoot);
  await box.getByRole('button',{name:'Prepare New Testament only',exact:true}).click();
  await box.getByText(/Verified New Testament offline package/).waitFor({timeout:120000});
  const proof=await p.evaluate(async()=>{
   const inv=await(await fetch('offline-inventory.json')).json(),base=new URL('./',location.href);
   const key=(await caches.keys()).find(k=>k.startsWith('directbible-root-'+inv.version+'-'));const cache=await caches.open(key);
   const stored=new Set((await cache.keys()).map(r=>new URL(r.url).pathname.slice(base.pathname.length)));
   const selected=inv.files.filter(f=>!f.optional&&f.packages.includes('nt'));
   return {allPresent:selected.every(f=>stored.has(f.path)),unselected:inv.files.filter(f=>!f.optional&&!f.packages.includes('nt')&&stored.has(f.path)).length,optional:inv.files.filter(f=>f.optional&&stored.has(f.path)).length,selected:selected.length,whole:inv.packages.all.total};
  });
  assert.ok(proof.allPresent&&proof.selected<proof.whole);assert.equal(proof.unselected,0);assert.equal(proof.optional,0);
  await ntBoundary.disconnect();await partial.setOffline(true);await p.close();const q=await partial.newPage();await verifyOfflineWelcomeIntro(q,ntRoot);await q.goto(ntRoot+'#resources/methodology');await q.locator('#db-methodology-title').waitFor();assert.equal(await q.locator('#db-methodology h2').count(),11);await q.goto(ntRoot+'#picker');
  await q.goto(ntRoot+'#nt/john/18/31?papyrus=P52&papyrusmode=only');
  await q.frameLocator('#reader').locator('.db-papyrus-group').first().waitFor({timeout:45000});
  await q.goto(ntRoot+'#resources/papyrus?witness=P52');
  await q.locator('#db-papyrus-browser').getByText('Ancient papyrus text',{exact:true}).waitFor({timeout:30000});
  await q.goto(ntRoot+'#picker');

  await q.locator('#picker:not([hidden])').waitFor();assert.equal(await q.locator('#db-offline-availability').count(),0);
  const fresh=await openReaderOffline(q,ntRoot);await fresh.getByText(/Verified New Testament offline package/).waitFor({timeout:30000});
  await q.goto(ntRoot+'#nt/jude/1?view=compact');await q.frameLocator('#reader').getByText(/Jude, a servant of Jesus Christ/).filter({visible:true}).first().waitFor({timeout:30000});
  await verifyOfflineQuickViews(q.frameLocator('#reader'),'Study');
  // Actual offline NT-only mixed lookup must keep available NT text and report OT unavailable.
  assert.equal(await q.evaluate(()=>navigator.onLine),false);
  await q.goto(ntRoot+'#verses?'+new URLSearchParams({ref:'Jude 1:1, Genesis 1:1',reading:'mt'}));
  await q.locator('#cc-selection').filter({hasText:/distinct native verse/}).waitFor({timeout:30000});
  assert.match(await q.locator('#cc-selection').innerText(),/^1 distinct native verse\b/,await q.locator('#cc-lookup-issues').innerText());
  await q.locator('#cc-cards article[data-native-kind="nt"] .native-fragment').waitFor({timeout:30000});
  assert.match(await q.locator('#cc-lookup-issues').innerText(),/Genesis 1:1.*(?:unavailable|not downloaded|fetch)/i);
  assert.equal(await q.locator('#cc-cards article[data-native-kind="mt"]').count(),0);
  await q.goto(ntRoot+'#ot/genesis/1/1?reading=mt');await q.getByText(/not completely available offline/).first().waitFor({timeout:30000});
  await q.getByRole('button',{name:'Offline options',exact:true}).click();
  const recovery=q.getByRole('dialog',{name:'Offline options'});await recovery.getByText(/Verified New Testament offline package/).waitFor({timeout:30000});
  await recovery.getByRole('button',{name:'Close offline options'}).click();assert.equal(await recovery.isVisible(),false);


  const greekNT=await partial.newPage();try{await verifyGreekReader(greekNT,ntRoot,'nt',{offline:true});await assertOfflineBoundary(greekNT)}finally{await greekNT.close()}
  const englishNT=await partial.newPage();try{await verifyEnglishReader(englishNT,ntRoot,'nt',{offline:true,allFaces:false});await assertOfflineBoundary(englishNT)}finally{await englishNT.close()}
  console.log('Selective NT package exact dependency closure; no unselected or optional downloads; disconnected reader and unavailable OT warning verified');
 }finally{await partial.close();await ntBoundary.disconnect()}
 // Mirror the actual NT-only flow with a fresh OT-only context. A separate
 // package must not acquire unrelated NT chapters or optional images/models.
 const otBoundary=await createOfflineBoundary(root);const otRoot=otBoundary.url;
 const otPartial=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'allow'});
 try{
  const p=await otPartial.newPage();p.on('dialog',d=>d.accept());
  await p.goto(otRoot+'#ot/genesis/1/2?reading=parallel');
  const f=p.frameLocator('#reader');await f.getByText(/the earth was formless and empty/i).filter({visible:true}).first().waitFor({timeout:30000});
  const settings=f.locator('#db-settings');await settings.waitFor({timeout:30000});if(!await settings.evaluate(e=>e.open))await settings.locator(':scope > summary').click();
  const box=settings.locator('#db-offline-availability');await box.waitFor({timeout:30000});if(!await box.evaluate(e=>e.open))await box.locator(':scope > summary').click();
  await box.getByRole('button',{name:'Prepare Old Testament + Dead Sea Scrolls only',exact:true}).click();
  await box.getByText(/Verified Old Testament \+ Dead Sea Scrolls offline package/).waitFor({timeout:120000});
  const proof=await p.evaluate(async()=>{
   const inv=await(await fetch('offline-inventory.json')).json(),base=new URL('./',location.href);
   const key=(await caches.keys()).find(k=>k.startsWith('directbible-root-'+inv.version+'-'));const cache=await caches.open(key);
   const stored=new Set((await cache.keys()).map(r=>new URL(r.url).pathname.slice(base.pathname.length)));
   const selected=inv.files.filter(f=>!f.optional&&f.packages.includes('ot'));
   return {allPresent:selected.every(f=>stored.has(f.path)),unselected:inv.files.filter(f=>!f.optional&&!f.packages.includes('ot')&&stored.has(f.path)).length,optional:inv.files.filter(f=>f.optional&&stored.has(f.path)).length,selected:selected.length,whole:inv.files.filter(f=>!f.optional).length};
  });
  assert.ok(proof.allPresent&&proof.selected<proof.whole);assert.equal(proof.unselected,0);assert.equal(proof.optional,0);
  await otBoundary.disconnect();await otPartial.setOffline(true);await p.close();const q=await otPartial.newPage();
  await q.goto(otRoot+'#ot/genesis/1/2?reading=parallel');const ff=q.frameLocator('#reader');
  await ff.getByText(/the earth was formless and empty/i).filter({visible:true}).first().waitFor({timeout:30000});
  await ff.getByText(/the earth was unseen and unprepared/i).filter({visible:true}).first().waitFor({timeout:30000});
  assert.equal(await q.evaluate(()=>navigator.onLine),false);
  await verifyOfflineQuickViews(ff,'Compact');
  const qs=ff.locator('#db-settings');if(!await qs.evaluate(x=>x.open))await qs.locator(':scope > summary').click();
  await ff.locator('#db-home-top').click();await q.getByRole('link',{name:'About DirectBible',exact:true}).click();
  const about=q.frameLocator('#db-resource-frame');
  await about.getByRole('heading',{name:'Dedication',exact:true}).waitFor({timeout:30000});assert.match(await about.locator('#dedication').innerText(),/Soli Deo Gloria/);
  await about.getByRole('heading',{name:'Project authorship and reuse'}).waitFor();
  const mitNotice=about.locator('#project-authorship details');

  if(!await mitNotice.evaluate(el=>el.open))await mitNotice.locator('summary').click();
  await mitNotice.locator('pre').waitFor({state:'visible'});
  assert.match(await about.locator('#project-authorship pre').innerText(),/Copyright \(c\) 2026–2027 Darethehair/);
  await about.getByRole('link',{name:'Read our Translation Methodology and Principles'}).click();await q.locator('#db-methodology-title').waitFor();assert.equal(await q.locator('#db-methodology h2').count(),11);
  await q.locator('#db-home').click();await q.locator('#open-resources').click();await q.locator('#db-resources').waitFor();
  await q.locator('#resources-chart-oa').click();await q.locator('#oa-map .oa-stop').first().waitFor({timeout:30000});
  await q.locator('#db-home').click();await q.locator('#resume').click();await ff.getByText(/the earth was formless and empty/i).filter({visible:true}).first().waitFor({timeout:30000});

  await assertOfflineBoundary(q);
  await q.goto(otRoot+'#verses?'+new URLSearchParams({ref:'Genesis 1:1, Jude 1:1',reading:'parallel',scroll:'off'}));
  await q.locator('#cc-selection').filter({hasText:/^2 distinct native verses/}).waitFor({timeout:30000});
  await q.waitForFunction(()=>document.querySelectorAll('#cc-cards article .native-fragment').length===2,null,{timeout:30000});
  assert.deepEqual(await q.locator('#cc-cards article[data-native-id]').evaluateAll(xs=>xs.map(x=>x.dataset.nativeId)),['mt/wlc/Gen/1/1','lxx/swete/Gen/1/1']);
  assert.match(await q.locator('#cc-lookup-issues').innerText(),/Jude 1:1.*(?:unavailable|not downloaded|fetch)/i);
  await q.goto(otRoot+'#nt/jude/1/1');await q.getByText(/not completely available offline/).first().waitFor({timeout:30000});
  await q.getByRole('button',{name:'Offline options',exact:true}).click();
  const recovery=q.getByRole('dialog',{name:'Offline options'});await recovery.getByText(/Verified Old Testament \+ Dead Sea Scrolls offline package/).waitFor({timeout:30000});
  await recovery.getByRole('button',{name:'Close offline options'}).click();assert.equal(await recovery.isVisible(),false);
  console.log('Selective OT package exact closure, offline About and two-witness text, mixed lookup and unavailable NT warning verified');
  // Keep the original mixed-lookup test state independent of export popups.
  const scrollPage=await otPartial.newPage();
  try{await verifyOfflineScrollPublication(scrollPage,otRoot);await assertOfflineBoundary(scrollPage)}finally{await scrollPage.close()}
  const dssPage=await otPartial.newPage();try{await verifyDssOffline(dssPage,otRoot);await assertOfflineBoundary(dssPage)}finally{await dssPage.close()}
  const greekOT=await otPartial.newPage();try{await verifyGreekReader(greekOT,otRoot,'lxx',{offline:true});await assertOfflineBoundary(greekOT)}finally{await greekOT.close()}
  const englishOT=await otPartial.newPage();try{await verifyEnglishReader(englishOT,otRoot,'ot',{offline:true,allFaces:false});await assertOfflineBoundary(englishOT)}finally{await englishOT.close()}
 }finally{await otPartial.close();await otBoundary.disconnect()}
 const granular=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'allow'});
 try{
  let p=await granular.newPage();p.on('dialog',d=>d.accept());
  async function openPrefs(){const box=await openReaderOffline(p);const a=box.getByText('Choose individual offline resources',{exact:true});if(!await a.evaluate(x=>x.parentElement.open))await a.click();return box}
  let box=await openPrefs();await box.getByRole('button',{name:'Prepare App & fonts',exact:true}).click();await box.getByRole('button',{name:'Verify App & fonts',exact:true}).waitFor({timeout:120000});
  await box.getByRole('button',{name:'Prepare NT reading and study',exact:true}).click();await box.getByRole('button',{name:'Verify NT reading and study',exact:true}).waitFor({timeout:120000});
  const proof=await p.evaluate(async()=>{const inv=await(await fetch('offline-inventory.json')).json(),base=new URL('./',location.href),key=(await caches.keys()).find(k=>k.startsWith('directbible-root-'+inv.version+'-')),cache=await caches.open(key),stored=new Set((await cache.keys()).map(r=>new URL(r.url).pathname.slice(base.pathname.length)));return{all:inv.files.filter(f=>!f.optional&&f.packages.includes('nt-reading')).every(f=>stored.has(f.path)),concordance:stored.has('nt/concordance-index.json'),ot:stored.has('ot/corpus/index.json')}});
  assert.deepEqual(proof,{all:true,concordance:false,ot:false});
  await granular.setOffline(true);await p.close();p=await granular.newPage();await p.goto(root+'#nt/jude/1?view=compact');let f=p.frameLocator('#reader');await f.getByText(/Jude, a servant of Jesus Christ/).filter({visible:true}).first().waitFor({timeout:30000});
  const settings=f.locator('#db-settings');if(!await settings.evaluate(x=>x.open))await settings.locator(':scope > summary').click();const offline=f.locator('#db-offline-availability');await offline.locator(':scope > summary').click();await offline.getByText(/Verified NT reading and study offline package/).waitFor({timeout:30000});await offline.locator(':scope > summary').click();await f.getByRole('button',{name:'Current-reader word details',exact:true}).click();await f.locator('#wordQuery').fill('love');await f.getByRole('button',{name:'Find verses',exact:true}).click();await f.getByText(/concordance index is not completely available offline/i).waitFor({timeout:30000});
  // Existing native concordance remains explicitly unavailable; unified search
  // can use only the verified downloaded native NT reading records, with
  // all three other witness coverages honestly zero.
  const nativeWordDialog=f.locator('#labPanel');
  await nativeWordDialog.getByRole('button',{name:'Close',exact:true}).click();
  await nativeWordDialog.waitFor({state:'hidden'});
  await f.locator('#db-unified-word-search').click();
  const word=p.getByRole('dialog',{name:'Word Study / Concordance'});
  await word.locator('#db-word-query').fill('immanuel');
  await word.getByRole('button',{name:'Search',exact:true}).click();
  await word.getByText(/^1 matching native verse$/).waitFor({timeout:120000});
  assert.equal(await word.locator('#db-word-coverage').getByText(/Greek NT: Complete/).count(),1);
  assert.equal(await word.locator('#db-word-coverage').getByText(/Not searched/).count(),3);
  assert.equal(await word.locator('[data-native-id]').first().getAttribute('data-native-id'),'nt/matthew/1/23');
  await word.locator('[data-native-id]').getByRole('button',{name:'Aligned words'}).click();
  await word.locator('.ws-token').first().waitFor({timeout:20000});
  await word.getByRole('button',{name:'Done',exact:true}).click();
  await granular.setOffline(false);p.on('dialog',d=>d.accept());box=await openPrefs();await box.getByRole('button',{name:'Prepare NT concordance and search',exact:true}).click();await box.getByRole('button',{name:'Verify NT concordance and search',exact:true}).waitFor({timeout:120000});
  await granular.setOffline(true);await p.close();p=await granular.newPage();await p.goto(root+'#nt/jude/1?view=compact');f=p.frameLocator('#reader');await f.getByText(/Jude, a servant of Jesus Christ/).filter({visible:true}).first().waitFor({timeout:30000});if(!await f.locator('#db-settings').evaluate(x=>x.open))await f.locator('#db-settings > summary').click();await f.getByRole('button',{name:'Current-reader word details',exact:true}).click();await f.locator('#wordQuery').fill('love');await f.getByRole('button',{name:'Find verses',exact:true}).click();await f.locator('#wordResults li').first().waitFor({timeout:30000});assert.match(await f.locator('#wordResults li').first().innerText(),/love/i);
  console.log('Granular app/reading package, deliberate absent concordance, exact independent addition and disconnected actual search verified');
 }finally{await granular.close()}
 createRecordedFixtures();
 const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'allow',acceptDownloads:true});
 const p=await c.newPage();p.on('dialog',d=>d.accept());await p.goto(root+'#nt/jude/1/1');
 const f=p.frameLocator('#reader'),settings=f.locator('#db-settings');await settings.waitFor({timeout:60000});
 if(!await settings.evaluate(n=>n.open))await settings.locator(':scope > summary').click();
 const sec=f.locator('#db-offline-availability');await sec.locator(':scope > summary').click();
 await sec.getByRole('button',{name:'Prepare offline'}).click();await sec.getByText(/Verified core offline ready/).waitFor({timeout:120000});
 // The DSS text is now a ninth core category; require its own exact coverage
 // rather than merely increasing the number of Ready rows.
 const readyCategories=async()=>await sec.locator('dl > div').evaluateAll(cards=>cards.filter(card=>card.querySelector('dd')?.textContent.startsWith('Ready ·')).map(card=>card.querySelector('dt').textContent).sort());
 const coreCategories=['App & fonts','NT text','MT & LXX text','Scroll text','Dead Sea Scrolls text','NT papyri text','Study metadata','Search & concordance','Whole-Bible search index','Charts, maps & plans'].sort();
 assert.deepEqual(await readyCategories(),coreCategories);
 const dssStatus=await sec.locator('dl > div').evaluateAll(cards=>cards.find(card=>card.querySelector('dt')?.textContent==='Dead Sea Scrolls text')?.querySelector('dd')?.textContent);
 const expectedDssCount=await p.evaluate(async()=>Object.keys((await(await fetch('dss/data/index.json')).json()).witnesses).length+1);
 assert.ok(dssStatus.startsWith('Ready · '+expectedDssCount+'/'+expectedDssCount+' ·'),'Exact DSS witness data package count: '+dssStatus);
 assert.ok(await sec.getByText(/Not downloaded · 0\/1335/).isVisible());
 const model=sec.locator('#db-offline-models');await model.locator(':scope > summary').click();
 await model.getByText(/^Not downloaded ·/).first().waitFor({timeout:30000});
 assert.equal(await model.getByText(/^Not downloaded ·/).count(),4);
 const runtimeInfo=await p.evaluate(async()=>{const inv=await(await fetch('offline-inventory.json')).json();return inv.files.filter(f=>f.category.includes('speech runtime')).map(f=>({path:f.path,optional:f.optional}))});
 assert.ok(runtimeInfo.length>=15&&runtimeInfo.every(f=>f.optional),'Speech engines must be optional, not part of core download.');
 await model.locator(':scope > summary').click();
 console.log('Four optional model/encoder groups, honest missing-file statuses, no automatic model download.');

 await sec.getByRole('button',{name:'Download Scroll photographs'}).click();await sec.getByText(/Ready · 1335\/1335/).waitFor({timeout:120000});
 assert.deepEqual(await readyCategories(),[...coreCategories,'Cleared Scroll photographs'].sort());
 const scopes=await p.evaluate(async()=>({scopes:(await navigator.serviceWorker.getRegistrations()).map(r=>r.scope),control:navigator.serviceWorker.controller?.scriptURL}));
 assert.deepEqual(scopes.scopes,[root]);assert.equal(scopes.control,root+'sw.js');
 await verifyDownloadBooks(p,root);
 // Disconnected new page in the same persistent browser context. Local acceptance
 // also covers a complete Chromium process restart with the server stopped.
 await c.setOffline(true);await p.close();const q=await c.newPage(),ff=q.frameLocator('#reader');
 await q.goto(root+'#nt/jude/1/1');await ff.getByText(/Jude, a servant of Jesus Christ/).filter({visible:true}).first().waitFor({timeout:30000});
 await q.goto(root+'#ot/genesis/1/2?reading=parallel');await ff.getByText(/the earth was formless and empty/i).filter({visible:true}).first().waitFor({timeout:30000});await ff.getByText(/the earth was unseen and unprepared/i).filter({visible:true}).first().waitFor({timeout:30000});
 await q.goto(root+'#ot/isaiah/53/11?witnesses=scroll&scrolllayers=direct&scrollphoto=on');await ff.locator('[data-isaiah-id="mt/wlc/Isa/53/11"]').scrollIntoViewIfNeeded({timeout:30000});await ff.locator('[data-isaiah-id="mt/wlc/Isa/53/11"] [data-isaiah-layer=direct]').getByText(/light/i).first().waitFor({timeout:30000});
 const image=ff.locator('[data-isaiah-id="mt/wlc/Isa/53/11"] img');await image.waitFor();await image.evaluate(img=>img.decode());assert.ok(await image.evaluate(img=>img.naturalWidth>0));
 const geo=await q.evaluate(async()=>{const r=await fetch('nt/geography/generated/context.json');if(!r.ok)throw Error('Offline map context unavailable');return r.json()});
 assert.match(geo.source,/Sea of Galilee geometry © OpenStreetMap contributors, ODbL 1.0/);assert.equal(geo.geometryLicenses?.['Sea of Galilee'],'https://opendatacommons.org/licenses/odbl/1-0/');
 const otAtlasClosure=await q.evaluate(async()=>{const inv=await(await fetch('offline-inventory.json')).json();return ['nt/geography/geometry.mjs','nt/geography/generated/context.json','nt/geography/generated/relief-etopo-v1.png'].map(path=>inv.files.find(f=>f.path===path)?.packages.includes('ot-reading'))});
 assert.deepEqual(otAtlasClosure,[true,true,true],'OT-only package must include the shared atlas geometry/context/relief without unrelated NT data');
 await q.goto(root+'#charts/divine-names/name-h452');
 await q.locator('#dn-name-h452').waitFor({timeout:30000});
 assert.ok((await q.locator('#dn-name-h452 .dn-name-meaning').textContent()).includes('My God is Yahweh'),'Name catalogue should remain available offline');
 assert.equal(await q.locator('#dn-person-catalogue').evaluate(d=>d.open),true);
 await q.locator('#dn-name-h452 a[data-native-id="mt/wlc/1Kgs/17/1"]').click();
 await ff.locator('.study-card').filter({visible:true}).first().waitFor({timeout:30000});
 await q.goto(root+'#charts/ot-atlas');await q.locator('#oa-map .oa-stop').first().waitFor({timeout:30000});
 await q.waitForFunction(()=>document.querySelector('#oa-map image')?.dataset.loaded==='true',{},{timeout:30000});
 assert.ok(await q.locator('#oa-detail a[data-native-id]').count());
 console.log('Disconnected OT atlas map, relief and native links verified');
 await q.goto(root+'#charts/ot-atlas/state?period=joshua&ref=Josh%2F20%2F8&witness=mt');
 await q.locator('#oa-map .oa-territory-hit').first().waitFor({timeout:30000});
 assert.equal(await q.locator('.oa-territory-hit').count(),13);
 assert.equal(await q.locator('#oa-place-list [data-city]').count(),48);
 assert.equal(await q.locator('#oa-map [data-enclave]').count(),7);
 assert.ok(await q.locator('.oa-shared-approximate-boundary').count()>10);
 await q.locator('#oa-place-list [data-enclave]').first().click();
 assert.match(await q.locator('#oa-detail').innerText(),/Separately assigned town/);
 await q.locator('#oa-detail a[data-native-id="mt/wlc/Josh/17/11"]').first().click();
 await q.waitForURL(/#ot\/joshua\/17\/11/);
 await ff.locator('#db-settings').waitFor({timeout:30000});
 await q.goBack();await q.locator('#oa-detail h2').first().waitFor({timeout:30000});
 assert.match(await q.locator('#oa-detail').innerText(),/Separately assigned town/);

 await q.waitForFunction(()=>document.querySelector('#oa-map image')?.dataset.loaded==='true',{},{timeout:30000});
 await q.locator('#oa-place-list [data-city="lev-a0cd098"]').click();
 assert.match(await q.locator('#oa-detail').innerText(),/Disputed proposal/);
 await q.locator('#oa-detail a[data-native-id="mt/wlc/Josh/20/8"]').first().click();
 await ff.getByText(/Bezer in the wilderness/i).filter({visible:true}).first().waitFor({timeout:30000});
 console.log('Disconnected Joshua territory polygons, relief, alternate city proposals and native Scripture link verified');

 await q.goto(root+'#charts/manuscripts/leningrad');await q.getByRole('heading',{name:'Leningrad Codex',exact:true}).waitFor({timeout:30000});await q.locator('#bm-profile').getByText('Photographs rights-blocked',{exact:true}).waitFor();
 console.log('Unified offline core and optional Scroll photographs verified in disconnected new page; actual NT, MT, LXX, Scroll and manuscript catalogue');
 await q.goto(root+'#nt/jude/1?view=compact');await verifyDownloadedPlayback(q,root);
 // Full offline core includes the new compact all-witness search index.
 // Keep the actual previous passage, so closing the modal can be tested
 // separately from browser Back across normal reader/picker entries.
 const beforeOfflinePicker=await q.evaluate(()=>location.hash);
 await q.goto(root+'#picker');await q.locator('#db-picker-word-search').click();
 const wordAll=q.getByRole('dialog',{name:'Word Study / Concordance'});
 await wordAll.locator('#db-word-query').fill('immanuel');
 await wordAll.getByRole('button',{name:'Search',exact:true}).click();
 await wordAll.getByText(/^6 matching native verses$/).waitFor({timeout:120000});
 assert.equal(await wordAll.locator('#db-word-coverage').getByText(/Complete/).count(),4);
 const offlineResult=wordAll.locator('[data-native-id="nt/matthew/1/23"]');
 await offlineResult.getByRole('link').scrollIntoViewIfNeeded();
 const offlineScroll=await wordAll.evaluate(d=>{window.__offlineSearchFirst=d.querySelector('.ws-card');return d.scrollTop});
 await offlineResult.getByRole('link').click();await wordAll.waitFor({state:'hidden'});
 await q.frameLocator('#reader').locator('#verseCard').getByText('Matthew 1:23',{exact:true}).first().waitFor({timeout:30000});
 await q.waitForFunction(()=>!routePending,null,{timeout:30000});
 await q.goBack();await wordAll.waitFor({state:'visible',timeout:10000});
 assert.equal(await wordAll.locator('#db-word-query').inputValue(),'immanuel');
 assert.equal(await wordAll.locator('#db-word-coverage').getByText(/Complete/).count(),4);
 assert.equal(await wordAll.evaluate(d=>d.querySelector('.ws-card')===window.__offlineSearchFirst),true,'offline Back keeps result DOM');
 assert.ok(Math.abs(await wordAll.evaluate(d=>d.scrollTop)-offlineScroll)<=30);
 await wordAll.getByRole('button',{name:'Done',exact:true}).click();
 await wordAll.waitFor({state:'hidden'});
 assert.equal(await q.evaluate(()=>location.hash),'#picker','offline Done returns to picker');
 assert.notEqual(await q.evaluate(()=>history.state?.dbWordSearch),true);
 await q.goBack();await wordAll.waitFor({state:'hidden'});
 await q.waitForFunction(path=>location.hash.split('?')[0]===path,beforeOfflinePicker.split('?')[0],{timeout:10000});
 await q.goForward();await q.waitForFunction(()=>location.hash==='#picker');await wordAll.waitFor({state:'hidden'});
 // The voice-command bridge must use the real final-stage concordance, not a prototype simulation.
 await q.goto(root+'#resources');
 await q.locator('#db-resources #db-voice-command-launch').click();
 const vc=q.locator('#db-voice-command');await vc.waitFor();
 await q.waitForFunction(()=>typeof window.dbOpenWordSearch==='function');
 await vc.locator('#db-vc-text').fill('Search for Immanuel');await vc.locator('#db-vc-review').click();
 assert.ok(await vc.locator('#db-vc-run').isEnabled());await vc.locator('#db-vc-run').click();
 await vc.waitFor({state:'hidden'});
 await wordAll.getByText(/^6 matching native verses$/).waitFor({timeout:120000});
 assert.equal(await wordAll.locator('#db-word-query').inputValue(),'immanuel');
 await wordAll.getByRole('button',{name:'Done',exact:true}).click();await wordAll.waitFor({state:'hidden'});
 // A typed command remains available without the optional recognizer and opens a real resource, offline.
 await q.locator('#db-resources #db-voice-command-launch').click();await vc.waitFor();
 await vc.locator('#db-vc-text').fill('Open Translation Methodology');await vc.locator('#db-vc-review').click();await vc.locator('#db-vc-run').click();
 await q.locator('#db-methodology-title').waitFor({timeout:30000});
 assert.equal(await q.locator('#db-methodology h2').count(),11);
 await q.goto(root+'#ot/isaiah/53/11?witnesses=mt%2Clxx&dss=off');
 await ff.locator('#db-reading-mt').waitFor({timeout:30000});
 const vcSettings=ff.locator('#db-settings');
 if(!await vcSettings.evaluate(n=>n.open))await vcSettings.locator(':scope>summary').click();
 await ff.locator('#db-settings-tools #db-voice-command-launch').click();await vc.waitFor();
 await vc.locator('#db-vc-text').fill('Show Great Isaiah Scroll');await vc.locator('#db-vc-review').click();
 assert.ok(await vc.locator('#db-vc-run').isEnabled());await vc.locator('#db-vc-run').click();await vc.waitFor({state:'hidden'});
 await ff.locator('[data-isaiah-id="mt/wlc/Isa/53/11"]').first().waitFor({timeout:45000});
 for(const w of ['mt','lxx','scroll'])assert.equal(await ff.locator('#db-reading-'+w).isChecked(),true);
 console.log('Final disconnected typed voice-command bridge actual Concordance, resource and parallel Scroll routes passed.');
 // Fully prepared, disconnected mixed passage range renders every native card.
 await q.goto(root+'#verses?'+new URLSearchParams({ref:'Isaiah 7:14, Matthew 1:23',reading:'parallel',scroll:'off',manuscripts:'none'}));
 await q.locator('#cc-selection').filter({hasText:/3 distinct native verses/}).waitFor({timeout:30000});
 await q.waitForFunction(()=>document.querySelectorAll('#cc-cards article .native-fragment').length===3,null,{timeout:30000});
 assert.deepEqual(await q.locator('#cc-cards article[data-native-id]').evaluateAll(xs=>xs.map(x=>x.dataset.nativeId)),['mt/wlc/Isa/7/14','lxx/swete/Isa/7/14','nt/matthew/1/23']);
 const removedNTIndex=await q.evaluate(async()=>{let removed=false;for(const key of await caches.keys()){if(!/^(?:directbible-root-|dgt-ot-core-|dgtbible-v)/.test(key))continue;const cache=await caches.open(key);removed=await cache.delete(new URL('nt/scripture-index.json',location.href))||removed}return removed});
 assert.equal(removedNTIndex,true,'remove only the disposable test context NT index');
 const otOnly=await c.newPage();await otOnly.goto(root+'#verses?'+new URLSearchParams({ref:'Isaiah 7:14, Matthew 1:23',reading:'mt',scroll:'off',manuscripts:'none'}));
 await otOnly.locator('#cc-selection').filter({hasText:/distinct native verse/}).waitFor({timeout:30000});
 assert.match(await otOnly.locator('#cc-selection').innerText(),/^1 distinct native verse\b/,await otOnly.locator('#cc-lookup-issues').innerText());
 await otOnly.locator('#cc-cards article[data-native-kind="mt"] .native-fragment').waitFor({timeout:30000});
 assert.match(await otOnly.locator('#cc-lookup-issues').innerText(),/Matthew 1:23.*(?:unavailable|not downloaded|fetch)/i);
 assert.equal(await otOnly.locator('#cc-cards article[data-native-kind="nt"]').count(),0);


 await c.close();
 // Additive final-staged playback routing checks; retain every existing test.
 await verifyPronunciationFinal(browser,root);
 await verifyUnifiedSearch(browser,root);
 await verifyFinalReaderParity(browser,root);
 await verifyBuiltinEnglish(browser,root,{width:390});
}finally{await browser.close();await removeRecordedFixtures()}

