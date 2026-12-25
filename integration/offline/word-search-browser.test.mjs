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
  await d.locator('[data-native-id="lxx/swete/Isa/7/14"]').getByRole('button',{name:'Open verse'}).click();
  const f=p.frameLocator('#reader');await f.locator('[data-verse-id="lxx/swete/Isa/7/14"]:visible').first().waitFor({timeout:30000});
  d=await entry(p,'#ot/isaiah/8/10?view=range&reading=mt',root);
  ids=await query(d,'immanu el','transliteration',3);
  assert.deepEqual(ids.sort(),['mt/wlc/Isa/7/14','mt/wlc/Isa/8/8','mt/wlc/Isa/8/10'].sort());
  const hit=d.locator('[data-native-id="mt/wlc/Isa/8/10"]');assert.ok(await hit.locator('mark').count());assert.match(await hit.locator('mark').first().innerText(),/immā.*nū/);
  ids=await query(d,'God with us','direct',1);assert.deepEqual(ids,['nt/matthew/1/23']);
  ids=await query(d,'God is with us','direct',5);assert.ok(ids.includes('mt/wlc/Isa/8/10')&&ids.includes('lxx/swete/Isa/8/10')&&ids.includes('1QIsa-a/Isa/8/10'));
  for(const w of ['mt','lxx','scroll'])await d.locator('input[data-witness="'+w+'"]').uncheck();
  await query(d,'G2962G','identity',582);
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
