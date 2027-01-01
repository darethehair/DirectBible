import assert from 'node:assert/strict';
import {verifyDssPresentation} from './dss-presentation-browser.test.mjs';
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
  await p.goto(url('#resources/dss?book=Gen'));await p.getByText('Genesis: 314 of 1,533 MT verse labels',{exact:false}).waitFor();
  assert(await p.getByRole('button',{name:'Genesis 1:1',exact:true}).count());assert.equal(await p.getByRole('button',{name:'Genesis 1:30',exact:true}).count(),0);
  // Clicking a surviving passage reveals the actual witness choices immediately,
  // rather than hiding them below the full book's passage grid.
  await p.getByRole('button',{name:'Genesis 1:1',exact:true}).click();
  const evidence=p.getByRole('heading',{name:'Genesis 1:1 · manuscript evidence'});
  await evidence.waitFor({state:'visible'});
  assert.equal(await p.locator('#db-dss-browser .db-dss-passage-grid').isVisible(),false);
  assert(await evidence.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&document.activeElement===e}));
  const result=p.getByRole('button',{name:/4Q7.*surviving evidence/}).first();assert(await result.evaluate(e=>e.getBoundingClientRect().top<innerHeight));await result.click();
  await p.locator('#db-dss-physical-group').waitFor();
  assert.match(await p.getByRole('link',{name:'Open parallel Bible reader'}).getAttribute('href'),/#ot\/genesis\/1\/1\?/);
  await p.locator('#db-dss-browser summary').filter({hasText:'Find surviving passages'}).click();
  await p.getByRole('button',{name:'Genesis 1:1',exact:true}).waitFor({state:'visible'});
  await p.goto(url('#resources/about'));
  const about=p.frameLocator('iframe[src*="credits.html"]');
  await about.getByRole('heading',{name:'Project authorship and reuse'}).waitFor();
  assert.equal(await about.locator('#dedication p').count(),6);
  assert.match(await about.locator('#project-authorship').innerText(),/Darethehair/);
  await about.getByText('MIT software licence and copyright notice',{exact:true}).click();
  assert.match(await about.locator('#project-authorship pre').innerText(),/Copyright \(c\) 2026–2027 Darethehair/);
  assert.equal(await about.getByRole('link',{name:'Authorship and software licensing (full notice)'}).getAttribute('href'),'https://github.com/darethehair/DirectBible/blob/main/LICENSE.md');

  assert.deepEqual(errors,[]);console.log('DSS mobile actual rooted reader, touch clear, shared route, compact, grouped and physical order pass');
 }finally{await ctx.close()}
 const desktop=await browser.newContext({viewport:{width:1280,height:900},colorScheme:'light'});
 try{
  const p=await desktop.newPage();await p.goto(url('#ot/psalms/118/1?reading=lxx&dss=11Q5'));const f=p.frameLocator('#reader'),g=f.locator('.db-dss-group').first();
  await g.locator('h3').filter({hasText:'11Q5 · 16 · Ps 118:1'}).waitFor({timeout:30000});
  assert(await f.locator('section[data-verse-id="lxx/swete/Ps/117/1"]').count());await g.locator('[data-dss-layer=original] .db-dss-word').first().hover();assert(await g.locator('.dss-active').count()>=2);await g.locator('h3').hover();assert.equal(await g.locator('.dss-active').count(),0);
  // Reuse actual reviewed data only. Test newly covered languages and exact
  // edition identities when the corresponding complete partitions are shipped.
  const catalog=await p.evaluate(async()=>await(await fetch('dss/catalog.json')).json());
  const idx=await p.evaluate(async()=>await(await fetch('dss/data/index.json')).json());
  const has=(id,w)=>idx.verses[id]?.some(x=>x.witness===w)||idx.lxxVerses[id]?.some(x=>x.witness===w);
  if(has('mt/wlc/Ezra/4/9','4Q117')){
   await p.goto(url('#ot/ezra/4/9?reading=parallel&dss=4Q117'));
   await g.locator('h3').filter({hasText:'4Q117'}).waitFor({timeout:30000});
   assert.equal(await g.locator('[data-dss-layer=original] p').getAttribute('lang'),'arc');
   assert.equal(await g.locator('.db-dss-notes').evaluate(x=>x.open),false);
   await g.locator('.db-dss-notes > summary').click();
   assert.match(await g.innerText(),/reconciliation complete/);
   // Home/About/Home/Continue reading must restore the canonical root URL,
   // not an MT/LXX-only native hash. Exercise both DSS-only and explicit off.
   for(const dssOnly of [true,false]){
    const requested='#ot/ezra/4/9?reading=mt&dss='+(dssOnly?'4Q117&dssonly=on':'off');
    await p.goto(url(requested));await f.locator('html[data-db-dss-ready=true]').waitFor({state:'attached',timeout:30000});
    await p.waitForFunction(flag=>{const q=new URLSearchParams(location.hash.split('?')[1]||'');const saved=JSON.parse(localStorage.getItem('directbible.last')||'null');return q.get('dss')===(flag?'4Q117':'off')&&(q.get('dssonly')==='on')===flag&&saved?.rootRoute===location.hash},dssOnly,{timeout:30000});
    const before=new URL(p.url()).hash;
    await f.locator('#db-home-top').click();await p.locator('#resume').waitFor({state:'visible'});
    await p.goto(url('#resources/about'));await p.locator('#db-home').click();await p.locator('#resume').click();
    await p.waitForFunction(hash=>location.hash===hash,before,{timeout:30000});
    await f.locator('html[data-db-dss-ready=true]').waitFor({state:'attached',timeout:30000});
    assert.equal(await f.locator('html.db-dss-only').count(),dssOnly?1:0);
    assert.equal(await f.locator('#db-dss-reading-dss').isChecked(),dssOnly);
   }
   await p.goto(url('#resources/dss?book=Ezra&witness=4Q117&ref=mt%2Fwlc%2FEzra%2F4%2F9'));
   await p.locator('#db-dss-physical-group').waitFor({timeout:30000});
   assert.match(await p.getByRole('link',{name:'Open parallel Bible reader'}).getAttribute('href'),/#ot\/ezra\/4\/9\?/);
  }
  if(has('lxx/swete-old-greek/Dan/2/20','4Q112')){
   await p.goto(url('#ot/daniel/2/20?reading=lxx&dss=4Q112'));
   await g.locator('h3').filter({hasText:'4Q112'}).waitFor({timeout:30000});
   assert.equal(await f.locator('section[data-verse-id="lxx/swete-old-greek/Dan/2/20"]').count(),1);
   assert.equal(await g.locator('[data-dss-layer=original] p').getAttribute('lang'),'arc');
  }
  if(has('mt/wlc/Isa/53/11','1Q8')){
   await p.goto(url('#ot/isaiah/53/11?reading=parallel&witnesses=mt,lxx,scroll&dss=1Q8'));await g.locator('h3').filter({hasText:'1Q8'}).waitFor({timeout:30000});
   await f.locator('.db-isaiah-scroll').first().waitFor({timeout:30000});const controls=f.locator('#db-reading-witnesses'),settings=f.locator('#db-settings');
   if(!await settings.evaluate(x=>x.open))await settings.locator(':scope > summary').click();
   await controls.locator('#db-dss-reading-dss').waitFor({state:'visible'});assert.equal(await controls.getByRole('checkbox').count(),4);
   await controls.locator('#db-reading-mt').uncheck();await controls.locator('#db-reading-lxx').uncheck();await controls.locator('#db-reading-scroll').uncheck();
   await p.waitForFunction(()=>location.hash.includes('dssonly=on')&&location.hash.includes('witnesses=none'));await f.locator('html.db-dss-only').waitFor();
   await p.reload();await g.locator('h3').filter({hasText:'1Q8'}).waitFor({timeout:30000});if(!await settings.evaluate(x=>x.open))await settings.locator(':scope > summary').click();
   assert.equal(await controls.locator('#db-reading-scroll').isChecked(),false);await controls.locator('#db-reading-scroll').check();await f.locator('.db-isaiah-scroll').first().waitFor({timeout:30000});assert.equal(await f.locator('html.db-dss-only').count(),0);
  }
  // Independent source provenance correction. Preserve legitimate parts of
  // historical witnesses, but never expose source-confirmed held fragments.
  await p.goto(url('#ot/genesis/33/19?reading=mt&dss=4Q6&dssonly=on'));
  await f.getByText(/has no indexed text here/).first().waitFor({timeout:30000});
  await p.goto(url('#ot/genesis/48/1?reading=mt&dss=4Q6&dssonly=on'));
  await g.locator('h3').filter({hasText:'4Q6'}).waitFor({timeout:30000});
  assert.match(await g.locator('.db-dss-profile-label').innerText(),/provenance exclusion/i);
  await g.locator('.db-dss-notes > summary').click();
  assert.match(await g.innerText(),/suspect post-2002 fragment f1a is withheld/i);
  const provenance=await p.evaluate(async()=>{const m=await import(new URL('dss/reader.mjs',location.href)),c=m.createDssReader(),i=await c.index();const rules={'4Q6':['f1a'],'8Q1':['f1a'],'11Q7':['f3a+3b'],'4Q14':['f1a','f1b'],'4Q33':['f12a'],'4Q56':['f16a','f16ii+17_20+20a'],'4Q72':['f21a']};let groups=0;for(const [w,held] of Object.entries(rules)){if(!i.witnesses[w])continue;const r=await c.witness(w);if(r.groups.some(g=>held.includes(g.fragment)))throw Error('Held group exposed: '+w);groups+=r.groups.length}return {groups,held:['Xjoshua','Xjudges','4Q26c','4Q103a'].filter(w=>i.witnesses[w])};});
  assert.equal(provenance.held.length,0);assert(provenance.groups>0);
  if(has('mt/wlc/Deut/5/22','Xq2')){
   await p.goto(url('#ot/deuteronomy/5/22?reading=mt&dss=Xq2&dssonly=on'));
   await g.locator('h3').filter({hasText:'Xq2'}).waitFor({timeout:30000});
   await g.locator('.db-dss-profile-label').waitFor({timeout:30000});
   assert.match(await g.locator('.db-dss-profile-label').innerText(),/tefillin.*(?:cave|findspot)/i);
   await g.locator('.db-dss-notes > summary').click();
   assert.match(await g.innerText(),/cave|findspot/i);
  }
  const isaiahHasOther=!!catalog.books.Isa?.mapped;
  await p.goto(url('#ot/isaiah/53/11?reading=mt&witnesses=mt&dss=off'));await f.locator('#db-reading-witnesses').waitFor({state:'attached',timeout:30000});
  await f.locator('html[data-db-dss-supported="'+isaiahHasOther+'"][data-db-dss-ready=true]').waitFor({state:'attached',timeout:30000});
  if(isaiahHasOther)await f.locator('#db-reading-witnesses #db-dss-reading-dss').waitFor({state:'attached'});
  else assert.equal(await f.locator('#db-dss-reading-witnesses').isVisible(),false);
  assert.equal(await f.locator('#db-dss-controls').isVisible(),false);console.log('DSS desktop LXX mapping, hover and independent Isaiah support pass');
  await verifyDssPresentation(p,root);
 }finally{await desktop.close()}
}
