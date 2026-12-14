const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const url='http://localhost:8765/#john.1.1';
  for(const touch of [false,true]){
   const context=await browser.newContext({hasTouch:touch,isMobile:touch,viewport:touch?{width:390,height:844}:{width:1200,height:900}});
   const page=await context.newPage();await page.goto(url);await page.locator('#greek .align-token').first().waitFor();
   const word=page.locator('#greek .align-token').first(), box=page.locator('#quickWordInfo');
   if(touch){await word.tap();assert.equal(await box.isVisible(),false);assert.ok(await page.locator('#verseCard .word-tap-pinned').count());await word.tap()}
   else{await word.hover();assert.ok(await page.locator('#verseCard .align-token.active').count());assert.equal(await box.isVisible(),false);await word.click()}
   await box.waitFor({state:'visible'});await box.locator('.word-detail-entry').first().waitFor();
   assert.ok(await box.innerText());assert.ok(await box.getByRole('button',{name:'Find this exact word',exact:true}).count());assert.ok(await box.getByRole('button',{name:'Find all related forms',exact:true}).count());assert.match(await box.innerText(),/Strong’s G\d+/);await box.getByRole('button',{name:'Close',exact:true}).click();assert.equal(await box.isVisible(),false);
   if(touch){await word.tap();assert.equal(await box.isVisible(),false);await page.locator('#reference').tap();assert.equal(await page.locator('.word-tap-pinned').count(),0)}
   else{await word.focus();await word.press('Enter');await box.waitFor({state:'visible'});await page.keyboard.press('Escape');assert.equal(await box.isVisible(),false)}
   await page.locator('#wordStudy summary').click();await page.locator('#wordPick').click();if(touch)await word.tap();else await word.click();
   assert.equal(await box.isVisible(),false);assert.ok(await page.locator('#wordQuery').inputValue());
   // John 3:16 has a genuine edition difference (extra αὐτοῦ in the metadata source).
   // Exact-form lookup remains available; never assert an unverified lexical ID.
   await page.goto('http://localhost:8765/#john.3.16');await page.reload();
   await page.waitForFunction(()=>document.getElementById('reference')?.textContent.includes('John 3:16'));
   const recovered=page.locator('#greek .align-token').first();
   if(touch){await recovered.tap();await recovered.tap()}else await recovered.click();
   await box.locator('.word-detail-entry').first().waitFor();
   assert.match(await box.innerText(),/Strong’s G\d+/);
   await box.getByRole('button',{name:'Close',exact:true}).click();
   // Independent exact-verse and dictionary evidence now verifies authored ἀλλὰ.
   const unmatched=page.locator('#greek .align-token').filter({hasText:/^ἀλλ[ὰά]$/});
   if(touch){await unmatched.tap();await unmatched.tap()}else await unmatched.click();
   await box.locator('.word-detail-entry').first().waitFor();
   assert.ok(await box.getByRole('button',{name:'Find this exact word',exact:true}).count());
   assert.equal(await box.getByRole('button',{name:'Find all related forms',exact:true}).count(),1);
   assert.match(await box.innerText(),/Strong’s G0*235\b/);
   // John 1:34 still has a deliberately deferred authored lexical conflict.
   await page.goto('http://localhost:8765/#john.1.34');await page.reload();
   await page.waitForFunction(()=>document.getElementById('reference')?.textContent.includes('John 1:34'));
   const deferred=page.locator('#greek .align-token').filter({hasText:/^ἐκλεκτ[ὸό]ς[.,;·]?$/});
   if(touch){await deferred.tap();await deferred.tap()}else await deferred.click();
   await box.locator('.word-detail-entry').first().waitFor();
   assert.ok(await box.getByRole('button',{name:'Find this exact word',exact:true}).count());
   assert.equal(await box.getByRole('button',{name:'Find all related forms',exact:true}).count(),0);
   assert.match(await box.innerText(),/metadata unavailable/);
   // Multiple locations in one verse: only the chosen occurrence may offer a map.
   await page.goto('http://localhost:8765/#acts.19.21');await page.reload();
   await page.waitForFunction(()=>document.getElementById('reference')?.textContent.includes('Acts 19:21'));
   const clickWord=async el=>{if(touch){await el.tap();await el.tap()}else await el.click()};
   const rome=page.locator('#greek .align-token[data-ids="w29"]');
   await clickWord(rome);
   const map=box.getByRole('button',{name:'Show map: Rome',exact:true});
   await map.waitFor();assert.equal(await box.locator('[data-map-place]').count(),1);
   // The map action must be outside the scrolling word-analysis body.
   assert.equal(await box.locator('.quick-word-map-actions [data-map-place]').count(),1);
   const hit=await map.evaluate(b=>{const r=b.getBoundingClientRect(),p={x:r.left+r.width/2,y:r.top+r.height/2},el=document.elementFromPoint(p.x,p.y);return {ok:el===b||b.contains(el),point:p,hit:el?.outerHTML.slice(0,240),rect:r.toJSON(),panel:b.closest('#quickWordInfo').getBoundingClientRect().toJSON(),body:b.closest('#quickWordInfo').querySelector('.quick-word-body').getBoundingClientRect().toJSON(),viewport:[innerWidth,innerHeight]}});console.log('Map button hit test',touch?'touch':'mouse',JSON.stringify(hit));assert.ok(hit.ok,JSON.stringify(hit));
   if(touch)await map.tap();else await map.click();await page.locator('#geographyDialog').waitFor({state:'visible'});
   assert.match(await page.locator('#geographyFrame').getAttribute('src'),/name=Rome/);
   await page.locator('#closeGeography').click();
   // English word with the same occurrence ID gets the same map.
   const english=page.locator('#english .align-token[data-ids="w29"]').first();
   await clickWord(english);await map.waitFor();assert.equal(await box.locator('[data-map-place]').count(),1);
   await box.getByRole('button',{name:'Close',exact:true}).click();
   // Paul is a person in this verse, not a location.
   await clickWord(page.locator('#greek .align-token[data-ids="w7"]'));
   await box.locator('.word-detail-entry').first().waitFor();
   assert.equal(await box.locator('[data-map-place]').count(),0);
   await context.close();
  }
  console.log('Quick word study mouse, touch, keyboard and existing picking browser tests passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
