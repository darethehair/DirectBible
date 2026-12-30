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


 // Home, About, Home, Continue reading must preserve exact DSS route and visible witnesses.
 for(const [query,mt,lxx,dss] of [['reading=mt&dss=off',true,false,false],['reading=parallel&dss=4Q7',true,true,true],['reading=mt&dss=4Q7&dssonly=on',false,false,true]]){
  await page.goto(root+'#ot/genesis/1/1?'+query);
  await f.locator('#db-dss-reading-witnesses').waitFor({state:'attached',timeout:30000});
  await page.waitForFunction(()=>{const q=new URLSearchParams(location.hash.split('?')[1]||'');return q.has('greekscript')&&q.has('mtlayers')&&q.has('dss')},null,{timeout:30000});
  const saved=await page.evaluate(()=>location.hash);
  await f.locator('#db-home-top').click();
  await page.getByRole('link',{name:'About DirectBible',exact:true}).click();
  await page.frameLocator('#db-resource-frame').getByRole('heading',{name:'Dedication',exact:true}).waitFor({timeout:30000});
  await page.locator('#db-home').click();await page.locator('#resume').click();
  await f.locator('#db-dss-reading-witnesses').waitFor({state:'attached',timeout:30000});
  await page.waitForFunction(route=>location.hash===route,saved,{timeout:30000});
  await page.waitForFunction(values=>{const doc=document.querySelector('#reader')?.contentDocument;return Object.entries(values).every(([k,v])=>doc?.querySelector('#db-dss-reading-'+k)?.checked===v)}, {mt,lxx,dss},{timeout:30000});
  if(dss)await f.locator('.db-dss-supplement h3').filter({hasText:'4Q7'}).first().waitFor({timeout:30000});
 }
 await page.goto(root+'#resources/dss?book=Ps&witness=11Q5&ref=mt%2Fwlc%2FPs%2F118%2F29');await page.locator('#db-dss-physical-group').waitFor({timeout:30000});
 const ids=await page.locator('#db-dss-physical-group option').evaluateAll(es=>es.filter(e=>e.textContent.includes('Psalms 118:29')).map(e=>e.value));assert.equal(ids.length,2);await page.selectOption('#db-dss-physical-group',ids[1]);await page.waitForFunction(id=>document.querySelector('#db-dss-browser')?.innerText.includes('stable ID '+id),ids[1]);
 const proof=await page.evaluate(async()=>{const inv=await(await fetch('offline-inventory.json')).json(),index=await(await fetch('dss/data/index.json')).json(),files=inv.files.filter(x=>x.category==='Dead Sea Scrolls text');return {files:files.length,expected:Object.keys(index.witnesses).length+1,shared:['catalog.json','book-catalog.mjs','reader.mjs','native-adapter.mjs'].every(n=>inv.files.some(f=>f.path==='dss/'+n&&f.category==='App & fonts'&&f.packages.includes('ot-reading'))),all:files.every(f=>!f.optional&&f.packages.includes('dss')&&f.packages.includes('ot')&&!f.packages.includes('nt')),bad:files.filter(x=>/\.(webp|jpg|png|jpeg)$/i.test(x.path)).length}});
 const catalog=await page.evaluate(async()=>await(await fetch('dss/catalog.json')).json());
 if(catalog.books.Ezra?.witnesses.includes('4Q117')){
  await page.goto(root+'#ot/ezra/4/9?reading=parallel&dss=4Q117');
  const g=f.locator('.db-dss-group').first();await g.locator('h3').filter({hasText:'4Q117'}).waitFor({timeout:30000});
  assert.equal(await g.locator('[data-dss-layer=original] p').getAttribute('lang'),'arc');
  await page.waitForFunction(()=>{const q=new URLSearchParams(location.hash.split('?')[1]||'');return q.has('greekscript')&&q.has('mtlayers')&&q.get('dss')==='4Q117'},null,{timeout:30000});
  const expandedResume=await page.evaluate(()=>location.hash);
  await f.locator('#db-home-top').click();await page.getByRole('link',{name:'About DirectBible',exact:true}).click();
  await page.frameLocator('#db-resource-frame').getByRole('heading',{name:'Dedication',exact:true}).waitFor({timeout:30000});
  await page.locator('#db-home').click();await page.locator('#resume').click();
  await page.waitForFunction(route=>location.hash===route,expandedResume,{timeout:30000});
  await g.locator('h3').filter({hasText:'4Q117'}).waitFor({timeout:30000});

  await page.goto(root+'#resources/dss?book=Ezra&witness=4Q117');await page.locator('#db-dss-physical-group').waitFor({timeout:30000});
 }
 assert.equal(proof.files,proof.expected);assert.equal(proof.shared,true);assert.equal(proof.all,true);assert.equal(proof.bad,0);console.log('Cold disconnected DSS native and physical duplicate navigation pass');
}
