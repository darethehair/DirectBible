import assert from 'node:assert/strict';
// No third-party binary or speech service is requested in routine CI. The
// separate private actual-pinned synthetic microphone run verifies inference.
export async function verifyVoiceCommands(browser,root){
 for(const width of [1280,390]){
  const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block',colorScheme:width===390?'dark':'light'});
  try{
   const p=await c.newPage(),external=[];
   await p.route('https://raw.githubusercontent.com/dkaraush/tinyasr/**',r=>{external.push(r.request().url());return r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},body:'intentionally incorrect fixture bytes'})});
   await p.addInitScript(()=>{window.dbTestMicRequests=0;if(navigator.mediaDevices)Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>{window.dbTestMicRequests++;throw Error('Test microphone must not be requested without an installed model.')}})});
   await p.goto(root,{waitUntil:'domcontentloaded'});
   const dlg=p.locator('#db-voice-command'),f=p.frameLocator('#reader');
   const openResource=async()=>{await p.locator('#db-resources #db-voice-command-launch').click();await dlg.waitFor()};
   const openReader=async()=>{const settings=f.locator('#db-settings');await settings.waitFor({state:'attached'});if(!await settings.evaluate(n=>n.open))await settings.locator(':scope>summary').click();await f.locator('#db-settings-tools #db-voice-command-launch').click();await dlg.waitFor()};
   const command=async(text)=>{await dlg.locator('#db-vc-text').fill(text);await dlg.locator('#db-vc-review').click();assert.ok(await dlg.locator('#db-vc-run').isEnabled());await dlg.locator('#db-vc-run').click()};
   await p.locator('#db-vc-home-listen').click();await dlg.waitFor();await dlg.getByText('Enable voice commands (37 MiB download)',{exact:true}).waitFor();
   assert.equal(await p.evaluate(()=>window.dbTestMicRequests),0);
   assert.ok(await dlg.locator('#db-vc-record').isDisabled());assert.equal(external.length,0);
   await dlg.locator('#db-vc-close').click();await dlg.waitFor({state:'hidden'});
   await p.goto(root+'#resources',{waitUntil:'domcontentloaded'});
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
   await command('John 3, 16.');await p.waitForURL(/#nt\/john\/3\/16(?:\?|$)/,{timeout:60000});
   const listen=f.locator('#db-vc-quick-listen');
   await listen.waitFor();assert.equal(await f.locator('#db-audio-quick').getAttribute('aria-label'),'Narrate');
   await listen.click();await dlg.waitFor();assert.ok(await dlg.locator('#db-vc-record').isDisabled());
   assert.equal(await p.evaluate(()=>window.dbTestMicRequests),0);
   // Check both names dispatch the same actual native transport control,
   // without starting an external audio stream in the grammar test.
   await f.locator('#db-audio-quick').evaluate(b=>{b.dataset.testNarrateClicks='0';b.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();b.dataset.testNarrateClicks=String(+b.dataset.testNarrateClicks+1)},{capture:true})});
   await command('Narrate');await dlg.waitFor({state:'hidden'});assert.equal(await f.locator('#db-audio-quick').getAttribute('data-test-narrate-clicks'),'1');
   await listen.click();await dlg.waitFor();
   await command('Play');await dlg.waitFor({state:'hidden'});assert.equal(await f.locator('#db-audio-quick').getAttribute('data-test-narrate-clicks'),'2');
   // Simulate only the presence of cached assets and a denied microphone.
   // Nothing is fetched or recognized; genuine inference is a separate test.
   await p.evaluate(async()=>{const pin='c2e03f26442ab2e4b9e14c3919a85eede2f86d84',cache=await caches.open('DirectBible-TinyASR-'+pin);for(const path of ['web/tinyasr.wasm','models/silero_vad.onnx.gz','models/en-ru-uk.tzf.gz'])await cache.put(new URL('voice-model-cache/'+pin+'/'+path,document.baseURI),new Response('fixture'))});
   // Migration: an existing old download remains usable with no new network request.
   await f.locator('#db-vc-quick-options').click();await dlg.waitFor();
   await dlg.getByText('Update English voice commands (37 MiB download)',{exact:true}).waitFor();
   assert.ok(await dlg.locator('#db-vc-record').isEnabled());assert.equal(await p.evaluate(()=>window.dbTestMicRequests),0);
   const beforeUpdate=external.length;await dlg.locator('#db-vc-setup').click();
   await p.waitForFunction(()=>document.querySelector('#db-vc-assets').textContent.includes('Update incomplete.')&&!document.querySelector('#db-vc-record').disabled);
   assert.equal(external.length,beforeUpdate+1,'failed new download stops before further requests');
   assert.ok(await dlg.locator('#db-vc-record').isEnabled());
   await dlg.locator('#db-vc-close').click();await dlg.waitFor({state:'hidden'});
   await listen.click();await dlg.waitFor();await p.waitForFunction(()=>window.dbTestMicRequests===1);await p.waitForFunction(()=>document.querySelector('#db-vc-status').textContent.includes('Test microphone'));
   await dlg.locator('#db-vc-remove').click();await p.waitForFunction(()=>document.querySelector('#db-vc-assets').textContent==='Recognizer removed.');
   await dlg.locator('#db-vc-close').click();await dlg.waitFor({state:'hidden'});
   await p.evaluate(()=>window.dbTestMicRequests=0);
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
   await listen.waitFor();assert.equal(await f.locator('#db-ot-quick-play').getAttribute('aria-label'),'Narrate');
   await listen.click();await dlg.waitFor();assert.equal(await p.evaluate(()=>window.dbTestMicRequests),0);await dlg.locator('#db-vc-close').click();await dlg.waitFor({state:'hidden'});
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
   assert.equal(external.length,beforeUpdate+1,'typing and native commands never fetch recognizer');
   await p.goto(root,{waitUntil:'domcontentloaded'});await p.locator('#db-vc-home-listen').click();await dlg.waitFor();
   await dlg.locator('#db-vc-text').fill('John three eighteen through sixteen');await dlg.locator('#db-vc-review').click();assert.ok(await dlg.locator('#db-vc-run').isDisabled());
   await command('John three sixteen through eighteen');await p.waitForURL(/#nt\/john\/3\/16-18(?:\?|$)/,{timeout:60000});
   await f.locator('#rangeReading .range-verse[data-range-key="john/3/18"]').waitFor({state:'attached'});
   assert.deepEqual(await f.locator('#rangeReading .range-verse[data-range-key]').evaluateAll(rows=>rows.map(r=>r.dataset.rangeKey)),['john/3/16','john/3/17','john/3/18']);
   await p.goto(root,{waitUntil:'domcontentloaded'});await p.locator('#db-vc-home-listen').click();await dlg.waitFor();
   await command('John 3:36-4:2');await p.waitForURL(/#nt\/range\?ref=John\+3%3A36-4%3A2(?:&|$)/,{timeout:60000});
   await f.locator('#rangeReading .range-verse[data-range-key="john/4/2"]').waitFor({state:'attached'});
   assert.deepEqual(await f.locator('#rangeReading .range-verse[data-range-key]').evaluateAll(rows=>rows.map(r=>r.dataset.rangeKey)),['john/3/36','john/4/1','john/4/2']);
   await p.goto(root,{waitUntil:'domcontentloaded'});await p.locator('#db-vc-home-listen').click();await dlg.waitFor();
   await command('Genesis chapter one verses two through four');await p.waitForURL(/#ot\/genesis\/1\/2-4(?:\?|$)/,{timeout:60000});
   await f.locator('#passages .study-card[data-verses="4"]').waitFor({state:'visible'});
   assert.deepEqual(await f.locator('#passages .study-card:visible').evaluateAll(rows=>rows.flatMap(r=>r.dataset.verses.split(','))),['2','3','4']);

   console.log('Voice command no-download default, invalid asset and actual OT/NT root command bridge passed',width);
  }finally{await c.close()}
 }
 await verifyHandsFreeRecognition(browser,root);
 await verifyQuickFallbacks(browser,root);
}

