import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {openSettings} from './reader-settings.test-utils.mjs';

export const readingFaces=[
 ['literata','DirectBible Literata','DirectBible-Literata'],
 ['ebgaramond','DirectBible EB Garamond','DirectBible-EBGaramond'],
 ['atkinson-bundled','DirectBible Atkinson Hyperlegible','DirectBible-AtkinsonHyperlegible'],
];
const routes={
 nt:'#nt/john/1/1?layers=original,transliteration,direct&manuscripts=none',
 ot:'#ot/genesis/1/1?reading=parallel&mtlayers=original,direct&lxxlayers=original,direct&manuscripts=none'
};
const selectors={nt:{font:'#englishFont',line:'#english',original:'#greek',size:'#englishSize',reset:'#resetTypography',ref:'John 1:1'},ot:{font:'#english-font',line:'[data-tradition=mt] .layer-direct',original:'[data-tradition=mt] .layer-original',size:'#english-size',reset:'#reset-fonts',ref:'Genesis 1:1'}};
async function openAppearance(f){
 await openSettings(f);
 if(!await f.locator('#db-english-font-preview').isVisible())await f.locator('.lab-tools').getByRole('button',{name:'Appearance',exact:true}).click();
 await f.locator('#db-english-font-preview').waitFor({state:'visible'});
}
async function checkFace(locator,face){
 assert.ok(await locator.evaluate(async(el,family)=>{
  const doc=el.ownerDocument,fonts=await doc.fonts.load('20px "'+family+'"','In the beginning');
  return getComputedStyle(el).fontFamily.replace(/["']/g,'').split(',')[0]===family&&fonts.some(x=>x.status==='loaded');
 },face),'actual selected reading face loaded and applied: '+face);
}
async function openPublication(page,s,kind){
 const f=page.frameLocator('#reader');
 await openSettings(f);await f.getByRole('button',{name:'PDF / print',exact:true}).click();
 const d=f.locator('#db-publish-dialog');await d.waitFor();
 await d.getByLabel('Verse reference',{exact:true}).fill(s.ref);
 await d.getByLabel('Preset',{exact:true}).selectOption('study');
 if(kind==='ot')await d.getByLabel('Greek LXX',{exact:true}).uncheck();
 const choose=d.getByLabel('English font in export',{exact:true});
 await choose.evaluate(e=>{const enclosing=e.closest('details');if(enclosing)enclosing.open=true});
 assert.equal(await choose.inputValue(),'default','export choice is independent of display');
 return {d,choose};
}
async function checkExport(page,s,kind,[key,family,stem]){
 let {d,choose}=await openPublication(page,s,kind);
 await choose.selectOption(key);
 const pending=page.waitForEvent('popup');await d.getByRole('button',{name:'Preview / print',exact:true}).click();const report=await pending;
 await report.waitForFunction(()=>document.body.textContent.includes('Report not generated:')||[...document.querySelectorAll('button')].some(b=>b.textContent==='Print / Save PDF'&&!b.disabled),null,{timeout:90000});
 assert.ok(!(await report.locator('body').innerText()).includes('Report not generated:'),await report.locator('body').innerText());
 const line=report.locator('body .layers p').last();
 await checkFace(line,'DBReadingEnglish');
 assert.ok(!(await report.locator(kind==='nt'?'[lang=grc]':'.original-mt').first().evaluate(el=>getComputedStyle(el).fontFamily)).includes('DBReadingEnglish'),'original-script export typography preserved');
 const pdf=await report.pdf({preferCSSPageSize:true});assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
 await report.close();await d.getByRole('button',{name:'Cancel',exact:true}).click();await d.waitFor({state:'detached'});
 ({d,choose}=await openPublication(page,s,kind));
 await choose.selectOption(key);
 const dl=page.waitForEvent('download',{timeout:90000});await d.getByRole('button',{name:'Download EPUB',exact:true}).click();
 const out=await (await dl).path();
 const script=`import sys,zipfile,xml.etree.ElementTree as E
from pathlib import Path
with zipfile.ZipFile(sys.argv[1]) as z:
 assert z.read('EPUB/reading-english.ttf')==Path('integration/fonts/'+sys.argv[2]+'.ttf').read_bytes()
 assert b'SIL OPEN FONT LICENSE' in z.read('EPUB/reading-english-license.xhtml')
 assert b'DBReadingEnglish' in z.read('EPUB/style.css')
 assert b'reading-english.ttf' in z.read('EPUB/package.opf')
 E.fromstring(z.read('EPUB/package.opf')); E.fromstring(z.read('EPUB/reading-english-license.xhtml'))
`;
 execFileSync('python3',['-c',script,out,stem],{stdio:'inherit'});
 await d.getByRole('button',{name:'Cancel',exact:true}).click();await d.waitFor({state:'detached'});
}
export async function verifyEnglishReader(page,root,kind,{offline=false,exportFiles=false,allFaces=true}={}){
 const s=selectors[kind];
 await page.goto(root+routes[kind]);if(offline)assert.equal(await page.evaluate(()=>navigator.onLine),false);
 const f=page.frameLocator('#reader'),line=f.locator(s.line).first(),script=f.locator(s.original).first();
 await line.waitFor({state:'visible',timeout:30000});
 await page.waitForFunction(x=>!!document.querySelector('#reader').contentDocument.querySelector(x)?.textContent.trim(),s.line,{timeout:30000});
 const text=await line.textContent(),original=await script.textContent(),originalFont=await script.evaluate(e=>getComputedStyle(e).fontFamily);
 await openAppearance(f);const choose=f.locator(s.font),preview=f.locator('#db-english-font-preview');
 for(const [key,family] of allFaces?readingFaces:[readingFaces[kind==='ot'?1:0]]){
  await choose.selectOption(key);await checkFace(line,family);await checkFace(preview,family);
  assert.equal(await line.textContent(),text);assert.equal(await script.textContent(),original);assert.equal(await script.evaluate(e=>getComputedStyle(e).fontFamily),originalFont);
  const size=f.locator(s.size),n=await size.inputValue();
  await size.evaluate((el,value)=>{el.value=String(Number(value)+5);el.dispatchEvent(new Event('input',{bubbles:true}));},n);
  assert.equal(await choose.inputValue(),key,'size changes retain bundled font choice');
  await checkFace(line,family);
 }
 if(exportFiles){
  // Close Appearance dialog before opening publication. Each release phase
  // tests one export per reader; all faces get actual reader checks.
  const close=f.locator('#labPanel').getByRole('button',{name:'Close',exact:true});
  if(await close.isVisible())await close.click();
  await checkExport(page,s,kind,readingFaces[kind==='ot'?1:2]);
 }
 await openAppearance(f);
 await f.locator(s.reset).click();
 assert.equal(await f.locator(s.font).inputValue(),'default','Reset restores legacy/default font');
 assert.ok(!(await line.evaluate(e=>getComputedStyle(e).fontFamily)).includes('DirectBible '));
}
export async function verifyEnglishFonts(browser,root){
 for(const [kind,width] of [['nt',1280],['ot',390]]){
  const page=await browser.newPage({viewport:{width,height:850}});
  try{await verifyEnglishReader(page,root,kind,{exportFiles:true})}finally{await page.close()}
 }
}
