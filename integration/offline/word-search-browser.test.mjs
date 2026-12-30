import assert from 'node:assert/strict';
async function entry(p,route,root){
 await p.goto(root+route,{waitUntil:'domcontentloaded',timeout:30000});
 const f=p.frameLocator('#reader'),settings=f.locator('#db-settings');
 await settings.waitFor({timeout:30000});
 if(!await settings.evaluate(x=>x.open))await settings.locator(':scope > summary').click();
 const button=f.locator('#db-unified-word-search');await button.waitFor({timeout:30000});await button.click();
 const d=p.getByRole('dialog',{name:'Word Study / Concordance'});await d.waitFor();return d;
}
async function query(d,q,mode,count,timeout=90000){
 await d.locator('#db-word-query').fill(q);await d.locator('#db-word-type').selectOption(mode);
 await d.getByRole('button',{name:'Search',exact:true}).click();
 await d.getByText(new RegExp('^'+count+' matching native verse')).waitFor({timeout});
 return await d.locator('[data-native-id]').evaluateAll(x=>x.map(n=>n.dataset.nativeId));
}
// Exercise the same root modal and native reader routes that users use.
// Mark the actual result DOM to detect even a visually identical re-search.
async function savedResults(p,d,action){
 await action.scrollIntoViewIfNeeded();
 const before=await d.evaluate(dialog=>{
  window.__wordSearchResultNodes=[...dialog.querySelectorAll('.ws-card')];
  return {query:dialog.querySelector('#db-word-query').value,mode:dialog.querySelector('#db-word-type').value,
   witnesses:[...dialog.querySelectorAll('[data-witness]:checked')].map(x=>x.value),
   status:dialog.querySelector('#db-word-status').textContent,scroll:dialog.scrollTop,
   ids:window.__wordSearchResultNodes.map(x=>x.dataset.nativeId)};
 });
 await action.click();await d.waitFor({state:'hidden'});
 return before;
}
async function assertResultsRestored(p,d,before){
 await d.waitFor({state:'visible',timeout:10000});
 const after=await d.evaluate(dialog=>{
  const nodes=[...dialog.querySelectorAll('.ws-card')];
  return {query:dialog.querySelector('#db-word-query').value,mode:dialog.querySelector('#db-word-type').value,
   witnesses:[...dialog.querySelectorAll('[data-witness]:checked')].map(x=>x.value),
   status:dialog.querySelector('#db-word-status').textContent,scroll:dialog.scrollTop,
   ids:nodes.map(x=>x.dataset.nativeId),
   same:nodes.length===window.__wordSearchResultNodes.length&&nodes.every((n,i)=>n===window.__wordSearchResultNodes[i])};
 });
 assert.equal(await p.evaluate(()=>history.state?.dbWordSearch),true,'Back returned to modal entry');
 assert.ok(after.same,'Back must reuse existing result DOM, not rerun a query');
 assert.ok(Math.abs(after.scroll-before.scroll)<=30,'Back restores the result scroll position');
 const {same,scroll,...actual}=after,{scroll:priorScroll,...expected}=before;
 assert.deepEqual(actual,expected);
}
// Test-only stabilization: check the exact native reference text node, not its appended connection buttons.
async function waitNtReference(p,f,label){
 const target=f.locator('#studyView:not([hidden]) #verseCard #reference');
 await target.waitFor({state:'visible',timeout:30000});
 await p.waitForFunction(expected=>document.querySelector('#reader')?.contentDocument?.querySelector('#studyView:not([hidden]) #verseCard #reference')?.firstChild?.textContent?.trim()===expected,label,{timeout:30000});
 assert.equal(await target.evaluate(n=>n.firstChild?.textContent?.trim()),label);
}
async function backFromResult(p,d,before){
 await p.goBack();await assertResultsRestored(p,d,before);
}
async function dismissed(p,d,method){
 if(method==='Escape'){
  const input=d.locator('#db-word-query');
  await input.focus();
  await p.waitForFunction(()=>document.activeElement?.id==='db-word-query');
  await p.keyboard.press('Escape');
 }
 else await d.getByRole('button',{name:'Done',exact:true}).click();
 await d.waitFor({state:'hidden'});
 assert.notEqual(await p.evaluate(()=>history.state?.dbWordSearch),true,'closed modal must not leave an active search-history marker');
}
const all=['mt/wlc/Isa/7/14','mt/wlc/Isa/8/8','lxx/swete/Isa/7/14','nt/matthew/1/23','1QIsa-a/Isa/7/14','1QIsa-a/Isa/8/8'].sort();
export async function verifyUnifiedSearch(b,root){
 await Promise.all([1280,390].map(async width=>{
  const c=await b.newContext({viewport:{width,height:840},hasTouch:width===390,serviceWorkers:'block'});
  const p=await c.newPage();p.on('pageerror',e=>console.log(width,'pageerror',e.message));
  let d=await entry(p,'#nt/matthew/1/23',root);
  let start=Date.now();let ids=await query(d,'immanuel','all',6);
  console.log(width,'whole query seconds',(Date.now()-start)/1000,ids);
  assert.deepEqual(ids.sort(),all);
  assert.equal(await d.locator('#db-word-coverage').getByText(/Complete/).count(),4);
  const mt=d.locator('[data-native-id="mt/wlc/Isa/7/14"]');
  await mt.getByRole('button',{name:'Aligned words'}).click();
  const details=mt.locator('.ws-linked');await details.locator('.ws-token').first().waitFor({timeout:15000});
  await details.getByRole('button',{name:'Immanuel',exact:true}).dispatchEvent(width===390?'click':'pointerenter');
  assert.ok(await details.locator('.ws-token.active').count()>=2);
  const beforeLXX=await savedResults(p,d,d.locator('[data-native-id="lxx/swete/Isa/7/14"]').getByRole('button',{name:'Open verse'}));
  const f=p.frameLocator('#reader'),lxxVerse=f.locator('[data-verse-id="lxx/swete/Isa/7/14"]:visible').first();
  await lxxVerse.waitFor({timeout:30000});
  await p.waitForFunction(()=>!routePending,null,{timeout:30000});
  await backFromResult(p,d,beforeLXX);
  assert.equal(await mt.getByRole('button',{name:'Hide aligned words'}).count(),1,'expanded occurrence details retained');
  await p.goForward();await d.waitFor({state:'hidden'});await lxxVerse.waitFor({timeout:30000});
  await p.waitForFunction(()=>!routePending,null,{timeout:30000});
  await backFromResult(p,d,beforeLXX);
  await dismissed(p,d,'Done');
  // A newly opened modal can be cancelled without leaving a misleading Back step.
  await waitNtReference(p,f,'Matthew 1:23');
  const ntSettings=f.locator('#db-settings');if(!await ntSettings.evaluate(x=>x.open))await ntSettings.locator(':scope > summary').click();
  // Wait for the ordinary reader's full shareable route to settle before
  // opening the modal. A rendered verse alone can precede the asynchronous
  // normalization of script, layers and manuscript choices.
  await p.waitForFunction(()=>{
   const [passage,display]=location.hash.split('?'),q=new URLSearchParams(display);
   return !routePending&&routeCandidate===location.hash&&passage==='#nt/matthew/1/23'&&q.has('greekscript')&&q.has('layers')&&q.has('manuscripts');
  },null,{timeout:30000});
  const beforeDismiss=await p.evaluate(()=>location.hash);
  await f.locator('#db-unified-word-search').click();await d.waitFor();
  assert.equal(await p.evaluate(()=>location.hash),beforeDismiss,'Opening search preserves the full original passage URL');
  await dismissed(p,d,'Escape');
  await p.waitForFunction(()=>!routePending&&routeCandidate===location.hash,null,{timeout:30000});
  assert.equal(await p.evaluate(()=>location.hash),beforeDismiss,'Escape returns to its original passage URL including all display settings');
  d=await entry(p,'#ot/isaiah/8/10?view=range&reading=mt',root);
  ids=await query(d,'immanu el','transliteration',3);
  assert.deepEqual(ids.sort(),['mt/wlc/Isa/7/14','mt/wlc/Isa/8/8','mt/wlc/Isa/8/10'].sort());
  const hit=d.locator('[data-native-id="mt/wlc/Isa/8/10"]');assert.ok(await hit.locator('mark').count());assert.match(await hit.locator('mark').first().innerText(),/immā.*nū/);
  ids=await query(d,'God with us','direct',1);assert.deepEqual(ids,['nt/matthew/1/23']);
  ids=await query(d,'God is with us','direct',5);assert.ok(ids.includes('mt/wlc/Isa/8/10')&&ids.includes('lxx/swete/Isa/8/10')&&ids.includes('1QIsa-a/Isa/8/10'));
  for(const w of ['mt','lxx','scroll'])await d.locator('input[data-witness="'+w+'"]').uncheck();
  await query(d,'G2962G','identity',582);
  await d.getByRole('button',{name:'Next results',exact:true}).click();
  await d.getByText('41–80 of 582',{exact:true}).waitFor();
  const ntLink=d.locator('.ws-card').nth(5).getByRole('link');
  const ntLabel=(await ntLink.innerText()).split(' · ')[0];
  const beforeNT=await savedResults(p,d,ntLink);
  await waitNtReference(p,f,ntLabel);
  await p.waitForFunction(()=>!routePending,null,{timeout:30000});
  await backFromResult(p,d,beforeNT);
  assert.ok(await d.getByText('41–80 of 582',{exact:true}).isVisible(),'paged results retained');
  for(const w of ['mt','lxx','scroll'])await d.locator('input[data-witness="'+w+'"]').check();
  ids=await query(d,'immanuel','all',6);
  await d.locator('[data-native-id="1QIsa-a/Isa/7/14"]').getByRole('button',{name:'Open verse'}).click();
  await f.locator('[data-isaiah-id="mt/wlc/Isa/7/14"]').scrollIntoViewIfNeeded({timeout:30000});
  const scroll=f.locator('[data-isaiah-id="mt/wlc/Isa/7/14"] [data-isaiah-layer=direct]');
  await scroll.waitFor({state:'visible',timeout:30000});assert.match(await scroll.innerText(),/Immanu-el/);
  console.log(width,'ONLINE PASS whole Bible, exact MT phrase, LXX native and Scroll routing');
  await c.close();
 }));
}
