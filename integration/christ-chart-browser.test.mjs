import assert from 'node:assert/strict';
export async function verifyChristChart(browser,root){
 for(const width of [1280,390]){
  const context=await browser.newContext({viewport:{width,height:850},colorScheme:width===390?'dark':'light',serviceWorkers:'block'});
  const p=await context.newPage(),external=[],errors=[];
  p.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(root).origin)external.push(r.url())});
  p.on('pageerror',e=>errors.push(e.message));
  try{
   await p.goto(root+'#charts/christ/state?q=Psalms+2%3A7&manuscripts=none&scroll=off');
   const chart=p.locator('#db-christ-chart');
   await chart.locator('#cc-chart').waitFor({state:'visible',timeout:60000});
   assert.equal(await chart.locator('#cc-count').innerText(),'9 relationships · 1 OT endpoints · 9 NT endpoints');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Chart page overflow');
   await p.waitForFunction(()=>document.querySelector('#cc-graph .line')?.getAttribute('d')?.length>4);
   const geometry=await chart.locator('#cc-graph').evaluate(graph=>{const left=graph.querySelector('#cc-ot button').getBoundingClientRect(),right=graph.querySelector('#cc-nt button').getBoundingClientRect(),g=graph.getBoundingClientRect();return {gap:right.left-left.right,width:g.width}});
   assert.ok(width===1280?geometry.gap>geometry.width*.55:geometry.gap>50,JSON.stringify(geometry));

   await chart.locator('#cc-ot button').first().click();
   await chart.locator('#cc-verses').waitFor({state:'visible'});
   await p.waitForFunction(()=>document.querySelectorAll('#cc-cards [data-loading]').length===0,{},{timeout:60000});
   assert.equal(await chart.locator('#cc-cards article').count(),11);
   assert.equal(await chart.locator('#cc-cards [data-error]').count(),0);
   const route=p.url();await p.reload();await chart.locator('#cc-verses').waitFor({state:'visible'});assert.equal(await chart.locator('#cc-cards article').count(),11);
   await chart.locator('#cc-back').click();assert.equal(await chart.locator('#cc-search').inputValue(),'Psalms 2:7');
   // Filtering affects visible graph edges, not the full included endpoint set.
   await chart.locator('#cc-evidence').selectOption('Explicit quotation');
   assert.equal(await chart.locator('#cc-count').innerText(),'3 relationships · 1 OT endpoints · 3 NT endpoints');
   assert.match(await chart.locator('#cc-ot button').first().innerText(),/3 shown · 9 linked/);
   await chart.locator('#cc-ot button').first().click();
   await chart.locator('#cc-verses').waitFor({state:'visible'});
   assert.match(await chart.locator('#cc-selection').innerText(),/^9 connected relationships/);
   assert.equal(await chart.locator('#cc-cards article').count(),11);
   await p.reload();await chart.locator('#cc-verses').waitFor({state:'visible'});
   assert.equal(await chart.locator('#cc-cards article').count(),11);
   await chart.locator('#cc-back').click();
   assert.equal(await chart.locator('#cc-evidence').inputValue(),'Explicit quotation');
   assert.equal(await chart.locator('#cc-search').inputValue(),'Psalms 2:7');
   await chart.locator('#cc-graph svg g').first().focus();await p.keyboard.press('Enter');
   await chart.locator('#cc-verses').waitFor({state:'visible'});
   assert.match(await chart.locator('#cc-selection').innerText(),/^1 connected relationship$/);
   assert.equal(await chart.locator('#cc-cards article').count(),3);
   await chart.locator('#cc-back').click();
   await chart.locator('#cc-evidence').selectOption('All evidence');
   // Actual pointer and keyboard highlight exercise distinct graph/OT functions.
   const curves=chart.locator('#cc-graph svg g'),curve=curves.first();
   assert.ok(await curves.evaluateAll(groups=>groups.length===9&&groups.every(g=>g.querySelector('.hit').getTotalLength()>0)),'All nine curves have immediate hit geometry after filtering');
   if(width===1280){
    const point=await curve.locator('.hit').evaluate(path=>{const xy=path.getPointAtLength(path.getTotalLength()*.78);const p=new DOMPoint(xy.x,xy.y).matrixTransform(path.getScreenCTM());return {x:p.x,y:p.y}});
    await p.mouse.move(point.x,point.y);await p.waitForFunction(()=>document.querySelector('#cc-graph svg g').classList.contains('active'));
    assert.equal(await chart.locator('#cc-graph svg g.dim').count(),8);
    await p.mouse.move(5,5);await p.waitForFunction(()=>!document.querySelector('#cc-graph svg g.active'));
   }
   await curve.focus();await p.waitForFunction(()=>document.querySelector('#cc-graph svg g').classList.contains('active'));
   assert.equal(await chart.locator('#cc-graph svg g.dim').count(),8);
   await chart.locator('#cc-search').focus();assert.equal(await chart.locator('#cc-graph svg g.active').count(),0);assert.equal(await chart.locator('#cc-graph svg g.dim').count(),0);
   await curve.focus();await p.keyboard.press('Enter');await chart.locator('#cc-verses').waitFor({state:'visible'});
   assert.match(await chart.locator('#cc-selection').innerText(),/^1 connected relationship/);
   await p.waitForFunction(()=>document.querySelectorAll('#cc-cards [data-loading]').length===0,{},{timeout:60000});
   assert.equal(await chart.locator('#cc-cards article').count(),3);
   assert.equal(await chart.locator('#cc-cards [data-error]').count(),0);
   if(width===1280){
    const token=chart.locator('[data-native-kind=nt] [data-layer=original] .align-token').first();await token.click();
    await chart.locator('#cc-quick-word .word-detail-entry').first().waitFor({timeout:60000});
    assert.match(await chart.locator('#cc-quick-word').innerText(),/Strong’s G2532/);
    await chart.locator('#cc-quick-word').getByRole('button',{name:'Close',exact:true}).click();
   }
   // Native LXX numbering differs from the default MT-anchored Study view.
   await p.goto(root+'#charts/christ/state?q=Psalms+22%3A8&selection=c-9a110efa6eb3d671&manuscripts=none');
   const greekLink=chart.locator('[data-native-id="lxx/swete/Ps/21/8"] a').filter({hasText:'Open in regular reader'});
   await greekLink.waitFor({timeout:60000});
   assert.equal(await greekLink.getAttribute('href'),'#ot/psalms/21/8?view=range&reading=lxx&tradition=lxx');
   await greekLink.click();await p.frameLocator('#reader').getByText(/Swete reference: Psalms 21:8/).first().waitFor({timeout:60000});
   await p.goBack();await chart.locator('#cc-verses').waitFor({timeout:60000});
   await p.goto(root+'#charts/christ/state?q=Luke+23%3A34&selection=c-7f5d51c1ffa1ad50&qualified=1&manuscripts=none');
   const variant=chart.locator('[data-native-id="nt:Luke 23:34"] .variant-marker');await variant.waitFor({timeout:60000});await variant.click();
   assert.match(await chart.locator('#variant-note').innerText(),/SBLGNT retains the prayer/);
   await chart.locator('#variant-note').getByRole('button',{name:'Close'}).click();
   await p.goto(root+'#charts/christ/state?q=Mark+15%3A27&selection=c-940ef92d0fa9c963&manuscripts=none');
   await chart.locator('[data-native-id="nt:Mark 15:27"]').waitFor({timeout:60000});
   assert.equal(await chart.locator('[data-native-id="nt:Mark 15:28"]').count(),0);
   await p.goto(root+'#charts/christ/state?q=Isaiah+53%3A7&selection=c-907012a0d3c43120&script=paleo&scroll=on&scrollphoto=off&manuscripts=none');
   await chart.locator('[data-native-kind=scroll] .db-isaiah-witness').waitFor({timeout:60000});
   await chart.locator('[data-native-kind=mt] .layer-original .db-paleo-line, [data-native-kind=mt] .layer-original.db-paleo-line').first().waitFor({timeout:60000});
   assert.equal(await chart.locator('[data-native-kind=scroll] img').count(),0);
   assert.deepEqual(external,[],'Disabled external manuscripts must not fetch images');
   assert.deepEqual(errors,[],'Chart browser errors');
   console.log('Christ chart native grouping, route, lexical, variants and Scroll verified:',width);
  }finally{await context.close()}
 }
}
