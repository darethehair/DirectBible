import {chromium} from "playwright";
import assert from "node:assert/strict";
const browser=await chromium.launch({headless:true});
try {
 const page=await browser.newPage();
 const errors=[];
 page.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
 await page.goto("http://127.0.0.1:8000/");
 const frame=page.frameLocator("#reader");
 await frame.locator("#book option[value=john]").waitFor({state:"attached",timeout:60000});
 await frame.locator("#ref").fill("John 1:1");
 await frame.locator("#refForm button").click();
 await frame.locator("body").getByText("In the beginning was the Word, and the Word was with God, and the Word was God.",{exact:false}).first().waitFor({timeout:60000});
 assert.ok(await frame.locator(".align-token").count(),"Original NT alignment missing");
 await page.locator("#ot").click();
 await frame.locator("#book-select").waitFor({state:"visible",timeout:120000});
 await frame.locator("#passage-query").fill("Genesis 1:1");
 await frame.locator("#find-passage").click();
 await frame.locator(".study-card [data-tradition=mt] .layer-original").first().waitFor({timeout:120000});
 await frame.locator(".study-card [data-tradition=lxx] .layer-original").first().waitFor({timeout:120000});
 assert.ok(await frame.locator(".study-card button[data-token]").count(),"Original OT alignment missing");
 await page.locator("#nt").click();
 await frame.locator("#ref").waitFor({timeout:60000});
 assert.deepEqual(errors,[]);
 console.log("Existing NT and OT readers loaded and navigated through DirectBible");
}finally{await browser.close()}
