const {chromium,firefox}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 for(const engine of [chromium,firefox]){
  const browser=await engine.launch({headless:true});
  try{
   for(const mode of ['study','chapter','range']){
    const page=await browser.newPage({viewport:{width:1200,height:900},serviceWorkers:'block'});
    // This suite verifies local reader/atlas integration; external tiles and fonts
    // must not determine whether the regression completes.
    await page.route('https://**/*',r=>r.abort());
    const range=mode==='range';
    const ref=range?'#range='+encodeURIComponent('Acts 19:20-22'):'#acts.19.21';
    console.log('Testing',engine.name(),mode);
    await page.goto('http://localhost:8765/'+ref,{waitUntil:'domcontentloaded'});
    if(mode==='chapter'){await page.locator('#greek .align-token').first().waitFor();await page.locator('[data-mode="chapter"]').click()}
    const prefix=mode==='study'?'#greek':mode==='chapter'?'#v21 .cv-greek':'#rangeReading [data-range-key="acts/19/21"] .cv-greek';
    const word=page.locator(prefix+' .align-token[data-ids="w29"]');
    await word.click();
    const dialog=page.locator('#geographyDialog'),box=page.locator('#quickWordInfo');
    await box.getByRole('button',{name:'Show map: Rome',exact:true}).click();
    await dialog.waitFor({state:'visible'});
    const geometry=await dialog.evaluate(d=>{const r=d.getBoundingClientRect();return {open:d.open,body:d.parentElement===document.body,hiddenAncestor:!!d.parentElement.closest('[hidden]'),width:r.width,height:r.height,hit:d.contains(document.elementFromPoint(r.left+r.width/2,r.top+20))}});
    assert.ok(geometry.open&&geometry.body&&!geometry.hiddenAncestor&&geometry.width>200&&geometry.height>200&&geometry.hit,JSON.stringify(geometry));
    // Verify the real atlas inside the iframe, not merely the open dialog or URL.
    const atlas=page.frameLocator('#geographyFrame').locator('#map[data-place-name="Rome"]');
    await atlas.waitFor({state:'visible',timeout:30000});
    await page.locator('#closeGeography').click();
    await dialog.waitFor({state:'hidden'});
    await word.click();
    await box.getByRole('button',{name:'Show map: Rome',exact:true}).waitFor();
    console.log(engine.name(),mode,'map visible, correct location, closed and reader responsive');
    await page.close();
   }
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
