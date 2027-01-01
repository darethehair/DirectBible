// Targeted final-stage parity checks, added without weakening prior reader,
// editorial, pronunciation or offline acceptance tests.
// Scope: final user-facing tool discoverability, branding and copy affordance.
// Existing readers.test / word-search-browser / audio tests still own actual
// functional, search and playback assertions. Do not weaken or duplicate them.
import assert from 'node:assert/strict';

const roots=[
 {name:'NT',route:'#nt/john/3/16?view=study',settled:'John 3:16'},
 {name:'OT',route:'#ot/genesis/1/1?reading=mt&view=study',settled:'Genesis 1:1'}
];
const common=['PDF / print','Bible statistics','Book connections','Charts','Word Study / Concordance'];
export async function verifyFinalReaderParity(browser,root){
 for(const width of [1280,390]){
  const c=await browser.newContext({viewport:{width,height:850},hasTouch:width===390,colorScheme:width===390?'dark':'light',serviceWorkers:'block'});
  try{
   await c.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(root).origin});
   const page=await c.newPage(),frame=page.frameLocator('#reader');
   await page.goto(root);await page.getByRole('link',{name:'About DirectBible',exact:true}).filter({visible:true}).waitFor({timeout:30000});
   for(const {name,route,settled} of roots){
    await page.goto(root+route);
    const settings=frame.locator('#db-settings');
    await settings.waitFor({timeout:60000});
    if(!await settings.evaluate(n=>n.open)) await settings.locator(':scope > summary').click();
    await frame.locator('#db-unified-word-search').waitFor({timeout:30000});
    const tools=frame.locator('#db-settings-tools');
    for(const label of common){
     const button=tools.getByRole('button',{name:label,exact:true});
     await button.waitFor({timeout:30000});
     assert.equal(await button.count(),1,name+' duplicate common tool '+label);
    }
    const toolbar=frame.locator('#db-reading-bar');
    if(name==='NT')await frame.locator('#studyView:not([hidden]) #verseCard').getByText(settled,{exact:true}).first().waitFor();
    else await frame.locator('body:not(.compact):not(.chapter-mode):not(.range-mode) #passages').getByRole('heading',{name:settled,exact:true}).first().waitFor();
    await toolbar.getByRole('button',{name:'Switch to Compact reading mode',exact:true}).waitFor();
    await toolbar.getByRole('button',{name:'Narrate',exact:true}).waitFor();
    await toolbar.getByRole('button',{name:'Listen for voice commands',exact:true}).waitFor();
    const labels=await toolbar.locator('button:visible').evaluateAll(buttons=>buttons.map(b=>b.getAttribute('aria-label')||b.textContent.trim()));
    assert.deepEqual(labels,['Previous passage','Home','Picker','Narrate','Listen for voice commands','Open voice commands','Switch to Compact reading mode','Focus reading','Next passage'],name);
    // User-visible branding and labels only, never native identifiers or witness data.
    const lookup=frame.getByRole('textbox',{name:'Passage lookup',exact:true}).or(frame.getByRole('searchbox',{name:'Passage lookup',exact:true}));
    assert.equal(await lookup.count(),1,name+' shared accessible lookup label');
    assert.equal(await page.locator('#reader').evaluate(el=>el.contentDocument.title),(await page.title())+' · '+(name==='NT'?'New Testament':'Old Testament'));
    assert.equal(await tools.getByRole('link',{name:'About DirectBible',exact:true}).count(),0);
    assert.equal(await tools.getByRole('button',{name:'Reading plans',exact:true}).count(),0);
    if(name==='NT')await frame.locator('#verseCard').getByText(settled,{exact:true}).first().waitFor();
    else await frame.getByRole('heading',{name:settled,exact:true}).first().waitFor();
    // A freshly rendered verse may precede shareable-route normalization by
    // one remember() poll. Capture the fully normalized display state, not
    // the transient user-entered hash; exact equality after Resume remains.
    await page.waitForFunction(name=>{const q=new URLSearchParams(location.hash.split('?')[1]||'');return q.has('greekscript')&&q.has('manuscripts')&&(name==='NT'?q.has('layers'):q.has('mtlayers')&&q.has('lxxlayers')&&q.get('reading')==='mt')},name,{timeout:30000});
    const savedRoute=await page.evaluate(()=>location.hash);
    await frame.locator('#db-home-top').click();
    await page.getByRole('link',{name:'About DirectBible',exact:true}).click();
    const about=page.frameLocator('#db-resource-frame');
    await about.getByRole('heading',{name:'Dedication',exact:true}).waitFor({timeout:30000});
    assert.deepEqual(await about.locator('#dedication p').allTextContents(),[
      'Soli Deo Gloria — To God alone be the glory.',
      'To the glory of the Most High, and in gratitude for His Word.',
      'With appreciation for the generations of scribes, scholars, translators and faithful believers who have preserved and transmitted the Scriptures across the centuries.',
      'Dedicated to all who seek to understand the Scriptures faithfully, who treasure truth above tradition, and who approach the Word of God with humility, curiosity and reverence.',
      'DirectBible is offered freely in the hope of making the original languages of Scripture more accessible to everyone.',
      'May it serve as a window into His Word, never as a substitute for it, and may it draw its readers closer to Him.'
    ]);
    assert.equal(await about.locator('#dedication').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    // Credits are installed only after the native/compressed reader stage.
    await about.getByRole('heading',{name:'Project authorship and reuse'}).waitFor();
    assert.match(await about.locator('#project-authorship').innerText(),/Darethehair/);
    const mitNotice=about.locator('#project-authorship details');

    if(!await mitNotice.evaluate(el=>el.open))await mitNotice.locator('summary').click();
    await mitNotice.locator('pre').waitFor({state:'visible'});
    assert.match(await about.locator('#project-authorship pre').innerText(),/Copyright \(c\) 2026–2027 Darethehair/);
    assert.equal(await about.getByRole('link',{name:'Authorship and software licensing (full notice)'}).getAttribute('href'),'https://github.com/darethehair/DirectBible/blob/main/LICENSE.md');
    assert.equal(await about.locator('html').evaluate(el=>el.ownerDocument.defaultView.matchMedia('(prefers-color-scheme: dark)').matches),width===390);
    await page.locator('#db-home').click();assert.equal(await page.locator('#last-passage').textContent(),settled);
    await page.locator('#resume').click();await frame.locator('#db-settings').waitFor({timeout:60000});
    await page.waitForFunction(route=>location.hash===route,savedRoute,{timeout:30000});
    if(name==='NT'){
     for(const id of ['#chapterView','#rangeView']){
      const labels=frame.locator(id+' .layer-toggles label');
      assert.equal(await labels.filter({hasText:'Direct English'}).count(),1);
      assert.equal(await labels.filter({hasText:/^\s*DGT\s*$/}).count(),0);
      assert.equal(await frame.locator(id+' input[data-layer="dgt"]').count(),1,'native layer identity preserved');
     }
     assert.equal(await frame.locator('#db-nt-source-notes').evaluate(n=>n.open),false);
    }else{
     for(const witness of ['mt','lxx'])assert.equal(await frame.locator('input[data-toggle="'+witness+'.direct"]').count(),1,'native witness layer retained');
    }
    const header=frame.locator('header');
    const obsolete=await header.locator('.app-version:visible').allTextContents();
    assert.equal(obsolete.length,0,name+' obsolete native version visible: '+obsolete);
    if(name==='NT'){
     const badge=frame.locator('#verseCard .badge:visible');
     for(const text of await badge.allTextContents())assert.notEqual(text.trim(),'DGT','obsolete displayed NT translation badge');
     await frame.locator('#verseCard').getByText(settled,{exact:true}).first().waitFor();
    }else{
     await frame.getByRole('heading',{name:settled,exact:true}).first().waitFor();
    }
    // Verify the actual root permalink rather than the iframe URL.
    const copy=frame.getByRole('button',{name:'Copy passage link',exact:true}).filter({visible:true});
    await copy.waitFor({timeout:10000});
    assert.equal(await copy.count(),1,name+' common copy entry');
    await copy.click();
    await frame.getByText('Copied',{exact:true}).filter({visible:true}).first().waitFor({timeout:10000});
    const copied=await page.evaluate(()=>navigator.clipboard.readText());
    const url=new URL(copied);assert.equal(url.pathname,new URL(root).pathname);
    assert.ok(url.hash.startsWith(route.split('?')[0]),name+' incorrect copied route '+copied);
    await page.goto(copied);await frame.locator('#db-unified-word-search').waitFor({timeout:30000});
    // Existing native details remain, but clearly announce their limited scope
    // and provide an explicit transition into the whole-Bible concordance.
    const local=frame.getByRole('button',{name:'Current-reader word details',exact:true});
    const opened=frame.locator('#db-settings');if(!await opened.evaluate(n=>n.open))await opened.locator(':scope > summary').click();
    await local.click();
    await frame.getByRole('heading',{name:'Current-reader word details',exact:true}).waitFor({timeout:10000});
    await frame.getByRole('button',{name:'Search the whole Bible',exact:true}).click();
    const global=page.getByRole('dialog',{name:'Word Study / Concordance'});
    await global.waitFor({timeout:10000});
    assert.equal(await global.locator('input[type=checkbox]:checked').count(),4);
    await global.getByRole('button',{name:'Done',exact:true}).click();
    // Common three real mode controls, including synchronized pressed state.
    const nativeModes=frame.locator('.db-shared-mode button:visible');
    assert.deepEqual(await nativeModes.allTextContents(),['Study','Chapter','Compact']);
    assert.equal(await frame.locator('.db-shared-mode button[aria-pressed="true"]:visible').count(),1);
    // The owner retired the redundant NT-only tools after the shared
    // controls replaced them. Both Testaments use the same current controls.
    assert.equal(await frame.locator('#db-earlier-nt-tools').count(),0,name+' has no redundant earlier NT tools');
    for(const label of ['Earlier NT chronology','Earlier NT plans']){
     assert.equal(await frame.getByRole('button',{name:label,exact:true}).count(),0,name+' no obsolete '+label);
    }
    if(name!=='NT'){
     await frame.locator('#offline-status.db-redundant-status').waitFor({state:'hidden',timeout:10000});
    }
    // The new shared chronological entry uses the existing sequence, not an
    // NT-only parallel plan or an invented approximate order.
    await frame.locator('#db-home-top').click();await page.locator('#open-resources').click();await page.locator('#resources-chronological').click();
    const plan=page.frameLocator('#db-plan-frame');
    // The scope select changes synchronously, but the parent route and
    // iframe's asynchronously rendered sequence can lag that initial value.
    // Wait for the actual initial sequence, then the requested route AND
    // completed reading content. A transient select value is not acceptance.
    await page.waitForFunction(()=>{const d=document.querySelector('#db-plan-frame')?.contentDocument;return location.hash.startsWith('#plans/sequence?')&&d?.getElementById('mode')?.value==='sequence'&&/^Section \d+ of \d+$/.test(d.getElementById('status')?.textContent||'')&&!!d.querySelector('#pages .prose')},null,{timeout:30000});
    const scope=name.toLowerCase();
    await plan.locator('#scope').selectOption(scope);
    await page.waitForFunction(scope=>{const d=document.querySelector('#db-plan-frame')?.contentDocument;const [path,query='']=location.hash.split('?');return path==='#plans/sequence'&&new URLSearchParams(query).get('scope')===scope&&d?.getElementById('mode')?.value==='sequence'&&d.getElementById('scope')?.value===scope&&/^Section \d+ of \d+$/.test(d.getElementById('status')?.textContent||'')&&!!d.querySelector('#pages .prose')},scope,{timeout:30000});
    assert.equal(await plan.locator('#scope').inputValue(),scope);
    await plan.locator('#leave').click();await page.locator('#db-resources').waitFor();await page.locator('#db-home').click();await page.locator('#resume').click();await frame.locator('#db-settings').waitFor({timeout:30000});
    console.log(width,name,'FINAL parity common tools, root reference, toolbar, terminology, chronology and copy affordance');
   }
   // Regression: an auxiliary textual variant must not bleed into SBLGNT
   // transliteration or the exact source occurrence's linked English.
   await page.goto(root+'#nt/john/1/34?view=study&manuscripts=none');
   const johnFrame=page.frameLocator('#reader');
   const chosen=johnFrame.locator('#studyView .align-token[data-ids="w9"]');
   const greek=chosen.filter({hasText:'ἐκλεκτὸς'});
   await greek.waitFor({timeout:30000});
   const labels=await chosen.allTextContents();
   assert.ok(labels.includes('eklektos'),labels);
   assert.ok(!labels.includes('huios'),labels);
   assert.ok(labels.includes('Chosen')&&labels.includes('One'),labels);
   await greek.hover();
   const linked=await johnFrame.locator('#studyView .align-token.active[data-ids="w9"]').allTextContents();
   assert.ok(linked.includes('eklektos')&&linked.includes('Chosen')&&linked.includes('One'),linked);
   console.log(width,'John 1:34 exact Greek, transliteration and chosen-one occurrence links verified');
   await verifyMixedPassages(page,root,width);
  }finally{await c.close()}
 }
}


