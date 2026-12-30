import assert from 'node:assert/strict';
export async function verifyDssReader(browser,root){
 const url=h=>new URL(h,root).href;
 const ctx=await browser.newContext({viewport:{width:390,height:850},hasTouch:true,isMobile:true,colorScheme:'dark'});
 try{
  const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.goto(url('#ot/genesis/1/1?reading=parallel&dss=4Q7&dsslayers=original,direct'));
  const f=p.frameLocator('#reader'),g=f.locator('.db-dss-group').first();
  await g.locator('h3').filter({hasText:'4Q7'}).waitFor({timeout:30000});
  assert(await g.locator('[data-dss-layer=literal]').isHidden());assert(await g.locator('[data-dss-layer=direct]').isVisible());
  assert(await f.locator('section[data-tradition=mt]').count());assert(await f.locator('section[data-tradition=lxx]').count());
  await g.locator('[data-dss-layer=original] .db-dss-word').first().tap();assert(await g.locator('.dss-active').count()>=2);
  await g.locator('h3').tap();assert.equal(await g.locator('.dss-active').count(),0);
  await p.waitForFunction(()=>{const q=new URLSearchParams(location.hash.split('?')[1]||'');return q.get('dss')==='4Q7'&&q.get('dsslayers')==='original,direct'});
  await p.reload();await g.locator('h3').filter({hasText:'4Q7'}).waitFor({timeout:30000});
  const reading=f.locator('#db-dss-reading-witnesses'),settings=f.locator('#db-settings');if(!await settings.evaluate(x=>x.open))await settings.locator(':scope > summary').click();
  await reading.waitFor({state:'visible'});assert.equal(await reading.getByRole('checkbox').count(),3);
  const mt=reading.getByRole('checkbox',{name:'MT',exact:true}),lxx=reading.getByRole('checkbox',{name:'LXX',exact:true}),dss=reading.getByRole('checkbox',{name:'Dead Sea Scrolls',exact:true});
  assert(await mt.isChecked()&&await lxx.isChecked()&&await dss.isChecked());await lxx.uncheck();await mt.uncheck();
  await p.waitForFunction(()=>new URLSearchParams(location.hash.split('?')[1]||'').get('dssonly')==='on');
  await g.locator('h3').filter({hasText:'4Q7'}).waitFor();assert.equal(await f.locator('.study-card section[data-tradition=mt]').first().isVisible(),false);
  await p.reload();await g.locator('h3').filter({hasText:'4Q7'}).waitFor();if(!await settings.evaluate(x=>x.open))await settings.locator(':scope > summary').click();
  assert.equal(await mt.isChecked(),false);assert.equal(await lxx.isChecked(),false);assert.equal(await dss.isChecked(),true);
  await mt.check();await f.locator('.study-card section[data-tradition=mt]').first().waitFor({state:'visible'});
  await p.waitForFunction(()=>!location.hash.includes('dssonly=on'));
  await p.goto(url('#ot/genesis/1/30?reading=mt&dss=4Q7&dssonly=on'));await f.getByText(/has no indexed text here/).first().waitFor();
  assert.equal(await f.locator('.study-card section[data-tradition=mt]').first().isVisible(),false);

  await p.goto(url('#ot/genesis/1?view=compact&reading=mt&dss=4Q7'));await f.locator('#compact-prose').waitFor({state:'visible',timeout:30000});
  const compact=f.locator('.db-dss-supplement article').first();await compact.waitFor({state:'attached',timeout:30000});await compact.scrollIntoViewIfNeeded();
  await f.locator('.db-dss-supplement h3').filter({hasText:'4Q7'}).first().waitFor({timeout:30000});
  assert((await f.locator('#compact-prose').innerText()).includes('In the beginning God created'));
  await p.goto(url('#ot/genesis/1?view=compact&reading=mt&dss=4Q7&dssonly=on'));
  await f.locator('#compact-prose .db-dss-supplement article').first().waitFor({state:'attached'});await f.locator('#compact-prose .db-dss-supplement article').first().scrollIntoViewIfNeeded();
  await f.locator('#compact-prose .db-dss-group h3').filter({hasText:'4Q7'}).first().waitFor();
  assert.equal(await f.locator('#compact-prose > section:visible').count(),0);
  await f.locator('#db-ot-quick-play').click();await f.locator('#db-reading-feedback').getByText(/DSS narration unavailable/).waitFor();

  await p.goto(url('#verses?ref=Genesis+1%3A1%2C+Matthew+1%3A23&reading=parallel&dss=4Q7&dsslayers=original%2Cdirect'));
  await p.locator('#db-grouped-dss-output h3').filter({hasText:'4Q7'}).waitFor({timeout:30000});
  assert.equal(await p.locator('#db-grouped-dss-output h3').count(),1);assert.equal(await p.locator('article[data-native-kind=nt]').count(),1);
  await p.goto(url('#resources/dss?book=Ps&witness=11Q5&ref=mt%2Fwlc%2FPs%2F118%2F29'));await p.locator('#db-dss-physical-group').waitFor();
  const ids=await p.locator('#db-dss-physical-group option').evaluateAll(es=>es.filter(e=>e.textContent.includes('Psalms 118:29')).map(e=>e.value));assert.equal(ids.length,2);assert.notEqual(ids[0],ids[1]);
  for(const id of ids){await p.selectOption('#db-dss-physical-group',id);await p.waitForFunction(id=>document.querySelector('#db-dss-browser')?.innerText.includes('stable ID '+id),id);assert(decodeURIComponent(p.url()).includes(id))}
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.goto(url('#resources/dss?book=Gen'));await p.getByText('Genesis: 317 of 1,533 MT verse labels',{exact:false}).waitFor();
  assert(await p.getByRole('button',{name:'Genesis 1:1',exact:true}).count());assert.equal(await p.getByRole('button',{name:'Genesis 1:30',exact:true}).count(),0);
  assert.deepEqual(errors,[]);console.log('DSS mobile actual rooted reader, touch clear, shared route, compact, grouped and physical order pass');
 }finally{await ctx.close()}
 const desktop=await browser.newContext({viewport:{width:1280,height:900},colorScheme:'light'});
 try{
  const p=await desktop.newPage();await p.goto(url('#ot/psalms/118/1?reading=lxx&dss=11Q5'));const f=p.frameLocator('#reader'),g=f.locator('.db-dss-group').first();
  await g.locator('h3').filter({hasText:'11Q5 · 16 · Ps 118:1'}).waitFor({timeout:30000});
  assert(await f.locator('section[data-verse-id="lxx/swete/Ps/117/1"]').count());await g.locator('[data-dss-layer=original] .db-dss-word').first().hover();assert(await g.locator('.dss-active').count()>=2);await g.locator('h3').hover();assert.equal(await g.locator('.dss-active').count(),0);
  await p.goto(url('#ot/isaiah/53/11?reading=mt'));await f.locator('#db-reading-witnesses').waitFor({state:'attached',timeout:30000});assert.equal(await f.locator('#db-dss-controls').count(),0);console.log('DSS desktop LXX mapping, hover and Isaiah isolation pass');
 }finally{await desktop.close()}
}
