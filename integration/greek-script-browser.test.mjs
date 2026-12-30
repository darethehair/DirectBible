import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {copyFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {openSettings} from './reader-settings.test-utils.mjs';

const routes={nt:'#nt/john/1/1?layers=original,transliteration,direct&manuscripts=none',lxx:'#ot/genesis/1/1?reading=parallel&mtlayers=original,direct&lxxlayers=original,transliteration,direct&manuscripts=none'};
const selectors={nt:'#greek',lxx:'[data-tradition=lxx] .layer-original'};
async function checkFont(locator,{timeout=10000}={}){
 await locator.waitFor({state:'visible',timeout:30000});
 // The selection and route restoration may precede final style application.
 // Require the same real loaded face AND computed family; never accept a fallback.
 const deadline=Date.now()+timeout;
 let observed;
 do{
  observed=await locator.evaluate(async el=>{
   const doc=el.ownerDocument,loaded=await doc.fonts.load('20px DBManuscriptGreek','Ἐν ἀρχῇ');
   return {loaded:loaded.some(f=>f.status==='loaded'),family:getComputedStyle(el).fontFamily,
    faces:loaded.map(f=>({family:f.family,status:f.status})),
    script:doc.documentElement.dataset.dbGreekScript||null,
    choice:doc.getElementById('db-greek-script')?.value||null,url:doc.URL};
  });
  if(observed.loaded&&observed.family.startsWith('DBManuscriptGreek'))return;
  if(Date.now()>=deadline)break;
  await new Promise(resolve=>setTimeout(resolve,100));
 }while(true);
 assert.fail('actual majuscule font loaded and applied: '+JSON.stringify(observed));
}
async function openPublication(page,ref,edition,mode='study'){
 const f=page.frameLocator('#reader');await openSettings(f);
 await f.getByRole('button',{name:'PDF / print',exact:true}).click();
 const d=f.locator('#db-publish-dialog');await d.waitFor();
 await d.getByLabel('Verse reference',{exact:true}).fill(ref);
 await d.getByLabel('Preset',{exact:true}).selectOption(mode);
 if(edition==='lxx'){
  await d.getByLabel('Hebrew/Aramaic MT',{exact:true}).uncheck();
  await d.getByLabel('Greek LXX',{exact:true}).check();
 }
 if(mode==='reading'){
  await d.getByLabel('Original language',{exact:true}).check();
  await d.getByLabel('Direct English',{exact:true}).uncheck();
 }
 const choice=d.getByLabel('Greek script in export',{exact:true});
 await choice.evaluate(e=>{const details=e.closest('details');if(details)details.open=true});
 assert.equal(await choice.inputValue(),'polytonic');
 await choice.selectOption('majuscule');
 return d;
}
async function publication(page,edition,source,save){
 const ref=edition==='nt'?'John 1:1':'Genesis 1:1';
 let d=await openPublication(page,ref,edition,'reading');
 const popup=page.waitForEvent('popup');await d.getByRole('button',{name:'Preview / print',exact:true}).click();const report=await popup;
 await report.waitForFunction(()=>document.body.textContent.includes('Report not generated:')||[...document.querySelectorAll('button')].some(b=>b.textContent==='Print / Save PDF'&&!b.disabled),null,{timeout:120000});
 assert.ok(!(await report.locator('body').innerText()).includes('Report not generated:'),await report.locator('body').innerText());
 const span=report.locator('.greek-majuscule-export').first();await checkFont(span);
 assert.equal((await span.textContent()).trim(),source.trim(),'PDF preserves source Unicode');
 const pdf=await report.pdf({preferCSSPageSize:true});assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
 if(save&&process.env.DIRECTBIBLE_GREEK_OUTPUT){mkdirSync(process.env.DIRECTBIBLE_GREEK_OUTPUT,{recursive:true});const {writeFileSync}=await import('node:fs');writeFileSync(join(process.env.DIRECTBIBLE_GREEK_OUTPUT,edition+'.pdf'),pdf)}
 await report.close();await d.getByRole('button',{name:'Cancel',exact:true}).click();await d.waitFor({state:'detached'});
 d=await openPublication(page,ref,edition);
 const pending=page.waitForEvent('download',{timeout:120000});await d.getByRole('button',{name:'Download EPUB',exact:true}).click();
 const file=await (await pending).path();
 const result=JSON.parse(execFileSync('python3',['integration/verify-epub.py',file],{encoding:'utf8'}));assert.ok(result);
 execFileSync('python3',['-c',`import sys,zipfile,xml.etree.ElementTree as E
from pathlib import Path
with zipfile.ZipFile(sys.argv[1]) as z:
 assert z.read('EPUB/DirectBible-ManuscriptGreek.ttf')==Path('integration/fonts/DirectBible-ManuscriptGreek.ttf').read_bytes()
 assert b'SIL OPEN FONT LICENSE' in z.read('EPUB/greek-majuscule-license.xhtml')
 assert b'font/ttf' in z.read('EPUB/package.opf')
 assert b'DBManuscriptGreek' in z.read('EPUB/style.css')
 spans=[n for f in z.namelist() if f.startswith('EPUB/section-') for n in E.fromstring(z.read(f)).iter() if n.get('class')=='greek-majuscule-export']
 assert spans and ''.join(spans[0].itertext()).strip()==sys.argv[2].strip()
`,file,source],{encoding:'utf8'});
 if(save&&process.env.DIRECTBIBLE_GREEK_OUTPUT)copyFileSync(file,join(process.env.DIRECTBIBLE_GREEK_OUTPUT,edition+'.epub'));
 if(save&&process.env.DIRECTBIBLE_EPUB_DIR){mkdirSync(process.env.DIRECTBIBLE_EPUB_DIR,{recursive:true});copyFileSync(file,join(process.env.DIRECTBIBLE_EPUB_DIR,'Greek-majuscule-'+edition+'.epub'))}
 await d.getByRole('button',{name:'Cancel',exact:true}).click();await d.waitFor({state:'detached'});
}
export async function verifyGreekReader(page,root,edition,{offline=false,exportFiles=true,save=false}={}){
 await page.goto(root+routes[edition]+'&greekscript=polytonic');
 if(offline)assert.equal(await page.evaluate(()=>navigator.onLine),false);
 const f=page.frameLocator('#reader'),line=f.locator(selectors[edition]).first();
 await line.waitFor({state:'visible',timeout:30000});
 await page.waitForFunction(s=>!!document.querySelector('#reader').contentDocument.querySelector(s)?.textContent.trim(),selectors[edition],{timeout:30000});
 const original=await line.textContent(),links=await line.locator('[data-token],[data-ids]').evaluateAll(xs=>xs.map(x=>[x.getAttribute('data-token'),x.getAttribute('data-ids'),x.textContent]));
 assert.ok(links.length,'linked Greek words must be present');
 const mt=edition==='lxx'?f.locator('[data-tradition=mt] .layer-original').first():null;
 const mtText=mt?await mt.textContent():null;
 await openSettings(f);await f.locator('.lab-tools').getByRole('button',{name:'Appearance',exact:true}).click();
 const choose=f.getByLabel('Greek script',{exact:true});await choose.waitFor();
 assert.equal(await choose.inputValue(),'polytonic');
 await choose.selectOption('majuscule');await checkFont(line);
 assert.equal(await line.textContent(),original);assert.deepEqual(await line.locator('[data-token],[data-ids]').evaluateAll(xs=>xs.map(x=>[x.getAttribute('data-token'),x.getAttribute('data-ids'),x.textContent])),links);
 if(mt)assert.equal(await mt.textContent(),mtText);
 await page.waitForFunction(()=>new URLSearchParams(location.hash.split('?')[1]).get('greekscript')==='majuscule');
 await choose.selectOption('polytonic');assert.ok(!(await line.evaluate(e=>getComputedStyle(e).fontFamily)).startsWith('DBManuscriptGreek'));
 await choose.selectOption('majuscule');
 await f.locator('#labPanel').getByRole('button',{name:'Close',exact:true}).click();
 await page.reload();await checkFont(line);assert.equal(await line.textContent(),original);
 if(save&&process.env.DIRECTBIBLE_GREEK_OUTPUT){mkdirSync(process.env.DIRECTBIBLE_GREEK_OUTPUT,{recursive:true});await line.screenshot({path:join(process.env.DIRECTBIBLE_GREEK_OUTPUT,edition+'.png')})}
 // Compact original reading keeps the font but never substitutes text.
 const route=routes[edition].replace('/1/1?','/1?')+'&view=compact&text=original&greekscript=majuscule';
 await page.goto(root+route);
 const compact=f.locator(edition==='nt'?'#compactReading .compact-text[lang=grc]':'#compact-prose .db-compact-source[lang=grc]').first();
 await checkFont(compact);assert.ok((await compact.textContent()).includes(original.trim().split(' ')[0]));
 await f.getByRole('button',{name:'Chapter',exact:true}).click();
 await checkFont(f.locator(edition==='nt'?'#chapterReading .cv-greek':'body.chapter-mode [data-tradition=lxx] .layer-original').first());
 // Leave chapter mode for publication and restore original verse.
 await page.goto(root+routes[edition]+'&greekscript=majuscule');await checkFont(line);
 if(exportFiles)await publication(page,edition,original,save);
}
export async function verifyGreekScripts(browser,root){
 for(const width of [1280,390]){
  const c=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',acceptDownloads:true});
  try{
   const page=await c.newPage();
   for(const edition of ['nt','lxx'])await verifyGreekReader(page,root,edition,{exportFiles:width===1280,save:width===1280});
   await page.goto(root+'#verses?'+new URLSearchParams({ref:'Genesis 1:1, John 1:1',reading:'parallel',mtlayers:'original,direct',lxxlayers:'original,direct',ntlayers:'original,direct',greekscript:'majuscule',scroll:'off'}));
   const lxx=page.locator('#cc-cards [data-native-kind=lxx] .layer-original').first(),nt=page.locator('#cc-cards [data-native-kind=nt] [data-layer=original] p').first();
   await checkFont(lxx);await checkFont(nt);
  }finally{await c.close()}
 }
 console.log('Greek majuscule: both native readers, compact, mixed Verses, font-backed PDF and EPUB verified');
}
