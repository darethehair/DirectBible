import { chromium } from 'playwright';
import { mkdir,writeFile } from 'node:fs/promises';
const out='visual-audit';
await mkdir(out,{recursive:true});
const browser=await chromium.launch();
const report=[];
try{
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const page=await browser.newPage({viewport});
  await page.goto(process.env.DIRECTBIBLE_URL || "http://127.0.0.1:8000/");
  await page.locator('#resume').click();
  const frame=page.frameLocator('#reader');
  for(const theme of ['light','dark']){
   for(const edition of ['nt','ot']){
    const nt=edition==='nt',book=nt?'John':'Genesis',ref=nt?'#ref':'#passage-query';
    await page.evaluate(({book,theme})=>{
      const t=document.querySelector('#shared-theme');t.value=theme;t.dispatchEvent(new Event('change',{bubbles:true}));
      document.querySelector('#reference').value=book+' 1:1';document.querySelector('#lookup').requestSubmit();
    },{book,theme});
    await frame.locator(ref).waitFor({timeout:120000});
    await page.waitForFunction(edition=>document.querySelector('#lookup-status').textContent.includes(edition.toUpperCase()+' reader.'),edition,{timeout:120000});
    for(const mode of ['study','chapter','compact','range']){
     if(mode==='range'){
       await frame.locator(ref).fill(book+' 1:1-2');
       await (nt?frame.locator('#refForm').getByRole('button',{name:'Go',exact:true}):frame.locator('#find-passage')).click();
     }else await frame.locator((nt?'[data-mode=':'[data-view=')+'"'+mode+'"]').click();
     const target=nt?({study:'#verseCard',chapter:'#chapterReading',compact:'#compactReading',range:'#rangeReading'}[mode]):(mode==='compact'?'#compact-prose':'.study-card main');
     await frame.locator(target).first().waitFor({state:'visible',timeout:120000});
     await page.evaluate(()=>document.querySelector('#reader').contentWindow.scrollTo(0,0));
     await page.waitForTimeout(300);
     const name=viewport.width+'-'+theme+'-'+edition+'-'+mode;
     await page.screenshot({path:out+'/'+name+'.png'});
     const metrics=await page.evaluate(()=>{
       const d=document.querySelector('#reader').contentDocument;
       const get=s=>{const e=d.querySelector(s);if(!e)return null;const b=e.getBoundingClientRect(),c=d.defaultView.getComputedStyle(e);return {x:b.x,y:b.y,w:b.width,h:b.height,font:c.fontSize,color:c.color,background:c.backgroundColor}};
       return {header:get('header'),lookup:get('#refForm, .passage-search'),reading:get('#verseCard:not([hidden]),#chapterReading,#compact-prose:not([hidden]),.study-card'),overflow:d.documentElement.scrollWidth>d.defaultView.innerWidth,visibleButtons:[...d.querySelectorAll('button')].filter(e=>e.getBoundingClientRect().height>0).slice(0,25).map(e=>e.textContent.trim())};
     });
     report.push({name,...metrics});
    }
   }
  }
  await page.close();
 }
}finally{await writeFile(out+'/metrics.json',JSON.stringify(report,null,2));await browser.close()}