async function verifyMixedPassages(page,root,width){
 const frame=page.frameLocator('#reader');
 async function cards(expected){
  await page.getByRole('heading',{name:'Selected passages',exact:true}).waitFor({timeout:30000});
  await page.locator('#cc-selection').filter({hasText:new RegExp('^'+expected.length+' distinct native verse')}).waitFor({timeout:30000});
  await page.waitForFunction(n=>document.querySelectorAll('#cc-cards article .native-fragment').length===n,expected.length,{timeout:30000});
  assert.deepEqual(await page.locator('#cc-cards article[data-native-id]').evaluateAll(xs=>xs.map(x=>x.dataset.nativeId)),expected);
 }
 async function settingsOpen(){
  const d=frame.locator('#db-settings');await d.waitFor({timeout:30000});
  if(!await d.evaluate(x=>x.open))await d.locator(':scope > summary').click();
 }
 await page.goto(root+'#picker');await page.locator('#picker-reference').fill('Isaiah 7:14, Matthew 1:23, Isaiah 7:14');
 await page.locator('#picker-lookup button').click();
 await cards(['mt/wlc/Isa/7/14','lxx/swete/Isa/7/14','nt/matthew/1/23']);
 const copied=page.locator('#cc-copy');await copied.click();
 await page.locator('#cc-copy-status').filter({hasText:'Copied'}).waitFor();
 const shared=await page.evaluate(()=>navigator.clipboard.readText());assert.ok(new URL(shared).hash.startsWith('#verses?'));
 assert.match(new URL(shared).hash,/Isaiah/);await page.reload();
 await cards(['mt/wlc/Isa/7/14','lxx/swete/Isa/7/14','nt/matthew/1/23']);
 await page.goto(root+'#nt/john/3/16');await settingsOpen();
 await frame.locator('#ref').fill('Matthew 1:23, Isaiah 7:14');
 await frame.locator('#refForm button').first().click();
 await cards(['nt/matthew/1/23','mt/wlc/Isa/7/14','lxx/swete/Isa/7/14']);
 await page.locator('#cc-close').click();await page.waitForFunction(()=>location.hash.startsWith('#nt/john/3/16'),null,{timeout:30000});
 await page.goto(root+'#ot/range?ref=Genesis+32%3A2&view=range&reading=lxx&tradition=lxx');await settingsOpen();
 await frame.locator('#passage-query').fill('Joshua 15:59a, John 1:1');
 await frame.locator('#find-passage').click();
 await cards(['lxx/swete/Josh/15/59a','nt/john/1/1']);
 assert.match(await page.locator('#cc-cards article').first().innerText(),/Joshua 15:59a/);
 await page.locator('#cc-lookup-query').fill('John 7:53–8:2, Genesis 999:1');
 await page.locator('#cc-lookup-form button[type="submit"], #cc-lookup-form button:not([type])').first().click();
 await cards(['nt/john/7/53','nt/john/8/1','nt/john/8/2']);
 assert.match(await page.locator('#cc-lookup-issues').innerText(),/Genesis 999:1.*not present/);
 console.log(width+'px picker and both native lookup entries, share/reload, source order/deduplication, LXX suffix, cross-chapter range and partial error passed');
}
