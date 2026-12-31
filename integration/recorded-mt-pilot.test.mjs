import assert from 'node:assert/strict';
import {openSettings,openNarrationSettings,playback,importGenesisQA,qaGenesisVoice} from './reader-settings.test-utils.mjs';

// The retired pilot's published bytes are preserved as test fixtures, not as
// a narrator choice. Verify migration and the replacement optional ZIP path.
export async function verifyRecordedMTPilot(browser,base){
 for(const width of [390,1280]){
  const c=await browser.newContext({viewport:{width,height:780},serviceWorkers:'block'});
  try{
   const p=await c.newPage(),f=p.frameLocator('#reader'),requests=[];p.on('request',r=>requests.push(r.url()));p.on('dialog',d=>/Import 31 recordings/.test(d.message())?d.accept():d.dismiss());
   await c.addInitScript(()=>{if(!localStorage.getItem('qa-migrated-pilot')){localStorage.setItem('qa-migrated-pilot','1');localStorage.setItem('directbible:recorded-mt-pilot','yes')}});
   await p.goto(base+'#ot/genesis/1?view=compact&reading=mt');await f.locator('#compact-prose section').first().waitFor();
   await openNarrationSettings(f);let panel=f.locator('#db-ot-listen[open]'),voice=panel.getByLabel('Narrator');
   assert.equal(await voice.inputValue(),'db-stream:personal-db-darethehair-mt');
   assert.equal(await voice.locator('option[value="db-recorded-mt-pilot"]').count(),0);
   assert.equal(await panel.getByRole('button',{name:'Save Genesis 1 MT audio offline'}).count(),0);
   assert.equal(await p.evaluate(()=>localStorage.getItem('directbible:recorded-mt-pilot')),null);
   // Legitimately imported third-party/local voice packs remain first-class.
   await importGenesisQA(f,base);assert.equal(await voice.inputValue(),qaGenesisVoice);
   await playback(f,'Narrate').click();await panel.getByText(/Playing Gen 1:1 · Darethehair/).waitFor({timeout:20000});
   const audio=panel.locator('audio');await audio.evaluate(a=>a.play());assert.ok(await audio.evaluate(a=>!a.paused&&a.duration>1));
   await playback(f,'Pause').click();assert.ok(await audio.evaluate(a=>a.paused));
   await playback(f,'Resume').click();await panel.getByRole('button',{name:'Next audio verse'}).click();await panel.getByText(/Playing Gen 1:2 · Darethehair/).waitFor();
   await panel.getByRole('button',{name:'Stop',exact:true}).click();
   await c.setOffline(true);await playback(f,'Narrate').click();await panel.getByText(/Playing Gen 1:1 · Darethehair/).waitFor();
   await audio.evaluate(a=>a.play());assert.ok(await audio.evaluate(a=>!a.paused&&a.duration>1));await panel.getByRole('button',{name:'Stop',exact:true}).click();
   await c.setOffline(false);
   assert.equal(requests.filter(x=>/streaming-lab.*(?:worker-|onnx|\.wasm)/.test(x)).length,0);
   for(const ref of ['#ot/genesis/1?view=compact&reading=lxx','#ot/genesis/2?view=compact&reading=mt']){
    await p.goto('about:blank');await p.goto(base+ref);await f.locator('#compact-prose section').first().waitFor();await openNarrationSettings(f);
    panel=f.locator('#db-ot-listen[open]');voice=panel.getByLabel('Narrator');
    await panel.locator('[data-audio-region=delivery]').getByText('Unavailable',{exact:true}).waitFor();
    assert.equal(await voice.inputValue(),qaGenesisVoice);
    await f.locator('#db-settings > summary').click();await f.locator('#db-settings:not([open])').waitFor();await playback(f,'Narrate').click();await f.locator('#db-settings[open]').waitFor();await panel.getByText(ref.includes('reading=lxx')?/selected recorded voice is unavailable for LXX English/:/selected recorded voice is not ready for this passage/).waitFor();assert.ok(await panel.locator('audio').evaluate(a=>a.paused));assert.equal(await voice.inputValue(),qaGenesisVoice);
   }
   console.log(width,'PASS retired pilot preference migrates; imported 31-verse voice pack plays offline, rejects unavailable witness/chapter without synthesis');
  }finally{await c.close()}
 }
 const c=await browser.newContext({viewport:{width:390,height:780},serviceWorkers:'block'});
 try{
  const p=await c.newPage(),f=p.frameLocator('#reader'),modelRequests=[];p.on('dialog',d=>/Import 31 recordings/.test(d.message())?d.accept():d.dismiss());p.on('request',r=>{if(/streaming-lab.*(?:worker-|onnx|\.wasm)/.test(r.url()))modelRequests.push(r.url())});
  await p.goto(base+'#ot/genesis/1?view=compact&reading=mt');await f.locator('#compact-prose section').first().waitFor();await openNarrationSettings(f);
  await importGenesisQA(f,base,{corrupt:true});assert.equal(await f.locator('#db-ot-listen').getByLabel('Narrator').locator('option[value="'+qaGenesisVoice+'"]').count(),0);
  assert.deepEqual(modelRequests,[]);
  console.log('PASS corrupt recording archive refused before publication to local narrator list');
 }finally{await c.close()}
}
