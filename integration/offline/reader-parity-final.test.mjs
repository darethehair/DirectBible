// Targeted final-stage parity checks, added without weakening prior reader,
// editorial, pronunciation or offline acceptance tests.
// Scope: final user-facing tool discoverability, branding and copy affordance.
// Existing readers.test / word-search-browser / audio tests still own actual
// functional, search and playback assertions. Do not weaken or duplicate them.
import assert from 'node:assert/strict';

const roots=[
 {name:'NT',route:'#nt/john/3/16',settled:'John 3:16'},
 {name:'OT',route:'#ot/genesis/1/1?reading=mt',settled:'Genesis 1:1'}
];
const common=['PDF / print','Bible statistics','Book connections','Reading plans','Charts','Word Study / Concordance'];
export async function verifyFinalReaderParity(browser,root){
 for(const width of [1280,390]){
  const c=await browser.newContext({viewport:{width,height:850},hasTouch:width===390,serviceWorkers:'block'});
  try{
   await c.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(root).origin});
   const page=await c.newPage(),frame=page.frameLocator('#reader');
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
    const labels=await toolbar.locator('button:visible').evaluateAll(buttons=>buttons.map(b=>b.getAttribute('aria-label')||b.textContent.trim()));
    assert.deepEqual(labels,['Previous passage','Picker','Play narration','Next passage'],name);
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
    console.log(width,name,'FINAL parity common tools, root reference, toolbar, terminology and copy affordance');
   }
  }finally{await c.close()}
 }
}
