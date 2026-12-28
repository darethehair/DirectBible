import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const terrainPattern='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/**';
const terrainFixture=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAIAAADTED8xAAAB+0lEQVR42u3TQQ0AAAjEMA7lSOeNBloJS5ZJwVstAQYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABsAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMABcC8VnAoFcTpKRAAAAAElFTkSuQmCC','base64');
const fulfillTerrain=route=>route.fulfill({status:200,contentType:'image/png',headers:{'Access-Control-Allow-Origin':'*'},body:terrainFixture});
const file=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const parsed=file.match(/\/\/ OT atlas: reuse the shipped atlas projection[\s\S]*?const dataset=(\{[^\n]+\});/);
assert.ok(parsed,'Missing exact OT atlas data');
const data=JSON.parse(parsed[1]);
const sites=new Map(data.sites.map(s=>[s.id,s]));
const point=s=>s&&Number.isFinite(s.lat)&&Number.isFinite(s.lon);
const first=data.journeys.find(j=>j.stops.some((s,i)=>i>0&&point(sites.get(s.siteId))&&point(sites.get(j.stops[i-1].siteId)))&&j.stops.some(s=>!point(sites.get(s.siteId))));
assert.ok(first,'Need curated mapped and unmapped waypoint fixture');
const mappedIdx=first.stops.findIndex(s=>point(sites.get(s.siteId))),missingIdx=first.stops.findIndex(s=>!point(sites.get(s.siteId)));
const mapped=sites.get(first.stops[mappedIdx].siteId);
const known=mapped.refs.mt.find(id=>/^mt\/wlc\/Gen\/\d+\/\d+$/.test(id));
assert.ok(known,'Need exact Genesis native reference for integration fixture');
export async function verifyOTAtlas(browser,root){
 await import('./atlas-terrain-engine.test.mjs');
 for(const width of [1280,390]){
 const c=await browser.newContext({viewport:{width,height:850},colorScheme:width===390?'dark':'light',serviceWorkers:'block'});
 const p=await c.newPage(),errors=[],externals=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(root).origin)externals.push(r.url())});
 try{
 await p.route(terrainPattern,fulfillTerrain);
 await p.goto(root+'#charts/ot-atlas/state?journey='+encodeURIComponent(first.id)+'&step='+mappedIdx);
 const chart=p.locator('#db-ot-atlas');await chart.waitFor({timeout:60000});
 await chart.locator('#oa-map .oa-stop').first().waitFor({timeout:60000});
 assert.equal(await chart.locator('#oa-journey').inputValue(),first.id);
 assert.equal(await chart.locator('#oa-detail h2').first().innerText(),mapped.name);
 await p.waitForFunction(()=>document.querySelector('#oa-map image')?.dataset.loaded==='true',{},{timeout:60000});
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const expectedLegs=first.stops.slice(1).filter((s,i)=>point(sites.get(s.siteId))&&point(sites.get(first.stops[i].siteId))).length;
 assert.equal(await chart.locator('[data-leg]').count(),expectedLegs,'Do not link across unmapped stops');
 const v0=await chart.locator('#oa-map').getAttribute('viewBox');await chart.locator('#oa-plus').click();assert.notEqual(await chart.locator('#oa-map').getAttribute('viewBox'),v0);
 await chart.locator('#oa-fit').click();
 const z=await chart.locator('#oa-map').getAttribute('viewBox');await chart.locator('#oa-map').focus();await p.keyboard.press('+');assert.notEqual(await chart.locator('#oa-map').getAttribute('viewBox'),z);
 await chart.locator('#oa-fit').click();
 await chart.locator('[data-step="'+missingIdx+'"]').click();
 assert.match(await chart.locator('#oa-detail').innerText(),/No sufficiently supported primary point/);
 assert.equal(await chart.locator('#oa-locate').isDisabled(),true);
 assert.equal(await chart.locator('#oa-detail h2').first().innerText(),sites.get(first.stops[missingIdx].siteId).name);
 const candidates=chart.locator('#oa-detail button[data-candidate]');
 if(await candidates.count()){await candidates.first().click();await chart.locator('#oa-map [data-proposed]').first().waitFor({timeout:30000});assert.equal(await chart.locator('#oa-locate').isDisabled(),true);assert.match(p.url(),/candidate=/);}
 await p.reload();await chart.locator('#oa-detail h2').first().waitFor({timeout:60000});
 assert.equal(await chart.locator('#oa-detail h2').first().innerText(),sites.get(first.stops[missingIdx].siteId).name);
 await chart.locator('[data-step="'+mappedIdx+'"]').click();
 const link=chart.locator('a[data-native-id="'+known+'"]').first(),href=await link.getAttribute('href');
 assert.match(href,/^#ot\/genesis\/\d+\/\d+\?reading=mt&tradition=mt$/);
 await link.click();await p.frameLocator('#reader').locator('body').waitFor({timeout:60000});await p.waitForURL(/#ot\/genesis\//);
 await p.goBack();await chart.waitFor({timeout:60000});assert.equal(await chart.locator('#oa-detail h2').first().innerText(),mapped.name);
 await chart.locator('#oa-journey').selectOption('');await chart.locator('#oa-search').fill(mapped.name);
 assert.equal(await chart.locator('#oa-place-list button').filter({hasText:mapped.name}).count(),1);
 assert.equal(await chart.locator('#oa-map .oa-stop[data-site="'+mapped.id+'"]').count(),1);
 if(sites.has('heroonpolis')){
  await p.goto(root+'#charts/ot-atlas/state?journey=jacob-to-egypt-swete&place=heroonpolis');
  await chart.locator('#oa-journey').waitFor({timeout:60000});
  assert.equal(await chart.locator('#oa-journey').inputValue(),'jacob-to-egypt-swete');
  const stop=chart.locator('#oa-place-list button').filter({hasText:/Heroonpolis|city of Heroes/i}).first();
  if(await stop.count())await stop.click();else await p.goto(root+'#charts/ot-atlas/state?place=heroonpolis');
  await chart.locator('#oa-detail h2').filter({hasText:'Heroonpolis'}).waitFor();
  const greek=chart.locator('a[data-native-id="lxx/swete/Gen/46/28"]').first();
  assert.equal(await greek.getAttribute('href'),'#ot/genesis/46/28?view=range&reading=lxx&tradition=lxx');
  assert.equal(await chart.locator('#oa-detail a[data-native-id^="mt/"]').count(),0);
  await greek.click();await p.frameLocator('#reader').getByText(/city of Heroes/i).filter({visible:true}).first().waitFor({timeout:60000});
  await p.goto(root+'#charts/ot-atlas/state?place=mahanaim');await chart.locator('#oa-detail h2').filter({hasText:'Mahanaim'}).waitFor();
  assert.equal(await chart.locator('a[data-native-id="mt/wlc/Gen/32/3"]').first().getAttribute('href'),'#ot/genesis/32/3?reading=mt&tradition=mt');
  const swete=chart.locator('a[data-native-id="lxx/swete/Gen/32/2"]').first();
  assert.equal(await swete.getAttribute('href'),'#ot/genesis/32/2?view=range&reading=lxx&tradition=lxx');
  await swete.click();await p.frameLocator('#reader').getByText(/Papembola/i).filter({visible:true}).first().waitFor({timeout:60000});
  await p.goto(root+'#charts/ot-atlas/state?place=succoth-egypt');await chart.locator('#oa-detail h2').filter({hasText:'Succoth (Exodus)'}).waitFor();
  assert.ok(await chart.locator('#oa-detail a[data-native-id="mt/wlc/Exod/12/37"]').count());assert.equal(await chart.locator('#oa-detail a[data-native-id^="mt/wlc/Gen/"]').count(),0);
 }
 if(sites.has('mount-ebal')){
  await p.goto(root+'#charts/ot-atlas/state?place=mount-ebal');await chart.locator('#oa-detail h2').filter({hasText:/Ebal/}).waitFor();
  assert.equal(await chart.locator('a[data-native-id="mt/wlc/Josh/8/30"]').first().getAttribute('href'),'#ot/joshua/8/30?reading=mt&tradition=mt');
  const lxx=chart.locator('a[data-native-id="lxx/swete/Josh/9/3"]').first();assert.equal(await lxx.getAttribute('href'),'#ot/joshua/9/3?view=range&reading=lxx&tradition=lxx');
  await lxx.click();await p.frameLocator('#reader').getByText(/Swete reference: Joshua 9:3/).first().waitFor({timeout:60000});
  await p.goto(root+'#charts/ot-atlas/state?place=shiloh');await chart.locator('#oa-detail h2').filter({hasText:'Shiloh'}).waitFor();
  assert.equal(await chart.locator('#oa-detail a[data-native-id="mt/wlc/Josh/24/1"]').count(),0);
  assert.ok(await chart.locator('#oa-detail a[data-native-id="lxx/swete/Josh/24/1"]').count());
 }
 if(sites.has('carchemish')){
  await p.goto(root+'#charts/ot-atlas/state?place=carchemish');await chart.locator('#oa-detail h2').filter({hasText:/Carchemish/}).waitFor();
  assert.equal(await chart.locator('a[data-native-id="mt/wlc/Jer/46/2"]').first().getAttribute('href'),'#ot/jeremiah/46/2?reading=mt&tradition=mt');
  await chart.locator('#oa-locate').click();
  await chart.locator('#oa-tile-layer image').first().waitFor({timeout:30000});
  assert.match(await chart.locator('#oa-status').innerText(),/Detailed shaded terrain/);
  assert.equal(await chart.locator('#oa-water-overlay').isVisible(),true);
  await chart.locator('#oa-relief').uncheck();
  assert.equal(await chart.locator('#oa-tile-layer image').count(),0);
  assert.match(await chart.locator('#oa-status').innerText(),/relief hidden/);
  await chart.locator('#oa-relief').check();
  await chart.locator('#oa-tile-layer image').first().waitFor({timeout:30000});
  const lxx=chart.locator('a[data-native-id="lxx/swete/Jer/26/2"]').first();
  assert.equal(await lxx.getAttribute('href'),'#ot/jeremiah/26/2?view=range&reading=lxx&tradition=lxx');
  await lxx.click();await p.frameLocator('#reader').getByText(/Swete reference: Jeremiah 26:2/).first().waitFor({timeout:60000});
  await p.goto(root+'#charts/ot-atlas/state?place=tel-abib');await chart.locator('#oa-detail h2').filter({hasText:/Tel-abib/}).waitFor();
  assert.ok(await chart.locator('#oa-detail a[data-native-id="mt/wlc/Ezek/3/15"]').count());assert.equal(await chart.locator('#oa-detail a[data-native-id^="lxx/"]').count(),0);
 }
 // Historical allocations are the same terrain atlas, not a separate image.
 await p.goto(root+'#charts/ot-atlas/state?period=joshua&ref=Josh%2F20%2F8&witness=mt');
 await chart.locator('.oa-territory-hit').first().waitFor({timeout:60000});
 assert.equal(await chart.locator('.oa-territory-hit').count(),13);
 assert.equal(await chart.locator('#oa-place-list [data-region]').count(),14);
 assert.equal(await chart.locator('#oa-place-list [data-city]').count(),48);
 assert.equal(await chart.locator('#oa-map [data-city]').count(),21);
 assert.equal(await chart.locator('#oa-place-list [data-enclave]').count(),7);
 assert.equal(await chart.locator('#oa-map [data-enclave]').count(),7);
 assert.equal(await chart.locator('.oa-territory-hit[data-region="simeon"]').getAttribute('fill'),'url(#oa-simeon-hatch)');
 assert.ok(await chart.locator('.oa-shared-approximate-boundary').count()>10);
 const enclave=chart.locator('#oa-place-list [data-enclave]').first();
 await enclave.click();assert.match(await chart.locator('#oa-detail').innerText(),/Separately assigned town/);
 assert.match(p.url(),/enclave=/);
 await p.reload();await chart.locator('#oa-map .oa-territory-hit').first().waitFor({timeout:60000});
 assert.match(await chart.locator('#oa-detail').innerText(),/Separately assigned town/);
 await chart.locator('#oa-detail a[data-native-id="mt/wlc/Josh/17/11"]').first().click();
 await p.waitForURL(/#ot\/joshua\/17\/11/);
 await p.goBack();await chart.locator('#oa-detail h2').first().waitFor();
 assert.match(await chart.locator('#oa-detail').innerText(),/Separately assigned town/);
 await chart.locator('#oa-fit').click();

 assert.match(await chart.locator('#oa-place-list [data-city="lev-a0cd098"]').innerText(),/Bezer.*passage match/);
 await chart.locator('#oa-place-list [data-region="benjamin"]').click();
 assert.match(await chart.locator('#oa-detail h2').innerText(),/Benjamin/);
 await chart.locator('#oa-plus').click();const viewport=(await chart.locator('#oa-map').getAttribute('viewBox')).split(' ').map(Number);
 await p.reload();await chart.locator('#oa-map .oa-territory-hit').first().waitFor({timeout:60000});
 assert.match(await chart.locator('#oa-detail h2').innerText(),/Benjamin/);
 assert.ok((await chart.locator('#oa-map').getAttribute('viewBox')).split(' ').every((x,i)=>Math.abs(Number(x)-viewport[i])<.02));
 await chart.locator('#oa-fill').uncheck();assert.equal(await chart.locator('path[data-region="benjamin"]').getAttribute('fill'),'none');
 await chart.locator('#oa-boundary').uncheck();assert.equal(await chart.locator('.oa-territory-hit').count(),0);assert.equal(await chart.locator('.oa-shared-approximate-boundary').count(),0);
 await chart.locator('#oa-boundary').check();await chart.locator('#oa-fill').check();
 await chart.locator('#oa-cities').uncheck();assert.equal(await chart.locator('g[data-city]:visible').count(),0);assert.equal(await chart.locator('g[data-enclave]:visible').count(),0);
 await chart.locator('#oa-cities').check();await chart.locator('#oa-water').uncheck();assert.equal(await chart.locator('#oa-water-overlay').evaluate(e=>e.style.display),'none');await chart.locator('#oa-water').check();
 await chart.locator('#oa-place-list [data-city="lev-a0cd098"]').click();assert.match(await chart.locator('#oa-detail').innerText(),/Disputed proposal/);
 const bezer=chart.locator('a[data-native-id="mt/wlc/Josh/20/8"]').first();await bezer.click();
 await p.frameLocator('#reader').locator('#db-settings').waitFor({timeout:60000});
 const rf=p.frameLocator('#reader');if(!await rf.locator('#db-settings').evaluate(e=>e.open))await rf.locator('#db-settings > summary').click();
 await rf.locator('#db-study-tools').click();await rf.locator('#oa-reader-link').click();
 await chart.locator('#oa-place-list [data-city="lev-a0cd098"]').waitFor({timeout:60000});assert.match(await chart.locator('#oa-place-list [data-city="lev-a0cd098"]').innerText(),/passage match/);
 assert.match(p.url(),/period=joshua/);
 await chart.locator('#oa-period').selectOption('');assert.equal(await chart.locator('.oa-territory-hit').count(),0);assert.equal(await chart.locator('#oa-place-list [data-site]').count(),142);
 console.log('Joshua allocation overlays, exact passage context, map/verse return and independent layers verified at',width);
 assert.deepEqual(errors,[]);assert.ok(externals.every(u=>u.startsWith('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/')),'Only the reviewed terrain provider may be fetched');
 console.log('OT atlas checked map, relief, native route, filtered search, missing waypoint and share/return at',width);
 }finally{await c.close()}
 }
 // Deliberately deny the requested detailed level in a fresh browser cache.
 const c=await browser.newContext({viewport:{width:1280,height:850},serviceWorkers:'block'});
 try{
  const p=await c.newPage();let deniedZoom=null;
  await p.route(terrainPattern,async route=>{
   const z=Number(new URL(route.request().url()).pathname.split('/')[3]);
   if(deniedZoom===null)deniedZoom=z;
   if(z===deniedZoom)return route.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*'},body:'Terrain unavailable'});
   return fulfillTerrain(route);
  });
  await p.goto(root+'#charts/ot-atlas/state?place=carchemish');
  const chart=p.locator('#db-ot-atlas');
  await chart.locator('#oa-map image[data-loaded="true"]').first().waitFor({timeout:60000});
  await chart.locator('#oa-locate').click();
  await chart.locator('#oa-tile-layer image').first().waitFor({timeout:30000});
  assert.match(await chart.locator('#oa-status').innerText(),/nearby zoom fallback/);
  const layer=chart.locator('#oa-tile-layer');
  assert.ok(Number(await layer.getAttribute('data-zoom'))<Number(await layer.getAttribute('data-requested-zoom')));
 }finally{await c.close()}

}
