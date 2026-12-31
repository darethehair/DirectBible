import assert from 'node:assert/strict';
// No third-party binary or speech service is requested in routine CI. The
// separate private actual-pinned synthetic microphone run verifies inference.
export async function verifyVoiceCommands(browser,root){
 for(const width of [1280,390]){
  const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block',colorScheme:width===390?'dark':'light'});
  try{
   const p=await c.newPage(),external=[];
   await p.route('https://raw.githubusercontent.com/dkaraush/tinyasr/**',r=>{external.push(r.request().url());return r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},body:'intentionally incorrect fixture bytes'})});
   await p.goto(root+'#resources',{waitUntil:'domcontentloaded'});
   const dlg=p.locator('#db-voice-command'),f=p.frameLocator('#reader');
   const openResource=async()=>{await p.locator('#db-resources #db-voice-command-launch').click();await dlg.waitFor()};
   const openReader=async()=>{const settings=f.locator('#db-settings');await settings.waitFor({state:'attached'});if(!await settings.evaluate(n=>n.open))await settings.locator(':scope>summary').click();await f.locator('#db-settings-tools #db-voice-command-launch').click();await dlg.waitFor()};
   const command=async(text)=>{await dlg.locator('#db-vc-text').fill(text);await dlg.locator('#db-vc-review').click();assert.ok(await dlg.locator('#db-vc-run').isEnabled());await dlg.locator('#db-vc-run').click()};
   await openResource();assert.equal(external.length,0,'no startup or opening network request');
   const help=dlg.locator('details').first();await help.locator('summary').click();
   await help.getByRole('button',{name:'Open John chapter three verse sixteen',exact:true}).click();
   assert.equal(await dlg.locator('#db-vc-text').inputValue(),'Open John chapter three verse sixteen');
   assert.ok(await dlg.locator('#db-vc-run').isEnabled());
   assert.equal(await p.evaluate(()=>location.hash),'#resources','help template must not execute');
   await help.locator('summary').click();

   assert.ok(await dlg.locator('#db-vc-record').isDisabled());
   await dlg.locator('#db-vc-setup').click();
   await p.waitForFunction(()=>/Incomplete asset|exceeds declared size|size\/hash mismatch/.test(document.querySelector('#db-vc-status').textContent));
   assert.equal(external.length,1,'hash/size failure stops download');
   assert.ok(await dlg.locator('#db-vc-record').isDisabled(),'corrupt model cannot enable microphone');
   await dlg.locator('#db-vc-remove').click();await p.waitForFunction(()=>document.querySelector('#db-vc-assets').textContent==='Recognizer removed.');
   // Existing real native controls, not a simulated command state.
   await command('Open John chapter three verse sixteen');await p.waitForURL(/#nt\/john\/3\/16(?:\?|$)/,{timeout:60000});
   await openReader();await command('Next verse');await p.waitForURL(/#nt\/john\/3\/17(?:\?|$)/,{timeout:30000});
   await openReader();await command('Show transliteration for NT');await dlg.waitFor({state:'hidden'});
   assert.ok((await f.locator('input[data-layer="translit"]').evaluateAll(nodes=>nodes.map(n=>n.checked))).every(Boolean));
   await openReader();await command('Set English font size 150 percent');await dlg.waitFor({state:'hidden'});
   assert.equal(await f.locator('#englishSize').inputValue(),'150');
   await openReader();await command('Compact mode');await p.waitForURL(/#nt\/john\/3\?view=compact(?:&|$)/,{timeout:30000});
   await openReader();await command('Set one column');await dlg.waitFor({state:'hidden'});
   assert.equal(await f.locator('#db-reading-columns [data-columns="1"]').getAttribute('aria-pressed'),'true');
   await openReader();await command('Next chapter');await p.waitForURL(/#nt\/john\/4\?view=compact(?:&|$)/,{timeout:30000});
   await openReader();await command('Previous chapter');await p.waitForURL(/#nt\/john\/3\?view=compact(?:&|$)/,{timeout:30000});
   await openReader();await command('Open Genesis chapter one verse two');await p.waitForURL(/#ot\/genesis\/1\/2(?:\?|$)/,{timeout:60000});
   await openReader();await command('Hide transliteration for MT');await dlg.waitFor({state:'hidden'});
   assert.equal(await f.locator('input[data-toggle="mt.transliteration"]').isChecked(),false);
   await openReader();await command('Set English font size 150 percent');await dlg.waitFor({state:'hidden'});
   assert.equal(await f.locator('#english-size').inputValue(),'150');
   await openReader();await command('Hide LXX');await dlg.waitFor({state:'hidden'});
   assert.equal(await f.locator('#reading-mode').inputValue(),'mt');
   await openReader();await command('Hide MT');await p.waitForFunction(()=>document.querySelector('#db-vc-preview').textContent.includes('Keep at least one witness'));
   assert.equal(await f.locator('#reading-mode').inputValue(),'mt');await dlg.locator('#db-vc-close').click();
   await openReader();await dlg.locator('#db-vc-text').fill('Show LXX');
   // Emulate the root URL's debounced catch-up while the actual MT passage,
   // mode and witness selection are unchanged. Previously this lost the
   // reviewed command with a blank dialog (compressed mobile race).
   await p.evaluate(()=>{const [path,q='']=location.hash.split('?'),params=new URLSearchParams(q);
    params.delete('reading');history.replaceState(history.state,'',location.pathname+path+'?'+params);
    document.querySelector('#db-vc-review').click();
    params.set('reading','mt');history.replaceState(history.state,'',location.pathname+path+'?'+params);
   });
   assert.ok(await dlg.locator('#db-vc-run').isEnabled());await dlg.locator('#db-vc-run').click();await dlg.waitFor({state:'hidden'});
   assert.equal(await f.locator('#reading-mode').inputValue(),'parallel');
   // A real native state change (rather than URL normalization) must still
   // require review again; no stale command silently hides or shows a witness.
   await openReader();await dlg.locator('#db-vc-text').fill('Show LXX');await dlg.locator('#db-vc-review').click();
   await p.evaluate(()=>{const d=document.querySelector('#reader').contentDocument;
    const b=['db-reading-lxx','db-dss-reading-lxx','db-native-reading-lxx'].map(id=>d.getElementById(id)).find(n=>n&&n.getClientRects().length);
    if(!b||!b.checked)throw Error('Expected selected LXX control');b.checked=false;b.dispatchEvent(new d.defaultView.Event('change',{bubbles:true}));
   });
   await dlg.locator('#db-vc-run').click();await p.waitForFunction(()=>document.querySelector('#db-vc-preview').textContent.includes('reader state changed'));
   assert.equal(await f.locator('#reading-mode').inputValue(),'mt');assert.ok(await dlg.locator('#db-vc-run').isDisabled());
   await dlg.locator('#db-vc-close').click();await dlg.waitFor({state:'hidden'});
   await openReader();await command('Show LXX');await dlg.waitFor({state:'hidden'});assert.equal(await f.locator('#reading-mode').inputValue(),'parallel');
   await openReader();await dlg.locator('#db-vc-text').fill('Open Luke 99:99');await dlg.locator('#db-vc-review').click();assert.ok(await dlg.locator('#db-vc-run').isDisabled());
   assert.match(await p.evaluate(()=>location.hash),/^#ot\/genesis\/1\/2/);
   await dlg.locator('#db-vc-close').click();await dlg.waitFor({state:'hidden'});
   assert.equal(external.length,1,'typing and native commands never fetch recognizer');
   console.log('Voice command no-download default, invalid asset and actual OT/NT root command bridge passed',width);
  }finally{await c.close()}
 }
}
