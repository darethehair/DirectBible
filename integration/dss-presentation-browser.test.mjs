import assert from 'node:assert/strict';
// This focused check uses the actual generated root and embedded OT reader,
// not a standalone mock. Called from the existing bounded DSS suite.
export async function verifyDssPresentation(p,root){
 const url=h=>new URL(h,root).href,f=p.frameLocator('#reader');
 await p.goto(url('#ot/genesis/1/2?view=range&reading=parallel&dss=4Q2&dsslayers=original,transliteration,literal,direct'));
 const g=f.locator('.db-dss-group').filter({hasText:'4Q2'}).first();
 await g.locator('h3').filter({hasText:'Gen 1:2'}).waitFor({timeout:30000});
 const details=g.locator('.db-dss-notes');
 assert.equal(await details.evaluate(x=>x.open),false);
 assert.doesNotMatch(await g.innerText(),/Source-based AI review|Physical fragment\/column|Native MT comparator|Swete comparator/i);
 const props=()=>g.evaluate(article=>{
   const read=node=>{const s=getComputedStyle(node);return {font:s.fontFamily,size:s.fontSize,style:s.fontStyle,dir:s.direction}};
   const mt=article.closest('main').querySelector('section[data-tradition=mt]');
   const values=Object.fromEntries(['original','transliteration','literal','direct'].map(k=>{const p=article.querySelector('[data-dss-layer="'+k+'"] > p');return [k,{line:read(p),word:read(p.querySelector('.db-dss-word')),native:read(mt.querySelector('.layer-'+k)),text:p.textContent}]}));
   return values;
 });
 let styles=await props();
 for(const k of ['original','transliteration','literal','direct']){
   assert.equal(styles[k].line.font,styles[k].native.font,k+' font differs from native layer');
   assert.equal(styles[k].line.size,styles[k].native.size,k+' size differs from native layer');
   assert.equal(styles[k].word.size,styles[k].line.size,k+' word scaled twice');
   assert.equal(styles[k].word.font,styles[k].line.font,k+' word did not inherit font');
 }
 assert.equal(styles.original.line.dir,'rtl');assert.equal(styles.original.word.style,'normal');assert.equal(styles.transliteration.line.dir,'ltr');
 assert.doesNotMatch(styles.transliteration.text,/[#ε׳]/u);
 assert.match(styles.transliteration.text,/thw wbhw\?/u);
 const expected=await p.evaluate(async()=>{const m=await import(new URL('dss/reader.mjs',location.href));const c=m.createDssReader(),group=(await c.groups('mt/wlc/Gen/1/2','4Q2'))[0];return {ids:group.words.map(w=>String(w.node)),raw:group.words.map(w=>(w.marked||'…')+(w.metadata.after??'')).join('')}});
 assert.deepEqual(await g.locator('[data-dss-layer=original] .db-dss-word').evaluateAll(es=>es.map(x=>x.dataset.sourceNodes)),expected.ids);
 assert.deepEqual(await g.locator('[data-dss-layer=transliteration] .db-dss-word').evaluateAll(es=>es.map(x=>x.dataset.sourceNodes)),expected.ids);
 await details.locator(':scope > summary').click();
 assert.match(await details.innerText(),/Source-based AI review and correction reconciliation complete/);
 assert.match(await details.innerText(),/Native MT comparator: Genesis 1:2/);
 await details.locator('.db-dss-raw-note > summary').click();
 assert.equal(await details.locator('.db-dss-raw').textContent(),expected.raw);
 await details.locator(':scope > summary').click();
 // User's selected Hebrew appearance acts on the same layer as MT. Restore
 // the prior preference; never perturb the remaining reader regressions.
 const prior=await f.locator('#hebrew-size').inputValue(),priorFont=await f.locator('#hebrew-font').inputValue();
 const priorSize=parseFloat(styles.original.line.size);
 await f.locator('#hebrew-size').evaluate(x=>{x.value='150';x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}))});
 await p.waitForTimeout(150);
 styles=await props();
 assert.equal(styles.original.line.size,styles.original.native.size);
 assert.equal(styles.original.word.size,styles.original.line.size);
 if(Number(prior)!==150)assert.notEqual(parseFloat(styles.original.line.size),priorSize);
 const font=f.locator('#hebrew-font');await font.evaluate(x=>{x.value='mono';x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}))});
 styles=await props();assert.match(styles.original.line.font,/DejaVu Sans Mono/i);
 assert.equal(styles.original.line.font,styles.original.native.font);
 await font.evaluate((x,v)=>{x.value=v;x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}))},priorFont);
 await f.locator('#hebrew-size').evaluate((x,v)=>{x.value=v;x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}))},prior);
 console.log('DSS Genesis 1:2 actual 4Q2 typography, source marks, exact linked occurrence IDs and collapsed/reachable provenance pass');
}
