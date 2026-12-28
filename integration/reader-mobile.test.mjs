import assert from 'node:assert/strict';
export async function verifyMobileReaderTools(browser,root){
 for(const width of [320,390,560,1280])for(const nt of [true,false]){
  const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<600,colorScheme:width===390?'dark':'light',serviceWorkers:'block'});
  try{
   const p=await c.newPage();await p.addInitScript(()=>{localStorage.setItem('directbible.controls.collapsed','true');localStorage.setItem('directbible.overview.book','false');localStorage.setItem('directbible.overview.chapter','false')});
   await p.goto(root+(nt?'#nt/john/7?view=compact':'#ot/genesis/1?view=compact&reading=mt'));const f=p.frameLocator('#reader');
   await f.locator('#db-overviews').waitFor({timeout:60000});await f.locator(nt?'#compactReading':'#compact-prose').waitFor({timeout:60000});
   const s=f.locator('#db-settings>summary'),book=f.locator('#db-overviews details[data-db-overview=book]>summary'),ch=f.locator('#db-overviews details[data-db-overview=chapter]>summary');
   const geo=await f.locator('body').evaluate(d=>{const q=k=>{let n=d.querySelector(k);if(!n)return null;let r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,text:n.innerText,sw:n.scrollWidth,cw:n.clientWidth}};return {settings:q('#db-settings>summary'),book:q('#db-overviews details[data-db-overview=book]>summary'),chapter:q('#db-overviews details[data-db-overview=chapter]>summary'),label:q('.db-summary-label'),row:q('#db-mobile-reader-tools'),viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth}});
   if(width<=560){
    assert.equal(geo.settings.y,geo.book.y);assert.equal(geo.book.y,geo.chapter.y);assert.equal(geo.label.y,geo.chapter.y);
    const buttons=[geo.settings,geo.book,geo.chapter];assert.deepEqual(buttons.map(x=>x.text),['Settings','Book','Chapter']);assert.equal(geo.label.text,'Summary:');
    assert.ok(buttons.every(x=>x.h>=44&&x.w>=44&&x.sw<=x.cw+1),'Phone controls must remain one-line, accessible touch targets');
    assert.ok(geo.label.x>=geo.settings.x+geo.settings.w-1&&geo.book.x>=geo.label.x+geo.label.w-1&&geo.chapter.x>=geo.book.x+geo.book.w-1);
    assert.ok(geo.chapter.x+geo.chapter.w<=width+1&&geo.row.h<=50&&geo.scrollWidth<=width+1,'No overflow or extra collapsed rows');
   }else{assert.equal(geo.row,null);assert.ok(geo.settings.y<geo.book.y&&geo.book.y<geo.chapter.y);assert.match(geo.book.text,/Book overview/);assert.match(geo.chapter.text,/Chapter overview/)}
   await s.click();await f.locator('#db-settings[open] #db-settings-tools').waitFor();await s.click();assert.equal(await f.locator('#db-settings').evaluate(n=>n.open),false);
   await book.click();await f.locator('#db-overviews details[data-db-overview=book] p').first().waitFor();assert.ok((await f.locator('#db-overviews details[data-db-overview=book] p').first().innerText()).length>20);await book.click();
   await ch.click();await f.locator('#db-overviews details[data-db-overview=chapter] p button').first().waitFor();assert.ok(await ch.evaluate(n=>n.parentElement.open));await ch.click();
   if(width===390){await p.setViewportSize({width:1280,height:850});await f.locator('#db-mobile-reader-tools').waitFor({state:'detached'});await f.locator('#db-overviews').waitFor();await p.setViewportSize({width:320,height:850});await f.locator('#db-mobile-reader-tools').waitFor();assert.ok(await ch.isVisible());await s.focus();await p.keyboard.press('Enter');assert.ok(await s.evaluate(n=>n.parentElement.open));}
   console.log('Compact reader toolbar',nt?'NT':'OT',width,'passed');
  }finally{await c.close()}
 }
}
