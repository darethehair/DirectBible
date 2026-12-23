import assert from 'node:assert/strict';
export async function verifyUnavailableNarrator(b,root,includeMissing=true){
 for(const [route,id,witness] of [
  ['ot/genesis/1?view=compact&reading=lxx','db-bookpack:personal-db-darethehair-mt','LXX'],
  ['ot/genesis/1?view=compact&reading=lxx','db-stream:personal-db-darethehair-mt','LXX']]){
  const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});
  try{
   await c.addInitScript(()=>localStorage.setItem('directbible.controls.collapsed','true'));
   const p=await c.newPage(),f=p.frameLocator('#reader');
   let model=0,media=0;p.on('request',r=>{if(r.url().includes('worker-CQgztgCF.js'))model++;if(r.url().endsWith('.opus'))media++});
   await p.goto(root+'#'+route);await f.locator('#compact-prose').getByRole('heading',{name:'Greek LXX',exact:true}).waitFor({timeout:60000});
   const s=f.locator('#db-settings'),panel=f.locator('#db-ot-listen'),bar=f.locator('#db-reading-bar');await s.locator(':scope > summary').click();await f.locator('#db-ot-voice-launch').click();
   const voice=panel.getByLabel('Narrator'),source=panel.getByLabel('Read aloud');assert.equal(await source.inputValue(),'english-lxx');
   await voice.selectOption(id);assert.equal(await voice.inputValue(),id);
   await s.locator(':scope > summary').click();await f.locator('#db-settings:not([open])').waitFor();await f.locator('#db-ot-quick-play').click();
   await f.locator('#db-settings[open]').waitFor();await f.locator('#db-ot-listen[open]').waitFor();assert.ok(await voice.isVisible());assert.ok(await f.locator('#db-ot-quick-play').isVisible());
   await panel.getByText(/selected recorded voice is unavailable for LXX English/).first().waitFor();assert.equal(await voice.inputValue(),id);assert.equal(await source.inputValue(),'english-lxx');assert.equal(model,0);assert.equal(media,0);
   console.log(witness,id,'PASS: revealed Settings and Narration; no voice or witness substitution');
  }finally{await c.close()}
 }
 if(!includeMissing)return;
 for(const [route,launch,select,chosen,play,status] of [
  ['ot/psalms/1?view=compact&reading=mt','#db-ot-voice-launch','#db-ot-listen label:has-text("Narrator") select','qa-missing-voice','#db-ot-quick-play','#db-ot-listen'],
  ['nt/jude/1/1','#db-nt-quick-launch','#db-narrator-choice','db-live:qa-missing-voice','#db-audio-quick','#audioStatus']]){
  const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});
  try{
   await c.addInitScript(()=>{localStorage.setItem('directbible.controls.collapsed','true');localStorage.setItem('directbible:saved-english-profile','qa-missing-voice');localStorage.setItem('dgt-audio-narrator','live-english')});
   const p=await c.newPage(),f=p.frameLocator('#reader');let model=0;p.on('request',r=>{if(r.url().includes('worker-CQgztgCF.js'))model++});
   await p.goto(root+'#'+route);const s=f.locator('#db-settings');await s.waitFor({timeout:60000});await s.locator(':scope > summary').click();await f.locator(launch).click();
   await f.locator(select).selectOption(chosen);await s.locator(':scope > summary').click();await f.locator('#db-settings:not([open])').waitFor();await f.locator(play).click();
   await f.locator('#db-settings[open]').waitFor();await f.locator(status).getByText(/Saved live voice unavailable/).waitFor();assert.ok(await f.locator(select).isVisible());assert.equal(await f.locator(select).inputValue(),chosen);assert.equal(model,0);
   console.log(route,'PASS: missing live voice revealed without replacement');
  }finally{await c.close()}
 }
}
