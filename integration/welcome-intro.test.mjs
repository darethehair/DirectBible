import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const expectedFont='c34f0e537ced5f7c655d80476811411d035d42da14d6e272379d63943b8776c6';
const expectedLicense='6a51050aeea14cd47b5942f5a85ee6fbae3df479cf3dbd53381c094fce178b58';
const sha=b=>createHash('sha256').update(b).digest('hex');
export async function verifyWelcomeIntro(browser,root){
 const checkFile=async(path,hash)=>{const r=await fetch(new URL(path,root));assert.ok(r.ok,path);assert.equal(sha(Buffer.from(await r.arrayBuffer())),hash)};
 await Promise.all([checkFile('fonts/POxy2162-Theoroi.woff2',expectedFont),checkFile('fonts/OpenGreek-LICENSE.txt',expectedLicense)]);
 for(const width of [1280,390]){
  const c=await browser.newContext({viewport:{width,height:width===390?740:900},serviceWorkers:'block',reducedMotion:'no-preference'});
  try{
   const p=await c.newPage();await p.goto(root);const panel=p.locator('#db-intro-panel');
   await panel.waitFor({state:'visible'});assert.equal(await panel.locator('.db-intro-caption').count(),0);assert.ok(await p.locator('#resume').isEnabled());assert.ok(await p.locator('#quick-picker').isEnabled());assert.ok(await p.locator('#open-resources').isEnabled());assert.equal(await p.locator('#db-intro-skip').count(),0);
   // Check real computed CSS timings and both crossfade layers in one stable grid,
   // seeking via the browser animation timeline without spending 7s per context.
   const proof=await panel.evaluate(async d=>{
    const cards=[...d.querySelectorAll('.db-intro-script')];const fades=cards.flatMap(row=>[...row.querySelectorAll(':scope>span')]);
    await document.fonts.load('1em DBIntroPaleo','𐤁𐤓𐤀𐤔𐤉𐤕');
    await document.fonts.load('1em DBIntroMajuscule','ΕΝ ΑΡΧΗ ΗΝ Ο ΛΟΓΟϹ');
    await document.fonts.ready;
    const anims=fades.map(e=>e.getAnimations()[0]);const timing=anims.map(a=>({delay:a.effect.getTiming().delay,duration:a.effect.getTiming().duration}));
    // Freeze parent reveals at their completed state as well; no transient
    // upward motion or late font load may masquerade as crossfade reflow.
    for(const a of d.getAnimations({subtree:true})){a.pause();a.currentTime=4000}
    const geometry=()=>[...cards,...d.querySelectorAll('.db-intro-english')].map(r=>({h:r.getBoundingClientRect().height,y:r.getBoundingClientRect().y}));
    const before=geometry();
    for(const a of anims)a.currentTime=4850;
    const after=geometry();
    const opacities=fades.map(e=>Number(getComputedStyle(e).opacity));
    const fonts=[...document.fonts].filter(x=>['DBIntroPaleo','DBIntroMajuscule'].includes(x.family)).map(f=>[f.family,f.status]);
    return {before,after,timing,opacities,fonts,scrollWidth:d.scrollWidth,clientWidth:d.clientWidth};
   });
   assert.deepEqual(proof.before,proof.after,'both script rows and English remain stable through crossfade');
   assert.ok(proof.timing.every(x=>x.delay===4100&&x.duration===1500));
   assert.ok(proof.opacities.every(x=>x>.3&&x<.7),'both scripts partially visible at midpoint '+JSON.stringify(proof.opacities));
   assert.equal(proof.fonts.filter(x=>x[1]==='loaded').length,2);
   assert.ok(proof.scrollWidth<=proof.clientWidth+1,'intro must not overflow horizontally');
   const excerpt=await panel.locator('.db-intro-english').allTextContents();assert.deepEqual(excerpt,['In the beginning God created.','In the beginning was the Word.']);
   assert.equal(await panel.locator('audio,video').count(),0,'silent intro');
   await p.locator('#open-resources').click();await p.locator('#db-resources').waitFor();await panel.waitFor({state:'hidden'});assert.equal(await p.locator('#reader').getAttribute('src'),null,'no reader is loaded for resource access');await p.locator('#db-home').click();await p.locator('#startup').waitFor();
   assert.equal(await p.evaluate(()=>location.hash),'');assert.ok(await p.locator('#resume').isVisible());
   assert.equal(await p.locator('#db-intro-replay').count(),0,'no replay button');
   await p.reload();await panel.waitFor({state:'visible'});
   await p.locator('#quick-picker').click();await p.locator('#picker:not([hidden])').waitFor();assert.equal(await panel.isVisible(),false,'picker navigation is never blocked');
   await p.locator('#picker-back').click();await p.locator('#open-resources').waitFor({state:'visible'});assert.equal(await p.locator('#db-intro-disabled').isVisible(),false);
   assert.equal(await p.evaluate(()=>location.hash),'','picker Back restores the actual welcome URL');
   assert.equal(await panel.isVisible(),false,'returning to welcome in same document does not replay');
   await p.reload();await panel.waitFor({state:'visible'});
   await p.locator('#open-resources').click();await p.locator('#db-intro-options > summary').click();await p.locator('#db-intro-disabled').check();await panel.waitFor({state:'hidden'});await p.locator('#db-home').click();
   await p.reload();await p.locator('#open-resources').waitFor({state:'visible'});assert.equal(await panel.isVisible(),false);assert.equal(await p.locator('#db-intro-disabled').isVisible(),false);
   await p.locator('#open-resources').click();await p.locator('#db-intro-options > summary').click();assert.ok(await p.locator('#db-intro-disabled').isChecked());
   // The disable setting remains reversible; re-enable affects next fresh launch.
   await p.locator('#db-intro-disabled').uncheck();await p.locator('#db-home').click();assert.equal(await panel.isVisible(),false);
   await p.reload();await panel.waitFor({state:'visible'});await p.locator('#resume').press('Escape');await panel.waitFor({state:'hidden'});
  }finally{await c.close()}
 }
 const c=await browser.newContext({viewport:{width:390,height:740},reducedMotion:'reduce',serviceWorkers:'block'});
 try{
  const p=await c.newPage();await p.goto(root+'#ot/genesis/1/1');assert.equal(await p.locator('#db-intro-panel').isVisible(),false,'deep link bypasses introduction');
  await p.goto(root+'#picker');await p.locator('#picker:not([hidden])').waitFor();
  await p.locator('#picker-back').click();await p.locator('#open-resources').waitFor({state:'visible'});assert.equal(await p.locator('#db-intro-disabled').isVisible(),false);
  assert.equal(await p.evaluate(()=>location.hash),'','direct picker route also returns to welcome');
  await p.reload();await p.locator('#open-resources').waitFor({state:'visible'});
  const panel=p.locator('#db-intro-panel');await panel.waitFor({state:'visible'});const staticProof=await panel.evaluate(d=>({running:d.getAnimations({subtree:true}).some(a=>a.playState==='running'),visible:[...d.querySelectorAll('.db-intro-script>span')].every(e=>Number(getComputedStyle(e).opacity)===1)}));
  assert.ok(!staticProof.running&&staticProof.visible,'reduced motion stays static and shows both scripts');await p.locator('#open-resources').click();await p.locator('#db-resources').waitFor();await panel.waitFor({state:'hidden'});
 }finally{await c.close()}
 // Every global chart is reachable from a fresh Home without loading the reader.
 const hub=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:'block',reducedMotion:'reduce'});
 try{
  const p=await hub.newPage();await p.route('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/**',r=>r.abort());
  await p.goto(root);await p.locator('#open-resources').click();
  const cards=[['dn','divine-names-page'],['jerusalem','db-jerusalem'],['oa','db-ot-atlas'],['g','db-genealogies'],['hc','db-calendar'],['gf','db-genesis-family'],['fp','db-family-profiles'],['hs','db-historical-scripts'],['cc','db-christ-chart'],['qc','db-quotations'],['kp','db-kings-prophets'],['wh','db-world-history'],['bm','db-biblical-manuscripts']];
  for(const [id,view] of cards){
   await p.locator('#resources-chart-'+id).click();await p.locator('#'+view).waitFor({timeout:30000});
   assert.equal(await p.locator('#reader').getAttribute('src'),null,id+' must not require a loaded Bible reader');
   await p.locator('#db-resources-back').click();await p.locator('#db-resources').waitFor();
  }
  // Native staging deliberately has no published word-search module yet. Verify
  // the fallback there; the final disconnected package below must open it.
  const searchModule=await p.evaluate(()=>!!document.querySelector('script[type=module][src$="word-search-ui.mjs"]'));
  await p.locator('#resources-search').click();
  if(searchModule){await p.locator('#db-word-search').waitFor();await p.keyboard.press('Escape');await p.locator('#db-word-search').waitFor({state:'hidden'});}
  else{await p.getByText('Word Study unavailable. Prepare the offline app resources or reconnect and retry.',{exact:true}).waitFor();assert.equal(await p.locator('#reader').getAttribute('src'),null);}
  await p.locator('#resources-chart-nt-atlas').click();
  const atlas=p.frameLocator('#db-resource-frame');await atlas.locator('#atlasTitle').waitFor();await atlas.locator('#places button').first().waitFor({timeout:30000});await atlas.locator('#places button').first().click();
  const verse=atlas.locator('#detail a.ref[href*="#"]').first();await verse.waitFor({timeout:30000});await verse.click();await p.waitForURL(/#nt\//);
  const reader=p.frameLocator('#reader');await reader.locator('#db-home-top').waitFor({timeout:60000});await reader.locator('#db-home-top').click();await p.locator('#open-resources').click();
  await p.locator('#resources-chart-nt-timeline').click();await atlas.getByRole('heading',{name:'Historical timeline',exact:true}).waitFor();await atlas.locator('#passage option').first().waitFor({state:'attached'});await p.locator('#db-resources-back').click();await p.locator('#db-resources').waitFor();
 }finally{await hub.close()}
 console.log('Welcome introduction desktop/mobile, exact script crossfade, immediate dismissal, fresh launches, persisted disable and deep-link/reduced-motion safety passed.');
}
export async function verifyOfflineWelcomeIntro(p,root){
 // Caller has shut and reopened the context's page while disconnected; app+fonts prepared.
 await p.goto(root);const intro=p.locator('#db-intro-panel');
 await intro.waitFor({state:'visible'});assert.equal(await intro.locator('.db-intro-caption').count(),0);
 const proof=await p.evaluate(async()=>{
  const inventory=await(await fetch('offline-inventory.json')).json();
  const needed=['fonts/POxy2162-Theoroi.woff2','fonts/OpenGreek-LICENSE.txt','fonts/NotoSansPhoenician-Regular.ttf'];
  const paths=needed.map(p=>inventory.files.find(f=>f.path===p&&f.packages.includes('app')));
  await document.fonts.load('1em DBIntroPaleo','𐤁𐤓𐤀𐤔𐤉𐤕');
  await document.fonts.load('1em DBIntroMajuscule','ΕΝ ΑΡΧΗ ΗΝ Ο ΛΟΓΟϹ');
  const loaded=[...document.fonts].filter(x=>['DBIntroPaleo','DBIntroMajuscule'].includes(x.family)&&x.status==='loaded').length;
  const fetched=await Promise.all(needed.map(async f=>(await fetch(f)).ok));
  return {offline:!navigator.onLine,paths:paths.every(Boolean),loaded,fetched};
 });
 assert.deepEqual(proof,{offline:true,paths:true,loaded:2,fetched:[true,true,true]});
 await p.locator('#open-resources').click();await p.locator('#db-resources').waitFor();await intro.waitFor({state:'hidden'});await p.locator('#resources-search').click();await p.locator('#db-word-search').waitFor();await p.keyboard.press('Escape');await p.locator('#db-word-search').waitFor({state:'hidden'});assert.equal(await p.locator('#reader').getAttribute('src'),null);await p.locator('#db-home').click();await p.locator('#startup').waitFor();assert.equal(await intro.isVisible(),false);
 console.log('Disconnected welcome startup and both bundled fonts/Greek licence verified.');
}
