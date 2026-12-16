import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.DIRECTBIBLE_URL;
const browser=await chromium.launch();
try{
 const context=await browser.newContext(),page=await context.newPage();
 await page.goto(new URL('nt/reader-lab.html',base).href);
 await page.evaluate(async()=>{await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready});
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:120000});
 const cached=await page.evaluate(async()=>{const keys=await caches.keys();const cache=await caches.open(keys.find(k=>k.endsWith('-pin1')));return (await cache.keys()).map(r=>r.url)});
 assert.equal(cached.filter(u=>/\/data\/[^/]+\/\d+\.json\.gz$/.test(u)).length,260);
 await context.setOffline(true);
 await page.reload();
 await page.locator('#ref').fill('John 1:1');
 await page.locator('#refForm').getByRole('button',{name:'Go',exact:true}).click();
 await page.getByText('In the beginning was the Word, and the Word was with God, and the Word was God.',{exact:false}).first().waitFor({timeout:60000});
 console.log('Project-path offline NT: all 260 compressed chapters cached; reader works offline.');
}finally{await browser.close()}
