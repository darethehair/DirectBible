import assert from 'node:assert/strict';

export async function verifyRecordedMTPilot(browser, base) {
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:780}});
  const p=await context.newPage();
  const requests=[];
  p.on('request',r=>requests.push(r.url()));
  p.on('pageerror',e=>console.error('pageerror:',e.message));
  p.on('dialog',d=>{console.error('unexpected download prompt',d.message());void d.dismiss()});
  const open = async (route) =>{
   await p.goto(base+route);
   const frame=p.frameLocator('#reader');
   await frame.locator('#compact-prose section').first().waitFor({timeout:30000});
   await frame.locator('.lab-tools').getByRole('button',{name:'Listen',exact:true}).click();
   return [frame,frame.locator('#db-ot-listen[open]')];
  };
  let [f,d]=await open('#ot/genesis/1?view=compact&reading=mt');
  const voice=d.getByRole('combobox',{name:'Narrator'});
  await voice.locator('option[value="db-recorded-mt-pilot"]').waitFor({state:'attached'});
  assert.equal(requests.filter(x=>x.endsWith('.opus')).length,0);
  await voice.selectOption('db-recorded-mt-pilot');
  await d.locator('.db-audio-play').click();
  const audio=d.locator('audio');
  await p.waitForTimeout(300);
  await d.getByText(/Playing Gen 1:1 · Darethehair/).waitFor({timeout:15000});
  await audio.evaluate(a=>a.play());
  assert.equal(await audio.evaluate(a=>!a.paused&&a.duration>1),true);
  await d.getByRole('button',{name:'Pause',exact:true}).click();
  assert.equal(await audio.evaluate(a=>a.paused),true);
  await d.getByRole('button',{name:'Resume',exact:true}).click();
  await d.getByRole('button',{name:'Next audio verse'}).click();
  await d.getByText(/Playing Gen 1:2 · Darethehair/).waitFor({timeout:15000});
  await d.getByRole('button',{name:'Stop',exact:true}).click();
  await d.getByRole('button',{name:'Save Genesis 1 MT audio offline'}).click();
  await d.getByText('Genesis 1 MT audio saved offline on this device.').waitFor({timeout:30000});
  const cached=await p.evaluate(async()=> (await (await caches.open('directbible-mt-genesis-pilot-v1')).keys()).length);
  assert.equal(cached,32);
  await context.setOffline(true);
  await d.locator('.db-audio-play').click();
  await d.getByText(/Playing Gen 1:1 · Darethehair/).waitFor({timeout:15000});
  await audio.evaluate(a=>a.play());
  assert.equal(await audio.evaluate(a=>!a.paused&&a.duration>1),true);
  await d.getByRole('button',{name:'Stop',exact:true}).click();
  await context.setOffline(false);
  assert.equal(requests.filter(x=>/streaming-lab.*(?:worker-|onnx|\.wasm)/.test(x)).length,0);
  await p.goto('about:blank');
  [f,d]=await open('#ot/genesis/1?view=compact&reading=lxx');
  assert.equal(await d.getByRole('combobox',{name:'Narrator'}).locator('option[value="db-recorded-mt-pilot"]').count(),0);
  await p.goto('about:blank');
  [f,d]=await open('#ot/genesis/2?view=compact&reading=mt');
  assert.equal(await d.getByRole('combobox',{name:'Narrator'}).locator('option[value="db-recorded-mt-pilot"]').count(),0);
  console.log(width,'PASS: starts actual audio, pause/resume/next, saves 31 offline, plays offline, no model loads, hides for LXX and outside Genesis 1');
  await context.close();
 }
 const fail=await browser.newContext({viewport:{width:390,height:780},serviceWorkers:'block'});
 const p=await fail.newPage(),modelRequests=[];
 p.on('request',r=>{if(/streaming-lab.*(?:worker-|onnx|\.wasm)/.test(r.url()))modelRequests.push(r.url())});
 await p.route('**/ot-recorded-pilot/001.opus',async r=>{
  const exact=await r.fetch(),body=Buffer.from(await exact.body());
  body[body.length-1]^=1;await r.fulfill({response:exact,body});
 });
 await p.goto(base+'#ot/genesis/1?view=compact&reading=mt');
 const f=p.frameLocator('#reader');
 await f.locator('#compact-prose section').first().waitFor({timeout:30000});
 await f.locator('.lab-tools').getByRole('button',{name:'Listen',exact:true}).click();
 const d=f.locator('#db-ot-listen[open]');
 await d.getByRole('combobox',{name:'Narrator'}).selectOption('db-recorded-mt-pilot');
 await d.locator('.db-audio-play').click();
 await d.getByText('The recorded clip did not match this release.').waitFor({timeout:15000});
 assert.equal(await d.locator('audio').evaluate(a=> a.paused&&!a.hasAttribute('src')),true);
 assert.deepEqual(modelRequests,[]);
 console.log('PASS: wrong clip bytes are rejected with no substitution or model download');
 await fail.close();
}
