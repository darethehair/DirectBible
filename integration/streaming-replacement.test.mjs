import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base=process.env.DIRECTBIBLE_URL;
assert(base);
const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try{
 const context=await browser.newContext();
 for(const lang of ['english','hebrew']){
  const page=await context.newPage();
  page.on('pageerror',e=>console.error('Browser error:',e.message));
  const seen=[];
  page.on('request',r=>{if(/phonemizer-source-pinned|espeak-ng.*wasm/.test(r.url()))seen.push(r.url())});
  await page.goto(new URL('nt/streaming-lab/index.html',base).href);
  await page.locator('#language').selectOption(lang);
  await page.locator('#mode').selectOption('single');
  await page.waitForFunction(()=>!document.querySelector('#preflightStatus').textContent.includes('Checking'));
  if(await page.locator('#overrideRisk').isVisible())await page.locator('#overrideRisk').check();
  await page.locator('#load').click({timeout:30000});
  await page.waitForFunction(()=>/Ready in|Load failed:/.test(document.querySelector('#status').textContent),{},{timeout:480000});
  const status=await page.locator('#status').textContent();
  console.log(lang,status);assert.match(status,/^Ready in/);
  await page.locator('#sample').selectOption('custom');
  await page.locator('#custom').fill(lang==='english'?'Jesus said, I am the way.':'שלום Jesus');
  await page.locator('#play').click();
  await page.waitForFunction(()=>/finished|Speech error:/.test(document.querySelector('#metrics').textContent),{},{timeout:240000});
  const metrics=await page.locator('#metrics').textContent();console.log(lang,metrics,seen);
  assert.match(metrics,/finished/);
  assert.match(metrics,/generated [1-9]/);
  assert(!seen.some(u=>/espeak-ng.*wasm/.test(u)));
  if(lang==='hebrew')assert(seen.some(u=>u.includes('phonemizer-source-pinned')));
  await page.close();
 }
}finally{await browser.close()}
