import assert from 'node:assert/strict';
import {openSettings} from './reader-settings.test-utils.mjs';

const keys=['original','transliteration','literal','direct'];
const ids=['greek','translit','literal','english'];
const expectedAll=keys.join(',');
function q(page,key,value){return page.waitForFunction(([k,v])=>new URLSearchParams(location.hash.split('?')[1]||'').get(k)===v,[key,value],{timeout:30000})}
async function ntState(page,f,expected,hasPapyrus){
 const selected=keys.filter(k=>expected.includes(k));
 try{await page.waitForFunction(({keys,ids,selected,hasPapyrus})=>{
  const d=document.querySelector('#reader').contentDocument;
  return keys.every((k,i)=>{
   const row=d.getElementById(ids[i]),label=row?.previousElementSibling,cb=d.querySelector('#db-nt-study-layers input[data-db-study-layer="'+k+'"]');
   const show=selected.includes(k);
   const papyrus=d.querySelector('.db-papyrus-panel [data-papyrus-layer="'+k+'"]');
   return cb?.checked===show&&!!row?.getClientRects().length===show&&!!label?.getClientRects().length===show&&(!hasPapyrus||!!papyrus?.getClientRects().length===show);
  });
 },{keys,ids,selected,hasPapyrus},{timeout:30000});}
 catch(error){
  const actual=await page.evaluate(({keys,ids})=>{
   const d=document.querySelector('#reader')?.contentDocument,shown=n=>!!n?.getClientRects().length;
   return {hash:location.hash,pending:!!routePending,pendingLayers:routePending?.display?.layers?.nt??null,papyrusState:d?.documentElement.dataset.dbPapyrusState,
    rows:keys.map((k,i)=>{const row=d?.getElementById(ids[i]);return {key:k,checked:d?.querySelector('#db-nt-study-layers [data-db-study-layer="'+k+'"]')?.checked,shown:shown(row),labelShown:shown(row?.previousElementSibling),papyrusShown:shown(d?.querySelector('.db-papyrus-panel [data-papyrus-layer="'+k+'"]'))}})};
  },{keys,ids}).catch(e=>({error:String(e)}));
  throw Error('NT Study layers expected '+JSON.stringify({selected,hasPapyrus})+'; observed '+JSON.stringify(actual),{cause:error});
 }
}
async function otState(page,expected,hasDss,edition=['mt','lxx']){
 try{await page.waitForFunction(({keys,expected,hasDss,edition})=>{
  const d=document.querySelector('#reader').contentDocument;
  return keys.every(k=>edition.every(e=>{
   const cb=d.querySelector('input[data-toggle="'+e+'.'+k+'"]');
   const layer=d.querySelector('section[data-tradition="'+e+'"] [data-layer="'+k+'"]');
   return !!cb&&cb.checked===expected.includes(k)&&!!layer?.getClientRects().length===expected.includes(k)
  })&&(!hasDss||!!d.querySelector('.db-dss-group [data-dss-layer="'+k+'"]')?.getClientRects().length===expected.includes(k)));
 },{keys,expected,hasDss,edition},{timeout:30000});}
 catch(error){
  const actual=await page.evaluate(({keys,edition})=>{
   const d=document.querySelector('#reader')?.contentDocument,shown=n=>!!n?.getClientRects().length;
   return {hash:location.hash,pending:!!routePending,pendingLayers:routePending?.display?.layers??null,rows:keys.map(k=>({key:k,native:edition.map(e=>({edition:e,checked:d?.querySelector('input[data-toggle="'+e+'.'+k+'"]')?.checked,shown:shown(d?.querySelector('section[data-tradition="'+e+'"] [data-layer="'+k+'"]'))})),dssChecked:d?.querySelector('#db-dss-controls input[value="'+k+'"]')?.checked,dssShown:shown(d?.querySelector('.db-dss-group [data-dss-layer="'+k+'"]'))}))};
  },{keys,edition}).catch(e=>({error:String(e)}));
  throw Error('OT Study layers expected '+JSON.stringify({expected,hasDss,edition})+'; observed '+JSON.stringify(actual),{cause:error});
 }
}
async function throttle(ctx,page){
 const rate=Number(process.env.DIRECTBIBLE_TEST_CPU_THROTTLE||1);
 if(rate>1){const cdp=await ctx.newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate})}
}
// Deliberately defer ONLY the existing pending-route callback until the user
// has changed the already-rendered controls, reproducing the hosted race
// without stubbing the reader, witness source, or native event handlers.
export async function verifyPendingLayerRestore(browser,root){
 const ctx=await browser.newContext({viewport:{width:390,height:900},colorScheme:'dark',hasTouch:true,serviceWorkers:'block'});
 const p=await ctx.newPage(),f=p.frameLocator('#reader');
 try{
  await throttle(ctx,p);
  await p.addInitScript(()=>{
   localStorage.setItem('directbible.controls.collapsed','false');
   if(!localStorage.getItem('dgt-layers'))localStorage.setItem('dgt-layers',JSON.stringify({greek:false,translit:false,literal:true,dgt:true,notes:false}));
   if(window===window.top){
    window.__holdLayerRoutePoll=false;
    const original=window.setInterval;
    window.setInterval=(fn,ms,...args)=>fn.name==='finishRoutedReader'?original(()=>{if(!window.__holdLayerRoutePoll)fn()},ms,...args):original(fn,ms,...args);
   }
  });
  const beginResume=async()=>{
   await p.waitForFunction(()=>routePending===null&&JSON.parse(localStorage.getItem('directbible.last')||'null')?.rootRoute===location.hash);
   await f.locator('#db-home-top').click();
   await p.evaluate(()=>window.__holdLayerRoutePoll=true);
   await p.locator('#resume').click();
   await p.waitForFunction(()=>!!routePending&&routePending.oldDoc!==document.querySelector('#reader').contentDocument);
   await openSettings(f);
  };
  const settle=async()=>{
   assert.equal(await p.evaluate(()=>!!routePending),true,'test must edit during pending route restoration');
   await p.evaluate(()=>window.__holdLayerRoutePoll=false);
   await p.waitForFunction(()=>routePending===null);
  };
  await p.goto(root+'#nt/john/1/4?layers=literal,direct&papyrus=P66');
  await f.locator('[data-papyrus-group]').first().waitFor({timeout:60000});await openSettings(f);
  await ntState(p,f,['literal','direct'],true);await q(p,'layers','literal,direct');await q(p,'papyruslayers','literal,direct');
  await beginResume();await f.locator('[data-papyrus-group]').first().waitFor({timeout:60000});
  await ntState(p,f,['literal','direct'],true);
  const pick=k=>f.locator('#db-nt-study-layers [data-db-study-layer="'+k+'"]');
  await f.locator('[data-papyrus-group]').first().evaluate(n=>{n.ownerDocument.defaultView.__studyLayerGroup=n});
  await pick('literal').uncheck();await pick('direct').uncheck();
  await ntState(p,f,[],true);
  await settle();await ntState(p,f,[],true);await q(p,'layers','none');await q(p,'papyruslayers','none');
  await pick('literal').check();await pick('direct').check();
  await ntState(p,f,['literal','direct'],true);await q(p,'layers','literal,direct');await q(p,'papyruslayers','literal,direct');
  assert.equal(await f.locator('[data-papyrus-group]').first().evaluate(n=>n.ownerDocument.defaultView.__studyLayerGroup===n),true,'a layer-only edit must not re-render the mounted P66 group');
  // A same-witness native route notification must restore readiness even
  // though the canonical NT layers supersede a stale papyrus-only list.
  await f.locator('html').evaluate(el=>{const d=el.ownerDocument;d.dispatchEvent(new d.defaultView.CustomEvent('directbible-papyrus-route',{detail:{query:'papyrus=P66&papyrusmode=parallel&papyruslayers=none'}}));});
  await f.locator('html[data-db-papyrus-ready=true]').waitFor({state:'attached'});
  await ntState(p,f,['literal','direct'],true);
  // Uncheck both and recheck only one during the next deliberately delayed
  // restoration; the last user edit wins, not the old saved URL.
  await beginResume();await f.locator('[data-papyrus-group]').first().waitFor({timeout:60000});
  await ntState(p,f,['literal','direct'],true);
  await pick('literal').uncheck();await pick('direct').uncheck();await pick('literal').check();
  await ntState(p,f,['literal'],true);
  await settle();await ntState(p,f,['literal'],true);await q(p,'layers','literal');await q(p,'papyruslayers','literal');

  // Same hazard in the selected OT/DSS comparison: a shared edit before
  // Resume settles must retain MT + DSS changes without overwriting the
  // independently saved, currently unselected LXX layer set.
  await p.goto(root+'#ot/genesis/1/1?reading=mt&dss=4Q7&mtlayers=original,direct&lxxlayers=transliteration,direct&dsslayers=original,direct');
  await f.locator('.db-dss-group').first().waitFor({timeout:60000});await openSettings(f);
  await otState(p,['original','direct'],true,['mt']);await q(p,'lxxlayers','transliteration,direct');
  await beginResume();await f.locator('.db-dss-group').first().waitFor({timeout:60000});
  const shared=k=>f.locator('#db-dss-controls input[value="'+k+'"]');
  await shared('direct').uncheck();await shared('literal').check();
  await otState(p,['original','literal'],true,['mt']);
  await settle();await otState(p,['original','literal'],true,['mt']);
  await q(p,'mtlayers','original,literal');await q(p,'dsslayers','original,literal');await q(p,'lxxlayers','transliteration,direct');
  console.log('Deliberately delayed NT/P66 and OT/DSS Resume layer edits survive restoration; no P66 layer-only repaint');
 }finally{await ctx.close()}
}
export async function verifyStudyLayers(browser,root){
 for(const width of [1280,390]){
  const ctx=await browser.newContext({viewport:{width,height:900},colorScheme:width===390?'dark':'light',hasTouch:width===390,serviceWorkers:'block'});
  const p=await ctx.newPage(),f=p.frameLocator('#reader'),errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  try{
   await throttle(ctx,p);
   await p.addInitScript(()=>localStorage.setItem('directbible.controls.collapsed','false'));
   await p.goto(root+'#nt/john/1/4?papyrus=P66');
   await f.locator('[data-papyrus-group]').first().waitFor({timeout:60000});
   await openSettings(f);
   const study=f.locator('#db-nt-study-layers'),pick=k=>study.locator('[data-db-study-layer="'+k+'"]');
   await study.waitFor({timeout:30000});
   assert.equal(await study.getByRole('checkbox').count(),4);
   assert.deepEqual((await study.locator('label').allTextContents()).map(s=>s.trim()),['Original','Transliteration','Literal English','Direct English']);
   assert.equal(await f.locator('#db-nt-papyrus-controls input[type=checkbox]').count(),0);
   await ntState(p,f,keys,true);
   for(const name of ['transliteration','original'])await pick(name).uncheck();
   await ntState(p,f,['literal','direct'],true);
   await q(p,'layers','literal,direct');await q(p,'papyruslayers','literal,direct');
   await f.locator('#db-next').click();
   await p.waitForFunction(()=>location.hash.includes('/john/1/5'));
   await ntState(p,f,['literal','direct'],true);
   await q(p,'layers','literal,direct');await p.reload();
   await f.locator('[data-papyrus-group]').first().waitFor({timeout:60000});await openSettings(f);
   await ntState(p,f,['literal','direct'],true);
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('directbible.last')||'null')?.rootRoute===location.hash);
   const before=await p.evaluate(()=>location.hash);
   await f.locator('#db-home-top').click();await p.locator('#resume').click();
   await p.waitForFunction(route=>location.hash===route,before,{timeout:30000});
   await f.locator('[data-papyrus-group]').first().waitFor({timeout:60000});await openSettings(f);
   await ntState(p,f,['literal','direct'],true);
   await pick('literal').uncheck();await pick('direct').uncheck();
   await ntState(p,f,[],true);await q(p,'layers','none');await q(p,'papyruslayers','none');
   await pick('literal').check();await pick('direct').check();
   await ntState(p,f,['literal','direct'],true);
   await f.getByRole('button',{name:'Chapter',exact:true}).click();
   await f.locator('#chapterView:not([hidden]) .layer-toggles').waitFor({timeout:30000});
   const chapterLayer=f.locator('#chapterView input[data-layer="literal"]');await chapterLayer.uncheck();
   await f.locator('#chapterReading .db-papyrus-panel [data-papyrus-layer=direct]').first().waitFor({timeout:30000});
   await p.waitForFunction(()=>{const d=document.querySelector('#reader').contentDocument;return [...d.querySelectorAll('#chapterReading .db-papyrus-panel [data-papyrus-layer=literal]')].every(n=>!n.getClientRects().length)});
   await f.locator('#db-papyrus-mode').selectOption('base');
   await f.getByRole('button',{name:'Study',exact:true}).click();
   await ntState(p,f,keys,false);
   await q(p,'layers',expectedAll);
   await pick('original').uncheck();await pick('transliteration').uncheck();
   await ntState(p,f,['literal','direct'],false);
   // An older papyrus-only layer list is still meaningful in a shared URL.
   await p.goto(root+'#nt/john/1/4?papyrus=P66&papyruslayers=original,direct');
   await f.locator('[data-papyrus-group]').first().waitFor({timeout:60000});await openSettings(f);
   await ntState(p,f,['original','direct'],true);await q(p,'layers','original,direct');
   // A route with an explicit shared base list wins even if the legacy
   // independent witness parameter conflicted.
   await p.goto(root+'#nt/john/1/4?layers=literal&papyrus=P66&papyruslayers=original,direct');
   await f.locator('[data-papyrus-group]').first().waitFor({timeout:60000});await openSettings(f);
   await ntState(p,f,['literal'],true);await q(p,'papyruslayers','literal');
   // Compact selector remains independent from the four Study controls.
   await p.goto(root+'#nt/john/1?view=compact&layers=original,transliteration,literal,direct&papyrus=P66');
   await f.locator('.db-papyrus-panel [data-papyrus-layer=direct]').first().waitFor({timeout:60000});
   await openSettings(f);
   assert.equal(await study.isVisible(),false);
   assert.equal(await f.locator('.db-papyrus-panel [data-papyrus-layer=original]:visible').count(),0);
   await f.getByRole('combobox',{name:'Text',exact:true}).selectOption('original');
   await f.locator('.db-papyrus-panel [data-papyrus-layer=original]').first().waitFor({timeout:30000});
   assert.equal(await f.locator('.db-papyrus-panel [data-papyrus-layer=direct]:visible').count(),0);
   await q(p,'layers',expectedAll);

   await p.goto(root+'#ot/genesis/1/1?reading=parallel&dss=4Q7&dsslayers=original,direct');
   await f.locator('.db-dss-group').first().waitFor({timeout:60000});await openSettings(f);
   const shared=f.locator('#db-dss-controls'),otpick=k=>shared.locator('input[value="'+k+'"]');
   await shared.waitFor();assert.equal(await shared.getByRole('checkbox').count(),4);
   assert.equal(await f.locator('.db-ot-layer-grid fieldset[data-db-layers=mt]').isVisible(),false);
   assert.equal(await f.locator('.db-ot-layer-grid fieldset[data-db-layers=lxx]').isVisible(),false);
   await otState(p,['original','direct'],true);
   await otpick('original').uncheck();await otpick('literal').check();
   await otState(p,['literal','direct'],true);
   for(const key of ['mtlayers','lxxlayers','dsslayers'])await q(p,key,'literal,direct');
   await p.reload();await f.locator('.db-dss-group').first().waitFor({timeout:60000});await openSettings(f);
   await otState(p,['literal','direct'],true);
   await f.getByRole('button',{name:'Chapter',exact:true}).click();
   await shared.waitFor({timeout:30000});
   await otpick('direct').uncheck();await f.getByRole('button',{name:'Study',exact:true}).click();
   await otState(p,keys,true);
   const dss=f.locator('#db-dss-reading-dss');await dss.uncheck();
   await shared.waitFor({state:'hidden'});const mt=f.locator('input[data-toggle="mt.literal"]'),lxx=f.locator('input[data-toggle="lxx.literal"]');
   assert.equal(await mt.isVisible(),true);assert.equal(await lxx.isVisible(),true);
   await mt.uncheck();assert.equal(await lxx.isChecked(),true,'ordinary MT/LXX layer settings remain independent');
   // The separately translated Great Isaiah Scroll retains its own
   // established presentation controls and explicit text selection.
   await p.goto(root+'#ot/isaiah/53/11?witnesses=mt,scroll&mtlayers=original,direct&scrolllayers=direct&dss=off');
   await f.locator('.db-isaiah-scroll').first().waitFor({timeout:60000});await openSettings(f);
   assert.equal(await f.locator('#show-great-isaiah-original').isChecked(),false);
   assert.equal(await f.locator('#show-great-isaiah-direct').isChecked(),true);
   await otState(p,['original','direct'],false,['mt']);
   await q(p,'scrolllayers','direct');
   assert.deepEqual(errors,[]);
   console.log('Editable Study and shared ancient-witness layers passed at '+width+'px');
  }finally{await ctx.close()}
 }
 await verifyPendingLayerRestore(browser,root);
}
