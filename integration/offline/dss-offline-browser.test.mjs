import assert from 'node:assert/strict';
export async function verifyDssOffline(page,root){
 await page.goto(root+'#ot/genesis/1/1?reading=parallel&dss=4Q7&dsslayers=original,direct');const f=page.frameLocator('#reader');
 await f.locator('.db-dss-supplement h3').filter({hasText:'4Q7'}).first().waitFor({timeout:30000});assert.equal(await page.evaluate(()=>navigator.onLine),false);
 await page.goto(root+'#ot/genesis/1/1?reading=mt&dss=4Q7&dssonly=on');
 await f.locator('html.db-dss-only').waitFor({state:'attached',timeout:30000});
 await f.locator('.db-dss-supplement h3').filter({hasText:'4Q7'}).first().waitFor({timeout:30000});
 await f.locator('.study-card section[data-tradition=mt]').first().waitFor({state:'hidden',timeout:30000});
 assert.equal(await f.locator('#db-dss-reading-mt').isChecked(),false);assert.equal(await f.locator('#db-dss-reading-dss').isChecked(),true);
 // Explicit ordinary native reading links take precedence over the saved DSS-only preference.
 await page.goto(root+'#ot/genesis/1/1?reading=lxx');
 await f.locator('html:not(.db-dss-only)').waitFor({state:'attached',timeout:30000});
 await f.locator('[data-tradition=lxx] .layer-original').first().waitFor({state:'visible',timeout:30000});
 assert.equal(await f.locator('#db-dss-reading-lxx').isChecked(),true);
 await page.goto(root+'#ot/genesis/1/1?reading=mt&dss=4Q7&dssonly=on');
 await f.locator('html.db-dss-only').waitFor({state:'attached',timeout:30000});
 await page.goto(root+'#ot/genesis/1/1?reading=mt');
 await f.locator('html:not(.db-dss-only)').waitFor({state:'attached',timeout:30000});
 await f.locator('[data-tradition=mt] .layer-original').first().waitFor({state:'visible',timeout:30000});


 await page.goto(root+'#resources/dss?book=Ps&witness=11Q5&ref=mt%2Fwlc%2FPs%2F118%2F29');await page.locator('#db-dss-physical-group').waitFor({timeout:30000});
 const ids=await page.locator('#db-dss-physical-group option').evaluateAll(es=>es.filter(e=>e.textContent.includes('Psalms 118:29')).map(e=>e.value));assert.equal(ids.length,2);await page.selectOption('#db-dss-physical-group',ids[1]);await page.waitForFunction(id=>document.querySelector('#db-dss-browser')?.innerText.includes('stable ID '+id),ids[1]);
 const proof=await page.evaluate(async()=>{const inv=await(await fetch('offline-inventory.json')).json(),files=inv.files.filter(x=>x.category==='Genesis & Psalms DSS text');return {files:files.length,all:files.every(f=>!f.optional&&f.packages.includes('dss')&&f.packages.includes('ot')&&!f.packages.includes('nt')),bad:files.filter(x=>/\.(webp|jpg|png|jpeg)$/i.test(x.path)).length}});
 assert.equal(proof.files,72);assert.equal(proof.all,true);assert.equal(proof.bad,0);console.log('Cold disconnected DSS native and physical duplicate navigation pass');
}
