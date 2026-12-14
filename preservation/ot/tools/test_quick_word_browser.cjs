const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const touch of [false,true]){
   const ctx=await browser.newContext({hasTouch:touch,isMobile:touch,viewport:touch?{width:390,height:844}:{width:1200,height:900}});
   const page=await ctx.newPage();await page.goto('http://localhost:8765/');
   await page.locator('#reader-controls').waitFor({state:'visible'});
   await page.locator('#reading-mode').selectOption('parallel');
   const box=page.locator('#quickWordInfo');
   for(const tr of ['mt','lxx']){
    const section=page.locator('.study-card:not([hidden]) section[data-tradition="'+tr+'"]:not([hidden])').first();
    const word=section.locator('.layer-original button[data-token]').first();
    await word.waitFor();
    if(touch){await word.tap();assert.equal(await box.isVisible(),false);assert.ok(await section.locator('button.active').count());await word.tap()}
    else{await word.hover();assert.ok(await section.locator('button.active').count());assert.equal(await box.isVisible(),false);await word.click()}
    await box.waitFor({state:'visible'});await box.locator('.word-detail-entry').first().waitFor();
    assert.ok(await box.getByRole('button',{name:'Find this exact word',exact:true}).count());
    if(tr==='lxx')assert.ok(await box.getByRole('button',{name:'Find all related forms',exact:true}).count());
    await box.getByRole('button',{name:'Close',exact:true}).click();assert.equal(await box.isVisible(),false);
    if(touch){await word.tap();assert.equal(await box.isVisible(),false);await section.locator('h2').tap();assert.equal(await box.isVisible(),false)}
    else{await word.focus();await word.press('Enter');await box.waitFor({state:'visible'});await page.keyboard.press('Escape');assert.equal(await box.isVisible(),false)}
   }
   const mt=page.locator('.study-card:not([hidden]) section[data-tradition="mt"]:not([hidden])').first();
   let found=false;
   for(const word of await mt.locator('.layer-original button[data-token]').all()){
    if(touch){await word.tap();await word.tap()}else await word.click();
    await box.waitFor({state:'visible'});
    if(/Strong’s H\d+/.test(await box.innerText())){
     assert.ok(await box.getByRole('button',{name:'Find all related forms',exact:true}).count());found=true;
     await box.getByRole('button',{name:'Find this exact word',exact:true}).first().click();
     assert.equal(await page.locator('#search-kind').inputValue(),'original');
     assert.ok(await page.locator('#word-query').inputValue());break;
    }
    await box.getByRole('button',{name:'Close',exact:true}).click();
   }
   assert.ok(found,'Expected a numbered Hebrew lexical component');
   if(!(await page.locator('#word-study').evaluate(e=>e.open)))await page.locator('#word-study summary').click();await page.locator('#pick-word').click();
   const word=page.locator('.study-card:not([hidden]) section[data-tradition="mt"] .layer-original button[data-token]').first();
   if(touch)await word.tap();else await word.click();
   assert.equal(await box.isVisible(),false);assert.ok(await page.locator('#word-query').inputValue());
   if(!touch){
    await page.locator('#book-select').selectOption('Jeremiah');
    await page.locator('#chapter-select').selectOption('38');
    await page.locator('#verse-select').selectOption('16');
    const note=page.locator('section[data-verse-id="mt/wlc/Jer/38/16"] .verse-notes');
    await note.locator('summary').click();
    assert.match(await note.innerText(), /Written \(ketiv\): את · Read \(qere\): omitted/);
   }
   await ctx.close();
  }
  console.log('OT quick-word mouse, touch, keyboard, MT/LXX and existing word picking passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
