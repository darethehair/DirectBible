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
export async function verifyIsaiahScroll(browser,root){
 for(const width of [1280,390]){
  const mobile=width===390;
  const ctx=await browser.newContext({viewport:{width,height:850},isMobile:mobile,hasTouch:mobile,colorScheme:mobile?'dark':'light',serviceWorkers:'block'});
  try {
   const page=await ctx.newPage(), requests=[];
   page.on('request',r=>{if(r.url().includes('/isaiah-scroll/'))requests.push(r.url())});
   const frame=page.frameLocator('#reader'), modes=['mt','lxx','scroll'];
   const witness=k=>frame.locator('#db-reading-'+k);
   const native=k=>frame.locator(`.study-card section[data-tradition="${k}"]:visible`);
   const layerGroup=k=>frame.locator('fieldset[data-db-layers="'+k+'"]');
   const primary=frame.locator('.study-card main > .db-isaiah-column:visible');
   const verse=(c,v)=>frame.locator(`[data-isaiah-id="mt/wlc/Isa/${c}/${v}"]`);
   const manuscriptGroup=frame.getByRole('group',{name:'Manuscript images',exact:true});
   const photo=frame.locator('#show-great-isaiah-scroll'), tapOrHover=node=>mobile?node.tap():node.hover();
   async function go(ref,q=''){
    const old=page.frames().find(f=>f!==page.mainFrame()&&/\/ot\/index\.html/.test(f.url()));
    const nonce=String(Date.now());
    if(old)await old.evaluate(value=>document.body.dataset.oldTestDocument=value,nonce);
    await page.goto(root+'#ot/'+ref+q);
    if(old)await frame.locator(`body:not([data-old-test-document="${nonce}"])`).waitFor({state:'attached'});
   }
   const bring=async n=>{await n.waitFor();await n.scrollIntoViewIfNeeded()};
   async function check(selected,{sharedDss=false}={}){
    if(sharedDss)await frame.locator('#db-dss-reading-dss:checked').waitFor();
    for(const k of modes){
     await frame.locator('#db-reading-'+k+(selected.includes(k)?':checked':':not(:checked)')).waitFor();
     await (k==='scroll'?primary:native(k)).first().waitFor({state:selected.includes(k)?'visible':'hidden'});
     await layerGroup(k).waitFor({state:selected.includes(k)&&(!sharedDss||k==='scroll')?'visible':'hidden'});
    }
    if(sharedDss){
     const shared=frame.locator('#db-dss-controls');await shared.waitFor();
     assert.equal(await shared.locator('legend').textContent(),'Text layers');
     assert.equal(await shared.getByRole('checkbox').count(),4);
     for(const key of ['original','transliteration','literal','direct']){
      const checked=await shared.locator('input[value="'+key+'"]').isChecked();
      for(const edition of selected.filter(e=>e!=='scroll'))assert.equal(await layerGroup(edition).locator('input[data-toggle="'+edition+'.'+key+'"]').isChecked(),checked,'Shared native layer '+edition+'.'+key);
     }
    }
    await page.waitForFunction(v=>new URLSearchParams(location.hash.split('?')[1]).get('witnesses')===v,selected.join(','));
   }
   const settings=frame.getByRole('region',{name:'Reading settings'});
   const readingGroup=settings.locator('#db-reading-witnesses');
   const nativeGroup=settings.locator('#db-native-reading-witnesses');
   const nativeMT=nativeGroup.getByRole('checkbox',{name:'MT',exact:true});
   const nativeLXX=nativeGroup.getByRole('checkbox',{name:'LXX',exact:true});
   const nativeChoice=settings.getByRole('combobox',{name:'Reading view',exact:true});
   // Esther has no indexed DSS text in the pinned corpus; use it to verify ordinary native two-witness fallback even after other books are integrated.
   await go('esther/1/1');await native('mt').first().waitFor();
   await nativeGroup.waitFor();
   await nativeChoice.waitFor({state:'hidden'});
   await readingGroup.waitFor({state:'hidden'});
   assert.equal(await nativeGroup.getByRole('checkbox').count(),2);
   assert.ok(await nativeMT.isChecked()&&await nativeLXX.isChecked());
   const lxxLiteral=layerGroup('lxx').locator('[data-toggle="lxx.literal"]');
   await lxxLiteral.uncheck();
   await nativeLXX.uncheck();await native('lxx').first().waitFor({state:'hidden'});
   await layerGroup('lxx').waitFor({state:'hidden'});
   await layerGroup('mt').waitFor();
   assert.equal(await nativeGroup.getByRole('checkbox').count(),2);
   await nativeMT.click();assert.ok(await nativeMT.isChecked(),'Keep at least one native witness selected');
   await nativeLXX.check();await native('lxx').first().waitFor();
   await layerGroup('lxx').waitFor();
   assert.equal(await lxxLiteral.isChecked(),false,'Hiding LXX must preserve its literal layer setting');
   await lxxLiteral.check();
   assert.equal(requests.length,0,'Do not request scroll assets outside Isaiah');
   await go('isaiah/1/2','?reading=mt&manuscripts=none');await check(['mt']);
   await readingGroup.waitFor();
   await nativeGroup.waitFor({state:'hidden'});
   await nativeChoice.waitFor({state:'hidden'});
   assert.equal(await settings.getByText('Reading view',{exact:true}).filter({visible:true}).count(),1);
   // Existing three witnesses remain independently available, with a fourth
   // distinct individually selected DSS witness only if catalog contains Isaiah.
   await frame.locator('html[data-db-dss-ready=true]').waitFor({state:'attached',timeout:30000});
   const otherIsaiah=frame.locator('html[data-db-dss-supported=true]');
   const additional=await otherIsaiah.count()>0;
   assert.equal(await readingGroup.getByRole('checkbox').count(),additional?4:3);
   if(additional){const dss=readingGroup.locator('#db-dss-reading-dss');await dss.waitFor({state:'attached'});assert.equal(await dss.isChecked(),false);}
   for(const original of ['mt','lxx','scroll'])assert.equal(await witness(original).count(),1);
   assert.ok(await readingGroup.evaluate(group=>{
    const neighboringFieldset=group.nextElementSibling, rect=group.getBoundingClientRect();
    if(neighboringFieldset?.tagName!=='FIELDSET')return false;
    const style=getComputedStyle(group), nearby=getComputedStyle(neighboringFieldset);
    return style.borderRadius===nearby.borderRadius&&style.padding===nearby.padding&&
      [...group.querySelectorAll('label')].filter(label=>label.getClientRects().length>0).every(label=>{
       const r=label.getBoundingClientRect();return r.left>=rect.left&&r.right<=rect.right;
      });
   }), 'Reading view uses the neighboring fieldset style and fits its labels');
   assert.equal(requests.filter(u=>/chapters|verse-images/.test(u)).length,0);
   await witness('mt').click();await check(['mt']); // The only witness cannot be unchecked.
   await witness('lxx').check();await check(['mt','lxx']);
   await witness('mt').uncheck();await check(['lxx']);
   await witness('scroll').check();await check(['lxx','scroll']);
   await witness('lxx').uncheck();await check(['scroll']);
   await witness('mt').check();await check(['mt','scroll']);
   await witness('lxx').check();await check(modes);
   const scrollLayers=settings.getByRole('group',{name:'Hebrew Great Isaiah Scroll',exact:true});
   await scrollLayers.waitFor();
   assert.equal(await scrollLayers.getByRole('checkbox').count(),4);
   const scrollLiteral=scrollLayers.locator('#show-great-isaiah-literal');
   await scrollLiteral.uncheck();
   await witness('scroll').uncheck();await check(['mt','lxx']);
   await witness('scroll').check();await check(modes);
   assert.equal(await scrollLiteral.isChecked(),false,'Hiding the Scroll must preserve its literal layer setting');
   await scrollLiteral.check();
   await manuscriptGroup.waitFor();
   for(const id of ['show-leningrad','show-alexandrinus','show-great-isaiah-scroll']){
    assert.equal(await manuscriptGroup.locator('#'+id).count(),1);
   }
   const panel=verse(1,2);await bring(panel);
   await panel.getByRole('heading',{name:'Hebrew Great Isaiah Scroll · Isaiah 1:2',exact:true}).waitFor();
   const original=panel.locator('.db-isaiah-hebrew');
   await original.waitFor();
   assert.equal(await original.evaluate(el=>getComputedStyle(el).direction+' '+getComputedStyle(el).textAlign),'rtl left');
   const columns=await primary.evaluate(el=>[...el.parentElement.children].filter(n=>!n.hidden).map(n=>{const r=n.getBoundingClientRect();return [r.x,r.y]}));
   assert.equal(columns.length,3);
   assert.ok(mobile?columns[2][1]>columns[1][1]&&columns[2][0]===columns[0][0]:columns.every(x=>x[1]===columns[0][1])&&columns[2][0]>columns[1][0]);
   const direct=panel.locator('[data-isaiah-layer=direct]');
   const roman=panel.locator('[data-isaiah-layer=transliteration]');
   await roman.getByText('šmʿw',{exact:true}).first().waitFor();
   const literal=panel.locator('[data-isaiah-layer=literal]');
   await literal.getByRole('button',{name:'Hear,',exact:true}).waitFor();
   await tapOrHover(literal.getByRole('button',{name:'Hear,',exact:true}));
   await original.getByRole('button',{name:/שמעו/}).and(original.locator('.db-isaiah-active')).waitFor();
   const moduleRequest=requests.find(x=>x.includes('/isaiah-scroll/reader.mjs'));
   assert.ok(moduleRequest&&/^v[0-9]+\.[0-9]+\.[0-9]+$/.test(new URL(moduleRequest).searchParams.get('v')||''),'Scroll module URL must be tied to the shell release');
   await tapOrHover(direct.locator('button').first());
   await original.locator('.db-isaiah-active').first().waitFor();
   await tapOrHover(original.locator('button').last());
   await direct.locator('.db-isaiah-active').first().waitFor();
   assert.ok((await panel.locator('.db-isaiah-gloss').textContent()).length);
   assert.equal(requests.filter(u=>u.includes('/verse-images/')).length,0);
   const oldPanel=await panel.elementHandle();
   await photo.check();await oldPanel.waitForElementState('hidden');await bring(panel);
   await page.waitForFunction(()=>new URLSearchParams(location.hash.split('?')[1]).get('scrollphoto')==='on');
   const img=panel.locator('img[src$="01-02-c01.webp"]');
   await bring(img);await img.evaluate(im=>im.decode());
   const bytes=await (await page.request.get(new URL('isaiah-scroll/'+exactImage,root).href)).body();
   assert.equal(createHash('sha256').update(bytes).digest('hex'),imageShas[exactImage]);
   assert.match(await panel.locator('figcaption').textContent(),/Approved pilot geometry/);
   assert.equal(await frame.locator('#show-leningrad').isChecked(),false);
   assert.equal(await frame.locator('#show-alexandrinus').isChecked(),false);
   await frame.locator('#show-great-isaiah-literal').uncheck();
   await page.waitForFunction(()=>new URLSearchParams(location.hash.split('?')[1]).get('scrolllayers')==='original,transliteration,direct');
   await page.reload();await check(modes);
   assert.equal(await frame.locator('#show-great-isaiah-literal').isChecked(),false);
   assert.equal(await photo.isChecked(),true);
   // At the exact reported range, all four links highlight together only for
   // an active pointer, keyboard focus or intentional touch selection.
   await go('isaiah/1/1-2','?witnesses=mt,scroll&scrollphoto=off&scrolllayers=original,transliteration,literal,direct');
   await check(['mt','scroll']);
   const reported=verse(1,1);await bring(reported);
   const roman1=reported.locator('.layer-transliteration');
   await reported.getByText('Consonantal transliteration (unpointed)',{exact:true}).waitFor();
   assert.match(await roman1.textContent(),/yš⟨ʿ⟩yhw/);
   assert.match(await roman1.textContent(),/by⟨w⟩my/);
   assert.match(await reported.locator('.db-isaiah-hebrew').textContent(),/יש\(\^ ע \^\)יהו/);
   assert.ok(!(await roman1.textContent()).includes('^'));
   const jerusalem=reported.locator('[data-isaiah-layer=direct]').getByRole('button',{name:'Jerusalem',exact:true});
   const highlighted=reported.locator('.db-isaiah-active');
   const gloss=reported.locator('.db-isaiah-gloss');
   const heading1=reported.locator('h2');
   await tapOrHover(jerusalem);
   assert.equal(await highlighted.count(),4);
   assert.match(await gloss.textContent(),/ירושלם/);
   if(mobile){
    await jerusalem.tap();assert.equal(await highlighted.count(),0);
    await jerusalem.tap();assert.equal(await highlighted.count(),4);
    await heading1.tap();
   }else{
    await heading1.hover();assert.equal(await highlighted.count(),0);
    await jerusalem.click();await heading1.hover();
   }
   assert.equal(await highlighted.count(),0);assert.equal(await gloss.textContent(),'');
   if(!mobile){
    // Keyboard users must still be able to inspect linked words, then dismiss.
    await page.bringToFront();
    await page.keyboard.press('Tab');
    await jerusalem.focus();
    assert.ok(await jerusalem.evaluate(e=>e.ownerDocument.activeElement===e),'Keyboard focus must be inside the Scroll iframe');
    assert.equal(await highlighted.count(),4);
    // Send genuine keyboard input through the focused locator, rather than
    // an unscoped page keyboard when other native-suite pages are open.
    await jerusalem.press('Escape');
    await highlighted.first().waitFor({state:'detached'});
    assert.equal(await highlighted.count(),0);assert.equal(await gloss.textContent(),'');
    await jerusalem.press('Tab');await highlighted.first().waitFor({state:'visible'});
    await heading1.click();await highlighted.first().waitFor({state:'detached'});
    assert.equal(await highlighted.count(),0);
   }
   await go('isaiah/1/26','?witnesses=mt,lxx,scroll&scrollphoto=on');
   const cross=verse(1,26);await bring(cross);
   await cross.locator('figure').nth(1).waitFor();
   assert.deepEqual(await cross.locator('img').evaluateAll(nodes=>nodes.map(n=>n.alt)),['Isaiah 1:26, column 1','Isaiah 1:26, column 2']);
   for(const im of await cross.locator('img').all()){await bring(im);await im.evaluate(el=>el.decode())}
   await go('isaiah/1/26-27','?witnesses=mt,lxx,scroll&scrollphoto=on');
   const ranged=verse(1,26);await bring(ranged);await ranged.locator('figure').nth(1).waitFor();
   await go('isaiah/2/10','?witnesses=scroll&scrollphoto=on');await check(['scroll']);
   const missing=verse(2,10);await bring(missing);await missing.getByText(/No indexed Great Isaiah Scroll entry/).waitFor();
   assert.equal(await missing.locator('img').count(),0);
   await go('isaiah/53/1','?witnesses=mt,lxx,scroll&scrolllayers=original,transliteration,literal,direct');await check(modes);
   const punct=verse(53,1);await bring(punct);
   await punct.locator('[data-isaiah-layer=direct]').getByRole('button',{name:'our report?',exact:true}).waitFor();
   await punct.locator('[data-isaiah-layer=direct]').getByRole('button',{name:'of Yahweh,',exact:true}).waitFor();
   assert.match(await punct.locator('.db-isaiah-hebrew .db-isaiah-token-group').last().textContent(),/\S׃$/u);
   assert.match(await punct.locator('.layer-transliteration .db-isaiah-token-group').last().textContent(),/\S׃$/u);
   await go('isaiah/53/11','?witnesses=lxx,scroll&scrollphoto=on&scrolllayers=original,transliteration,literal,direct');await check(['lxx','scroll']);
   const s=verse(53,11);await bring(s);
   await s.locator('[data-isaiah-layer=direct]').getByText(/light/i).first().waitFor();
   const litLight=s.locator('[data-isaiah-layer=literal]').getByRole('button',{name:'light',exact:true});
   const nativeLight=s.locator('.db-isaiah-hebrew').getByRole('button',{name:/אור/});
   await tapOrHover(litLight);
   await nativeLight.and(s.locator('.db-isaiah-active')).waitFor();
   await tapOrHover(s.locator('[data-isaiah-layer=literal]').getByRole('button',{name:'From',exact:true}));
   await tapOrHover(nativeLight);
   await litLight.and(s.locator('.db-isaiah-active')).waitFor();
   assert.match(await s.locator('figcaption').textContent(),/Column 44 · lines 19–20 · Provisional/);
   // Each English layer and every linked phrase must be left aligned,
   // including multiword controls that wrap on narrow parallel columns.
   for(const layer of ['literal','direct']){
    const styles=await s.locator('[data-isaiah-layer='+layer+'] > p').evaluate(p=>({
     paragraph:getComputedStyle(p).textAlign,direction:getComputedStyle(p).direction,
     controls:[...p.querySelectorAll('button')].map(b=>getComputedStyle(b).textAlign)
    }));
    assert.equal(styles.paragraph,'left');assert.equal(styles.direction,'ltr');
    assert.ok(styles.controls.length>0&&styles.controls.every(v=>v==='left'),'Linked English buttons must not center wrapped words');
   }
   const wrappedPhrase=s.locator('[data-isaiah-layer=direct]').getByRole('button',{name:'will establish right',exact:true});
   await wrappedPhrase.waitFor();
   await tapOrHover(wrappedPhrase);
   await s.locator('.db-isaiah-hebrew .db-isaiah-active').first().waitFor();
   await (mobile?s.locator('h2').tap():s.locator('h2').hover());
   assert.equal(await s.locator('.db-isaiah-active').count(),0);
   assert.equal(await s.locator('.db-isaiah-hebrew').evaluate(p=>getComputedStyle(p).direction+' '+getComputedStyle(p).textAlign),'rtl left');
   const layout=frame.locator('#db-ot-manuscript-layout');
   // This native setting is hidden until a native photo is enabled. Exercise its
   // saved value without requesting an unrelated external manuscript image.
   await layout.evaluate(el=>{el.value='combined';el.dispatchEvent(new Event('change',{bubbles:true}));});
   assert.equal(await s.locator('img').count(),1,'Scroll photo stays with its own column even when native photos are combined');
   assert.deepEqual(new Set(requests.filter(u=>u.includes('/chapters/')).map(u=>u.split('/').pop())),new Set(['1.json','2.json','53.json']));
   // Native MT/LXX English punctuation and linked Scroll phrases share
   // the left margin; a closing punctuation mark never wraps alone.
   await go('isaiah/53/11','?witnesses=mt,lxx,scroll&dss=1Q8&scrollphoto=off&scrolllayers=original,transliteration,literal,direct');await check(modes,{sharedDss:true});
   const four=verse(53,11);await bring(four);
   await frame.locator('#db-dss-reading-dss:checked').waitFor();
   await frame.locator('.db-dss-supplement:visible').first().waitFor();
   // Verify the new shared control in a four-witness comparison without
   // disturbing the independent Great Isaiah Scroll layer selection.
   const sharedLiteral=frame.locator('#db-dss-controls input[value="literal"]');
   await sharedLiteral.check();await sharedLiteral.uncheck();
   for(const edition of ['mt','lxx']){
    assert.equal(await layerGroup(edition).locator('input[data-toggle="'+edition+'.literal"]').isChecked(),false);
    await native(edition).first().locator('div[data-layer="literal"]').waitFor({state:'hidden'});
   }
   await frame.locator('.db-dss-supplement:visible [data-dss-layer="literal"]').first().waitFor({state:'hidden'});
   assert.ok(await scrollLiteral.isChecked(),'Great Isaiah Scroll retains its independent literal layer');
   // Native layer changes can replace the card while the checkbox has
   // scrolled the viewport back to the settings. The separately lazy-loaded
   // Scroll column needs to be brought into view again on a phone before
   // requiring that its actual text layer is painted.
   await bring(four);
   await four.locator('[data-isaiah-layer="literal"]').waitFor();
   await sharedLiteral.check();
   for(const edition of ['mt','lxx'])await native(edition).first().locator('div[data-layer="literal"]').waitFor();
   await frame.locator('.db-dss-supplement:visible [data-dss-layer="literal"]').first().waitFor();
   const nativeDirect=native('mt').first().locator('div.layer-direct');
   const iniquities=nativeDirect.locator('button[data-token="mt/wlc/Isa/53/11/direct/31"]');
   await iniquities.waitFor();
   assert.equal(await iniquities.textContent(),'iniquities');
   const joined=iniquities.locator('xpath=..');
   assert.equal(await joined.textContent(),'iniquities.');
   assert.ok(await joined.evaluate(el=>el.classList.contains('db-english-punctuation-join')&&getComputedStyle(el).whiteSpace==='nowrap'));
   assert.equal(await nativeDirect.textContent(),'From the toil of his life he will see; he will be satisfied. By his knowledge my righteous servant will justify the many and he will bear their iniquities.');
   for(const key of ['mt','lxx']){
    const layers=native(key).first().locator('div.layer-literal,div.layer-direct');
    assert.deepEqual(await layers.evaluateAll(ns=>ns.map(n=>getComputedStyle(n).textAlign)),['left','left']);
    assert.ok(await layers.evaluateAll(ns=>ns.every(n=>[...n.querySelectorAll('button')].every(b=>getComputedStyle(b).textAlign==='left'))));
   }
   await tapOrHover(iniquities);
   await native('mt').first().locator('.layer-original .active').first().waitFor();
   // The four-witness alignment case explicitly enabled 1Q8. Omitting dss
   // preserves that setting; establish genuine Scroll-only before fallback.
   await go('isaiah/2/10','?witnesses=scroll&dss=off');await check(['scroll']);
   await frame.locator('html[data-db-dss-ready=true]').waitFor({state:'attached'});
   await frame.locator('#db-dss-reading-dss:not(:checked)').waitFor({state:'attached'});
   await page.waitForFunction(()=>new URLSearchParams(location.hash.split('?')[1]).get('dss')==='off');
   const book=frame.locator('#book-select');
   await book.selectOption({label:'Exodus'});await witness('scroll').waitFor({state:'hidden'});
   // Exodus now has an independent DSS choice; fallback still must be MT,
   // never a substituted DSS or Great Isaiah text. Esther exercises the
   // original native-only fallback separately.
   const expandedReading=frame.locator('#db-dss-reading-witnesses');
   await expandedReading.waitFor();await nativeGroup.waitFor({state:'hidden'});await readingGroup.waitFor({state:'hidden'});
   assert.ok(await expandedReading.getByRole('checkbox',{name:'MT',exact:true}).isChecked()&&!await expandedReading.getByRole('checkbox',{name:'LXX',exact:true}).isChecked()&&!await expandedReading.getByRole('checkbox',{name:'Dead Sea Scrolls',exact:true}).isChecked(),'Great Isaiah-only falls back to MT outside Isaiah');
   assert.equal(await frame.locator('#reading-mode').inputValue(),'mt');
   await book.selectOption({label:'Esther'});await nativeGroup.waitFor();await expandedReading.waitFor({state:'hidden'});
   assert.ok(await nativeMT.isChecked()&&!await nativeLXX.isChecked(),'Book without DSS coverage retains native MT fallback');
   await book.selectOption({label:'Isaiah'});await check(['scroll']);
   console.log(`Passed ${width}px: seven witness settings, URL and fallback, source links, and exact Scroll photos.`);
  }finally{await ctx.close()}
 }
}
if(process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href===import.meta.url){
 const root=process.env.DIRECTBIBLE_ISAIAH_URL;
 if(!root)throw Error('Set DIRECTBIBLE_ISAIAH_URL to a local staged DirectBible root.');
 const browser=await chromium.launch({executablePath:process.env.DIRECTBIBLE_CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 try{await verifyIsaiahScroll(browser,root)}finally{await browser.close()}
}

