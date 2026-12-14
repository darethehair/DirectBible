import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser=await chromium.launch({headless:true});
try {
 const page=await browser.newPage();
 const errors=[];
 page.on("pageerror",e=>{errors.push(e.message);console.error("PAGE ERROR",e.message)});
 page.on("console",m=>{if(m.type()==="error")console.error("BROWSER",m.text())});
 page.on("response",r=>{if(r.status()>=400)console.error("HTTP",r.status(),r.url())});
 await page.goto(process.env.DIRECTBIBLE_URL || "http://127.0.0.1:8000/");
 await page.waitForFunction(()=>document.querySelector("#status").textContent==="Loaded from verified snapshot.",{},{timeout:30000});
 assert.match(await page.locator("#passage").innerText(),/In the beginning was the Word/);
 assert.equal(await page.locator("#book option").count(),66);
 async function select(selector,value,expected){
   console.log("Selecting",selector,value,expected);
   await page.selectOption(selector,value);
   await page.waitForFunction(expected=>document.querySelector("#status").textContent==="Loaded from verified snapshot."&&document.querySelector("#passage h2")?.textContent.includes(expected),expected,{timeout:30000});
 }
 await select("#book","genesis","Genesis");
 await select("#tradition","mt","Hebrew MT");
 assert.equal(await page.locator('[data-layer="original"] .layer-text').getAttribute("dir"),"rtl");
 assert.match(await page.locator('[data-layer="original"] .layer-text').innerText(),/בראשית|ב[\u0590-\u05ff]+/u);
 await select("#tradition","lxx","Greek LXX");
 assert.equal(await page.locator('[data-layer="original"] .layer-text').getAttribute("dir"),"ltr");
 await page.locator("#parallel").check();
 await page.waitForFunction(()=>document.querySelector("#status").textContent==="Loaded from verified snapshot."&&document.querySelectorAll("#passage.parallel > div[data-tradition]").length===2);
 for(const side of ["mt","lxx"]){
   const column=page.locator("#passage > [data-tradition="+side+"]");
   assert.ok(await column.locator(".verse-card").count());
   assert.notEqual(await column.locator('.layer[data-layer="direct"] .layer-text').first().innerText(),"Layer unavailable");
 }
 await page.locator('input[data-layer="literal"]').uncheck();
 assert.equal(await page.locator('.layer[data-layer="literal"]:visible').count(),0);
 await page.locator('input[data-layer="literal"]').check();
 await page.locator("#parallel").uncheck();
 await page.waitForFunction(()=>document.querySelector("#status").textContent==="Loaded from verified snapshot."&&!document.querySelector("#passage").classList.contains("parallel"));
 await select("#book","daniel","Daniel");
 await select("#tradition","lxx","Greek LXX");
 await select("#chapter","4","Daniel 4:");
 const suffix=await page.locator("#verse option").evaluateAll(opts=>opts.find(o=>o.textContent==="14a")?.value);
 assert.ok(suffix,"Native Daniel 4:14a missing");
 await select("#verse",suffix,"Daniel 4:14a");
 await page.locator('input[data-layer="literal"]').uncheck();
 assert.equal(await page.locator('.layer[data-layer="literal"]').isVisible(),false);
 await page.locator('input[data-layer="literal"]').check();
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Horizontal overflow");
 await select("#book","john","John");
 assert.deepEqual(errors,[]);
 console.log("Real corpus browser smoke test passed");
}catch(e){for(const p of browser.contexts().flatMap(c=>c.pages())){console.error("Reader status:",await p.locator("#status").textContent().catch(()=>"(missing)"));console.error("Reader URL:",p.url());console.error("Heading:",await p.locator("#passage h2").textContent({timeout:1000}).catch(()=>"(missing)"));}throw e}finally{await browser.close()}
