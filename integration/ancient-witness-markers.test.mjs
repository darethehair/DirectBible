import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
export async function verifyAncientMarkers(b,base){const contexts=[];try{
 const desktop=await b.newContext({viewport:{width:1280,height:900}});contexts.push(desktop);const p=await desktop.newPage();
 let f=p.frameLocator('#reader');
 async function go(hash){await p.goto(base+hash);await f.locator('html[data-db-ancient-marker-ready=true]').waitFor({timeout:30000})}
 const mark=f.locator('.db-ancient-marker'),dialog=f.locator('.db-ancient-dialog[open]');
 // The admitted papyrus source index is the membership authority; marker index
 // is a separate derived file independently pinned to that exact source index.
 const sourceResponse=await p.request.get(new URL('papyrus/data/index.json',base).href);
 assert.ok(sourceResponse.ok());const sourceBytes=await sourceResponse.body();const source=JSON.parse(sourceBytes);
 assert.ok(source.admitted&&!source.draft&&source.schema===1);
 const availabilityResponse=await p.request.get(new URL('ancient-witness/nt-availability.json',base).href);
 assert.ok(availabilityResponse.ok());const availability=await availabilityResponse.json();
 assert.equal(availability.pins.papyrusIndexSHA256,createHash('sha256').update(sourceBytes).digest('hex'));
 const expected=Object.fromEntries(Object.entries(source.verses).flatMap(([id,groups])=>{
  const names=[...new Set(groups.filter(g=>g.surviving===true).map(g=>g.witness))].sort();
  return names.length?[[id,names]]:[];
 }));
 assert.deepEqual(Object.fromEntries(Object.entries(availability.witnesses).map(([id,names])=>[id,[...names].sort()])),expected);

 await go('#ot/genesis/1/2?reading=parallel&dss=off');
 await mark.first().waitFor();
 assert.match(await mark.first().getAttribute('data-ancient-reference'),/mt\/wlc\/Gen\/1\/2/);
 await mark.first().click();await dialog.waitFor();assert.match(await dialog.innerText(),/4Q7/);
 assert.equal(await f.locator('#db-dss-reading-dss').isChecked(),false,'opening discovery is passive');
 await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 await mark.first().click();await dialog.locator('[data-ancient-witness="4Q7"]').first().click();
 await f.locator('.db-dss-group').first().waitFor({timeout:20000});
 assert.match(await f.locator('.db-dss-group').first().innerText(),/4Q7/);
 await go('#ot/genesis/1?view=compact&reading=parallel&dss=off');await f.locator('#compact-prose .db-ancient-marker').first().waitFor();
 await go('#ot/isaiah/2/10?reading=mt&witnesses=mt&dss=off');
 await f.locator('#passages .study-card').first().waitFor();
 if(await mark.count()){await mark.first().click();assert.equal(await dialog.locator('[data-ancient-witness="1QIsa-a"]').count(),0);await p.keyboard.press('Escape')}
 await go('#ot/isaiah/53/11?reading=mt&witnesses=mt&dss=off');await mark.first().waitFor();await mark.first().click();
 assert.ok(await dialog.locator('[data-ancient-witness="1QIsa-a"]').count());
 await go('#ot/ezekiel/7/11?reading=lxx&tradition=lxx&view=range&dss=off');await mark.first().waitFor();
 assert.match(await mark.first().getAttribute('data-ancient-reference'),/11s/);
 await go('#ot/esther/1/1?reading=mt&dss=off');await f.locator('#passages .study-card').first().waitFor();
 assert.equal(await mark.count(),0);
 await go('#nt/john/18/31');await mark.first().waitFor();
 // Observe actual selection event without stealing it from production reader.
 await f.locator('body').evaluate(e=>e.ownerDocument.addEventListener('db-ancient-witness-select',e=>{e.target.documentElement.dataset.markerTestSelection=JSON.stringify(e.detail)}));
 await mark.first().click();await dialog.locator('[data-ancient-witness="P52"]').click();
 await f.locator('.db-papyrus-group').first().waitFor({timeout:30000});
 await p.waitForURL(/papyrus=P52/);
 assert.equal(await f.locator('html').getAttribute('data-marker-test-selection'),'{"witness":"P52","reference":"nt/john/18/31","kind":"papyrus","mode":"parallel"}');
 await go('#nt/john/18?view=compact');await f.locator('#compactReading .db-ancient-marker').first().waitFor();
 const expectedJohn18=Object.keys(expected).filter(id=>id.startsWith('nt/john/18/')).sort();
 const compactJohn18=await f.locator('#compactReading .db-ancient-marker').evaluateAll(es=>es.flatMap(e=>e.dataset.ancientReference.split(' ')).sort());
 assert.deepEqual(compactJohn18,expectedJohn18);
 assert.equal(await f.locator('#compactReading .db-ancient-marker').count(),expectedJohn18.length);
 await go('#nt/john/18/34?papyrus=off');await f.locator('#reference').waitFor();
 assert.equal(await f.locator('#reference').evaluate(e=>e.firstChild.textContent.trim()),'John 18:34');
 const expected34=expected['nt/john/18/34']||[];
 assert.ok(!expected34.includes('P52'),'P52 has no surviving evidence at John 18:34');
 if(expected34.length){
  const marker34=mark.locator('xpath=self::*[@data-ancient-reference="nt/john/18/34"]');
  await marker34.waitFor();assert.equal(await mark.count(),1);
  await marker34.click();await dialog.waitFor();
  assert.deepEqual((await dialog.locator('[data-ancient-witness]').evaluateAll(es=>es.map(e=>e.dataset.ancientWitness))).sort(),expected34);
  assert.equal(await dialog.locator('[data-ancient-witness="P52"]').count(),0);
  await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 }else assert.equal(await mark.count(),0);
 await p.goto(base+'#verses?ref=John+18%3A31%2C+Genesis+1%3A2&reading=parallel');
 await p.locator('#db-christ-chart article[data-native-id]').first().waitFor({timeout:30000});
 await p.locator('#db-christ-chart .db-ancient-marker').first().waitFor();
 assert.equal(await p.locator('#db-christ-chart .db-ancient-marker').count(),3);
 // New catalogue profiles must open the unified root, not the compact native data ID slug.
 await p.goto(base+'#charts/manuscripts/p117');
 const catalogue=p.locator('#db-biblical-manuscripts:visible');await catalogue.waitFor();
 const comparator=catalogue.locator('a[href="#nt/2-corinthians/7/6-11?papyrus=P117&papyrusmode=parallel"]');await comparator.waitFor();await comparator.click();
 await f.locator('#rangeView:visible').waitFor({timeout:30000});
 await f.locator('.db-papyrus-group').first().waitFor({timeout:30000});assert.match(await f.locator('.db-papyrus-group').first().innerText(),/P117/);
 await p.goto(base+'#nt/2corinthians/7/6');await f.locator('#reference').waitFor({timeout:30000});assert.equal(await f.locator('#reference').evaluate(e=>e.firstChild.textContent.trim()),'2 Corinthians 7:6');
 await p.close();
 const mobileContext=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});contexts.push(mobileContext);const mobile=await mobileContext.newPage();
 await mobile.goto(base+'#ot/genesis/1/2?reading=parallel&dss=off');f=mobile.frameLocator('#reader');
 await f.locator('.db-ancient-marker').first().tap();await f.locator('.db-ancient-dialog[open]').waitFor();
 const box=await f.locator('.db-ancient-dialog[open]').boundingBox();assert.ok(box.width<390&&box.x>=0);
 await f.locator('#db-ancient-close').tap();
 console.log('Ancient contextual marker browser: PASS');
}finally{await Promise.all(contexts.map(c=>c.close()))}}
