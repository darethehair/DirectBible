import assert from 'node:assert/strict';
export async function verifyBiblicalFamilies(browser,root){
 for(const [w,width] of [['lxx',1280],['mt',390]]){
  const c=await browser.newContext({viewport:{width,height:850},colorScheme:width===390?'dark':'light',serviceWorkers:'block'});
  try{const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(root+'#charts/family-profiles/dbp-zerubbabel-1chr3-19');
   await p.locator('#fp-profile h2').filter({hasText:'Zerubbabel'}).waitFor({timeout:60000});
   await p.locator('#fp-witness').selectOption(w);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const chartHash=await p.evaluate(()=>location.hash),a=p.locator('#fp-profile a[href*="tradition='+w+'"][href*="3%3A19"]').first();
   await a.click();const reader=p.frameLocator('#reader');await reader.getByText(w==='mt'?'And the sons of Pedaiah: Zerubbabel':'And the sons of Salathel: Zorobabel',{exact:false}).first().waitFor({timeout:60000});
   await p.goBack();await p.locator('#fp-profile h2').filter({hasText:'Zerubbabel'}).waitFor({timeout:60000});
   assert.equal(await p.evaluate(()=>location.hash),chartHash);assert.deepEqual(errors,[]);
   console.log('Biblical Families native verse and return verified:',w,width);
  }finally{await c.close()}
 }
}
