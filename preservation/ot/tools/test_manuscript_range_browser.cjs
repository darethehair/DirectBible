const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1200,height:900}});
  // Keep this UI regression independent of external photograph availability.
  await page.route(/^https:\/\/(?:archive\.org|iiif\.archive\.org)\//,route=>route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l2sAAAAASUVORK5CYII=','base64')}));
  await page.goto('http://localhost:8765/');
  await page.locator('#reader-controls').waitFor({state:'visible'});
  const search=async ref=>{await page.locator('#passage-query').fill(ref);await page.locator('#find-passage').click();};
  await page.locator('#reading-mode').selectOption('lxx');
  await search('Genesis 18:16-17');
  await page.locator('body.range-mode').waitFor();
  await page.locator('#show-alexandrinus').check();
  const gr=page.locator('#range-alexandrinus');
  await gr.locator('[data-manuscript-page="n39"]').waitFor();
  await gr.locator('[data-manuscript-page="n40"]').waitFor();
  const ids=await gr.locator('[data-manuscript-page]').evaluateAll(ns=>ns.map(n=>n.dataset.manuscriptPage));
  assert.equal(ids.length,new Set(ids).size);
  assert.equal(await page.locator('.study-card .ms-panel').count(),0);
  await gr.getByRole('button',{name:'Explore full manuscript page n39',exact:true}).first().click();
  await page.locator('.ms-dialog[open]').waitFor();
  await page.locator('.ms-dialog').getByRole('button',{name:'Page →',exact:true}).click();
  assert.match(await page.locator('.ms-dialog .ms-toolbar').innerText(),/n40/);
  await page.locator('.ms-dialog').getByRole('button',{name:'Close',exact:true}).click();
  await page.locator('#show-alexandrinus').uncheck();
  assert.equal(await gr.isVisible(),false);
  await page.locator('#reading-mode').selectOption('mt');
  await search('Genesis 1:1-3');
  await page.locator('#show-leningrad').check();
  const he=page.locator('#range-leningrad');
  await he.locator('[data-manuscript-page]').first().waitFor();
  assert.match(await he.innerText(),/of 3 selected native references/);
  await search('Genesis 1:1');
  await page.locator('.study-card .ms-panel').first().waitFor();
  assert.equal(await page.locator('#manuscript-range').isVisible(),false);
  console.log('Passage manuscript Greek two-page navigation, Hebrew range, toggle and single-verse return passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
