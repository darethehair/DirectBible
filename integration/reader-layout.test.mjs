import assert from 'node:assert/strict';
import {openSettings} from './reader-settings.test-utils.mjs';

export async function verifyReaderLayout(browser,root){
 for(const nt of [true,false]){
  const c=await browser.newContext({viewport:{width:1600,height:900},colorScheme:nt?'dark':'light',serviceWorkers:'block'});
  try{
   const p=await c.newPage();await p.goto(root+(nt?'#nt/revelation/19?view=compact':'#ot/psalms/119?view=compact&reading=mt'));
   const f=p.frameLocator('#reader'),compact=f.locator(nt?'#compactReading':'#compact-prose'),appearance=f.locator(nt?'#appearancePanel':'#appearance');
   await f.locator('#db-reading-layout').waitFor({state:'attached',timeout:60000});
   await compact.waitFor({timeout:60000});
   await f.locator('#db-compact-text-label:not([hidden])').waitFor({state:'attached',timeout:60000});
   const verseSelector=nt?'#compactReading .compact-text':'#compact-prose button.compact-inline-number';
   await f.locator(verseSelector).first().waitFor({timeout:60000});
   const body=f.locator('body');
   const original=await body.evaluate((b,selector)=>[...b.querySelectorAll(selector)].map(e=>e.textContent),verseSelector);
   async function showAppearance(){
    await openSettings(f);
    if(!await appearance.isVisible())await f.locator('.lab-tools').getByRole('button',{name:'Appearance',exact:true}).click();
    await appearance.waitFor();if(!await appearance.evaluate(el=>el.open))await appearance.locator(':scope>summary').click();
    await f.locator('#db-reading-columns').waitFor();
   }
   async function closeAppearance(){
    if(await f.locator('dialog[open]').count())await p.keyboard.press('Escape');
    if(await f.locator('#db-settings').evaluate(n=>n.open))await f.locator('#db-settings>summary').click();
   }
   await showAppearance();
   assert.equal(await f.locator('#db-reading-columns button[aria-pressed=true]').getAttribute('data-columns'),'1');
   assert.equal(await f.locator('[data-db-flow-columns]').count(),0);
   for(const n of [2,3,4]){
    await f.locator('#db-reading-columns button[data-columns="'+n+'"]').click();
    await f.locator('[data-db-flow-columns="'+n+'"]').waitFor();
    assert.deepEqual(await body.evaluate((b,selector)=>[...b.querySelectorAll(selector)].map(e=>e.textContent),verseSelector),original,'Column changes preserve verse text/order');
   }
   if(!nt)assert.ok(await f.locator('#compact-prose p[data-db-column-page-start]').count()>0,'Long compact Psalm uses existing paragraph boundaries for successive column groups');
   const size=f.locator(nt?'#englishSize':'#english-size');
   assert.equal(await size.getAttribute('max'),'400');
   await size.evaluate(el=>{el.value='400';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))});
   await f.locator('html[data-db-projection-english="400"][data-db-reading-wide="false"]').waitFor();
   assert.ok(await compact.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>65));
   assert.equal(await f.locator('[data-db-flow-columns]').count(),0,'Projection sizes revert to safe one-column layout');
   await closeAppearance();await p.setViewportSize({width:390,height:850});
   const bounds=await body.evaluate(b=>({width:b.ownerDocument.documentElement.scrollWidth,viewport:b.ownerDocument.defaultView.innerWidth}));
   assert.ok(bounds.width<=bounds.viewport+1,JSON.stringify(bounds));
   await p.setViewportSize({width:1600,height:900});await showAppearance();
   await f.locator(nt?'#resetTypography':'#reset-fonts').click();
   await f.locator('[data-db-flow-columns="4"]').waitFor();
   assert.equal(await size.inputValue(),'100');
   const originalLine=await compact.evaluate(el=>parseFloat(getComputedStyle(el).lineHeight));
   await f.locator('#db-line-spacing').selectOption('comfortable');await f.locator('html[data-db-spacing=comfortable]').waitFor();
   const comfortable=await compact.evaluate(el=>parseFloat(getComputedStyle(el).lineHeight));
   await f.locator('#db-line-spacing').selectOption('compact');await f.locator('html[data-db-spacing=compact]').waitFor();
   const narrow=await compact.evaluate(el=>parseFloat(getComputedStyle(el).lineHeight));
   assert.ok(comfortable>originalLine&&narrow<originalLine,'Line-spacing preference changes vertical leading only');
   await closeAppearance();await p.setViewportSize({width:390,height:850});
   await f.locator('html[data-db-reading-wide=false]').waitFor();
   assert.equal(await f.locator('[data-db-flow-columns]').count(),0);
   assert.deepEqual(await body.evaluate((b,selector)=>[...b.querySelectorAll(selector)].map(e=>e.textContent),verseSelector),original);
   console.log('Responsive Compact columns, 400% size and spacing',nt?'NT':'OT','passed');
  }finally{await c.close()}
 }
}
