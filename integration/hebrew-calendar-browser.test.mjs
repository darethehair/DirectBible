import assert from 'node:assert/strict';
export async function verifyHebrewCalendar(browser,root){
 for(const [width,colorScheme] of [[390,'light'],[390,'dark'],[1280,'light'],[1280,'dark']]){
  const context=await browser.newContext({viewport:{width,height:850},colorScheme,serviceWorkers:'block'});
  try{
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(root+'#charts/hebrew-calendar/nisan');
   const c=page.locator('#db-calendar');
   const months=c.locator('[data-wheel-month]');
   const month=k=>c.locator(`[data-wheel-month=${k}]`);
   const marker=k=>c.locator(`[data-wheel-festival=${k}]`);
   const chooseMonth=k=>c.locator(`button[data-month=${k}]`).click();
   const chooseFestival=k=>c.locator(`button[data-festival=${k}]`).click();
   await c.waitFor();
   assert.equal(await months.count(),12);
   assert.equal(await month('nisan').getAttribute('aria-pressed'),'true');
   await c.locator('#hc-detail a[href="#nt/luke/22/7-20"]').waitFor();
   for(const leap of [false,true]){
    if(leap)await c.locator('#hc-year').selectOption('leap');
    assert.equal(await months.count(),leap?13:12);
    await chooseMonth('cheshvan');
    assert.equal(await month('cheshvan').getAttribute('aria-pressed'),'true');
    assert.equal(await month('cheshvan').locator('text').textContent(),'Bul');
    assert.equal(await month('cheshvan').locator('path').evaluate(el=>getComputedStyle(el).strokeWidth),'2.75px');
    await month('tevet').press('Enter');
    assert.equal(await c.locator('button[data-month=tevet]').getAttribute('aria-pressed'),'true');
    await chooseFestival('dedication');
    assert.equal(await marker('dedication').getAttribute('aria-pressed'),'true');
    assert.equal(await marker('dedication').getAttribute('data-start-day'),'260');
    assert.equal(await c.locator('[data-festival-span=dedication]').getAttribute('visibility'),'visible');
    await c.locator('.hc-current a[href="#nt/john/10/22-23"]').waitFor();
    await c.locator('#hc-lengths').selectOption('long');
    assert.equal(await marker('dedication').getAttribute('data-start-day'),'261');
    await c.locator('#hc-lengths').selectOption('regular');
    await marker('purim').press('Space');
    assert.equal(await c.locator('button[data-festival=purim]').getAttribute('aria-pressed'),'true');
    assert.equal(await month(leap?'adar-ii':'adar').getAttribute('aria-pressed'),'true');
    assert.equal(await marker('purim').getAttribute('data-start-day'),String(338+(leap?30:0)));
    await chooseFestival('firstfruits');
    assert.equal(await marker('firstfruits').count(),0);
   }
   await chooseFestival('booths');
   assert.equal(await marker('booths').getAttribute('data-start-day'),'191');
   assert.ok(page.url().endsWith('leap~regular~f-booths'));
   await page.reload();
   await c.locator('button[data-festival=booths][aria-pressed=true]').waitFor();
   assert.equal(await c.locator('[data-festival-span=booths]').getAttribute('visibility'),'visible');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.deepEqual(errors,[]);
   console.log(`Passed Hebrew calendar at ${width}px in ${colorScheme} mode`);
  }finally{await context.close()}
 }
}
