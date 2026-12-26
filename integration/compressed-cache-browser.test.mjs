import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch();
try {
  const context=await browser.newContext();
  const page=await context.newPage();
  const base=process.env.DIRECTBIBLE_URL || 'http://127.0.0.1:8000/';
  await page.goto(new URL('nt/reader-lab.html',base).href);
  await page.evaluate(async()=>{await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready});
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const keys=await page.evaluate(async()=>{const names=await caches.keys();const name=names.find(x=>x.endsWith('-gzip1'));if(!name)throw Error('Compressed cache missing');return (await (await caches.open(name)).keys()).map(x=>x.url)});
  assert.equal(keys.filter(x=>/\/data\/[^/]+\/\d+\.json\.gz$/.test(x)).length,260);
  assert.equal(keys.filter(x=>/\/data\/[^/]+\/\d+\.json$/.test(x)).length,0);
  await context.setOffline(true);
  await page.reload();
  await page.locator('#ref').fill('John 1:1');
  await page.locator('#refForm').getByRole('button',{name:'Go',exact:true}).click();
  await page.getByText('In the beginning was the Word, and the Word was with God, and the Word was God.',{exact:false}).first().waitFor({timeout:60000});
  console.log('Compressed offline cache: all 260 chapters and offline reader verified');
} finally {await browser.close()}
