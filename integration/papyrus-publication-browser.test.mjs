import assert from 'node:assert/strict';
import {mkdirSync,copyFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {openSettings} from './reader-settings.test-utils.mjs';
export async function verifyPapyrusPublication(browser,root){
 const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
 try{
  const page=await context.newPage();
  await page.goto(root+'#nt/john/18/31?papyrus=P52&papyrusmode=only');
  const frame=page.frameLocator('#reader');await frame.locator('.db-papyrus-group').first().waitFor({timeout:45000});
  const photo=frame.locator('[data-papyrus-group="papyrus/cntr/P52/43018031/1"] .db-papyrus-photo');
  await photo.locator('svg image').first().waitFor({timeout:45000});
  assert.equal(await photo.locator('.db-photo-word').count(),4);
  await openSettings(frame);await frame.getByRole('button',{name:'PDF / print',exact:true}).click();
  const report=frame.locator('#db-publish-dialog');await report.waitFor();
  const options=report.locator('#db-papyrus-publication-controls');await options.waitFor({timeout:30000});
  assert.equal(await report.locator('#db-papyrus-publication-enabled').isChecked(),true);
  assert.equal(await report.locator('#db-papyrus-publication-base').isChecked(),false);
  await report.getByRole('textbox',{name:'Verse reference'}).fill('John 18:31-38');
  await report.locator('#db-papyrus-publication-witness option[value="P52"]').waitFor({state:'attached'});
  await page.waitForFunction(()=>!document.querySelector('#reader')?.contentDocument?.querySelector('#db-papyrus-publication-witness')?.disabled);
  const [popup]=await Promise.all([page.waitForEvent('popup'),report.getByRole('button',{name:'Preview / print'}).click()]);
  await popup.locator('.papyrus-publication').waitFor({timeout:30000});
  assert.match(await popup.locator('.papyrus-publication').innerText(),/CC BY-SA 4.0/);
  assert.equal(await popup.locator('.papyrus-publication-group').count(),5);
  assert.equal(await popup.locator('.papyrus-publication img,.papyrus-publication svg image,.db-papyrus-photo').count(),0,'papyrus exports remain text-only');
  assert.match(await popup.locator('.papyrus-publication').innerText(),/John 18:34.*John 18:35.*John 18:36/s);
  await popup.close();
  const [dl]=await Promise.all([page.waitForEvent('download'),report.getByRole('button',{name:'Download EPUB'}).click()]);
  const path=await dl.path();assert.ok(path);
  execFileSync('python3',['-c',`import zipfile,sys,xml.etree.ElementTree as ET
z=zipfile.ZipFile(sys.argv[1]); p=z.read('EPUB/package.opf').decode()
assert 'CC BY-SA 4.0' in p
assert not any(n.lower().endswith(('.jpg','.jpeg','.webp','.png')) for n in z.namelist()), 'papyrus-only EPUB must not contain photographs'
sections=[ET.fromstring(z.read(n)) for n in z.namelist() if n.endswith('.xhtml')]
text=' '.join(' '.join(x.itertext()) for x in sections)
groups=[el for x in sections for el in x.iter() if 'papyrus-publication-group' in el.get('class','').split()]
assert len(groups)==5, len(groups)
assert all(v in text for v in ('John 18:34','John 18:35','John 18:36','P52','Center for New Testament Restoration')) and 'no identifiable surviving text' in text, text[:3000]
`,path]);
  if(process.env.DIRECTBIBLE_EPUB_DIR){mkdirSync(process.env.DIRECTBIBLE_EPUB_DIR,{recursive:true});copyFileSync(path,join(process.env.DIRECTBIBLE_EPUB_DIR,'P52-John18.epub'))}
  console.log('Reviewed P52 actual PDF preview and EPUB gap/source/rights verification pass');
  // Physical source navigation must preserve selected witness in the URL without reloading its large payload.
  const physical=page.locator('#db-papyrus-browser:visible');
  await page.goto(root+'#resources/papyrus?witness=P46');
  await physical.locator('.db-papyrus-physical').waitFor({timeout:45000});
  const groups=physical.getByRole('combobox',{name:'Source group'});
  await groups.locator('option').first().waitFor({state:'attached',timeout:45000});
  const first=await groups.inputValue(), next=await groups.locator('option').nth(1).getAttribute('value');
  assert.ok(first&&next&&first!==next);
  await physical.locator('.db-papyrus-physical').evaluate(n=>n.dataset.regressionSentinel='retained');
  await physical.getByRole('button',{name:'Next source group'}).click();
  await page.waitForFunction(id=>new URLSearchParams(location.hash.split('?')[1]).get('group')===id,next,{timeout:30000});
  assert.equal(new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('witness'),'P46');
  assert.equal(await groups.inputValue(),next);
  assert.equal(await physical.locator('.db-papyrus-physical').getAttribute('data-regression-sentinel'),'retained','physical Next should not remount the entire witness');
  await page.reload();await groups.locator('option').first().waitFor({state:'attached',timeout:45000});
  assert.equal(await groups.inputValue(),next);
  await physical.getByRole('button',{name:'Previous source group'}).click();
  await page.waitForFunction(id=>new URLSearchParams(location.hash.split('?')[1]).get('group')===id,first,{timeout:30000});
  assert.equal(await groups.inputValue(),first);
  console.log('Large P46 physical Next/Previous, exact witness URL and reload verified');
  await verifyPapyrusPhotoViews(browser,root,page);
 }finally{await context.close()}
}

// Focused photo regression on the actual final root. The publication test above
// exercises the selected-witness source-only route; this checks marker selection,
// a contextual-only photograph, an uncovered verso and one phone gallery control.
export async function verifyPapyrusPhotoViews(browser,root,page){
 const frame=page.frameLocator('#reader'),media=[];const track=r=>{if(r.url().includes('/papyrus/photos/media/'))media.push(r.url())};page.on('request',track);
 try{
  await page.goto(root+'#nt/john/18/31?papyrus=off');
  const marker=frame.locator('.db-ancient-marker[data-ancient-reference~="nt/john/18/31"]').first();
  await marker.waitFor({timeout:45000});
  assert.equal(await frame.locator('.db-papyrus-photo').count(),0);
  assert.equal(media.length,0,'base NT reading must not eagerly fetch papyrus photos');
  await marker.click();
  await frame.locator('#db-ancient-witness-dialog button[data-ancient-witness="P52"][data-ancient-reference="nt/john/18/31"]').click();
  const group=frame.locator('[data-papyrus-group="papyrus/cntr/P52/43018031/1"]'),photo=group.locator('.db-papyrus-photo');
  await photo.locator('svg image').first().waitFor({timeout:45000});await page.waitForURL(/papyrus=P52/);
  assert.equal(await group.locator('[data-papyrus-layer]').count(),4);
  assert.ok(await frame.locator('.db-papyrus-native:visible').count());
  const id='papyrus/cntr/P52/43018031/1/w1';await group.locator('[data-papyrus-layer=original] button[data-source-nodes="'+id+'"]').hover();
  await photo.locator('.db-photo-word.active[data-photo-node="'+id+'"]').waitFor({state:'attached'});
  assert.equal(await photo.locator('.db-photo-word').count(),4);
  await page.goto(root+'#nt/hebrews/1/7?papyrus=P46&papyrusmode=only');
  const p46=frame.locator('[data-papyrus-group="papyrus/cntr/P46/58001007/1"] .db-papyrus-photo');
  await p46.locator('svg image').first().waitFor({timeout:45000});assert.equal(await p46.locator('.db-photo-word').count(),0);
  assert.match(await p46.innerText(),/ΠΥΡΟΣ ΦΛΟΓΑ/);
  const box=(await p46.locator('svg').first().getAttribute('viewBox')).split(' ').map(Number);
  assert.ok(box.every((v,i)=>Math.abs(v-[520,280,255,65][i])<.01),'Hebrews 1:7 page-42 terminal contextual crop only');
  await page.goto(root+'#nt/matthew/26/37?papyrus=P37&papyrusmode=only');
  const p37=frame.locator('[data-papyrus-group="papyrus/cntr/P37/40026037/1"]');
  await p37.locator('.db-papyrus-photo-availability').waitFor({timeout:45000});assert.equal(await p37.locator('.db-papyrus-photo svg').count(),0);assert.equal(await p37.locator('[data-papyrus-layer]').count(),4);
  await page.goto(root+'#nt/matthew/1/1?papyrus=P1&papyrusmode=only');
  const p1=frame.locator('[data-papyrus-group="papyrus/cntr/P1/40001001/1"]'), p1photo=p1.locator('.db-papyrus-photo');
  await p1photo.locator('svg image').first().waitFor({timeout:45000});
  const p1ids=['w1','w2','w3','w4','w8'].map(n=>'papyrus/cntr/P1/40001001/1/'+n);
  assert.deepEqual((await p1photo.locator('.db-photo-word').evaluateAll(ns=>ns.map(n=>n.dataset.photoNode))).sort(),p1ids.sort(),'only independently reviewed P1 source words');
  await p1.locator('[data-papyrus-layer=original] button[data-source-nodes="'+p1ids[0]+'"]').hover();
  await p1photo.locator('.db-photo-word.active[data-photo-node="'+p1ids[0]+'"]').waitFor({state:'attached'});
  await page.goto(root+'#nt/acts/26/7?papyrus=P29&papyrusmode=only');
  const p29=frame.locator('[data-papyrus-group="papyrus/cntr/P29/44026007/1"] .db-papyrus-photo');
  await p29.locator('svg image').first().waitFor({timeout:45000});
  assert.equal(await p29.locator('.db-photo-word').count(),0,'P29 context only: no independently verified word boxes');
  for(const v of [8,20]){
   await page.goto(root+'#nt/acts/26/'+v+'?papyrus=P29&papyrusmode=only');
   const uncovered=frame.locator('[data-papyrus-group="papyrus/cntr/P29/440260'+String(v).padStart(2,'0')+'/1"]');
   await uncovered.locator('.db-papyrus-photo-availability').waitFor({timeout:45000});
   assert.equal(await uncovered.locator('.db-papyrus-photo svg').count(),0);
  }
  console.log('Historical P1 exact admitted source words and P29 verse 7 context-only/held 8 and 20 passed');
 }finally{page.off('request',track)}
 const phone=await browser.newContext({viewport:{width:390,height:850},hasTouch:true,isMobile:true});
 try{
  const p=await phone.newPage(),req=[];p.on('request',r=>{if(r.url().includes('/papyrus/photos/media/'))req.push(r.url())});
  await p.goto(root+'#charts/manuscripts/p52');
  const gallery=p.locator('#db-biblical-manuscripts .db-papyrus-photo:visible');
  await gallery.locator('figure svg image').nth(1).waitFor({timeout:45000});
  assert.equal(await gallery.locator('figure').count(),2);
  assert.ok(req.every(u=>u.endsWith('-thumb.webp')),'catalogue initially fetches thumbnails only');
  const fig=gallery.locator('figure').first();
  await fig.getByRole('button',{name:'Show full leaf',exact:true}).tap();
  await fig.locator('.db-papyrus-photo-full:visible svg image').waitFor();
  assert.equal(await fig.locator(':scope > svg:visible').count(),0);
  await fig.getByRole('button',{name:'Hide full leaf',exact:true}).tap();
  assert.equal(await fig.locator(':scope > svg:visible').count(),1);
  assert.equal(await fig.locator('.db-papyrus-photo-full:visible').count(),0);
 }finally{await phone.close()}
 console.log('Papyrus photograph regression: contextual marker, verified P52 box, partial P46, P37 uncovered verso, mobile lazy full-leaf replacement pass');
}
