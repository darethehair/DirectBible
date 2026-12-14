const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1200,height:900},serviceWorkers:'block'});
  await page.route('https://s3.amazonaws.com/**',r=>r.abort());
  let requests=0;
  // Use the real pinned line index and deterministic mock photographs.
  // External photo uptime is not a prerequisite for the UI regression.
  await page.route('https://theosislibrary.com/assets/scans/sinaiticus-folios/**',r=>{
   requests++;return r.fulfill({contentType:'image/svg+xml',headers:{'access-control-allow-origin':'*'},body:'<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000"><rect width="1000" height="1000" fill="white"/></svg>'});
  });
  const data=JSON.parse(fs.readFileSync('manuscript-engine/data/luke.json','utf8'));
  const expected=[...new Set(['24:33','24:34'].flatMap(k=>data.verses[k].groups.map(g=>g.page)))];
  assert.ok(expected.length);
  await page.goto('http://localhost:8765/#range='+encodeURIComponent('Luke 24:33-34'));
  await page.locator('#rangeReading .range-verse').first().waitFor();
  assert.equal(await page.locator('#rangeReading .range-verse').count(),2);
  assert.equal(await page.locator('#rangeManuscriptPanel').isVisible(),false);
  assert.equal(requests,0);
  await page.locator('#showRangeManuscript').check();
  const panel=page.locator('#rangeManuscriptPanel');
  await panel.locator('[data-manuscript-page]').first().waitFor({timeout:30000});
  assert.deepEqual(await panel.locator('[data-manuscript-page]').evaluateAll(ns=>ns.map(n=>n.dataset.manuscriptPage)),expected);
  assert.match(await panel.innerText(),/2 of 2 selected verses/);
  const groups=new Map();
  for(const key of ['24:33','24:34'])for(const g of data.verses[key].groups){
   const id=g.page+'|'+g.column;if(!groups.has(id))groups.set(id,new Set());
   for(const line of g.lines)groups.get(id).add(line);
  }
  let count=0;
  for(const lines of groups.values()){let prev=-2;for(const line of [...lines].sort((a,b)=>a-b)){if(line!==prev+1)count++;prev=line;}}
  assert.equal(await panel.locator('.ms-crop').count(),count);
  await panel.locator('.ms-crop').first().click();
  await page.locator('.ms-dialog[open]').waitFor();
  await page.locator('.ms-dialog').getByRole('button',{name:'Close',exact:true}).click();
  await page.locator('#showRangeManuscript').uncheck();
  assert.equal(await panel.isVisible(),false);
  await page.locator('#rangeReading [data-range-study]').first().click();
  await page.locator('#studyView').waitFor();
  await page.locator('#showManuscript').check();
  await page.locator('#manuscriptPanel [data-manuscript-page]').first().waitFor({timeout:30000});
  assert.equal(await panel.isVisible(),false);
  console.log('PASS: Luke 24:33-34 range, real line union, page opening, toggle and return to Study');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
