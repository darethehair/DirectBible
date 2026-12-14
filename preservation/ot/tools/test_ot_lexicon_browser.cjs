const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1200,height:900}});
  page.on('pageerror',e=>console.log('Reader error:',e.message));
  await page.goto('http://localhost:8765/#ref=Genesis+1%3A1&view=study&reading=parallel');
  await page.locator('#reader-controls').waitFor({state:'visible'});
  await page.locator('#reading-mode').selectOption('parallel');
  const direct=await page.evaluate(async()=>{
   const {lookup,hebrewId}=await import('./lexicon.mjs');
   const [h,g]=await Promise.all(['h','g'].map(k=>fetch('ot-lexicon-'+k+'.json').then(r=>r.json())));
   return {hebrewId:hebrewId('oshb:430'),hebrew:lookup({language:'hbo',lemma_id:'oshb:430'},h).rows,greek:lookup({language:'grc',lemma_id:'pilot-grc:θεός'},g).rows};
  });
  assert.equal(direct.hebrewId,'H0430');assert.ok(direct.hebrew.length);assert.ok(direct.hebrew.every(r=>!r[5]));assert.ok(direct.greek.some(r=>r[0]==='G2316'&&r[5]));
  const box=page.locator('#quickWordInfo');
  for(const [tr,expected] of [['mt','אלהים'],['lxx','θεοσ']]){
   const selector='.study-card:not([hidden]) section[data-tradition="'+tr+'"]:not([hidden]) .layer-original button[data-token]';
   const words=page.locator(selector);
   await words.first().waitFor({state:'visible',timeout:30000});
   const index=await words.evaluateAll((els,expected)=>els.findIndex(e=>e.textContent.normalize('NFD').replace(/\p{M}/gu,'').replace(/ς/g,'σ').trim()===expected),expected);
   console.log(tr+' visible source words:',await words.allTextContents());
   assert.ok(index>=0,'Expected source word missing in Genesis 1:1: '+expected);
   await words.nth(index).click();
   await box.locator('.word-detail-entry').first().waitFor();
   const matching=box.locator('.word-lexicon[data-match]');
   try{await matching.first().waitFor({timeout:15000})}catch(e){console.log('Word popup:',await box.innerText());throw e}
   assert.ok(await matching.locator('.lexicon-meaning').count());
   if(tr==='mt'){
    assert.equal(await matching.locator('.lexicon-definition').count(),0);
    assert.ok(await box.locator('a[href="https://biblehub.com/hebrew/430.htm"]').count());
    const step=box.getByRole('link',{name:'STEP Bible word study',exact:true});
    assert.equal(new URL(await step.getAttribute('href')).searchParams.get('q'),'version=OHB|strong=H0430');
    assert.equal(await step.getAttribute('target'),'_blank');
   }else{
    assert.ok(await matching.locator('.lexicon-definition').count());
    assert.match(await matching.innerText(),/headword match/i);
    assert.ok(await matching.locator('a[href="https://biblehub.com/greek/2316.htm"]').count());
    const urls=await matching.getByRole('link',{name:'STEP Bible LXX word study (dictionary match)',exact:true}).evaluateAll(els=>els.map(a=>new URL(a.href).searchParams.get('q')));
    assert.ok(urls.includes('version=LXX|strong=G2316'));
    await matching.locator('.lexicon-definition summary').first().click();
    assert.ok(await matching.locator('.lexicon-definition[open]>div').first().innerText());
   }
   await box.getByRole('button',{name:'Close',exact:true}).click();
  }
  console.log('OT Hebrew glosses, Greek full entries and external references verified at Genesis 1:1');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
