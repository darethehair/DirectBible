import assert from 'node:assert/strict';
export async function verifyConnectionMarkers(browser,root){
 for(const width of [1280,390]){
  const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});
  try{
   const p=await c.newPage(),f=p.frameLocator('#reader');
   const toggle=f.locator('#db-show-verse-connections'),dialog=f.locator('#labPanel');
   async function appearance(){
    const s=f.locator('#db-settings');await s.waitFor({timeout:60000});
    if(!await s.evaluate(e=>e.open))await s.locator(':scope > summary').click();
    await f.locator('.lab-tools').getByRole('button',{name:'Appearance',exact:true}).click();
    await toggle.waitFor({timeout:10000});
   }
   async function closeAppearance(){await dialog.getByRole('button',{name:'Close',exact:true}).click()}
   async function waitNoMarkers(){
    await p.waitForFunction(()=>!document.querySelector('#reader').contentDocument.querySelector('.db-verse-connection'),{},{timeout:10000});
   }
   await p.goto(root+'#nt/jude/1?view=compact');
   const jude=f.locator('[aria-label="Scripture connections for Jude 1:5"]');
   await jude.waitFor({timeout:60000});await jude.click();
   await f.locator('#db-connections-dialog').getByText(/Scripture Connections/).first().waitFor();
   await f.locator('#db-connections-dialog').getByRole('button',{name:'Close',exact:true}).click();
   const verse=f.locator('#compact-v5 .compact-text'),before=await verse.textContent();
   await appearance();
   assert.equal(await toggle.evaluate(n=>n.checked),true);
   assert.ok(await toggle.evaluate(n=>n.closest('label').previousElementSibling.querySelector('[data-continuous-verse-numbers]')));
   await toggle.uncheck();await closeAppearance();await waitNoMarkers();
   assert.equal(await verse.textContent(),before);
   assert.ok(await f.locator('[data-compact-study="5"]').isVisible());
   await f.locator('#db-connections').click();await f.locator('#db-connections-dialog').getByText(/Scripture Connections/).first().waitFor();await f.locator('#db-connections-dialog').getByRole('button',{name:'Close',exact:true}).click();
   await p.reload();await f.locator('#compact-v5 .compact-text').waitFor({timeout:60000});
   await appearance();assert.equal(await toggle.evaluate(n=>n.checked),false);await closeAppearance();await waitNoMarkers();
   await p.goto(root+'#ot/genesis/1?view=compact&reading=mt');
   const ot=f.locator('#compact-prose');await ot.getByRole('heading',{name:'Hebrew MT',exact:true}).waitFor({timeout:60000});
   await appearance();assert.equal(await toggle.evaluate(n=>n.checked),false);
   assert.ok(await toggle.evaluate(n=>n.closest('label').previousElementSibling.querySelector('#continuous-numbers')));
   await closeAppearance();await waitNoMarkers();
   const otText=await ot.locator('p').first().textContent();assert.match(otText,/In the beginning/);
   assert.ok(await ot.locator('.compact-inline-number').first().isVisible());
   await appearance();await toggle.check();await closeAppearance();
   const otMark=f.locator('[aria-label="Scripture connections for Genesis 1:26"]').first();
   await otMark.waitFor({timeout:10000});await otMark.click();await f.locator('#db-connections-dialog').getByText(/Scripture Connections/).first().waitFor();await f.locator('#db-connections-dialog').getByRole('button',{name:'Close',exact:true}).click();
   await appearance();await toggle.uncheck();await f.locator('#continuous-numbers').uncheck();await closeAppearance();await waitNoMarkers();
   await p.waitForFunction(()=>!document.querySelector('#reader').contentDocument.querySelector('#compact-prose .compact-inline-number'),{},{timeout:10000});
   assert.match(await ot.locator('p').first().textContent(),/In the beginning/);
   await appearance();await f.locator('#continuous-numbers').check();assert.equal(await toggle.evaluate(n=>n.checked),false);await closeAppearance();await waitNoMarkers();
   assert.ok(await ot.locator('.compact-inline-number').first().isVisible());
   await p.goto(root+'#nt/jude/1?view=compact');await f.locator('#compact-v5 .compact-text').waitFor({timeout:60000});await appearance();assert.equal(await toggle.evaluate(n=>n.checked),false);await toggle.check();await closeAppearance();await jude.waitFor({timeout:10000});
   assert.equal(await verse.textContent(),before);
   // Genesis 1's contextual quotation layout has offset narrative lead-ins.
   // Exercise real pointer clicks on each connection control in both witnesses;
   // do not use force-click, DOM dispatch, or merely test visibility.
   await p.goto(root+'#ot/genesis/1?view=compact&reading=parallel');
   await p.waitForFunction(()=>document.querySelector('#reader')?.contentDocument?.querySelectorAll('#compact-prose .db-quote-prefix').length===22,null,{timeout:60000});
   const creationMarkers=f.locator('#compact-prose .db-quote-leadin-row .db-verse-connection');
   await p.waitForFunction(()=>document.querySelector('#reader')?.contentDocument?.querySelectorAll('#compact-prose .db-quote-leadin-row .db-verse-connection').length===4,null,{timeout:10000});
   assert.equal(await creationMarkers.count(),4);
   for(let i=0;i<4;i++){
    await creationMarkers.nth(i).click({timeout:10000});
    await f.locator('#db-connections-dialog').getByText(/Scripture Connections/).first().waitFor();
    await f.locator('#db-connections-dialog').getByRole('button',{name:'Close',exact:true}).click();
   }
   console.log(width,'PASS default clickable markers, hide/reload, NT↔OT shared preference, independent numbers, unchanged verse and Connections tool, restore');
  }finally{await c.close()}
 }
}
