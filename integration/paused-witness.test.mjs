import assert from 'node:assert/strict';
export async function verifyPausedWitness(browser,root){
 for(const width of [390,1280]){
  const c=await browser.newContext({viewport:{width,height:780},serviceWorkers:'block'});
  try{
   const p=await c.newPage();p.on('dialog',d=>d.accept());
   await p.route('**/assets/worker-CQgztgCF.js',r=>r.fulfill({contentType:'text/javascript',body:`
self.onmessage=({data:d})=>{
 if(d.kind==='load')return postMessage({id:d.id,kind:'ready',manifest:{voices:['default'],sampleRate:24000},defaultVoice:'default',defaults:{}});
 if(d.kind==='speak'){postMessage({id:d.id,kind:'frame',frame:new Float32Array(240000)});postMessage({id:d.id,kind:'done'});}
};
`}));
   await p.addInitScript(()=>{window.__spoken=[];const orig=Worker.prototype.postMessage;
    Worker.prototype.postMessage=function(d,...r){if(d?.kind==='speak')window.__spoken.push(d.text);return orig.call(this,d,...r)};
   });
   await p.goto(root+'#ot/genesis/1?view=compact&reading=mt');
   const f=p.frameLocator('#reader');
   await f.locator('#compact-prose section').first().waitFor({timeout:30000});
   await f.locator('.lab-tools').getByRole('button',{name:'Listen',exact:true}).click();
   const d=f.locator('#db-ot-listen[open]'),voice=d.getByRole('combobox',{name:'Narrator'}),read=d.getByRole('combobox',{name:'Read aloud'});
   const groups=()=>voice.locator('optgroup').evaluateAll(g=>g.map(x=>x.label));
   await voice.locator('option[value="db-recorded-mt-pilot"]').waitFor({state:'attached'});
   assert.deepEqual(await groups(),['Live narration','Prerecorded narration','Advanced / legacy recordings']);
   await voice.selectOption('db-recorded-mt-pilot');
   await d.locator('.db-audio-play').click();
   await d.getByText(/Playing Gen 1:1 · Darethehair/).waitFor({timeout:20000});
   await d.getByRole('button',{name:'Next audio verse'}).click();
   await d.getByText(/Playing Gen 1:2 · Darethehair/).waitFor({timeout:20000});
   assert.equal(await read.isDisabled(),true);
   await d.getByRole('button',{name:'Pause',exact:true}).click();
   assert.equal(await read.isEnabled(),true);
   assert.equal(await read.locator('option').count(),4);
   await read.selectOption('english-lxx');
   assert.deepEqual(await groups(),['Live narration','Prerecorded narration','Advanced / legacy recordings']);
   assert.equal(await voice.inputValue(),'db-recorded-mt-pilot');
   await d.locator('[data-audio-region=delivery]').getByText('Unavailable',{exact:true}).waitFor();
   await d.getByRole('button',{name:'Resume',exact:true}).click();
   await d.getByText(/Recorded audio is not ready/).waitFor();
   assert.equal(await p.evaluate(()=>window.__spoken.length),0,'Do not substitute live voice when recorded audio is unavailable');
   await voice.selectOption('');
   await d.getByRole('button',{name:'Resume',exact:true}).click();
   await p.waitForFunction(()=>window.__spoken.length>=2,{},{timeout:20000});
   const speech=await p.evaluate(()=>window.__spoken);
   assert.match(speech[0],/unseen and unprepared/,'switch resumes mapped Gen 1:2 from LXX text');
   await d.getByText(/Playing Gen 1:2 · LXX English/).waitFor({timeout:20000});
   await d.getByRole('button',{name:'Pause',exact:true}).click();
   assert.equal(await read.isEnabled(),true);
   await read.selectOption('english-mt');
   assert.deepEqual(await groups(),['Live narration','Prerecorded narration','Advanced / legacy recordings']);
   await voice.selectOption('db-recorded-mt-pilot');
   await d.getByRole('button',{name:'Resume',exact:true}).click();
   await d.getByText(/Playing Gen 1:2 · Darethehair/).waitFor({timeout:20000});
   await d.getByRole('button',{name:'Pause',exact:true}).click();
   assert.equal(await read.isEnabled(),true);
   assert.equal(await voice.isEnabled(),true);
   assert.equal(await read.locator('option').count(),4);
   await d.getByRole('button',{name:'Stop',exact:true}).click();
   console.log(width,'PASS: recorded MT → live LXX → recorded MT, same mapped verse; selectors remain available after repeated pauses; exact LXX text.');
  } finally{await c.close()}
 }
}
