/* Run against the fully staged app or the exact public candidate. */
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {realpathSync, readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const imageShas=JSON.parse(readFileSync(new URL('./isaiah-assets/image-sha256.json',import.meta.url)));
const exactImage='verse-images/01-02-c01.webp';
export async function verifyIsaiahScroll(browser, root) {
  const started=Date.now();
  for(const [width,pointer] of [[1280,'hover'],[390,'tap']]){
    const context=await browser.newContext({viewport:{width,height:860},hasTouch:pointer==='tap',isMobile:pointer==='tap',serviceWorkers:'block'});
    const page=await context.newPage();
    const requests=[];
    page.on('request', req=>{if(req.url().includes('/isaiah-scroll/'))requests.push(req.url())});
    const frame=page.frameLocator('#reader');
    const article=(c,v)=>frame.locator(`.study-card:not([hidden]) section[data-verse-id="mt/wlc/Isa/${c}/${v}"]`);
    const goto=async (ref, view='')=>page.goto(root+'#ot/'+ref+'?reading=mt&manuscripts=none'+view);
    const bring=async(locator)=>{await locator.waitFor();await locator.scrollIntoViewIfNeeded();};
    // Changing a supplement option replaces the mounted panel on the next frame.
    // Wait for that specific old node to detach before acting on the new panel.
    const changePhotos=async(control,verse,action)=>{
      const panel=verse.locator('.db-isaiah-scroll');
      const previous=await panel.elementHandle();
      await control[action]();
      await previous.waitForElementState('hidden');
      assert.equal(await previous.evaluate(node=>node.isConnected),false);
      await bring(panel);
    };
    await goto('genesis/1/1');
    await frame.locator('.study-card:not([hidden]) section[data-verse-id="mt/wlc/Gen/1/1"]').waitFor();
    assert.equal(requests.length,0,'non-Isaiah navigation must not request the supplement');
    await goto('isaiah/1/2');
    const textToggle=frame.locator('#show-great-isaiah-text');
    const photoToggle=frame.locator('#show-great-isaiah-scroll');
    await textToggle.waitFor();
    assert.equal(requests.filter(u=>u.includes('/chapters/')||u.includes('/verse-images/')).length,0);
    assert.equal(await photoToggle.isChecked(),false);
    await textToggle.check();
    await bring(article(1,2).locator('.db-isaiah-scroll'));
    await article(1,2).locator('.db-isaiah-hebrew button').first().waitFor();
    assert.equal(requests.filter(u=>u.includes('/verse-images/')).length,0);
    const english=article(1,2).locator('.db-isaiah-witness p').first();
    const eword=english.locator('button').first();
    await (pointer==='tap'?eword.tap():eword.hover());
    await article(1,2).locator('.db-isaiah-hebrew .db-isaiah-active').first().waitFor();
    const hword=article(1,2).locator('.db-isaiah-hebrew button').last();
    await (pointer==='tap'?hword.tap():hword.hover());
    await english.locator('.db-isaiah-active').first().waitFor();
    assert.ok((await article(1,2).locator('.db-isaiah-gloss').textContent()).length);
    await changePhotos(photoToggle,article(1,2),'check');
    const img=article(1,2).locator('img[src$="01-02-c01.webp"]');
    await img.waitFor();await img.scrollIntoViewIfNeeded();
    await img.evaluate(el=>el.decode());
    const data=await (await page.request.get(new URL('isaiah-scroll/'+exactImage,root).href)).body();
    assert.equal(createHash('sha256').update(data).digest('hex'),imageShas[exactImage]);
    assert.match(await article(1,2).locator('figcaption').textContent(),/Approved pilot geometry/);
    assert.equal(await frame.locator('#show-leningrad').isChecked(),false);
    assert.equal(await frame.locator('#show-alexandrinus').isChecked(),false);
    await goto('isaiah/1/26');
    const cross=article(1,26).locator('.db-isaiah-scroll');
    await bring(cross);
    await cross.locator('figure').nth(1).waitFor();
    assert.deepEqual(await cross.locator('img').evaluateAll(nodes=>nodes.map(n=>n.alt)),['Isaiah 1:26, column 1','Isaiah 1:26, column 2']);
    for(const im of await cross.locator('img').all()){await im.scrollIntoViewIfNeeded();await im.evaluate(el=>el.decode());}
    await goto('isaiah/1/26-27');
    const layout=frame.locator('#db-ot-manuscript-layout');
    await layout.waitFor();
    await layout.selectOption('combined');
    const combined=frame.locator('#db-isaiah-combined .db-isaiah-scroll').first();
    await bring(combined);
    await combined.locator('figure').nth(1).waitFor();
    assert.equal(await article(1,26).locator('.db-isaiah-scroll').count(),0);
    await layout.selectOption('inline');
    await goto('isaiah/2/10');
    await bring(article(2,10).locator('.db-isaiah-scroll'));
    await article(2,10).getByText(/No indexed Great Isaiah Scroll entry/).waitFor();
    assert.equal(await article(2,10).locator('.db-isaiah-scroll img').count(),0);
    await goto('isaiah/53/11');
    await bring(article(53,11).locator('.db-isaiah-scroll'));
    assert.match(await article(53,11).locator('.db-isaiah-witness p').first().textContent(),/light/i);
    const img53=article(53,11).locator('.db-isaiah-scroll img');
    await img53.waitFor();await img53.scrollIntoViewIfNeeded();await img53.evaluate(el=>el.decode());
    assert.match(await article(53,11).locator('figcaption').textContent(),/Column 44 · lines 19–20 · Provisional/);
    await changePhotos(photoToggle,article(53,11),'uncheck');
    await article(53,11).locator('.db-isaiah-witness').waitFor();
    assert.equal(await article(53,11).locator('.db-isaiah-scroll img').count(),0);
    assert.deepEqual(new Set(requests.filter(u=>u.includes('/chapters/')).map(u=>u.split('/').pop())),new Set(['1.json','2.json','53.json']));
    await context.close();
    console.log(`Passed ${width}px: no eager data/photo requests, bidirectional ${pointer}, exact pilot, both cross-column images, combined layout, missing label and Isaiah 53:11.`);
  }
  console.log(`Combined Isaiah browser check: ${(Date.now()-started)/1000}s`);
}
if(process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href===import.meta.url){
 const root=process.env.DIRECTBIBLE_ISAIAH_URL;
 if(!root)throw Error('Set DIRECTBIBLE_ISAIAH_URL to a local staged DirectBible root.');
 const browser=await chromium.launch({executablePath:process.env.DIRECTBIBLE_CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 try{await verifyIsaiahScroll(browser,root)}finally{await browser.close()}
}
