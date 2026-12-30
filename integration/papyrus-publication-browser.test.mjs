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
  assert.match(await popup.locator('.papyrus-publication').innerText(),/John 18:34.*John 18:35.*John 18:36/s);
  await popup.close();
  const [dl]=await Promise.all([page.waitForEvent('download'),report.getByRole('button',{name:'Download EPUB'}).click()]);
  const path=await dl.path();assert.ok(path);
  execFileSync('python3',['-c',`import zipfile,sys,xml.etree.ElementTree as ET
z=zipfile.ZipFile(sys.argv[1]); p=z.read('EPUB/package.opf').decode()
assert 'CC BY-SA 4.0' in p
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
 }finally{await context.close()}
}
