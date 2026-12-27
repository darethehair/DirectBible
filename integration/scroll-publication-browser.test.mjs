// Exercise the real DirectBible publishing dialogue and files, without photo export.
import assert from 'node:assert/strict';
import {copyFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {openSettings} from './reader-settings.test-utils.mjs';
const LIGHT='From the toil of his life he will see light and be satisfied. And by his knowledge the righteous one, his servant, will establish right for many, and their iniquities he will carry.';
const labels=['Hebrew/Aramaic MT','Greek LXX','Great Isaiah Scroll (1QIsaᵃ)'];
async function openPublisher(p,{settingsOpen=false}={}){
 const f=p.frameLocator('#reader');if(!settingsOpen)await openSettings(f);
 await f.getByRole('button',{name:'PDF / print',exact:true}).click();
 const d=f.locator('#db-publish-dialog');await d.waitFor({state:'visible'});
 // Select an explicit publication reference through the same editable input a reader uses.
 await d.getByLabel('Verse reference',{exact:true}).fill('Isaiah 53:11');return d;
}
async function dialog(p,root){
 await p.goto(root+'#ot/isaiah/53/11?reading=mt');
 return openPublisher(p);
}
async function openStudyOptions(d){
 const panel=d.locator('details').filter({hasText:'Study material and notes'});
 assert.equal(await panel.count(),1);
 if(!await panel.evaluate(e=>e.open))await panel.locator(':scope > summary').click();
 assert.ok(await panel.evaluate(e=>e.open));
}
async function sources(d,enabled){
 for(const label of labels)await d.getByLabel(label,{exact:true}).setChecked(enabled.includes(label));
}
async function preview(p,d){
 const pending=p.waitForEvent('popup');await d.getByRole('button',{name:'Preview / print',exact:true}).click();const q=await pending;
 await q.waitForFunction(()=>document.body.textContent.includes('Report not generated:')||[...document.querySelectorAll('button')].some(x=>x.textContent==='Print / Save PDF'&&!x.disabled),null,{timeout:120000});
 assert.ok(!(await q.locator('body').innerText()).includes('Report not generated:'),'Actual Scroll preview error: '+(await q.locator('body').innerText()).slice(0,600));
 await d.getByRole('button',{name:'Cancel',exact:true}).click();await d.waitFor({state:'detached'});return q;
}
async function checkPdf(q){
 const bytes=await q.pdf({preferCSSPageSize:true,printBackground:true,timeout:120000});assert.equal(bytes.subarray(0,5).toString(),'%PDF-');assert.ok(bytes.length>10000);
}
async function epub(p,d,name,save){
 const ready=p.waitForEvent('download',{timeout:120000});await d.getByRole('button',{name:'Download EPUB',exact:true}).click();const download=await ready;
 const path=await download.path();assert.ok(path);
 const result=JSON.parse(execFileSync('python3',['integration/verify-epub.py',path],{encoding:'utf8',maxBuffer:2*1024*1024}));
 // Ensure no photographs are packaged, and the rights travel with the EPUB
 // even if the person shares it apart from the original application.
 execFileSync('python3',['-c',`import sys,zipfile,xml.etree.ElementTree as E
with zipfile.ZipFile(sys.argv[1]) as z:
    assert not any(n.lower().endswith(('.jpg','.jpeg','.png','.webp','.svg')) for n in z.namelist())
    root=E.fromstring(z.read('EPUB/package.opf'))
    rights=root.find('.//{http://purl.org/dc/elements/1.1/}rights')
    assert rights is not None and 'CC BY-NC 4.0' in rights.text
    text=' '.join(' '.join(E.fromstring(z.read(n)).itertext()) for n in z.namelist() if n.startswith('EPUB/section-') and n.endswith('.xhtml'))
    assert 'Martin G. Abegg Jr.' in text and 'f051578775b77b36164cfa16c402563d7d211a55' in text
`,path],{encoding:'utf8'});
 if(save&&process.env.DIRECTBIBLE_EPUB_DIR){mkdirSync(process.env.DIRECTBIBLE_EPUB_DIR,{recursive:true});copyFileSync(path,join(process.env.DIRECTBIBLE_EPUB_DIR,name+'.epub'))}
 await d.getByRole('button',{name:'Cancel',exact:true}).click();await d.waitFor({state:'detached'});return result;
}
async function noPictures(q){assert.equal(await q.locator('img,svg').count(),0);assert.match(await q.locator('.source-attribution').innerText(),/CC BY-NC 4.0/);assert.match(await q.locator('.source-attribution').innerText(),/Martin G. Abegg Jr./)}
export async function verifyScrollPublication(browser,root){
 for(const width of [1280,390]){
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',acceptDownloads:true});
 const imageRequests=[];
 await context.route(/\/isaiah-scroll\/verse-images\//,r=>{imageRequests.push(r.request().url());return r.abort()});
 try{
  const p=await context.newPage();let d=await dialog(p,root);
  await sources(d,[labels[2]]);
  await d.getByLabel('Preset',{exact:true}).selectOption('study');
  await openStudyOptions(d);await d.getByLabel('Translation notes',{exact:true}).selectOption('yes');
  await d.getByLabel('Word statistics',{exact:true}).selectOption('yes');
  let q=await preview(p,d);
  try{
   assert.equal(await q.locator('.scroll-verse-block').count(),1);
   const values=await q.locator('.scroll-verse-block .layers p > span').allTextContents();
   assert.equal(values.length,4);
   assert.match(values[0],/יראה אור/);assert.match(values[1],/yrʾh ʾwr/);
   assert.match(values[2],/he will see light and be satisfied/);assert.equal(values[3],LIGHT);
   assert.equal(await q.locator('.original-scroll span').getAttribute('dir'),'rtl');
   assert.match(await q.locator('.scroll-verse-block > small').textContent(),/^Column 44, lines 19, 20$/);
   assert.match(await q.locator('.publication-notes').innerText(),/Isaiah 53:11/);
   assert.match(await q.locator('body').innerText(),/Native verse records: 1/);
   assert.ok(await q.locator('.publication-notes a').count()>0);
   assert.ok(await q.locator('.publication-notes a').evaluateAll(xs=>xs.every(a=>document.getElementById(decodeURIComponent(a.hash.slice(1))))));
   await noPictures(q);await checkPdf(q);
  }finally{await q.close()}
  if(width===1280){
   // Mixed independent witnesses: choose Scroll with MT/LXX, never silently force a mapped group.
   d=await dialog(p,root);
   await d.getByLabel('Verse reference').fill('Isaiah 7:14');
   await sources(d,labels);
   assert.equal(await d.getByLabel('OT edition layout',{exact:true}).isVisible(),false);
   await d.getByLabel('Preset',{exact:true}).selectOption('reading');
   q=await preview(p,d);
   try{assert.equal(await q.locator('.ot-reading-paragraph > span[id]').count(),2);assert.equal(await q.locator('.scroll-reading-paragraph > span[id]').count(),1);assert.match(await q.locator('.scroll-reading-paragraph').innerText(),/Immanu-el/);await noPictures(q)}finally{await q.close()}
   // Complete book, independent Scroll count and the one explicit gap, actual PDF.
   d=await dialog(p,root);await sources(d,[labels[2]]);await d.getByLabel('Preset',{exact:true}).selectOption('reading');await d.getByLabel('Verse reference').fill('Isaiah');
   q=await preview(p,d);
   try{assert.equal(await q.locator('.scroll-reading-paragraph > span[id]').count(),1290);assert.equal(await q.locator('.scroll-transcription-gap').count(),1);assert.match(await q.locator('.scroll-transcription-gap').innerText(),/Isaiah 2:10/);assert.equal(await q.locator('.chapter-heading').count(),66);assert.equal(await q.locator('.ot-reading-paragraph,.reading-paragraph').count(),0);await noPictures(q);await checkPdf(q)}finally{await q.close()}
   d=await dialog(p,root);await sources(d,[labels[2]]);await d.getByLabel('Preset',{exact:true}).selectOption('reading');await d.getByLabel('Verse reference').fill('Isaiah');
   const book=await epub(p,d,'Isaiah-Scroll',true);assert.equal(book.scroll,1290);assert.equal(book.scrollGaps,1);assert.equal(book.nt+book.ot,0);assert.equal(book.chapters.length,66);
  }else{
   // Cross the known transcript gap with all four layers and linked notes.
   d=await dialog(p,root);await sources(d,[labels[2]]);await d.getByLabel('Verse reference').fill('Isaiah 2:9-11');await d.getByLabel('Preset',{exact:true}).selectOption('study');await openStudyOptions(d);await d.getByLabel('Translation notes',{exact:true}).selectOption('yes');
   const sample=await epub(p,d,'Isaiah-Scroll-2-9-11',true);
   assert.equal(sample.scroll,2);assert.equal(sample.scrollGaps,1);assert.equal(sample.nt+sample.ot,0);assert.ok(sample.rtl>=2&&sample.internalLinks>=2);assert.match(sample.text,/Isaiah 2:10.*no transcribed text/i);assert.match(sample.text,/And a human bowed down/);assert.match(sample.text,/Yahweh will be exalted alone on that day/);
   d=await dialog(p,root);await sources(d,[labels[2]]);await d.getByLabel('Verse reference').fill('Genesis 1:1');assert.equal(await d.getByLabel(labels[2],{exact:true}).isVisible(),false);
   await d.getByRole('button',{name:'Download EPUB',exact:true}).click();await d.getByRole('status').filter({hasText:/Choose at least one available Scripture source/}).waitFor();await d.getByRole('button',{name:'Cancel',exact:true}).click();
  }
  assert.deepEqual(imageRequests,[],'Scroll text publishing must never request manuscript photographs');
  console.log('Scroll PDF/EPUB independent source, layers, provenance, note links and rights verified at '+width+'px');
 }finally{await context.close()}
 }
}
export async function verifyOfflineScrollPublication(p,root){
 const d=await dialog(p,root);
 assert.equal(await p.evaluate(()=>navigator.onLine),false);
 await sources(d,[labels[2]]);await d.getByLabel('Preset',{exact:true}).selectOption('reading');await d.getByLabel('Verse reference').fill('Isaiah 53:11');
 const q=await preview(p,d);
 try{assert.equal(await q.locator('.scroll-reading-paragraph > span[id]').count(),1);assert.match(await q.locator('.scroll-reading-paragraph').innerText(),/he will see light/);await noPictures(q);await checkPdf(q)}finally{await q.close()}
 // The PDF preview closed, but the original reader and its Settings remain open.
 // Use the same user control again, without reloading/recreating the offline iframe.
 const d2=await openPublisher(p,{settingsOpen:true});await sources(d2,[labels[2]]);await d2.getByLabel('Preset',{exact:true}).selectOption('reading');await d2.getByLabel('Verse reference').fill('Isaiah 2:9-11');
 const x=await epub(p,d2,'offline-scroll',false);assert.equal(x.scroll,2);assert.equal(x.scrollGaps,1);assert.equal(x.nt+x.ot,0);
 console.log('Actual disconnected Isaiah Scroll PDF and EPUB from selective OT+Scroll text pack passed, photographs not downloaded.');
}
