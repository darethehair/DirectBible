// Narrow release regression, called with the existing native/compressed reader
// browser and root. No network inquiry, new browser runtime or separate build.
import assert from 'node:assert/strict';
export async function verifyDssProvenance(browser,root){
 const url=h=>new URL(h,root).href;
 const ctx=await browser.newContext({viewport:{width:390,height:850},hasTouch:true,isMobile:true});
 try {
  const p=await ctx.newPage();
  // Check composition/provenance table and all expected exceptional labels
  // against the exact release reader module without fetching any source link.
  await p.goto(url('#picker'));
  const profiles=await p.evaluate(async()=>{
   const m=await import(new URL('dss/reader.mjs',location.href));const ids=['1Q13','8Q3','34Se1','Mur4',...Array.from({length:19},(_,n)=>'4Q'+(128+n)),'Xhev/se5','Xq1','Xq2','Xq3','8Q4',...Array.from({length:7},(_,n)=>'4Q'+(149+n)),'4Q249j','Xhev/se2','Xhev/se3','Arugleviticus','4Q7','34Se2','5/6hev1a'];
   return Object.fromEntries(ids.map(id=>[id,m.witnessProfile(id)]))
  });
  assert.equal(Object.values(profiles).filter(x=>x.type==='tefillin').length,27);
  assert.equal(Object.values(profiles).filter(x=>x.type==='mezuzah').length,8);
  assert.equal(profiles['4Q249j'].type,'related');
  assert.match(profiles['Xhev/se2'].description,/findspot unknown/i);
  assert.match(profiles['Xhev/se3'].description,/findspot unknown/i);
  for(const id of ['Xq1','Xq2','Xq3'])assert.match(profiles[id].description,/1968.*cave unknown/i);
  assert.match(profiles.Arugleviticus.description,/2005.*not recovered in controlled excavation/i);
  assert.match(profiles['4Q7'].description,/do not establish authenticity/i);
  for(const [route,witness,type,expected] of [
   ['deuteronomy/5/22','Xq2','tefillin',/1968.*cave unknown/i],
   ['leviticus/23/40','Arugleviticus','biblical',/2005.*controlled excavation/i],
   ['leviticus/26/14','4Q249j','related',/Cryptic A.*disputed/i],
   ['exodus/20/11','4Q149','mezuzah',/doorway.*selected biblical passages/i],
  ]){
   await p.goto(url('#ot/'+route+'?reading=parallel&dss='+encodeURIComponent(witness)));
   const f=p.frameLocator('#reader'),g=f.locator('.db-dss-group').first();
   await g.locator('h3').filter({hasText:witness}).waitFor({timeout:30000});
   const groupNotes=g.locator('.db-dss-notes');assert.equal(await groupNotes.evaluate(x=>x.open),false);
   assert.equal(await g.locator('.db-dss-provenance').isVisible(),false);
   await groupNotes.locator(':scope > summary').click();
   assert.match(await g.locator('.db-dss-provenance').innerText(),expected);
   const s=f.locator('#db-settings');if(!await s.evaluate(x=>x.open))await s.locator(':scope > summary').click();
   const detail=f.locator('#db-dss-witness-provenance');await detail.waitFor({state:'visible'});
   assert.equal(await detail.getAttribute('data-witness'),witness);assert.equal(await detail.getAttribute('data-witness-type'),type);
   assert.equal(await detail.evaluate(x=>x.open),false);await detail.locator(':scope > summary').click();
   assert.match(await detail.innerText(),expected);assert.ok(await detail.locator('a[href^="https://"]').count());
   assert.equal(await f.locator('#db-dss-witness').inputValue(),witness);
  }
  await p.goto(url('#resources/dss?book=Deut&witness=Xq2'));
  const physical=p.locator('#db-dss-browser > .db-dss-provenance-details').first();await physical.waitFor({state:'visible',timeout:30000});
  assert.equal(await physical.evaluate(x=>x.open),false);await physical.locator(':scope > summary').click();
  assert.match(await physical.innerText(),/1968.*cave unknown/i);assert.match(await p.locator('#db-dss-browser').innerText(),/Composition types.*tefillin/i);
  await p.goto(url('#verses?ref=Deuteronomy+5%3A22%2C+Matthew+1%3A23&reading=parallel&dss=Xq2'));
  const grouped=p.locator('#db-grouped-dss-provenance');await grouped.waitFor({state:'visible',timeout:30000});
  assert.equal(await grouped.evaluate(x=>x.open),false);await grouped.locator(':scope > summary').click();
  assert.match(await grouped.innerText(),/1968.*cave unknown/i);assert.ok(await grouped.locator('a[href^="https://"]').count());
  assert.equal(await p.locator('article[data-native-kind=nt]').count(),1);
 }finally{await ctx.close()}
}