// Controlled recognition fixture only; no external model downloads or real microphone.
export async function verifyHandsFreeRecognition(browser,root){
for(const width of [1280,390]){
 const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});
 try{
 await c.addInitScript(()=>{
  if(window===top){
   window.__voiceTest={words:'',plays:[],micRequests:0,stopped:0,workerCalls:0};
   localStorage.setItem('directbible.voice.auto','yes'); // old, narrower consent
   // Test-only recognition fixture; exact hash/length rejection is covered
   // by the unmodified independent real integrity tests.
   const nativeDigest=crypto.subtle.digest.bind(crypto.subtle);
   const fakePins={1087561:'5affc51b68e54fbfe0038413557565fa387c620930b450ea6370bdfc7f7953a7',1936861:'4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13',35370459:'90099a89382206519d84202a902d818cac6779187932e2b1f4571c48ba314574'};
   Object.defineProperty(crypto.subtle,'digest',{configurable:true,value:async(algorithm,raw)=>{const bytes=new Uint8Array(raw),h=fakePins[bytes.byteLength];if(h&&bytes[0]===0x76&&bytes[1]===0x35)return Uint8Array.from(h.match(/../g),x=>parseInt(x,16)).buffer;return nativeDigest(algorithm,raw)}});
   Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>{window.__voiceTest.micRequests++;const ctx=new AudioContext(),stream=ctx.createMediaStreamDestination().stream;for(const track of stream.getTracks()){const orig=track.stop.bind(track);track.stop=()=>{if(track.readyState==='live')window.__voiceTest.stopped++;orig();ctx.close().catch(()=>{})}}return stream}});
   const wav=()=>{const f=new ArrayBuffer(44+16000*2),v=new DataView(f);const a=(i,s)=>{for(let n=0;n<s.length;n++)v.setUint8(i+n,s.charCodeAt(n))};a(0,'RIFF');v.setUint32(4,f.byteLength-8,true);a(8,'WAVE');a(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);a(36,'data');v.setUint32(40,32000,true);return new Blob([f],{type:'audio/wav'})};
   window.MediaRecorder=class{constructor(){this.state='inactive';this.mimeType='audio/wav'}start(){this.state='recording'}stop(){if(this.state!=='recording')return;this.state='inactive';queueMicrotask(()=>{this.ondataavailable?.({data:wav()});this.onstop?.()})}};
   const RealWorker=window.Worker;
   window.Worker=class extends EventTarget{constructor(url,options){super();if(!String(url).startsWith('blob:'))return new RealWorker(url,options);this.closed=false;window.__voiceTest.workerCalls++}postMessage(m){queueMicrotask(()=>{if(this.closed)return;const emit=data=>this.dispatchEvent(new MessageEvent('message',{data}));if(m.type==='init')emit({type:'ready'});if(m.type==='model')emit({type:'loaded'});if(m.type==='file'){if(m.lang!=='en-CA'||m.file!=='en.tzf'){emit({type:'error',text:'Wrong new English model or language'});return}emit({type:'events',ev:[{type:'commit',words:window.__voiceTest.words.split(' ').map(text=>({text,join:false}))}]});emit({type:'filedone'})}})}terminate(){this.closed=true}};
  }else document.addEventListener('click',e=>{
   const b=e.target.closest?.('#db-audio-quick,#db-ot-quick-play,#audioStop,#db-ot-listen-dock button');if(!b)return;
   const isStop=b.id==='audioStop'||b.textContent.trim()==='Stop';
   if(!isStop&&!['db-audio-quick','db-ot-quick-play'].includes(b.id))return;
   const t=top.__voiceTest;if(!t)return;const label=b.getAttribute('aria-label')||b.textContent.trim();
   t.plays.push({hash:top.location.hash,id:b.id,label,passage:document.querySelector('#audioPassage')?.value,ntRows:[...document.querySelectorAll('#rangeReading .range-verse[data-range-key]')].map(n=>n.dataset.rangeKey),chapterRows:[...document.querySelectorAll('#chapterView:not([hidden]) #chapterReading .chapter-verse')].map(n=>n.id),mtRows:[...document.querySelectorAll('#passages .study-card:not([hidden]) section[data-tradition="mt"][data-verse-id]:not([hidden])')].map(n=>n.dataset.verseId),stopped:t.stopped,micRequests:t.micRequests});
   e.preventDefault();e.stopImmediatePropagation();
  },true);
 });
 const p=await c.newPage(),dlg=p.locator('#db-voice-command'),f=p.frameLocator('#reader');
 await p.goto(root,{waitUntil:'domcontentloaded'});
 // Cache is origin-scoped and deliberately synthetic, not a production bypass.
 await p.evaluate(async()=>{const pin='e708d1154b5da759ca9badf4d0a34d5949860fa0',cache=await caches.open('DirectBible-TinyASR-'+pin);for(const [name,size] of [['web/tinyasr.wasm',1087561],['models/silero_vad.onnx.gz',1936861],['models/en.tzf.gz',35370459]]){const b=new Uint8Array(size);b[0]=0x76;b[1]=0x35;await cache.put(new URL('voice-model-cache/'+pin+'/'+name,document.baseURI),new Response(b))}});
 const compact=p.locator('#db-vc-quick-status'),quickStop=p.locator('#db-vc-quick-stop');
 const readerSettings=async()=>{const settings=f.locator('#db-settings');if(!await settings.evaluate(n=>n.open))await settings.locator(':scope > summary').click();await f.locator('#db-settings-tools #db-voice-command-launch').click();await dlg.waitFor()};
 const say=async(words,fromHome=false,auto=true)=>{
   let prior=await p.evaluate(()=>localStorage.getItem('directbible.voice.auto.v2')==='yes');
   if(prior&&!auto){await readerSettings();await dlg.locator('#db-vc-auto').uncheck();await dlg.locator('#db-vc-close').click();await dlg.waitFor({state:'hidden'});prior=false}
   await p.evaluate(words=>window.__voiceTest.words=words,words);
   await (fromHome?p.locator('#db-vc-home-listen'):f.locator('#db-vc-quick-listen')).click();
   if(prior){await compact.waitFor();await quickStop.waitFor();assert.equal(await dlg.isVisible(),false,'Automatic quick Listen must not display a modal');assert.equal(await p.locator('#db-vc-quick-message').textContent(),'Listening…');await quickStop.click()}
   else{await dlg.waitFor();await dlg.locator('#db-vc-stop').waitFor();await p.waitForFunction(()=>!document.querySelector('#db-vc-stop').disabled);
   if(fromHome)assert.equal(await dlg.locator('#db-vc-auto').isChecked(),false,'Legacy navigation-only consent must not silently authorize narration');
   await dlg.locator('#db-vc-auto').setChecked(auto);await dlg.locator('#db-vc-stop').click()}
 };
 const playCount=()=>p.evaluate(()=>window.__voiceTest.plays.length);
 // Direct access deliberately avoids the microphone even with auto-run and
 // an installed model. Use the same adjacent, accessible pair from Home,
 // NT and OT, with actual keyboard activation and focus restoration.
 const openViaArrow=async(fromHome=false,keyboard=false)=>{
  const arrowId=fromHome?'db-vc-home-options':'db-vc-quick-options';
  const arrow=fromHome?p.locator('#'+arrowId):f.locator('#'+arrowId);
  await arrow.waitFor();
  const geo=await arrow.evaluate(n=>{const b=n.previousElementSibling,r=n.getBoundingClientRect(),m=b.getBoundingClientRect();return {label:n.getAttribute('aria-label'),popup:n.getAttribute('aria-haspopup'),main:b.id,w:r.width,h:r.height,left:r.left,top:r.top,right:r.right,bottom:r.bottom,mr:m.right,mt:m.top,mb:m.bottom,viewport:n.ownerDocument.documentElement.clientWidth}});
  assert.equal(geo.label,'Open voice commands');assert.equal(geo.popup,'dialog');
  assert.equal(geo.main,fromHome?'db-vc-home-listen':'db-vc-quick-listen');
  assert.ok(geo.w>=43&&geo.h>=43&&Math.abs(geo.left-geo.mr)<=1&&Math.abs(geo.top-geo.mt)<=1&&Math.abs(geo.bottom-geo.mb)<=1&&geo.right<=geo.viewport+1,JSON.stringify(geo));
  const before=await p.evaluate(()=>({mic:window.__voiceTest.micRequests,hash:location.hash,plays:window.__voiceTest.plays.length}));
  if(keyboard){await arrow.focus();await arrow.press('Enter')}else await arrow.click();
  await dlg.waitFor();await p.waitForFunction(()=>!document.querySelector('#db-vc-record').disabled);
  assert.ok(await dlg.locator('#db-vc-auto').isChecked());
  assert.equal((await dlg.locator('label:has(#db-vc-auto)').innerText()).trim(),'Run voice commands automatically');
  assert.equal(await compact.isVisible(),false);
  assert.deepEqual(await p.evaluate(()=>({mic:window.__voiceTest.micRequests,hash:location.hash,plays:window.__voiceTest.plays.length})),before);
  await dlg.locator('#db-vc-close').click();await dlg.waitFor({state:'hidden'});
  await p.waitForFunction(id=>{const n=document.getElementById(id)||document.getElementById('reader')?.contentDocument?.getElementById(id);return n&&n.ownerDocument.activeElement===n},arrowId);
 };
 const expectPlay=async(n,check)=>{await p.waitForFunction(n=>window.__voiceTest.plays.length===n,n,{timeout:40000});const e=await p.evaluate(()=>window.__voiceTest.plays.at(-1));check(e);assert.equal(e.stopped,e.micRequests,'Microphone stopped before dispatch');console.log('PASS',width,e.hash,e.label,e.passage)};
 await say('Narrate John 3:16.',true,true);await expectPlay(1,e=>{assert.equal(e.passage,'John 3:16');assert.match(e.hash,/#nt\/john\/3\/16(?:\?|$)/)});
 await openViaArrow(false,true);
 await say('Play John 3 16',false,true);await expectPlay(2,e=>assert.equal(e.passage,'John 3:16'));
 await say('Play',false,true);await expectPlay(3,e=>assert.equal(e.label,'Narrate'));
 await say('Play Genesis 1:2-4',false,true);await expectPlay(4,e=>{assert.match(e.hash,/#ot\/genesis\/1\/2-4/);assert.deepEqual(e.mtRows,['mt/wlc/Gen/1/2','mt/wlc/Gen/1/3','mt/wlc/Gen/1/4'])});
 await openViaArrow();
 await say('Narrate John 3:36-4:2',false,true);await expectPlay(5,e=>{assert.equal(e.passage,'John 3:36-4:2');assert.deepEqual(e.ntRows,['john/3/36','john/4/1','john/4/2'])});
 // Invalid spoken destination must remain unexecuted and explain the problem.
 await say('Narrate John 99:99',false,true);await p.waitForFunction(()=>document.querySelector('#db-vc-preview').textContent.includes('Chapter does not exist'));assert.equal(await playCount(),5);assert.ok(await dlg.locator('#db-vc-run').isDisabled());await dlg.locator('#db-vc-close').click();
 // A supported but deliberately review-required spoken search must open
 // the full dialogue without executing it automatically.
 await say('Search for Immanuel',false,true);await dlg.waitFor();await p.waitForFunction(()=>!document.querySelector('#db-vc-run').disabled);assert.equal(await playCount(),5);assert.equal(await dlg.locator('#db-vc-text').inputValue(),'Search for Immanuel');await dlg.locator('#db-vc-close').click();
 // Opt-in disabled: a real recognized command stays in review.
 await say('Play',false,false);await p.waitForFunction(()=>!document.querySelector('#db-vc-run').disabled);assert.equal(await playCount(),5);await dlg.locator('#db-vc-close').click();
 // Typed command always waits for review, even with automatic preference on.
 const settings=f.locator('#db-settings');if(!await settings.evaluate(n=>n.open))await settings.locator(':scope > summary').click();await f.locator('#db-settings-tools #db-voice-command-launch').click();await dlg.waitFor();await dlg.locator('#db-vc-auto').check();await dlg.locator('#db-vc-text').fill('Play');await dlg.locator('#db-vc-review').click();assert.equal(await playCount(),5);await dlg.locator('#db-vc-close').click();
 // Explicitly simulate the existing native transport paused state, not real
 // recorded playback; the dedicated real-audio tests retain that coverage.
 await f.locator('#db-audio-quick').evaluate(n=>n.setAttribute('aria-label','Resume narration'));
 await say('Resume',false,true);await expectPlay(6,e=>assert.equal(e.label,'Resume narration'));
 await say('Resum.',false,true);await expectPlay(7,e=>assert.equal(e.label,'Resume narration'));
 await say('Continue',false,true);await expectPlay(8,e=>assert.equal(e.label,'Resume narration'));
 // These are exact aliases, not fuzzy substring matches or idle-start commands.
 await say('continue with anything else',false,true);await p.waitForFunction(()=>document.querySelector('#db-vc-preview').textContent.includes('Unrecognized command'));assert.equal(await playCount(),8);assert.ok(await dlg.locator('#db-vc-run').isDisabled());await dlg.locator('#db-vc-close').click();
 await f.locator('#db-audio-quick').evaluate(n=>n.setAttribute('aria-label','Narrate'));
 await say('Continue',false,true);await p.waitForFunction(()=>document.querySelector('#db-vc-preview').textContent.includes('Narration is not in the expected state'));assert.equal(await playCount(),8);assert.ok(await dlg.locator('#db-vc-run').isDisabled());await dlg.locator('#db-vc-close').click();
 await f.locator('#db-audio-quick').evaluate(n=>n.setAttribute('aria-label','Resume narration'));
 await f.locator('#audioStop').evaluate(n=>n.disabled=false);
 await say('Stop',false,true);await expectPlay(9,e=>assert.equal(e.id,'audioStop'));
 // Observed real transcription: a bare chapter number must open and narrate
 // the whole chapter, not default silently to verse one.
 await say('Play John won.',false,true);await expectPlay(10,e=>{assert.equal(e.passage,'John 1');assert.match(e.hash,/#nt\/john\/1(?:\?|$)/);assert.deepEqual(e.chapterRows,Array.from({length:51},(_,i)=>'v'+(i+1)))});
 await say('Play John 1:1',false,true);await expectPlay(11,e=>{assert.equal(e.passage,'John 1:1');assert.match(e.hash,/#nt\/john\/1\/1(?:\?|$)/)});
 await say('Play Genesis won.',false,true);await expectPlay(12,e=>{assert.match(e.hash,/#ot\/genesis\/1(?:\?|$)/);assert.deepEqual(e.mtRows,Array.from({length:31},(_,i)=>'mt/wlc/Gen/1/'+(i+1)))});
 await say('Play John won 16',false,true);await expectPlay(13,e=>{assert.equal(e.passage,'John 1:16');assert.match(e.hash,/#nt\/john\/1\/16(?:\?|$)/)});
 // A quick capture cancelled deliberately releases its microphone and never
 // submits the pending words. Intentional Settings still opens the full dialog.
 await p.evaluate(()=>window.__voiceTest.words='Play');
 await f.locator('#db-vc-quick-listen').click();await compact.waitFor();await quickStop.waitFor();assert.equal(await dlg.isVisible(),false);await p.locator('#db-vc-quick-cancel').click();await compact.waitFor({state:'hidden'});assert.equal(await playCount(),13);assert.equal(await p.evaluate(()=>window.__voiceTest.stopped===window.__voiceTest.micRequests),true);
 await readerSettings();assert.ok(await dlg.locator('#db-vc-text').isVisible());await dlg.locator('#db-vc-close').click();await dlg.waitFor({state:'hidden'});
 // Choosing the explicit dialog arrow during a quick capture cancels it,
 // releases the microphone, and must not submit the recognized words.
 await f.locator('#db-vc-quick-listen').click();await quickStop.waitFor();
 await openViaArrow();assert.equal(await playCount(),13);assert.equal(await p.evaluate(()=>window.__voiceTest.stopped===window.__voiceTest.micRequests),true);
 // A nonmodal capture must not survive explicit passage navigation.
 await f.locator('#db-vc-quick-listen').click();await quickStop.waitFor();await p.evaluate(()=>{location.hash='#nt/john/1/17'});await compact.waitFor({state:'hidden'});await p.waitForURL(/#nt\/john\/1\/17(?:\?|$)/);assert.equal(await playCount(),13);assert.equal(await p.evaluate(()=>window.__voiceTest.stopped===window.__voiceTest.micRequests),true);
 // Home also uses the nonmodal entry once the broader opt-in is saved.
 await f.locator('#db-home-top').click();await p.locator('#db-vc-home-listen').waitFor();await openViaArrow(true,true);await say('Play John 1:1',true,true);await expectPlay(14,e=>assert.equal(e.passage,'John 1:1'));
 // No capture during narration; the physical button is required.
 await f.locator('#db-audio-quick').evaluate(n=>{n.setAttribute('aria-label','Pause narration');const a=n.ownerDocument.createElement('audio');Object.defineProperty(a,'paused',{get:()=>false});Object.defineProperty(a,'ended',{get:()=>false});n.ownerDocument.body.append(a)});const before=await p.evaluate(()=>window.__voiceTest.micRequests);await f.locator('#db-vc-quick-listen').click();await dlg.waitFor();await dlg.getByText('Pause narration before using the microphone.',{exact:true}).waitFor();assert.equal(await p.evaluate(()=>window.__voiceTest.micRequests),before);await dlg.locator('#db-vc-close').click();
 console.log('PASS hands-free recognition fixture',width);
 }finally{await c.close()}
}
}


// Automatic Listen setup/permission failures must show the intentional review dialog,
// while cancellation during a pending permission prompt must release any late stream.
export async function verifyQuickFallbacks(browser,root){
 for(const width of [1280,390]){
  const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block',colorScheme:width===390?'dark':'light'});
  try{
   await c.addInitScript(()=>{
    if(window!==top)return;
    localStorage.setItem('directbible.voice.auto.v2','yes');
    window.__vcFallback={requests:0,stopped:0,pending:false};
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:()=>{
     const f=window.__vcFallback;f.requests++;
     if(!f.pending)return Promise.reject(Error('Test microphone permission denied'));
     return new Promise(resolve=>{window.__vcResolve=()=>{const ctx=new AudioContext(),stream=ctx.createMediaStreamDestination().stream;for(const track of stream.getTracks()){const stop=track.stop.bind(track);track.stop=()=>{if(track.readyState==='live')f.stopped++;stop();ctx.close().catch(()=>{})}}resolve(stream);delete window.__vcResolve}});
    }});
   });
   const p=await c.newPage(),dlg=p.locator('#db-voice-command'),quick=p.locator('#db-vc-quick-status'),home=p.locator('#db-vc-home-listen');
   await p.goto(root,{waitUntil:'domcontentloaded'});
   await p.locator('#db-vc-home-options').click();await dlg.waitFor();await dlg.getByText('Enable voice commands (37 MiB download)',{exact:true}).waitFor();assert.equal(await quick.isVisible(),false);assert.equal(await p.evaluate(()=>window.__vcFallback.requests),0);await dlg.locator('#db-vc-close').click();await dlg.waitFor({state:'hidden'});
   await home.click();await dlg.waitFor();await dlg.getByText('Enable voice commands (37 MiB download)',{exact:true}).waitFor();assert.equal(await quick.isVisible(),false);assert.equal(await p.evaluate(()=>window.__vcFallback.requests),0);
   await dlg.locator('#db-vc-close').click();await dlg.waitFor({state:'hidden'});
   // Intentional Home tools entry shows the full dialogue even with automatic on.
   await p.locator('#open-resources').click();await p.locator('#db-resources #db-voice-command-launch').click();await dlg.waitFor();assert.equal(await quick.isVisible(),false);assert.equal(await p.evaluate(()=>window.__vcFallback.requests),0);await dlg.locator('#db-vc-close').click();await dlg.waitFor({state:'hidden'});
   await p.locator('#db-home').click();await home.waitFor();await p.evaluate(async()=>{const pin='e708d1154b5da759ca9badf4d0a34d5949860fa0',cache=await caches.open('DirectBible-TinyASR-'+pin);for(const name of ['web/tinyasr.wasm','models/silero_vad.onnx.gz','models/en.tzf.gz'])await cache.put(new URL('voice-model-cache/'+pin+'/'+name,document.baseURI),new Response('test cache presence only'))});
   await home.click();await dlg.waitFor();await dlg.getByText('Test microphone permission denied',{exact:true}).waitFor();assert.equal(await quick.isVisible(),false);assert.equal(await p.evaluate(()=>window.__vcFallback.requests),1);await dlg.locator('#db-vc-close').click();await dlg.waitFor({state:'hidden'});
   // Cancel an explicit nonmodal permission request before browser resolution.
   await p.evaluate(()=>window.__vcFallback.pending=true);await home.click();await quick.waitFor();assert.equal(await dlg.isVisible(),false);await p.waitForFunction(()=>typeof window.__vcResolve==='function');await p.locator('#db-vc-quick-cancel').click();await quick.waitFor({state:'hidden'});await p.evaluate(()=>window.__vcResolve());await p.waitForFunction(()=>window.__vcFallback.stopped===1);assert.equal(await dlg.isVisible(),false);
   console.log('PASS automatic Listen setup, intentional tools, permission denial and late-stream cancellation',width);
  }finally{await c.close()}
 }
}
