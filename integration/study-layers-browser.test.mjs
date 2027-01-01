import assert from 'node:assert/strict';
import {openSettings} from './reader-settings.test-utils.mjs';

const keys=['original','transliteration','literal','direct'];
const ids=['greek','translit','literal','english'];
const expectedAll=keys.join(',');
function q(page,key,value){return page.waitForFunction(([k,v])=>new URLSearchParams(location.hash.split('?')[1]||'').get(k)===v,[key,value],{timeout:30000})}
async function ntState(page,f,expected,hasPapyrus){
 const selected=keys.filter(k=>expected.includes(k));
 await page.waitForFunction(({keys,ids,selected,hasPapyrus})=>{
  const d=document.querySelector('#reader').contentDocument;
  return keys.every((k,i)=>{
   const row=d.getElementById(ids[i]),label=row?.previousElementSibling,cb=d.querySelector('#db-nt-study-layers input[data-db-study-layer="'+k+'"]');
   const show=selected.includes(k);
   const papyrus=d.querySelector('.db-papyrus-panel [data-papyrus-layer="'+k+'"]');
   return cb?.checked===show&&!!row?.getClientRects().length===show&&!!label?.getClientRects().length===show&&(!hasPapyrus||!!papyrus?.getClientRects().length===show);
  });
 },{keys,ids,selected,hasPapyrus},{timeout:30000});
}
async function otState(page,expected,hasDss,edition=['mt','lxx']){
 await page.waitForFunction(({keys,expected,hasDss,edition})=>{
  const d=document.querySelector('#reader').contentDocument;
  return keys.every(k=>edition.every(e=>{
   const cb=d.querySelector('input[data-toggle="'+e+'.'+k+'"]');
   const layer=d.querySelector('section[data-tradition="'+e+'"] [data-layer="'+k+'"]');
   return !!cb&&cb.checked===expected.includes(k)&&!!layer?.getClientRects().length===expected.includes(k)
  })&&(!hasDss||!!d.querySelector('.db-dss-group [data-dss-layer="'+k+'"]')?.getClientRects().length===expected.includes(k)));
 },{keys,expected,hasDss,edition},{timeout:30000});
}
export async function verifyStudyLayers(browser,root){
 for(const width of [1280,390]){
  const ctx=await browser.newContext({viewport:{width,height:900},colorScheme:width===390?'dark':'light',hasTouch:width===390,serviceWorkers:'block'});
  const p=await ctx.newPage(),f=p.frameLocator('#reader'),errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  try{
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
}
