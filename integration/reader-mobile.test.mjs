import assert from 'node:assert/strict';
export async function verifyMobileReaderTools(browser,root){
 for(const width of [320,390,560,768,1280])for(const nt of [true,false]){
  const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<600,colorScheme:width===390?'dark':'light',serviceWorkers:'block'});
  try{
   const p=await c.newPage();await p.addInitScript(()=>{localStorage.setItem('directbible.controls.collapsed','true');localStorage.setItem('directbible.overview.book','false');localStorage.setItem('directbible.overview.chapter','false')});
   await p.goto(root+(nt?'#nt/john/7?view=compact':'#ot/genesis/1?view=compact&reading=mt'));const f=p.frameLocator('#reader');
   await f.locator('#db-overviews').waitFor({timeout:60000});await f.locator(nt?'#compactReading':'#compact-prose').waitFor({timeout:60000});
   const s=f.locator('#db-settings>summary'),book=f.locator('#db-overviews details[data-db-overview=book]>summary'),ch=f.locator('#db-overviews details[data-db-overview=chapter]>summary');
   const geo=await f.locator('body').evaluate(d=>{const q=k=>{let n=d.querySelector(k);if(!n)return null;let r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,text:n.innerText,sw:n.scrollWidth,cw:n.clientWidth}};return {settings:q('#db-settings>summary'),book:q('#db-overviews details[data-db-overview=book]>summary'),chapter:q('#db-overviews details[data-db-overview=chapter]>summary'),label:q('.db-summary-label'),row:q('#db-mobile-reader-tools'),viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth}});
   {
    assert.equal(geo.settings.y,geo.book.y);assert.equal(geo.book.y,geo.chapter.y);assert.equal(geo.label.y,geo.chapter.y);
    const buttons=[geo.settings,geo.book,geo.chapter];assert.deepEqual(buttons.map(x=>x.text),['Settings','Book','Chapter']);assert.equal(geo.label.text,'Summary:');
    assert.ok(buttons.every(x=>x.h>=44&&x.w>=44&&x.sw<=x.cw+1),'Phone controls must remain one-line, accessible touch targets');
    assert.ok(geo.label.x>=geo.settings.x+geo.settings.w-1&&geo.book.x>=geo.label.x+geo.label.w-1&&geo.chapter.x>=geo.book.x+geo.book.w-1);
    assert.ok(geo.chapter.x+geo.chapter.w<=width+1&&geo.row.h<=50&&geo.scrollWidth<=width+1,'No overflow or extra collapsed rows');
   }
   await s.click();await f.locator('#db-settings[open] #db-settings-tools').waitFor();await s.click();assert.equal(await f.locator('#db-settings').evaluate(n=>n.open),false);
   await book.click();await f.locator('#db-overviews details[data-db-overview=book] p').first().waitFor();assert.ok((await f.locator('#db-overviews details[data-db-overview=book] p').first().innerText()).length>20);await book.click();
   await ch.click();await f.locator('#db-overviews details[data-db-overview=chapter] p button').first().waitFor();assert.ok(await ch.evaluate(n=>n.parentElement.open));await ch.click();
   if(width===390){await p.setViewportSize({width:1280,height:850});await f.locator('#db-mobile-reader-tools').waitFor();await f.locator('#db-overviews').waitFor();await p.setViewportSize({width:320,height:850});await f.locator('#db-mobile-reader-tools').waitFor();assert.ok(await ch.isVisible());await s.focus();await p.keyboard.press('Enter');assert.ok(await s.evaluate(n=>n.parentElement.open));}
   if(await f.locator('#db-settings').evaluate(n=>n.open))await s.click();
   const mode=f.locator('#db-quick-view'),focus=f.locator('#db-focus-reading'),bar=f.locator('#db-reading-bar');
   await mode.filter({hasText:'Study'}).waitFor();await mode.click();
   await f.locator(nt?'#studyView:not([hidden])':'body:not(.compact):not(.chapter-mode) #passages').waitFor();
   await mode.filter({hasText:'Compact'}).waitFor();await mode.click();await f.locator(nt?'#compactView:not([hidden])':'#compact-prose:not([hidden])').waitFor();
   const initial=await f.locator(nt?'#book':'#book-select').inputValue(),chapter=await f.locator(nt?'#chapter':'#chapter-select').inputValue();
   await focus.click();await f.locator('body.db-focus-reading').waitFor();assert.equal(await f.locator('#db-mobile-reader-tools').isVisible(),false);
   assert.equal(await f.locator('body>header').isVisible(),false);
   assert.ok(await bar.isVisible()&&await focus.isVisible()&&await mode.isVisible());
   assert.ok(await f.locator(nt?'#db-audio-quick':'#db-ot-quick-play').isVisible());
   await mode.click();await mode.filter({hasText:'Compact'}).waitFor();assert.ok(await f.locator('body.db-focus-reading').count());
   assert.equal(await f.locator(nt?'#book':'#book-select').inputValue(),initial);assert.equal(await f.locator(nt?'#chapter':'#chapter-select').inputValue(),chapter);
   await focus.click();await f.locator('body:not(.db-focus-reading)').waitFor();assert.ok(await s.isVisible()&&await f.locator('body>header').isVisible());
   await mode.click();await mode.filter({hasText:'Study'}).waitFor();
   const nav=await bar.evaluate(n=>({width:n.clientWidth,sw:n.scrollWidth,children:[...n.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>{const r=b.getBoundingClientRect();return [b.id,r.x,r.right,r.width,r.height]})}));
   assert.ok(nav.sw<=nav.width+1,JSON.stringify(nav));assert.ok(nav.children.every(([id,x,r,w,h])=>x>=-1&&r<=width+1&&w>=43&&h>=43),JSON.stringify(nav)); 
   console.log('Compact reader toolbar',nt?'NT':'OT',width,'passed');
  }finally{await c.close()}
 }
}
