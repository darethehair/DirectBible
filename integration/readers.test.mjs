import {openSettings,openNarrationSettings,playback} from './reader-settings.test-utils.mjs';
import {verifyOfficialStreams} from './official-stream.test.mjs';
import {verifyPlanAudioScroll} from "./plan-audio-scroll.test.mjs";
import {verifyPausedWitness} from "./paused-witness.test.mjs";
import {verifyCompactNarrationFollow} from './compact-narration-follow.test.mjs';
import {verifyRecordedMTPilot} from './recorded-mt-pilot.test.mjs';
import {gzipSync,gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import {verifyBiblicalFamilies} from './biblical-families-browser.test.mjs';
import {verifyChristChart} from './christ-chart-browser.test.mjs';
import {verifyOTAtlas} from './ot-atlas-browser.test.mjs';
import {verifyHebrewCalendar} from "./hebrew-calendar-browser.test.mjs";
import {verifyUnavailableNarrator} from './narrator-unavailable.test.mjs';
import {verifyConnectionMarkers} from './connection-markers.test.mjs';
import {verifyBiblicalManuscripts} from './biblical-manuscripts.test.mjs';
import {verifyIsaiahScroll} from './isaiah-scroll-browser.test.mjs';
import {verifyWelcomeIntro} from './welcome-intro.test.mjs';
import {verifyReaderGestures} from './gesture-browser.test.mjs';
import {verifyMobileReaderTools} from './reader-mobile.test.mjs';
import {verifyScrollPublication} from './scroll-publication-browser.test.mjs';
import {verifyDssPublication} from './dss-publication-browser.test.mjs';
import {verifyDssReader} from './dss-reader-browser.test.mjs';
import {verifyAncientMarkers} from './ancient-witness-markers.test.mjs';
import {verifyPapyrusPublication} from './papyrus-publication-browser.test.mjs';
import {verifyDssProvenance} from './dss-provenance-browser.test.mjs';
import {verifyGreekScripts} from './greek-script-browser.test.mjs';
import {verifyEnglishFonts} from './english-font-browser.test.mjs';
import {verifyReaderLayout} from './reader-layout.test.mjs';
import {verifyVoiceCommands} from './voice-command-browser.test.mjs';
import {verifyStudyLayers} from './study-layers-browser.test.mjs';
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {readFileSync,copyFileSync,mkdirSync} from "node:fs";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
const connections=JSON.parse(readFileSync(new URL("./index.html",import.meta.url),"utf8").match(/const scriptureConnections=(\[[^\n]+\]);/)[1]);
const level=process.env.DIRECTBIBLE_TEST_LEVEL||"full";
assert.ok(["feature","integration","full"].includes(level),"Unknown verification tier");
console.log("Native reader test tier:",level);
const browser=await chromium.launch({headless:true});
try {
 const page=await browser.newPage();
 const linkPage=await browser.newPage();
 const root=process.env.DIRECTBIBLE_URL||"http://127.0.0.1:8000/";
 if(level==='full')await verifyWelcomeIntro(browser,root);
 if(level==='full')await verifyReaderGestures(browser,root);
 if(level==='full')await verifyMobileReaderTools(browser,root);
 if(level==='full')await verifyScrollPublication(browser,root);
 if(level==='full')await verifyDssPublication(browser,root);
 if(level==='full')await verifyDssReader(browser,root);
 if(level==='full')await verifyAncientMarkers(browser,root);
 if(level==='full')await verifyPapyrusPublication(browser,root);
 if(level==='full')await verifyDssProvenance(browser,root);
 if(level==='full')await verifyGreekScripts(browser,root);
 if(level==='full')await verifyEnglishFonts(browser,root);
 if(level==='full')await verifyReaderLayout(browser,root);
 if(level!=='feature')await verifyVoiceCommands(browser,root);
 if(level!=='feature')await verifyStudyLayers(browser,root);
 if(level!=='feature')await verifyOfficialStreams(browser,root);
 if(level!=='feature')await verifyRecordedMTPilot(browser,root);
 if(level!=='feature')await verifyPausedWitness(browser,root);
 if(level==='integration')await verifyCompactNarrationFollow(browser,root);
 if(level!=='feature')await verifyPlanAudioScroll(browser,root);
 // Test book-pack imports with existing consented pilot Opus bytes. The NT
 // fixture uses that clip merely as a QA container, never as NT audio data.
 if(level!=='feature'){
  const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
  const get=async(path)=>{const r=await fetch(root+path);assert.ok(r.ok,path);return Buffer.from(await r.arrayBuffer())};
  const pilot=JSON.parse(await get('ot-recorded-pilot/index.json'));
  const row=pilot.clips['mt/wlc/Gen/1/1'],clip=await get('ot-recorded-pilot/'+row.file);
  assert.equal(hash(clip),row.sha256);
  const record={nativeId:'mt/wlc/Gen/1/1',path:'Gen/001/001.opus',bytes:row.size,seconds:row.seconds,textSha256:row.textSha256,audioSha256:row.sha256};
  const manifest={type:'directbible-narrator',version:2,narrator:{id:'personal-db-qa-mt',name:'QA saved MT',witness:'mt',layer:'direct',format:'opus'},source:{publicRevision:pilot.publicSource,pin:hash(await get('ot/corpus/index.json'))},book:'Gen',recordings:[record]};
  const zip=(m,path)=>execFileSync('python3',['-c','import sys,json,zipfile,io,base64; a=json.load(sys.stdin); b=io.BytesIO(); z=zipfile.ZipFile(b,"w",compression=zipfile.ZIP_STORED); z.writestr("manifest.json",json.dumps(a["manifest"])); z.writestr(a["path"],base64.b64decode(a["clip"])); z.close(); sys.stdout.buffer.write(b.getvalue())'],{input:JSON.stringify({manifest:m,path,clip:clip.toString('base64')})});
  const good=zip(manifest,record.path),badText=zip({...manifest,recordings:[{...record,textSha256:'0'.repeat(64)}]},record.path),badAudio=zip({...manifest,recordings:[{...record,audioSha256:'0'.repeat(64)}]},record.path);
  const tc=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});
  try{
   await tc.addInitScript(()=>localStorage.setItem('directbible.controls.collapsed','true'));
   const tp=await tc.newPage(),f=tp.frameLocator('#reader');tp.on('dialog',d=>d.accept());
   let catalogRequests=0;
   // The production reader now pins the versioned archive catalog. Use
   // the real authorized catalog bytes, not an invented QA catalog. The
   // private QA ZIP remains a deliberately separate manual-import fixture.
   const catResponse=await fetch('https://darethehair.github.io/DirectBible-Audio/catalog-v2.json',{signal:AbortSignal.timeout(15000)});
   assert.ok(catResponse.ok,'Published recording catalog unavailable');
   const cat=Buffer.from(await catResponse.arrayBuffer());
   assert.equal(hash(cat),'1c16ffb2091e0730c5df88ff7b8cc60977b12eb859c280e9f78a9494cbb65582');
   const rows=JSON.parse(cat).packs;
   const official=rows.find(r=>r.witness==='mt'&&r.book==='Gen').url;
   const officialNT=rows.find(r=>r.witness==='nt'&&r.book==='John').url;
   await tp.route(new URL('/DirectBible-Audio/catalog-v2.json',root).href,route=>{
    catalogRequests++;return route.fulfill({status:200,body:cat,contentType:'application/json'});
   });
   await tp.goto(root+'#ot/genesis/1/1?reading=mt');
   await openNarrationSettings(f);
   const panel=f.locator('#db-ot-listen');
   await panel.getByText('Offline audio',{exact:true}).click();
   await panel.getByText('Advanced archive import',{exact:true}).click();
   assert.equal(catalogRequests,0);
   const narrator=panel.getByLabel('Narrator'),officialID='db-bookpack:personal-db-darethehair-mt',delivery=panel.locator('[data-audio-region=delivery]');
   await narrator.selectOption(officialID);await delivery.getByText('Download required',{exact:true}).waitFor();
   const download=delivery.getByRole('link',{name:/Download .* ZIP/});
   await download.waitFor();assert.equal(await download.getAttribute('href'),official);assert.equal(catalogRequests,1);
   const wrong=tp.waitForEvent('filechooser');await delivery.getByRole('button',{name:'Import downloaded ZIP'}).click();
   await (await wrong).setFiles({name:'wrong-book.zip',mimeType:'application/zip',buffer:badText});
   await delivery.getByText('Import blocked',{exact:true}).waitFor();
   const input=panel.getByLabel('Import recorded book ZIP'),set=buffer=>input.setInputFiles({name:'qa-book.zip',mimeType:'application/zip',buffer});
   await set(badText);await panel.getByRole('status').filter({hasText:/Recording text changed/}).waitFor();
   await set(good);await panel.getByRole('status').filter({hasText:/Imported 1 verified recordings/}).waitFor();
   await set(badAudio);await panel.getByRole('status').filter({hasText:/Invalid Opus or checksum/}).waitFor();
   const pick='db-bookpack:personal-db-qa-mt';
   assert.equal(await narrator.locator('option[value="'+pick+'"]').count(),1);
   await narrator.selectOption(pick);await delivery.getByText('Ready — saved on this device',{exact:true}).waitFor();assert.equal(await narrator.inputValue(),pick);assert.equal(catalogRequests,1);
   await playback(f,'Narrate').click();
   await panel.getByText(/Playing Gen 1:1/).waitFor();
   assert.ok(await panel.locator('audio').evaluate(e=>!e.paused));
   await panel.getByRole('button',{name:'Stop',exact:true}).click();
   // The old pilot no longer appears; choosing a live voice clears the book preference.
   assert.equal(await narrator.locator('option[value="db-recorded-mt-pilot"]').count(),0);
   await narrator.selectOption('');
   await panel.getByText('Advanced archive import',{exact:true}).click();
   await panel.getByText('Advanced archive import',{exact:true}).click();
   assert.equal(await narrator.inputValue(),'');
   await narrator.selectOption(pick);
   await playback(f,'Narrate').click();
   await panel.getByText(/Playing Gen 1:1 · QA saved MT/).waitFor();
   await panel.getByRole('button',{name:'Stop',exact:true}).click();
   await narrator.selectOption('');assert.equal(await narrator.inputValue(),'');
   await panel.getByLabel('Read aloud').selectOption('english-lxx');assert.equal(await narrator.locator('option[value="'+pick+'"]').count(),0);
   await narrator.selectOption(officialID);await delivery.getByText('Unavailable',{exact:true}).waitFor();assert.ok(await download.isHidden());assert.equal(catalogRequests,1);
   await f.locator("#db-settings > summary").click();await f.locator("#db-settings:not([open])").waitFor();await playback(f,'Narrate').click();await f.locator("#db-settings[open]").waitFor();await panel.getByText(/selected recorded voice is unavailable for LXX English/).waitFor();assert.equal(await narrator.inputValue(),officialID);
   console.log('OT book pack: exact text, rejected corrupt replacement, native recorded playback, witness separation');
   // Use the currently deployed NT text and a test-only Opus sample.
   const url='nt/data/john/01.json',response=await fetch(root+url);
   const chapter=response.ok?await response.json():JSON.parse(gunzipSync(await get(url+'.gz')));
   const t=chapter.verses.find(v=>v.v===1).dgt;
   const ntRec={path:'John/001/001.opus',bytes:clip.length,textSha256:hash(Buffer.from(t)),audioSha256:hash(clip)};
   const ntM={type:'dgtbible-narrator',version:1,narrator:{id:'personal-db-qa-nt',name:'QA saved NT',corpus:'DGT-NT',corpusVersion:'v0.93-reviewed-nt',layer:'dgt',format:'opus'},recordings:[ntRec]};
   await tp.goto(root+'#nt/john/1/1');
   await openNarrationSettings(f);
   const ntChoice=f.locator('#db-narrator-choice'),ntDelivery=f.locator('#audioPanel [data-audio-region=delivery]');
   await ntChoice.selectOption('personal-dgt-darren');await ntDelivery.getByText('Download required',{exact:true}).waitFor();assert.equal(await ntDelivery.getByRole('link',{name:/Download .* ZIP/}).getAttribute('href'),officialNT);
   await f.locator("#db-settings > summary").click();await f.locator("#db-settings:not([open])").waitFor();await f.locator('#db-audio-quick').click();await f.locator("#db-settings[open]").waitFor();await f.locator('#audioStatus').getByText(/selected recorded voice is not ready for this passage/).waitFor();assert.equal(await ntChoice.inputValue(),"personal-dgt-darren");
   await f.locator('#audioPanel').getByText('Offline audio',{exact:true}).click();
   await f.locator('#audioPanel').getByText('Advanced archive import',{exact:true}).click();
   await f.locator('#personalImport').setInputFiles({name:'qa-nt-book.zip',mimeType:'application/zip',buffer:zip(ntM,ntRec.path)});
   await f.locator('#personalAudioStatus').getByText(/Imported 1/).waitFor();
   const choice=f.locator('#db-narrator-choice');await choice.locator('option[value=personal-db-qa-nt]').waitFor({state:'attached'});await choice.selectOption('personal-db-qa-nt');assert.equal(await choice.inputValue(),'personal-db-qa-nt');
   await f.locator('#audioPassage').fill('John 1:1');await f.locator('#db-audio-quick').click();
   await f.locator('#audioSummary').getByText(/John 1:1/).waitFor();
   assert.ok(await f.locator('#recordedAudio').evaluate(e=>!e.paused));await f.locator('#audioStop').click();
   await f.locator('body').evaluate(()=>new Promise((resolve,reject)=>{
    const q=indexedDB.open('dgtbible-personal-audio',1);q.onsuccess=()=>{const db=q.result,t=db.transaction('recordings','readwrite'),store=t.objectStore('recordings'),r=store.get(['personal-db-qa-nt','john/1/1']);r.onsuccess=()=>{const item=r.result;item.textSha256='0'.repeat(64);store.put(item)};t.oncomplete=()=>{db.close();resolve()};t.onabort=()=>reject(t.error)};q.onerror=()=>reject(q.error);
   }));
   await f.locator('#db-audio-quick').click();
   await f.getByText(/Saved recording text differs from the current Scripture/).waitFor();
   assert.ok(await f.locator('#recordedAudio').evaluate(e=>e.paused));
   console.log('NT book pack: native import and recorded playback, stale saved text rejected');
  }finally{await tc.close()}
 }

 // Catalog failure must not switch to another voice in either reader.
 for(const [route,open,select,id] of [
  ['ot/psalms/1?view=compact&reading=mt','#db-ot-voice-launch','#db-ot-listen label:has-text("Narrator") select','db-bookpack:personal-db-darethehair-mt'],
  ['nt/jude/1/1','#db-nt-quick-launch','#db-narrator-choice','personal-dgt-darren']]){
  const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});
  try{await c.addInitScript(()=>localStorage.setItem('directbible.controls.collapsed','true'));
   const p=await c.newPage(),f=p.frameLocator('#reader');
   await p.route(new URL('/DirectBible-Audio/catalog-v2.json',root).href,r=>r.abort());
   await p.goto(root+'#'+route);await openSettings(f);await f.locator(open).click();await f.locator(select).selectOption(id);
   const d=f.locator('[data-audio-region=delivery]');await d.getByText('Download unavailable',{exact:true}).waitFor();
   assert.ok(await d.getByRole('button',{name:'Retry catalog'}).isVisible());assert.equal(await f.locator(select).inputValue(),id);
  }finally{await c.close()}
 }
 // A remembered but unavailable personal voice is never sent to built-in
 // synthesis. The requested choice remains visible in both Testaments.
 for(const [route,open,select,chosen,play,status] of [
  ['ot/psalms/1?view=compact&reading=mt','#db-ot-voice-launch','#db-ot-listen label:has-text("Narrator") select','qa-missing-voice','#db-ot-quick-play','#db-ot-listen'],
  ['nt/jude/1/1','#db-nt-quick-launch','#db-narrator-choice','db-live:qa-missing-voice','#db-audio-quick','#audioStatus']]){
  const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});
  try{
   await c.addInitScript(()=>{localStorage.setItem('directbible.controls.collapsed','true');localStorage.setItem('directbible:saved-english-profile','qa-missing-voice');localStorage.setItem('dgt-audio-narrator','live-english')});
   const p=await c.newPage(),f=p.frameLocator('#reader');let model=0;
   p.on('request',r=>{if(r.url().includes('worker-CQgztgCF.js'))model++});
   await p.goto(root+'#'+route);await openSettings(f);await f.locator(open).click();
   await f.locator(select).selectOption(chosen);await f.locator("#db-settings > summary").click();await f.locator("#db-settings:not([open])").waitFor();await f.locator(play).click();
   await f.locator("#db-settings[open]").waitFor();await f.locator(status).getByText(/Saved live voice unavailable/).waitFor();
   assert.ok(await f.locator(select).isVisible());
   assert.equal(model,0);assert.equal(await f.locator(select).inputValue(),chosen);
  }finally{await c.close()}
 }
 // Capture exact Genesis 1 text sent to a synthetic engine; no model downloads.
 for(const width of [820,390]){
  const c=await browser.newContext({viewport:{width,height:780},serviceWorkers:'block'});
  const p=await c.newPage();
  p.on('dialog',d=>d.accept());
  await p.route('**/assets/worker-CQgztgCF.js',r=>r.fulfill({contentType:'text/javascript',body:`
self.onmessage=({data:d})=>{
 if(d.kind==='load') return postMessage({id:d.id,kind:'ready',manifest:{voices:['alba','anna','liat','michael','omer'],sampleRate:24000},defaultVoice:d.options?.language==='hebrew'?'omer':'alba',defaults:{}});
 if(d.kind==='speak'){postMessage({id:d.id,kind:'frame',frame:new Float32Array(12000)});postMessage({id:d.id,kind:'done'});}
};
`}));
  await p.addInitScript(()=>{window.__spoken=[];const orig=Worker.prototype.postMessage;
    Worker.prototype.postMessage=function(d,...r){if(d?.kind==='speak')window.__spoken.push(d.text);return orig.call(this,d,...r)};
  });
  await p.goto(root+'#ot/genesis/1?view=compact&reading=lxx');
  const f=p.frameLocator('#reader'),cprose=f.locator('#compact-prose');
  await cprose.getByRole('heading',{name:'Greek LXX',exact:true}).waitFor({timeout:25000});
  await openNarrationSettings(f);
  const d=f.locator('#db-ot-listen[open]'),read=d.getByRole('combobox',{name:'Read aloud'}),scr=async()=>p.evaluate(()=>window.__spoken);
  const empty=()=>p.evaluate(()=>{window.__spoken=[]});
  const play=async()=>{await playback(f,'Narrate').click();await p.waitForFunction(()=>window.__spoken.length>=2,{},{timeout:20000});const s=(await scr()).slice(0,2);await d.getByRole('button',{name:'Stop',exact:true}).click();return s};
  const defaultChoice=await read.inputValue();const defaultSpoken=await play();
  await empty();await read.selectOption('english-lxx');const lxx=await play();
  await empty();await read.selectOption('english-mt');const mt=await play();
  console.log(width,JSON.stringify({defaultChoice,defaultSpoken,lxx,mt}));
  assert.notDeepEqual(lxx,mt);
  assert.equal(defaultChoice,'english-lxx','LXX-only reading must default to Septuagint English');
  assert.deepEqual(defaultSpoken,lxx);
  assert.match(lxx[1],/unseen and unprepared/);
  assert.match(mt[1],/formless and empty/);
  await c.close();
 }
 // The shared shell bridges the legacy Live narration lookup only on compressed NT builds.
 // Synthetic frames here test exact routing and UI state, without downloading speech models in CI.
 {
   const voicePage=await browser.newPage();
   try{
     await voicePage.route(root+'?voice-fixture',r=>r.fulfill({body:'<!doctype html><iframe></iframe>',contentType:'text/html'}));
     await voicePage.goto(root+'?voice-fixture');
     const shell=readFileSync(new URL('./index.html',import.meta.url),'utf8');
     const bridge=shell.slice(shell.indexOf('function installNTLiveVoice()'),shell.indexOf("reader.addEventListener('load',()=>{installNTLiveVoice();"));
     assert.ok(bridge.includes('function installNTLiveVoice()'));
     const output=await voicePage.evaluate(async ({bridge,octets})=>{
       const reader=document.querySelector('iframe'),d=reader.contentDocument,w=reader.contentWindow;
       d.body.innerHTML='<label>Narrator<select id="audioNarrator"><option value="03">Custom voice · 7,939 recorded</option><option value="live-english">English</option></select></label><button id="pocketSettings"></button><dialog id="voiceDialog"></dialog><div id="pocketHost"></div>';
       const choice=d.querySelector('select'), root=d.getElementById('pocketHost').attachShadow({mode:'open'});
       root.innerHTML='<select id="voice"><option value="alba">Alba</option><option value="personal">Personal narrator</option></select><select aria-label="Saved personal voice"><option value="fixture">Synthetic QA narrator</option></select><button id="restore">Use voice</button><output id="voiceStatus"></output>';
       const requests=[],cancel=new w.AbortController();
       w.dbCompressedChapter=()=>{};
       w.fetch=async (path,options)=>{
         requests.push([path,options?.signal===cancel.signal]);
         if(path.endsWith('02.json.gz'))return new w.Response(new Uint8Array(octets));
         return new w.Response('missing',{status:404});
       };
       new Function('reader','active',bridge+'\ninstallNTLiveVoice();')(reader,'nt');
       const name=d.getElementById('db-nt-live-voice');
       const chapter=await (await w.fetch('data/matthew/02.json',{signal:cancel.signal})).json();
       const missing=await w.fetch('data/matthew/99.json',{signal:cancel.signal});
       await w.fetch('data/matthew/manifest.json');
       await w.fetch('https://example.invalid/data/matthew/02.json');
       const first={narrator:choice.value,hidden:name.hidden};
       const label=root.getElementById('voiceStatus'),voice=root.getElementById('voice');
       root.getElementById('restore').click();
       label.textContent='Encoder refused sample.';
       await Promise.resolve();
       const failed=choice.value;
       root.getElementById('restore').click();
       voice.value='personal';label.textContent='Personal voice ready · 12.9 seconds encoded.';
       await Promise.resolve();
       return {requests,chapter,missing:missing.status,first,failed,selected:choice.value,name:name.textContent,recorded:choice.options[0].textContent};
     },{bridge,octets:[...gzipSync(JSON.stringify({verses:[{v:1,dgt:'Exact text comes from the selected native chapter'}]}))]});
     assert.deepEqual(output.requests,[['data/matthew/02.json.gz',true],['data/matthew/99.json.gz',true],['data/matthew/manifest.json',false],['https://example.invalid/data/matthew/02.json',false]]);
     assert.equal(output.chapter.verses[0].dgt,'Exact text comes from the selected native chapter');
     assert.equal(output.missing,404);assert.deepEqual(output.first,{narrator:'03',hidden:true});assert.equal(output.failed,'03');
     assert.equal(output.selected,'live-english');assert.equal(output.name,'Active voice: Synthetic QA narrator (personal)');
     assert.equal(output.recorded,'Custom voice · 7,939 recorded');
     const consentSource=shell.slice(shell.indexOf("const dbPocketPin="),shell.indexOf("function installNTLiveVoice()"));
     const auth=await voicePage.evaluate(async code=>{
       const check=new Function(code+'\nreturn dbVoiceAllowed;')();
       const grants=new Map();let prompts=0,accept=false;
       const cacheKeys=[];
       const mock={caches:{has:async()=>true,open:async()=>({keys:async()=>cacheKeys})},
         localStorage:{getItem:k=>grants.get(k),setItem:(k,v)=>grants.set(k,v)},
         confirm:()=>{prompts++;return accept}};
       const declined=await check('english',mock);
       const afterDecline=grants.size;
       cacheKeys.push({url:'https://cache.pocket-tts-onnx.invalid/model.onnx?v=010c6701d007277e'});
       const enCached=await check('english',mock), enPrompts=prompts;
       const heMiss=await check('hebrew',mock);
       accept=true;
       const encoderAllowed=await check('encoder',mock),encoderAgain=await check('encoder',mock);
       return {declined,afterDecline,enCached,enPrompts,heMiss,encoderAllowed,encoderAgain,prompts};
     },consentSource);
     assert.deepEqual(auth,{declined:false,afterDecline:0,enCached:true,enPrompts:1,heMiss:false,encoderAllowed:true,encoderAgain:true,prompts:3});

   }finally{await voicePage.close();}
 }
 // Regression: Compact intentionally renders no study cards. Its Listen
 // button must still resolve the whole displayed chapter, without depending
 // on the optional inline verse numbers, and stay inside the reading width.
 {
  for(const width of [1560,390]){
  const c=await browser.newContext({viewport:{width,height:900}});
  try{
   await c.addInitScript(()=>{
    localStorage.setItem('directbible.controls.collapsed','true');
    localStorage.setItem('dgt-ot-continuous-numbers','off');
   });
   const p=await c.newPage(),f=p.frameLocator('#reader');
   const request=p.waitForEvent('dialog',{timeout:60000}).then(async dial=>{
    assert.match(dial.message(),/Download the English model now/);
    await dial.dismiss();
   });
   request.catch(()=>{});
   await p.goto(root+'#ot/genesis/1?view=compact&reading=mt');
   await f.locator('#compact-prose').getByText('Hebrew MT',{exact:true}).waitFor({timeout:60000});
   const dock=f.locator('#db-ot-audio-dock');
   await dock.getByRole('button',{name:'Narrate',exact:true}).click();
   await request;
   await f.locator('#db-reading-feedback').getByText(/Download declined/).waitFor();
   assert.deepEqual(await dock.evaluate(n=>{
    const panel=n.getBoundingClientRect(), prose=n.ownerDocument.querySelector('#compact-prose').getBoundingClientRect();
    return [!!n.closest('#db-reading-bar'),panel.bottom<=prose.top,panel.left>=prose.left-1,panel.right<=prose.right+1,n.ownerDocument.querySelectorAll('#compact-prose button.compact-inline-number').length];
   }),[true,true,true,true,0]);
  }finally{await c.close()}
  }
 }
 // Exercise the production playback loop with deterministic worker replies and a
 // real audio element. The next synth must start before the previous clip ends.
 {
  const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});
  try{
   await c.addInitScript(()=>{
    localStorage.setItem('directbible.controls.collapsed','true');
    window.speechEvents=[];
    for(const kind of ['playing','ended'])document.addEventListener(kind,e=>{
     if(e.target.closest('#db-ot-listen'))window.top.speechEvents.push({kind,time:performance.timeOrigin+performance.now()});
    },true);
    const RealWorker=window.Worker;
    window.Worker=class extends EventTarget{
     constructor(url,...args){super();if(!String(url).endsWith('/worker-CQgztgCF.js'))return new RealWorker(url,...args);}
     postMessage(msg){
      const reply=d=>this.dispatchEvent(new MessageEvent('message',{data:{id:msg.id,...d}}));
      if(msg.kind==='load')queueMicrotask(()=>reply({kind:'ready',manifest:{voices:['alba'],sampleRate:24000},defaultVoice:'alba',defaults:{decodeSteps:2,temperature:.7}}));
      if(msg.kind==='clone'){speechEvents.push({kind:'clone'});queueMicrotask(()=>reply({kind:'cloned'}));}
      if(msg.kind==='speak'){
       speechEvents.push({kind:'synth',text:msg.text,voice:typeof msg.voice==='string'?msg.voice:'personal',time:performance.timeOrigin+performance.now()});
       this.timer=setTimeout(()=>{
        speechEvents.push({kind:'ready',time:performance.timeOrigin+performance.now()});
        reply({kind:'frame',frame:new Float32Array(window.top.longAudio?72000:14400)});reply({kind:'done'});
       },240);
      }
     }
     terminate(){clearTimeout(this.timer)}
    };
   });
   const p=await c.newPage(),f=p.frameLocator('#reader');
   p.on('dialog',d=>d.accept());
   await p.goto(root+'#ot/genesis/1/1-3?reading=mt');
   await f.locator('.study-card:not([hidden])').first().waitFor({timeout:60000});
   const dock=f.locator('#db-ot-audio-dock');
   await dock.getByRole('button',{name:'Narrate',exact:true}).click();
   await f.locator('#db-reading-feedback').getByText(/Passage finished/).waitFor({timeout:20000});
   const e=await p.evaluate(()=>window.speechEvents);
   const times=kind=>e.filter(x=>x.kind===kind).map(x=>x.time);
   const [synth,play,end]=['synth','playing','ended'].map(times);
   assert.equal(synth.length,3);assert.equal(play.length,3);assert.equal(end.length,3);
   const ready=times('ready');assert.equal(ready.length,3);
   assert.ok(ready[1]<=play[0],'OT must have the second verse ready before it starts playing');
   for(let i=1;i<3;i++)assert.ok(ready[i-1]<=synth[i],'OT must not run concurrent inference');
   assert.match(e.find(x=>x.kind==='synth').text,/^In the beginning/);
   for(let i=1;i<3;i++)assert.ok(synth[i]<end[i-1],'Next verse synthesis must overlap the previous clip');
   console.log('OT lookahead synthetic inter-verse gaps (ms):',play.slice(1).map((t,i)=>Math.round(t-end[i])));
   // Keep the main transport available when auto-scroll takes the reader past
   // the open Narration panel. The sticky control must be a real hit target.
   await p.goto(root+'#ot/genesis/1?view=compact&reading=mt');
   await f.locator('#compact-prose section').first().waitFor({timeout:60000});
   await openNarrationSettings(f);
   const otPanel=f.locator('#db-ot-listen[open]'),toolbar=f.locator('#db-reading-bar');
   await otPanel.getByRole('checkbox',{name:'Auto-scroll'}).check();
   await p.evaluate(()=>{window.longAudio=true});
   await playback(f,'Narrate').click();
   await otPanel.getByRole('progressbar',{name:'Progress through current recording'}).waitFor();
   const stickyPause=toolbar.getByRole('button',{name:'Pause narration',exact:true});
   // Auto-scroll cannot rewind the test to verse 1 once its clip has started.
   // Move several verses down before the next clip, as a reader would be
   // after spending time in an auto-scrolling chapter.
   const before=await otPanel.evaluate(n=>{
    const d=n.ownerDocument,w=d.defaultView,a=n.getBoundingClientRect();
    w.scrollTo(0,w.scrollY+a.bottom+45);
    return w.scrollY;
   });
   assert.ok(before>100,'Reader must be scrolled away from Narration');
   await stickyPause.waitFor({state:'visible'});
   assert.deepEqual(await stickyPause.evaluate(n=>{
    const d=n.ownerDocument,w=d.defaultView,r=n.getBoundingClientRect(),b=n.closest('#db-reading-bar').getBoundingClientRect();
    const hit=d.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    return [r.top>=0,r.bottom<=w.innerHeight,r.left>=b.left,r.right<=b.right,n===hit||n.contains(hit),d.querySelector('#db-ot-listen').getBoundingClientRect().bottom<r.top];
   }),[true,true,true,true,true,true]);
   await stickyPause.click();
   assert.equal(await otPanel.locator('audio').evaluate(a=>a.paused),true);
   assert.ok(await otPanel.evaluate(n=>n.ownerDocument.defaultView.scrollY)>100,'Pause must not scroll back to the Voice panel');
   await toolbar.getByRole('button',{name:'Resume narration',exact:true}).click();
   await toolbar.getByRole('button',{name:'Pause narration',exact:true}).waitFor({state:'visible'});
   assert.equal(await otPanel.locator('audio').evaluate(a=>a.paused),false);
   await p.evaluate(()=>{window.longAudio=false});
   console.log('Sticky playback controls remain clickable below the open Narration panel.');

   await p.goto(root+'#nt/matthew/2');
   const nt=f.locator('#db-reading-bar');
   await openNarrationSettings(f);
   await f.locator('#audioPanel[open]').waitFor();
   assert.equal(await f.locator('#audioDock').evaluate(n=>getComputedStyle(n).position),'static');
   await openNarrationSettings(f);
   await nt.locator('#db-audio-quick').waitFor({state:'visible'});
   // OT and NT expose identical basic transport controls and share the
   // speed preference. Only witness/source choices are edition-specific.
   let narrationLayout,dialogLayout;
   for(const section of ['nt','ot']){
    await p.goto(root+(section==='nt'?'#nt/matthew/2':'#ot/genesis/1/1-3?reading=mt'));
    await openNarrationSettings(f);
    const panel=f.locator(section==='nt'?'#audioPanel[open]':'#db-ot-listen[open]');
    const layout=await panel.locator('.db-audio-surface').evaluate(n=>{
     const getStyle=x=>x.ownerDocument.defaultView.getComputedStyle(x);
     const fields=n.querySelector('[data-audio-region=fields]'),transport=n.querySelector('[data-audio-region=transport]');
     return {regions:[...n.children].map(x=>x.dataset.audioRegion).filter(Boolean),
      labels:[...fields.querySelectorAll('label')].slice(0,2).map(l=>l.firstChild.textContent.trim()),
      transport:[...transport.querySelectorAll('button')].map(e=>e.textContent.trim()),
      columns:getStyle(fields).gridTemplateColumns.split(' ').length, font:getStyle(n).fontFamily,
      buttonHeight:getStyle(transport.querySelector('button')).minHeight};
    });
    assert.deepEqual(layout.regions,['fields','delivery','enhancement','transport','progress','feedback','actions','extras']);
    assert.equal(await panel.locator('[data-audio-region=enhancement] input[type=checkbox]').count(),1);
    assert.equal(await panel.locator('[data-audio-region=transport].audio-controls').count(),1);
    assert.deepEqual(layout.labels,['Passage','Narrator']);
    assert.deepEqual(layout.transport,['‹','Narrate','›','Stop']);
    if(narrationLayout)assert.deepEqual(layout,narrationLayout);
    else narrationLayout=layout;
    assert.equal(await panel.getByRole('combobox',{name:'Read aloud',exact:true}).count(),section==='ot'?1:0);
    assert.equal(await panel.getByText('Other prerecorded NT voices — offline audio',{exact:true}).count(),section==='nt'?1:0);
    assert.equal(await panel.getByText('Offline audio',{exact:true}).count(),1);
    await panel.getByText('Offline audio',{exact:true}).click();
    assert.ok(await panel.getByText(/No manual download or import is needed/).isVisible());
    assert.ok(await panel.getByText('Advanced archive import',{exact:true}).isVisible());
    assert.ok(await panel.getByRole('button',{name:'Find optional book archives'}).isHidden());
    await panel.getByText('Playback details',{exact:true}).click();
    assert.ok(await panel.getByText(/Recorded MT and NT Direct English use AI narration/).isVisible());
    assert.equal(await panel.getByText(/Genesis 1 MT recordings are AI narration/).count(),0);
    await panel.getByText('Playback details',{exact:true}).click();
    await panel.getByText('Offline audio',{exact:true}).click();
    const manage=panel.getByRole('button',{name:'Manage voices',exact:true});
    await manage.click();
    const dialog=f.getByRole('dialog',{name:'Manage voices'});
    await dialog.waitFor();
    const shape=await dialog.evaluate(n=>{
     const w=n.ownerDocument.defaultView,r=n.getBoundingClientRect();
     return {labels:[...n.querySelectorAll('button:not([hidden])')].map(x=>x.textContent),
      font:w.getComputedStyle(n).fontFamily,button:w.getComputedStyle(n.querySelector('button')).borderRadius,
      fits:r.left>=0&&r.right<=w.innerWidth&&r.top>=0&&r.bottom<=w.innerHeight};
    });
    assert.equal(shape.fits,true);
    assert.ok(shape.labels.includes('Saved voices & diagnostics'));
    if(dialogLayout)assert.deepEqual(shape,dialogLayout);else dialogLayout=shape;
    assert.equal(await dialog.getByRole('button',{name:'Start recording'}).isEnabled(),false);
    assert.equal(await dialog.getByRole('button',{name:'Import audio'}).isEnabled(),false);
    await dialog.getByRole('checkbox').check();
    assert.equal(await dialog.getByRole('button',{name:'Import audio'}).isEnabled(),true);
    // A short synthetic sample exercises both shared record/import dialogs
    // without accessing any microphone, model, or saved personal recording.
    const sample=Buffer.alloc(44+4*24000*2);
    sample.write('RIFF');sample.writeUInt32LE(sample.length-8,4);sample.write('WAVEfmt ',8);
    sample.writeUInt32LE(16,16);sample.writeUInt16LE(1,20);sample.writeUInt16LE(1,22);
    sample.writeUInt32LE(24000,24);sample.writeUInt32LE(48000,28);sample.writeUInt16LE(2,32);
    sample.writeUInt16LE(16,34);sample.write('data',36);sample.writeUInt32LE(sample.length-44,40);
    for(let i=44;i<sample.length;i+=2)sample.writeInt16LE(Math.round(Math.sin(i/24)*2000),i);
    await dialog.locator('input[type=file]').setInputFiles({name:'qa.wav',mimeType:'audio/wav',buffer:sample});
    const review=f.getByRole('dialog',{name:'Review your sample'});
    await review.getByRole('textbox',{name:'Voice name'}).fill('Unsaved QA voice');
    assert.equal(await review.getByRole('button',{name:'Save & use voice'}).isEnabled(),true);
    await review.getByRole('button',{name:'Cancel',exact:true}).click();
    await review.waitFor({state:'hidden'});
    assert.equal(await panel.getByRole('option',{name:/Unsaved QA voice/}).count(),0);
    if(section==='ot')console.log('Shared Narration and voice import layout verified for both testaments.');
    for(const name of ['Stop','Previous audio verse','Next audio verse','Hide'])await panel.getByRole('button',{name,exact:true}).waitFor();
    const stickyPlay=f.locator('#db-reading-bar').getByRole('button',{name:'Narrate',exact:true});
    await stickyPlay.waitFor({state:'visible'});

    assert.deepEqual(await panel.getByRole('combobox',{name:'Speed'}).locator('option').evaluateAll(o=>o.map(x=>x.value)),['0.5','0.65','0.75','0.8','0.9','1','1.1','1.25','1.5','1.75','2']);
    if(section==='ot')assert.equal(await panel.getByRole('combobox',{name:'Speed'}).inputValue(),'1.25');
    await panel.getByRole('combobox',{name:'Speed'}).selectOption(section==='nt'?'1.25':'1.5');
    if(section==='ot'){
     // The separate fast-clip check above measures the lookahead handoff.
     // Give click-driven transport assertions a realistic verse duration.
     await p.evaluate(()=>{window.longAudio=true});
     await panel.getByRole('checkbox',{name:'Auto-scroll'}).uncheck();
     await playback(f,'Narrate').click();
     const pause=playback(f,'Pause');
     await panel.getByText(/Playing Gen 1:1/).waitFor();
     assert.equal(await panel.locator('audio').evaluate(a=>a.playbackRate),1.5);
     await panel.getByRole('progressbar',{name:'Progress through current recording'}).waitFor();
     await pause.click();
     assert.equal(await panel.locator('audio').evaluate(a=>a.paused),true);
     await panel.getByRole('button',{name:'Next audio verse'}).click();
     await playback(f,'Resume').click();
     await panel.getByText(/Playing Gen 1:2/).waitFor();
     await panel.getByRole('button',{name:'Previous audio verse'}).click();
     await panel.getByText(/Playing Gen 1:1/).waitFor();
     await panel.getByRole('button',{name:'Stop',exact:true}).click();
     await panel.getByText('Playback stopped.').waitFor();
     // Real audio transport, deterministic voice worker, private synthetic test profile.
     await panel.evaluate(async n=>{
      const w=n.ownerDocument.defaultView, bytes=new ArrayBuffer(44+4*24000*2),v=new DataView(bytes);
      const tag=(i,s)=>[...s].forEach((c,j)=>v.setUint8(i+j,c.charCodeAt(0)));
      tag(0,'RIFF');v.setUint32(4,bytes.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');
      v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
      v.setUint32(24,24000,true);v.setUint32(28,48000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);
      tag(36,'data');v.setUint32(40,bytes.byteLength-44,true);
      for(let i=44;i<bytes.byteLength;i+=2)v.setInt16(i,Math.round(Math.sin(i/24)*4000),true);
      await new Promise((res,rej)=>{
       const req=w.indexedDB.open('dgt-streaming-private-voice',1);
       req.onupgradeneeded=()=>req.result.createObjectStore('voice');
       req.onerror=()=>rej(req.error);req.onsuccess=()=>{
        const db=req.result, tx=db.transaction('voice','readwrite');
        tx.oncomplete=()=>{db.close();res()};tx.onerror=()=>rej(tx.error);
        tx.objectStore('voice').put([{id:'qa-voice',name:'Synthetic QA',blob:new w.Blob([bytes],{type:'audio/wav'})}],'profiles');
       };
      });
     });
     const toolbar=f.locator('#db-reading-bar');
     await openNarrationSettings(f);
     await openNarrationSettings(f);
     const narrator=panel.getByRole('combobox',{name:'Narrator'}),audio=panel.locator('audio');
     await narrator.locator('option[value="qa-voice"]').waitFor({state:'attached'});
     await narrator.evaluate(n=>{n.savedChoice=n.options[1]});
     // The successful IndexedDB read is the barrier, not an arbitrary sleep.
     await narrator.evaluate(n=>{n.refreshProbe=new Promise((resolve,reject)=>{
      const indexed=n.ownerDocument.defaultView.indexedDB, open=indexed.open;
      const timer=setTimeout(()=>{indexed.open=open;reject(Error('Saved voices did not refresh'))},3000);
      indexed.open=function(...args){
       const request=open.apply(this,args);
       request.addEventListener('success',()=>{
        const db=request.result,transaction=db.transaction;
        db.transaction=function(...params){
         const tx=transaction.apply(this,params);
         tx.addEventListener('complete',()=>setTimeout(()=>{
          clearTimeout(timer);indexed.open=open;resolve(n.savedChoice===n.options[1]);
         },0),{once:true});
         return tx;
        };
       },{once:true});
       return request;
      };
     })});
     await openNarrationSettings(f);
     await openNarrationSettings(f);
     const refreshed=await narrator.evaluate(n=>n.refreshProbe);
     assert.equal(refreshed,true,'Reopening Narration must not remount unchanged saved-voice options');
     await narrator.focus();
     await narrator.evaluate(async n=>{
      const w=n.ownerDocument.defaultView;
      await new Promise((res,rej)=>{
       const req=w.indexedDB.open('dgt-streaming-private-voice',1);
       req.onerror=()=>rej(req.error);req.onsuccess=()=>{
        const db=req.result,tx=db.transaction('voice','readwrite'),store=tx.objectStore('voice');
        const get=store.get('profiles');
        get.onsuccess=()=>store.put([...get.result,{...get.result[0],id:'qa-other',name:'Other QA'}],'profiles');
        tx.oncomplete=()=>{db.close();res()};tx.onerror=()=>rej(tx.error);
       };
      });
      // Signal a panel refresh without taking focus away from the narrator.
      const indexed=w.indexedDB,open=indexed.open;
      await new Promise((resolve,reject)=>{
       const timer=setTimeout(()=>{indexed.open=open;reject(Error('Focused narrator did not refresh'))},3000);
       indexed.open=function(...args){
        const request=open.apply(this,args);
        request.addEventListener('success',()=>{
         const db=request.result,transaction=db.transaction;
         db.transaction=function(...params){
          const tx=transaction.apply(this,params);
          tx.addEventListener('complete',()=>setTimeout(()=>{clearTimeout(timer);indexed.open=open;resolve()},0),{once:true});
          return tx;
         };
        },{once:true});
        return request;
       };
       n.closest('details').dispatchEvent(new w.Event('toggle'));
      });
     });
     assert.equal(await narrator.locator('option[value="qa-other"]').count(),0,'Do not replace options while Narrator has focus');
     await narrator.blur();
     await narrator.locator('option[value="qa-other"]').waitFor({state:'attached'});
     const listed=await narrator.locator('option').evaluateAll(o=>o.map(x=>x.value));
     const afterReadFailure=await narrator.evaluate(async n=>{
      const w=n.ownerDocument.defaultView,indexed=w.indexedDB,open=indexed.open;
      await new Promise((resolve,reject)=>{
       const timeout=setTimeout(()=>{indexed.open=open;reject(Error('No test refresh'))},3000);
       indexed.open=()=>{
        const req={error:new w.DOMException('Injected saved-voice read failure','UnknownError')};
        setTimeout(()=>{
         indexed.open=open;req.onerror();
         setTimeout(()=>{clearTimeout(timeout);resolve()},0);
        },0);
        return req;
       };
       n.closest('details').dispatchEvent(new w.Event('toggle'));
      });
      return [...n.options].map(x=>x.value);
     });
     assert.deepEqual(afterReadFailure,listed,'A transient refresh error must not drop saved voices');
     await playback(f,'Narrate').click();
     await panel.getByText(/Playing Gen 1:1/).waitFor();
     await panel.getByRole('button',{name:'Next audio verse'}).click();
     await panel.getByText(/Playing Gen 1:2/).waitFor();
     const waitForPlayback=()=>audio.evaluate(a=>new Promise((res,rej)=>{
      const limit=Date.now()+5000;const t=setInterval(()=>{
       if(!a.paused&&a.currentTime>.2){clearInterval(t);res()}
       else if(Date.now()>limit){clearInterval(t);rej(Error('Audio did not resume'))}
      },20);
     }));
     await waitForPlayback();
     assert.equal(await narrator.isEnabled(),false);
     await pause.click();
     const before=await audio.evaluate(a=>({src:a.src,at:a.currentTime}));
     await narrator.selectOption('qa-voice',{timeout:3000});
     await panel.getByText('Paused. Resume with the selected voice.').waitFor();
     assert.deepEqual(await audio.evaluate(a=>[a.paused,a.src,a.currentTime]),[true,before.src,before.at]);
     const mark=await p.evaluate(()=>speechEvents.length);
     await playback(f,'Resume').click();
     await panel.getByText(/Playing Gen 1:2/).waitFor();
     await waitForPlayback();
     assert.equal(await narrator.inputValue(),'qa-voice');
     const after=await audio.evaluate(a=>({src:a.src,at:a.currentTime}));
     assert.notEqual(after.src,before.src);
     assert.ok(after.at>=before.at-.06,'Switch must retain progress in current verse');
     const changed=await p.evaluate(from=>speechEvents.slice(from).find(x=>x.kind==='synth'),mark);
     assert.equal(changed.voice,'personal');
     assert.ok(await p.evaluate(from=>speechEvents.slice(from).findIndex(x=>x.kind==='clone')>=0&&speechEvents.slice(from).findIndex(x=>x.kind==='clone')<speechEvents.slice(from).findIndex(x=>x.kind==='synth'),mark),'Saved voice must clone before synthesis');
     await panel.getByText(/Playing Gen 1:2 · Synthetic QA · Saved live voice/).waitFor();
     assert.match(changed.text,/^And the earth|^The earth|formless/i);
     await pause.click();
     await narrator.selectOption('');
     await playback(f,'Resume').click();
     await panel.getByText(/Playing Gen 1:2/).waitFor();
     await waitForPlayback();
     assert.equal(await narrator.inputValue(),'');
     await panel.getByRole('button',{name:'Stop',exact:true}).click();
     console.log('OT changed to a saved voice and back within Genesis 1:2 while paused.');

     assert.equal(await panel.locator('audio').evaluate(a=>a.hasAttribute('src')),false);
    }
   }
  }finally{await c.close()}
 }
 // Typography regressions exercise exact native verse identity and layer restoration.
 // No text or audio transcriptions are regenerated by this presentation-only feature.
 await linkPage.goto(root+"#nt/acts/1?view=compact");
 const typography=linkPage.frameLocator("#reader");
 await linkPage.waitForFunction(()=>document.querySelector("#reader")?.contentDocument?.querySelectorAll("#compactReading .db-compact-quotation").length===4,null,{timeout:60000});
 // Narrative attribution belongs at the ordinary paragraph margin. In a
 // numbered view the original marker starts there and the words follow it.
 const verifyQuoteMargin=async selector=>{
  const p=typography.locator(selector+" .db-quote-prefix");
  await p.waitFor({timeout:60000});
  const g=await p.evaluate(prefix=>{
   const block=prefix.closest(".db-compact-quotation"),row=prefix.closest(".db-quote-leadin-row");
   const range=prefix.ownerDocument.createRange();
   range.selectNodeContents(prefix);const lead=[...range.getClientRects()];
   range.selectNode(prefix.nextSibling);const speech=range.getClientRects()[0];
   const markers=[...row.children].filter(n=>n.matches("button,.variant-number")&&n.getClientRects().length).map(n=>n.getBoundingClientRect()).filter(r=>r.width>0);
   const suffix=block.querySelector(".db-quote-suffix");
   let end=null;if(suffix){range.selectNodeContents(suffix);end=range.getClientRects()[0]?.x}
   return {margin:block.parentElement.getBoundingClientRect().x,indent:parseFloat(getComputedStyle(block).paddingInlineStart),lead:lead.map(r=>({x:r.x,y:r.y})),speech:{x:speech.x,y:speech.y},markers:markers.map(r=>({x:r.x,right:r.right})),end};
  });
  assert.ok(Math.abs(g.speech.x-g.margin-g.indent)<3,"Only speech should start at the indented margin");
  assert.ok(g.speech.y>g.lead[0].y,"Speech starts after the narrative lead-in");
  if(g.markers.length){assert.ok(Math.abs(g.markers[0].x-g.margin)<3,"Verse marker at narrative margin");assert.ok(g.lead[0].x>=Math.max(...g.markers.map(m=>m.right))-2,"Lead-in must not overlap markers")}
  else assert.ok(Math.abs(g.lead[0].x-g.margin)<3,"Unnumbered lead-in starts at narrative margin");
  if(g.end!==null)assert.ok(Math.abs(g.end-g.margin)<3,"Closing narrative returns to normal margin");
 };
 await verifyQuoteMargin("#compact-v7");
 const ntWords=()=>typography.locator("#compactReading .compact-verse .compact-text").allTextContents();
 const beforeWords=await ntWords();
 const red=typography.locator("#db-red-letter-compact");
 assert.equal(await red.isChecked(),false,"Red letters must be optional");
 await red.evaluate(e=>{e.checked=true;e.dispatchEvent(new Event("change",{bubbles:true}))});
 await typography.locator("#compact-v8 .db-christ-words").first().waitFor({timeout:30000});
 assert.deepEqual(await typography.locator("#compactReading .compact-verse:has(.db-christ-words)").evaluateAll(nodes=>nodes.map(n=>n.id)),["compact-v4","compact-v5","compact-v7","compact-v8"],"Acts 1 disciples and angels must not be red-lettered");
 assert.deepEqual(await ntWords(),beforeWords);
 const compactPicker=typography.locator("#db-compact-text");
 await compactPicker.evaluate(e=>{e.value="original";e.dispatchEvent(new Event("change",{bubbles:true}))});
 await typography.locator("#compactReading .compact-text[lang=grc]").first().waitFor();
 assert.equal(await typography.locator(".db-christ-words").count(),0);
 await compactPicker.evaluate(e=>{e.value="direct";e.dispatchEvent(new Event("change",{bubbles:true}))});
 await typography.locator("#compact-v8 .db-christ-words").first().waitFor({timeout:30000});
 assert.deepEqual(await ntWords(),beforeWords);
 await red.evaluate(e=>{e.checked=false;e.dispatchEvent(new Event("change",{bubbles:true}))});
 await linkPage.waitForFunction(()=>!document.querySelector("#reader")?.contentDocument?.querySelector(".db-christ-words"));
 await linkPage.goto("about:blank");
 await linkPage.goto(root+"#ot/genesis/1?view=compact&reading=parallel");
 await linkPage.waitForFunction(()=>document.querySelector("#reader")?.contentDocument?.querySelectorAll("#compact-prose section[data-db-paragraph-layout]").length===2,null,{timeout:60000});
 const otProse=()=>typography.locator("#compact-prose > section").evaluateAll(sections=>sections.map(s=>{const copy=s.cloneNode(true);copy.querySelectorAll("button").forEach(x=>x.remove());return {paragraphs:s.querySelectorAll(":scope > p").length,text:copy.textContent}}));
 for(const section of await typography.locator('#compact-prose > section').all()){
  const starts=await section.locator('.db-quote-prefix').evaluateAll(ps=>ps.map(p=>p.closest('[data-db-compact-verse-id]').dataset.dbCompactVerseId.split('/').at(-1)));
  assert.deepEqual(starts,['3','6','9','11','14','20','22','24','26','28','29'],"Genesis creation series must treat all eleven divine utterances consistently");
 }
 await verifyQuoteMargin('[data-db-compact-verse-id="mt/wlc/Gen/1/14"]');
 await verifyQuoteMargin('[data-db-compact-verse-id="lxx/swete/Gen/1/14"]');
 const beforeParagraphs=await otProse();
 assert.deepEqual(beforeParagraphs.map(s=>s.paragraphs),[6,6]);
 await compactPicker.evaluate(e=>{e.value="original";e.dispatchEvent(new Event("change",{bubbles:true}))});
 await typography.locator("#compact-prose .db-compact-source[lang=he]").first().waitFor({timeout:60000});
 await typography.locator("#compact-prose .db-compact-source[lang=grc]").first().waitFor({timeout:60000});
 await compactPicker.evaluate(e=>{e.value="direct";e.dispatchEvent(new Event("change",{bubbles:true}))});
 await linkPage.waitForFunction(()=>!document.querySelector("#reader")?.contentDocument?.querySelector("#compact-prose .db-compact-source"));
 assert.deepEqual(await otProse(),beforeParagraphs,"Exact native Direct English after Greek/Hebrew roundtrip");
 console.log("Optional Christ speech and independent OT paragraph typography preserved exact text");
 await linkPage.goto("about:blank");
 await linkPage.goto(root+"#charts/jerusalem/gihon");
 await linkPage.locator("#db-jerusalem").waitFor({state:"visible"});
 assert.equal(await linkPage.locator("#j-map .j-marker[aria-pressed=true]").getAttribute("data-id"),"gihon");
 await linkPage.locator("#j-sites button[data-id=temple]").click();
 await linkPage.goBack();
 await linkPage.locator("#j-map .j-marker[data-id=gihon][aria-pressed=true]").waitFor();
 await linkPage.goForward();
 await linkPage.locator("#j-map .j-marker[data-id=temple][aria-pressed=true]").waitFor();
 await linkPage.goto(root+"#charts/divine-names/yhwh");
 await linkPage.locator("#divine-names-page").waitFor({state:"visible"});
 assert.equal(await linkPage.locator("#dn-yhwh").evaluate(e=>e.open),true);
 const assertDivineNodeSpacing=async target=>{
   await target.evaluate(()=>document.fonts.ready);
   const boxes=await target.locator("#dn-map a").evaluateAll(nodes=>nodes.map(a=>{
     const rect=a.querySelector("rect").getBBox(),[original,caption]=[...a.querySelectorAll("text")].map(t=>t.getBBox());
     return {name:a.getAttribute("aria-label"),gap:caption.y-original.y-original.height,top:original.y-rect.y,bottom:rect.y+rect.height-caption.y-caption.height};
   }));
   assert.ok(boxes.length>=10);
   for(const b of boxes){
     assert.ok(b.gap>=1,`Overlapping divine name node (${b.name}): ${JSON.stringify(b)}`);
     assert.ok(b.top>=0&&b.bottom>=0,`Divine name text exceeds box (${b.name}): ${JSON.stringify(b)}`);
   }
 };
 await assertDivineNodeSpacing(linkPage);
 await linkPage.goto(root+"#charts/divine-names");
 const namesPanel=linkPage.locator("#dn-person-catalogue");
 await namesPanel.waitFor({state:"visible"});
 assert.equal(await namesPanel.evaluate(d=>d.open),false,"Name catalogue should initially be collapsed");
 await namesPanel.locator(":scope > summary").click();
 await linkPage.locator("#dn-person-search").fill("Elijah");
 const elijah=linkPage.locator("#dn-name-h452");
 await elijah.waitFor();
 assert.ok((await elijah.locator(".dn-name-meaning").textContent()).includes("My God is Yahweh"));
 assert.ok(await elijah.locator('mark[data-component="el"]').count(),"El must be visibly identified");
 assert.ok(await elijah.locator('mark[data-component="yahu"]').count(),"Yahu must be visibly identified");
 assert.ok((await elijah.locator('a[data-native-id="mt/wlc/1Kgs/17/1"]').getAttribute("href")).includes("tradition=mt"));
 await elijah.locator(".dn-name-variants > summary").click();
 assert.ok(await elijah.locator('a[data-native-id="nt/matthew/17/3"]').isVisible());
 await elijah.getByRole("button",{name:"Yahu = Yahweh",exact:true}).first().click();
 assert.equal(new URL(linkPage.url()).hash,"#charts/divine-names/nameparts");
 await linkPage.goto(root+"#charts/divine-names/name-h3110");
 const johnName=linkPage.locator("#dn-name-h3110");
 await johnName.waitFor();
 assert.ok((await johnName.textContent()).includes("John"),"Transmitted Greek John must remain searchable under Johanan");
 await johnName.locator(".dn-name-variants > summary").click();
 assert.ok(await johnName.locator('a[data-native-id="nt/acts/1/13"]').isVisible());
 await linkPage.locator("#dn-person-search").fill("Diotrephes");
 await linkPage.locator("#dn-person-scope").selectOption("other");
 await linkPage.locator("#dn-name-g1361").waitFor();
 assert.ok(await linkPage.locator("#dn-name-g1361").getByText(/Zeus/).count());
 await linkPage.goto(root+"#charts/divine-names");
 assert.equal(await namesPanel.evaluate(d=>d.open),false);
 // Every new chart has a direct route, a usable mobile layout and native links.
 await linkPage.setViewportSize({width:390,height:844});
 await assertDivineNodeSpacing(linkPage);
 await linkPage.goto(root+"#charts/divine-names/name-h452");
 await linkPage.locator("#dn-name-h452").waitFor();
 assert.ok(await linkPage.locator("#dn-person-catalogue").evaluate(e=>e.scrollWidth<=e.clientWidth+2),"Catalogue must fit mobile width");
 assert.ok(await linkPage.locator("#dn-person-search").isVisible());
 for(const [route,selector] of [
   ["hebrew-calendar/nisan","#db-calendar"],
   ["genesis-genealogies/abraham","#db-genesis-family"],
   ["historical-scripts","#db-historical-scripts"],
   ["ot-quotations/0","#db-quotations"],
   ["kings-prophets","#db-kings-prophets"]
 ]){
   await linkPage.goto(root+"#charts/"+route);
   await linkPage.locator(selector).waitFor({state:"visible",timeout:60000});
   assert.equal(await linkPage.locator("#reader").isVisible(),false);
   assert.equal(await linkPage.locator(".hc-wrap:visible,.gf-wrap:visible,.hs-wrap:visible,.qc-wrap:visible,.kp-wrap:visible").count(),1);
   assert.ok(await linkPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Chart mobile overflow: "+route);
   if(route.startsWith("hebrew-calendar")){
     assert.equal(await linkPage.locator('[data-month="nisan"]').getAttribute("aria-pressed"),"true");
     assert.match(await linkPage.locator("#hc-detail").innerText(),/Passover/);
     await linkPage.locator("#hc-detail a[href='#nt/luke/22/7-20']").waitFor();
     const wheel=linkPage.getByRole("group",{name:/Hebrew calendar wheel/});
     assert.equal(await wheel.locator("[data-wheel-month]").count(),12);
     await wheel.getByRole("button",{name:/Cheshvan \/ Bul/}).press("Enter");
     assert.equal(await wheel.getByRole("button",{name:/Cheshvan \/ Bul/}).getAttribute("aria-pressed"),"true");
     await linkPage.getByRole("button",{name:"Dedication / Hanukkah",exact:true}).click();
     await linkPage.locator('#hc-detail a[href="#nt/john/10/22-23"]').waitFor();

   }
   if(route.startsWith("genesis-genealogies"))assert.match(await linkPage.locator("#gf-content").innerText(),/Terah/);
   if(route.startsWith("ot-quotations")){
     await linkPage.locator("#qc-grid .qc-original").nth(2).waitFor({timeout:60000});
     assert.equal(await linkPage.locator("#qc-grid .qc-original").count(),3);
   }
   if(route.startsWith("kings-prophets")){
     await linkPage.locator("#kp-rows a[href='#ot/1-kings/12/20']").click();
     await linkPage.waitForFunction(()=>{const d=document.querySelector("#reader").contentDocument;return !document.querySelector("#reader").hidden&&d.querySelector("#book-select")?.value==="1 Kings"&&d.querySelector("#chapter-select")?.value==="12"&&d.querySelector("#verse-select")?.value==="20"},{},{timeout:60000});
   }
 }
 await verifyHebrewCalendar(browser,root);
 await verifyChristChart(browser,root);
 await verifyBiblicalFamilies(browser,root);
 await verifyOTAtlas(browser,root);
 // World Context uses one chronological scale, with independently filterable lanes.
 for(const width of [1280,390]){
   const wc=await browser.newContext({viewport:{width,height:900},colorScheme:width===390?'dark':'light',serviceWorkers:'block'});
   const wp=await wc.newPage();
   try{
     const requests=[];
     wp.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(root))requests.push(r.url())});
     await wp.goto(root+'#charts/world-history/assyrian~all~all~sennacherib');
     const world=wp.locator('#db-world-history');
     await world.getByRole('heading',{name:'Biblical History in World Context'}).waitFor();
     assert.equal(await world.locator('.wh-lane').count(),7);
     assert.equal(await world.locator('#wh-window').inputValue(),'assyrian');
     await world.locator('#wh-detail').getByRole('heading',{name:'Sennacherib campaigns in Judah'}).waitFor();
     assert.equal(await world.locator('#wh-detail').getByRole('link',{name:'2 Kings 18:13–16'}).getAttribute('href'),'#ot/2-kings/18/13-16');
     assert.ok(await world.evaluate(node=>node.scrollWidth<=node.clientWidth+1),'Chart must not cause page overflow');
     const contrast=await world.locator('.wh-mark').first().evaluate(el=>{
       const style=getComputedStyle(el),c=document.createElement('canvas').getContext('2d');
       const lum=value=>{c.clearRect(0,0,1,1);c.fillStyle=value;c.fillRect(0,0,1,1);const [r,g,b]=c.getImageData(0,0,1,1).data;
         return [r,g,b].map(n=>n/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0)};
       const l=[lum(style.color),lum(style.backgroundColor)].sort((a,b)=>a-b);
       return (l[1]+.05)/(l[0]+.05);
     });
     assert.ok(contrast>=4.5,'Timeline labels must retain text contrast at '+width+'px; got '+contrast);
     const tickCount=()=>world.locator('.wh-axis .wh-gridline').count();
     const firstAxes=async()=>await world.locator('#wh-plot').evaluate(plot=>{
       const marker=plot.querySelector('.wh-crosshair'), axis=plot.querySelector('.wh-axis'), lanes=[...plot.querySelectorAll('.wh-lane')];
       const cross=marker.getBoundingClientRect();
       const span=plot.querySelector('.wh-lane:last-child').getBoundingClientRect().bottom;
       const ticks=[...axis.querySelectorAll('.wh-gridline')];
       const same=ticks.every(t=>lanes.every(row=>Math.abs(t.getBoundingClientRect().left-row.querySelector('[data-year="'+t.dataset.year+'"]').getBoundingClientRect().left)<1));
       const campaign=plot.querySelector('.wh-mark[data-wh-item=sennacherib]');
       let counter=0;const i=campaign?.parentElement;
       if(i){const mark=campaign.getBoundingClientRect(), anchorYear=-700;
         const a=plot.querySelector('.wh-axis .wh-track').getBoundingClientRect();
         const x=a.left+1+(a.width-1)*(anchorYear-(-949))/(-524+949);
         counter=Math.abs(x-cross.left);
         const circles=[...i.querySelectorAll('circle')];if(!circles.some(c=>Math.abs(c.getBoundingClientRect().x+c.getBoundingClientRect().width/2-cross.left)<1.5))return {same:false};
       }
       return {same,over:cross.height>=span-axis.getBoundingClientRect().top-1,counter};
     });
     const geometry=await firstAxes();assert.equal(geometry.same,true);assert.equal(geometry.over,true);assert.ok(geometry.counter<1.5);
     let majors=await world.locator('.wh-tick-label').allTextContents();
     assert.ok(majors.includes('900 BCE')&&majors.includes('800 BCE'));
     assert.ok(await tickCount()>majors.length*2);
     assert.ok(await world.locator('.wh-track-guide').count()>=7);
     assert.ok(await world.locator('.wh-markers .wh-duration').count()>=3);
     assert.ok(await world.locator('.wh-markers').evaluateAll(parts=>{
       const length=(svg,bar)=>{
         const width=svg.getBoundingClientRect().width;
         return (parseFloat(bar.getAttribute('x2'))-parseFloat(bar.getAttribute('x1')))*width/100;
       };
       const reigns=parts.flatMap(svg=>[...svg.querySelectorAll('.wh-duration')].filter(line=>line.getAttribute('y1')===line.getAttribute('y2')).map(line=>length(svg,line)/svg.getBoundingClientRect().width));
       return [16,23,42].every(years=>reigns.some(r=>Math.abs(r-years/425)<.0001));
     }),'Reign bars must match their supported chronological lengths');
     assert.ok(await world.locator('.wh-markers .wh-leader').count()>0);
     await wp.setViewportSize({width:width===390?1370:390,height:900});
     await wp.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     assert.equal((await firstAxes()).same,true,'Ticks must align after viewport resize');
     await world.locator('#wh-window').selectOption('bronze');
     await world.locator('#wh-list button[data-wh-item=exodus-early]').press('Enter');
     assert.match(await world.locator('#wh-detail').innerText(),/Textual chronology \/ proposal/);
     assert.equal(await world.locator('.wh-crosshair.wh-range').count(),1);
     await world.locator('#wh-list button[data-wh-item=exodus-late]').press('Enter');
     assert.match(await world.locator('#wh-detail').innerText(),/Ramesside/);
     await world.locator('#wh-window').selectOption('kingdoms');
     await world.locator('#wh-list button[data-wh-item=hezekiah]').press('Enter');
     assert.match(await world.locator('#wh-detail').innerText(),/Young’s reconstruction/);
     await world.locator('#wh-window').selectOption('roman');
     await world.locator('#wh-list button[data-wh-item=paul-corinth]').press('Enter');
     assert.equal(await world.locator('#wh-detail a[href="#nt/acts/18/12-17"]').count(),1);
     await world.locator('#wh-window').selectOption('all');
     assert.equal(await world.locator('#wh-list button').count(),163);
     majors=await world.locator('.wh-tick-label').allTextContents();
     assert.ok(majors.includes('1 CE')&&majors.every(t=>!/^0 /.test(t)));
     await world.locator('#wh-list button[data-wh-item=samaria]').press('Enter');
     const band=world.locator('.wh-crosshair.wh-range');
     await band.waitFor();
     assert.match(await world.locator('#wh-detail').textContent(),/722.721 BCE/);
     await world.getByRole('button',{name:'Zoom to selection'}).click();
     assert.ok((await band.boundingBox()).width>(await world.locator('.wh-crosshair').evaluate(node=>parseFloat(getComputedStyle(node).borderLeftWidth))));
     assert.equal(await world.locator('#wh-window').inputValue(),'focus');
     await world.locator('#wh-window').selectOption('assyrian');
     await wc.setOffline(true);
     await world.locator('#wh-window').selectOption('all');
     await world.locator('#wh-kind').selectOption('artifact');
     const artifacts=world.locator('#wh-list button');
     assert.equal(await artifacts.count(),11);
     for(const id of ['merneptah','tel-dan','taylor-prism','cyrus-cylinder','gallio-inscription']){
       assert.equal(await world.locator('#wh-list button[data-wh-item="'+id+'"]').count(),1);
     }
     await world.locator('#wh-lane').selectOption('persia');
     assert.equal(await artifacts.count(),1);
     await artifacts.first().press('Enter');
     await world.locator('#wh-detail').getByRole('heading',{name:'Cyrus Cylinder'}).waitFor();
     assert.match(await world.locator('#wh-detail').innerText(),/not a copy of the decree in Ezra/);
     await world.getByRole('button',{name:'Zoom to selection'}).click();
     await wp.waitForFunction(()=>location.hash==='#charts/world-history/focus~persia~artifact~cyrus-cylinder');
     const share=wp.url();
     assert.equal(await world.locator('img').count(),0);
     assert.deepEqual(requests,[],'Chart controls must not request external assets');
     await wc.setOffline(false);
     await wp.reload();
     await world.locator('#wh-detail').getByRole('heading',{name:'Cyrus Cylinder'}).waitFor();
     assert.equal(wp.url(),share);
     await world.getByRole('link',{name:'Open Kings & Prophets'}).click();
     await wp.locator('#kp-rows a[href="#ot/2-kings/18/13-16"]').waitFor();
     await world.waitFor({state:'hidden'});
   }finally{await wc.close()}
 }

 // Continuous date-window zoom must retain the chart and existing route/selection.
 for(const touch of [false,true]){
   const width=touch?390:1280;
   const zc=await browser.newContext({viewport:{width,height:850},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
   const zp=await zc.newPage();
   try{
     await zp.goto(root+'#charts/world-history/assyrian~all~all~sennacherib');
     const world=zp.locator('#db-world-history'),plot=world.locator('.wh-scroll'),zoom=world.getByRole('button',{name:'Zoom to selection'}),count=world.locator('#wh-count');
     await world.locator('#wh-detail h2').waitFor();
     await zoom.click();
     assert.equal(await world.locator('#wh-window').inputValue(),'focus');
     assert.ok(await zoom.evaluate(e=>document.activeElement===e),'Zoom must retain focus on its button');
     assert.ok(await world.evaluate(e=>e.scrollTop<20&&e.querySelector('.wh-scroll').getBoundingClientRect().top<innerHeight),'Zoom must keep the timeline in view');
     const initial=await count.innerText();
     await world.getByRole('button',{name:'Zoom in',exact:true}).click();
     assert.notEqual(await count.innerText(),initial);assert.match(zp.url(),/range\./);
     const narrow=await count.innerText();
     await world.getByRole('button',{name:'Zoom out',exact:true}).click();
     assert.notEqual(await count.innerText(),narrow);
     const shared=zp.url(),text=await count.innerText();
     await zp.reload();await world.locator('#wh-detail h2').waitFor();
     assert.equal(await count.innerText(),text);assert.equal(zp.url(),shared);
     const before=await count.innerText(),box=await plot.boundingBox();
     if(touch){
       const cd=await zc.newCDPSession(zp),y=box.y+20,x=box.x+box.width*.72;
       const pinch=(type,delta)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:x-delta,y,id:1},{x:x+delta,y,id:2}]});
       await pinch('touchStart',20);await pinch('touchMove',30);await pinch('touchMove',50);await pinch('touchEnd',50);
       await cd.detach();
     }else{
       await zp.mouse.move(box.x+box.width*.7,box.y+20);
       await zp.keyboard.down('Control');await zp.mouse.wheel(0,-120);await zp.keyboard.up('Control');
     }
     await zp.waitForFunction(old=>document.querySelector('#wh-count').textContent!==old,before);
     assert.match(zp.url(),/range\./);
     assert.equal(await world.locator('#wh-detail h2').innerText(),'Sennacherib campaigns in Judah');
     await world.locator('#wh-window').selectOption('all');
     assert.equal(await world.locator('#wh-list button').count(),163);
     console.log(width+'px: timeline zoom keeps focus, buttons, shared bounds, '+(touch?'pinch':'Ctrl+wheel')+' and reset passed');
   }finally{await zc.close()}
 }

 // Pan dates even when the chart fits, or after reaching horizontal overflow edges.
 for(const touch of [false,true]){
   const width=touch?390:1450;
   const dc=await browser.newContext({viewport:{width,height:850},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
   const dp=await dc.newPage();
   await dp.goto(root+'#charts/world-history/focus~all~all~sennacherib');
   const chart=dp.locator('#db-world-history'),frame=chart.locator('.wh-scroll'),count=chart.locator('#wh-count'),heading=frame.locator('.wh-axis .wh-name');
   await chart.locator('#wh-detail h2').waitFor();
   const start=await count.innerText(),box=await frame.boundingBox();
   const headingX=(await heading.boundingBox()).x;
   const max=await frame.evaluate(e=>e.scrollWidth-e.clientWidth);
   if(!touch)assert.ok(max<=1,'Wide no-overflow viewport required');
   await frame.evaluate(e=>{e.scrollLeft=e.scrollWidth});
   const original=dp.url();
   const startX=box.x+box.width-45,y=box.y+35;
   let swipe;
   if(touch){
     const cd=await dc.newCDPSession(dp);
     swipe=async(x,delta)=>{await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=8;i++)await cd.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+delta*i/8,y}]});await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})};
   }else swipe=async(x,delta)=>{await dp.mouse.move(x,y);await dp.mouse.down();await dp.mouse.move(x+delta,y,{steps:8});await dp.mouse.up()};
   await swipe(startX,-150);await dp.waitForFunction(url=>location.href!==url,original);
   const later=await count.innerText();assert.notEqual(later,start,'drag must pan the calendar range even at edge');
   assert.match(dp.url(),/range\./);assert.ok(dp.url().endsWith('~sennacherib'),'drag must retain selected event');
   const readRange=url=>url.match(/range\.(-?\d+)\.(-?\d+)/).slice(1).map(Number);
   const laterRange=readRange(dp.url());assert.ok(laterRange[0]>-785,'left drag moves to later dates');
   assert.ok(Math.abs((await heading.boundingBox()).x-headingX)<2,'sticky lane retained');
   await frame.evaluate(e=>e.scrollLeft=0);
   const laterUrl=dp.url();await swipe(box.x+box.width-190,150);await dp.waitForFunction(url=>location.href!==url,laterUrl);
   const earlier=readRange(dp.url());assert.ok(earlier[0]<laterRange[0],'right drag moves earlier');
   const url=dp.url();await dp.reload();await chart.locator('#wh-detail h2').waitFor();assert.equal(dp.url(),url);
   // Re-establish the keyboard target after reload and font/layout settling.
   // Focus can scroll the frame, so set and verify the right edge AFTER focus.
   await dp.evaluate(()=>document.fonts.ready);
   await frame.focus();
   await frame.evaluate(e=>{e.scrollLeft=e.scrollWidth});
   await dp.waitForFunction(()=>{const e=document.querySelector('#db-world-history .wh-scroll');return e&&document.activeElement===e&&e.scrollLeft>=e.scrollWidth-e.clientWidth-1});
   const keyUrl=dp.url(),keyBefore=readRange(keyUrl);
   await dp.keyboard.press('ArrowRight');
   await dp.waitForFunction(url=>location.href!==url,keyUrl,{timeout:10000});
   assert.ok(readRange(dp.url())[0]>keyBefore[0]);
   console.log(width+'px date panning both directions at edge, sticky lane, selected event, shared range, arrow key passed');
   await dc.close();
 }

 // The timeline's desktop drag must coexist with its native touch and keyboard inputs.
 for(const touch of [false,true]){
   const dc=await browser.newContext({viewport:{width:touch?390:860,height:850},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
   try{
     const dp=await dc.newPage();
     await dp.goto(root+'#charts/world-history/assyrian~all~all~sennacherib');
     const chart=dp.locator('#db-world-history');
     const frame=chart.getByRole('region',{name:'Synchronized horizontal timeline'});
     const heading=frame.locator('.wh-axis .wh-name');
     await frame.locator('.wh-mark[data-wh-item=nineveh]').waitFor({state:'attached'});
     await frame.evaluate(el=>{el.scrollIntoView({block:'start'});el.scrollLeft=0});
     const box=await frame.boundingBox();
     const initialX=(await heading.boundingBox()).x;
     const original=dp.url();
     const readLeft=()=>frame.evaluate(el=>el.scrollLeft);
     if(touch){
       const cdp=await dc.newCDPSession(dp);
       const swipe=async(x,y,dx,dy)=>{
         const reply=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
         await reply('touchStart',[{x,y}]);
         for(let i=1;i<=10;i++)await reply('touchMove',[{x:x+i*dx/10,y:y+i*dy/10}]);
         await reply('touchEnd',[]);
       };
       await swipe(box.x+box.width-30,box.y+65,-150,0);
       await dp.waitForFunction(()=>document.querySelector('.wh-scroll').scrollLeft>35);
       assert.ok(Math.abs((await heading.boundingBox()).x-initialX)<2,'Lane headings should stay fixed while swiping');
       assert.equal(dp.url(),original);
       const top=await chart.evaluate(el=>el.scrollTop);
       await swipe(box.x+box.width-35,box.y+225,0,-110);
       await dp.waitForFunction(top=>document.querySelector('#db-world-history').scrollTop>top+35,top);
       await cdp.detach();
       // Use a real touch tap on a currently visible date, beyond sticky lane names.
       const visible=await frame.evaluate(el=>{
         const bounds=el.getBoundingClientRect(), minX=el.querySelector('.wh-name').getBoundingClientRect().right;
         return Array.from(el.querySelectorAll('.wh-mark')).map(n=>[n,n.getBoundingClientRect()]).find(([n,r])=>{
           const x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;
           return n.dataset.whItem!=='sennacherib'&&x>minX&&x<bounds.right&&y>Math.max(bounds.top,0)&&y<innerHeight&&document.elementFromPoint(x,y)===n;
         })?.[0].dataset.whItem;
       });
       assert.ok(visible,'Expected a visible date target after mobile swipes');
       await frame.locator('.wh-mark[data-wh-item="'+visible+'"]').tap();
       await dp.waitForFunction(id=>location.hash.endsWith('~'+id),visible);
     }else{
       const point={x:box.x+box.width-65,y:box.y+22};
       assert.equal(await dp.evaluate(p=>getComputedStyle(document.elementFromPoint(p.x,p.y)).cursor,point),'grab');
       await dp.mouse.move(point.x,point.y);await dp.mouse.down();
       await dp.mouse.move(point.x-92,point.y,{steps:8});
       assert.equal(await dp.evaluate(p=>getComputedStyle(document.elementFromPoint(p.x-92,p.y)).cursor,point),'grabbing');
       await dp.mouse.up();
       assert.ok(await readLeft()>60);
       assert.ok(Math.abs((await heading.boundingBox()).x-initialX)<2,'Lane headings should stay fixed while dragging');
       assert.equal(dp.url(),original);
       const mark=frame.locator('.wh-mark[data-wh-item=nineveh]');
       await mark.scrollIntoViewIfNeeded();
       const marker=await mark.boundingBox();
       const x=marker.x+marker.width/2,y=marker.y+marker.height/2;
       assert.equal(await dp.evaluate(({x,y})=>document.elementFromPoint(x,y)?.dataset.whItem,{x,y}),'nineveh');
       await dp.mouse.move(x,y);await dp.mouse.down();await dp.mouse.move(x+36,y,{steps:5});await dp.mouse.up();
       assert.equal(dp.url(),original,'Dragging from a date must not select it');
       await mark.click();
       await dp.waitForFunction(()=>location.hash.endsWith('~nineveh'));
       await chart.getByRole('button',{name:'Zoom to selection'}).click();
       await dp.waitForFunction(()=>location.hash.startsWith('#charts/world-history/focus~'));
       await frame.focus();
       await frame.evaluate(el=>{el.scrollLeft=0});
       await dp.keyboard.press('ArrowRight');
       await dp.waitForFunction(()=>document.querySelector('.wh-scroll').scrollLeft>0);
       assert.equal(await frame.evaluate(el=>el.tabIndex),0);
     }
   }finally{await dc.close()}
 }

 // A single Compact text selection must not change the native Study/Chapter checkboxes.
 for(const width of [1280,390]){
  const cc=await browser.newContext({viewport:{width,height:900},colorScheme:width===390?'dark':'light',serviceWorkers:'block'});
  try{
   const cp=await cc.newPage();
   await cp.addInitScript(()=>localStorage.setItem('directbible.controls.collapsed','false'));
   for(const nt of [false,true]){
    const route=nt?'nt/john/1':'ot/genesis/1',frame=cp.frameLocator('#reader');
    const layers=frame.locator(nt?'input[data-layer="literal"]':'input[data-toggle="mt.literal"]').first();
    const select=frame.getByRole('combobox',{name:'Text',exact:true});
    const prose=frame.locator(nt?'#compactReading':'#compact-prose');
    await cp.goto(root+'#'+route+'?view=compact'+(nt?'':'&reading=parallel'));
    await select.waitFor({timeout:60000});
    assert.equal(await select.inputValue(),'direct');
    assert.deepEqual(await select.locator('option').allTextContents(),['Direct English','Original','Transliteration','Literal English']);
    assert.ok(!(await layers.isVisible()),'Compact must hide multi-layer controls');
    await prose.getByText(/In the beginning/).first().waitFor({timeout:60000});
    const originalPrefs=await layers.isChecked();
    const readNativeText=()=>prose.evaluate((el,isNT)=>isNT
      ?Array.from(el.querySelectorAll('.compact-text'),s=>s.textContent).join(' ')
      :Array.from(el.querySelectorAll('p')).flatMap(p=>Array.from(p.childNodes).filter(n=>n.nodeType===3)).map(n=>n.textContent).join(''),nt);
    const base=await prose.innerText(),directText=await readNativeText();
    for(const [selection,pattern] of [['original',nt?/Εν|αρχ/iu:/בראשית/u],['transliteration',nt?/en arch/i:/ber|bə|r[eēʾ]/i],['literal',nt?/beginning/i:/beginning/i]]){
     await select.selectOption(selection);
     await cp.waitForFunction(kind=>new URLSearchParams(location.hash.split('?')[1]).get('text')===kind,selection);
     await frame.locator('#db-compact-text-status').getByText('Loading',{exact:false}).waitFor({state:'hidden',timeout:60000});
     assert.equal(await select.inputValue(),selection,await frame.locator('#db-compact-text-status').textContent());
     const changed=await prose.innerText();
     assert.notEqual(changed,base);
     assert.ok(pattern.test(changed.slice(0,500).normalize('NFD').replace(/\p{M}/gu,'')),selection+': '+changed.slice(0,85));
     assert.equal(await layers.isChecked(),originalPrefs);
     if(selection==='original'&&!nt){
      assert.equal(await prose.locator('bdi[lang=he][dir=rtl]').first().count(),1);
      assert.equal(await prose.locator('bdi[lang=grc]').first().count(),1);
     }
    }
    await cp.reload();
    await select.waitFor({timeout:60000});
    assert.equal(await select.inputValue(),'literal','A shared Compact link should retain the selected text');
    await frame.locator('#db-compact-text-status').getByText('Loading',{exact:false}).waitFor({state:'hidden',timeout:60000});
    assert.notEqual(await prose.innerText(),base,'The shared link must render literal prose, not just select its label');
    await frame.getByRole('button',{name:'Chapter',exact:true}).click();
    await frame.locator(nt?'#chapterView:not([hidden])':'body.chapter-mode .study-card .chapter-number:not([hidden])').first().waitFor({timeout:60000});
    await select.waitFor({state:'hidden'});
    assert.equal(await layers.isChecked(),originalPrefs);
    await frame.getByRole('button',{name:'Compact',exact:true}).click();
    await select.waitFor();
    assert.equal(await select.inputValue(),'literal');
    await select.selectOption('direct');
    assert.ok(await readNativeText()===directText,'The exact direct translation should return');
    await frame.getByRole('button',{name:'Charts',exact:true}).click();
    const menu=frame.getByRole('dialog',{name:'Charts'});
    await menu.waitFor();
    assert.equal(await menu.locator('.db-chart-card').count(),nt?16:13);
    if(nt)for(const id of ['nt-atlas-reader-link','nt-places-reader-link','nt-timeline-reader-link'])assert.ok(await menu.locator('#'+id).isVisible());
    assert.ok(await menu.getByRole('button',{name:'Old Testament Atlas',exact:true}).isVisible());
    assert.ok(await menu.getByRole('button',{name:'Biblical Manuscripts',exact:true}).isVisible());
    assert.equal(await menu.locator('.db-chart-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),width===390?1:2);
    assert.ok(await menu.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Chart menu must not scroll sideways');
    await menu.getByRole('button',{name:'Biblical History in World Context',exact:true}).click();
    await cp.locator('#wh-title').waitFor();
    assert.match(cp.url(),/#charts\/world-history/);
   }
  }finally{await cc.close()}
 }

 // Hold the route finalizer to catch early controls deterministically.
 {
 const p=await browser.newPage({serviceWorkers:'block'});
 await p.addInitScript(()=>{
  if(window!==window.top)return;
  const interval=window.setInterval;
  window.setInterval=(fn,ms,...args)=>interval(function(){
   if(fn.name==='finishRoutedReader'&&!window.releaseTestRouteReady)return;
   return fn(...args);
  },ms);
 });
 await p.goto(root+'#ot/genesis/1?view=compact&reading=mt&text=literal');
 const d=p.frameLocator('#reader');
 await d.locator('#compact-prose:not([hidden]) section').waitFor({timeout:15000});
 const choice=d.locator('#db-compact-text');
 assert.ok(!await choice.isVisible(),'The Compact picker must not appear before the routed mode settles');
 await p.evaluate(()=>window.releaseTestRouteReady=true);
 await choice.waitFor();
 assert.equal(await choice.inputValue(),'literal');
 await d.locator('#db-compact-text-status').getByText('Loading',{exact:false}).waitFor({state:'hidden',timeout:15000});
 await d.getByRole('button',{name:'Chapter',exact:true}).click();
 await d.locator('body.chapter-mode').waitFor();
 await choice.waitFor({state:'hidden'});
 await p.close();
 }

 for(const width of [1280,390]){
  const c=await browser.newContext({viewport:{width,height:870},colorScheme:width===390?'dark':'light',serviceWorkers:'block'});
  try{
   const p=await c.newPage();
   const loc=(selector)=>p.frameLocator('#db-plan-frame').locator(selector);
   await p.goto(root+'#ot/genesis/1?view=compact&reading=mt');
   const reader=p.frameLocator('#reader');
   await reader.locator('#db-home-top').click();await p.locator('#open-resources').click();await p.locator('#resources-plans').click();await loc('#scope').selectOption('ot');await p.waitForFunction(()=>location.hash.startsWith('#plans?')&&new URLSearchParams(location.hash.split('?')[1]).get('scope')==='ot');
   await loc('#pages .prose').first().waitFor({timeout:25000});
   assert.match(await loc('#pages').innerText(),/In the beginning/);
   await loc('#read').click();
   await loc('#read').getByText('Undo day completion',{exact:true}).waitFor();
   await p.reload();
   await loc('#read').getByText('Undo day completion',{exact:true}).waitFor({timeout:25000});
   await loc('#witness').selectOption('parallel');
   await loc('#pages').getByText('Greek LXX',{exact:true}).first().waitFor({timeout:25000});
   await c.setOffline(true);
   await loc('#text').selectOption('original');
   await loc('#pages bdi[lang=he]').first().waitFor({timeout:15000});
   assert.ok(await loc('#pages bdi[lang=grc]').count()>=1);
   await c.setOffline(false);
   await p.goto(root+'#plans?scope=bible&order=chronological&start=2027-01-01&days=365&day=1');
   await loc('#pages .prose').first().waitFor({timeout:25000});
   await loc('#next').click();
   await p.waitForURL(/day=2/);
   await loc('#pages h2').getByText('Day 2 · 2027-01-02').waitFor();
   await p.goBack();
   await loc('#pages h2').getByText('Day 1 · 2027-01-01').waitFor();
   await p.goto(root+'#plans/sequence?scope=ot&section=primeval-narrative');
   await loc('#pages .prose').first().waitFor({timeout:25000});
   assert.ok(await loc('#pagenext').isVisible());
   await loc('#pagenext').click();
   await loc('#pages').getByText('Passage page 2 of',{exact:false}).waitFor();
   await loc('#pages .prose h3 a').first().waitFor({timeout:25000});
   await loc('#pages .prose h3 a').last().click();
   await p.waitForURL(/#ot\//);
   await reader.locator('#db-home-top').waitFor();
   await p.goto(root+'#nt/john/1?view=compact');
   // A hash-only switch can leave the previous iframe DOM visible briefly.
   // Wait for the requested NT passage to become the verified last selection.
   await p.waitForFunction(()=>{const r=JSON.parse(localStorage.getItem('directbible.last')||'null');return r?.key==='nt'&&r?.label==='John 1'},{},{timeout:60000});
   await reader.locator('#db-home-top').waitFor();assert.equal(await reader.locator('#db-reading-plans-link').count(),0);
   assert.equal(await reader.locator('#db-earlier-nt-tools').count(),0,'No redundant legacy NT plans section');
   assert.ok(!await reader.locator('.mode-switch [data-mode="chronological"]').isVisible(),'Native superseded chronology is hidden in unified reader');
   assert.equal(await reader.locator('#db-chronological-link').count(),0,'Chronology has independent Home entry');
   await reader.locator('#db-home-top').click();await p.locator('#open-resources').click();await p.locator('#resources-plans').click();await loc('#scope').selectOption('nt');
   await loc('#pages .prose').first().waitFor({timeout:25000});
   assert.ok(await loc('#witness').isDisabled());
   await loc('#leave').click();await p.locator('#db-resources').waitFor();await p.locator('#db-home').click();await p.locator('#resume').click();await p.waitForURL(/#nt\/john/);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.goto(root+'#plans?scope=nt&order=canonical&days=365&day=1&start=2027-01-01');
   const plan=p.frameLocator('#db-plan-frame');
   const ntFirst=plan.getByRole('link',{name:'Matthew 1:1–25',exact:true});
   const bibleFirst=plan.getByRole('link',{name:'Genesis 1:1–31',exact:true});
   await ntFirst.waitFor({timeout:25000});
   await loc('#read').click();
   await loc('#read').getByText('Undo day completion',{exact:true}).waitFor();
   await loc('#scope').selectOption('bible');
   await p.waitForURL(/scope=bible(?:&|$)/);
   await bibleFirst.waitFor({timeout:25000});
   await loc('#read').getByText('Mark day read',{exact:true}).waitFor();
   await p.goBack();
   await ntFirst.waitFor({timeout:25000});
   await loc('#read').getByText('Undo day completion',{exact:true}).waitFor();
   for(const [scope,title,route] of [
    ['ot','Genesis 1:1–31',/#ot\/genesis\/1\/1-31(?:\?|$)/],
    ['nt','Matthew 1:1–25',/#nt\/matthew\/1\/1-25(?:\?|$)/]
   ]){
    await p.goto(root+'#plans?scope='+scope+'&order=canonical&days=365&day=1&start=2027-01-01&reading=mt');
    const heading=p.frameLocator('#db-plan-frame').getByRole('link',{name:title,exact:true});
    await heading.waitFor({timeout:25000});
    assert.match(await heading.getAttribute('href'),route,'A plan heading must link the whole visible passage');
    // An expanded preference must not force Settings open for plan passages.
    await p.evaluate(()=>localStorage.setItem('directbible.controls.collapsed','false'));
    await heading.click();
    await p.waitForURL(route);
    if(scope==='ot')await reader.locator('body.range-mode').waitFor({timeout:25000});
    else await p.waitForFunction(()=>document.querySelector('#reader')?.contentWindow?.location.hash==='#range=Matthew%201%3A1-25',{},{timeout:25000});
    const settings=reader.locator('#db-settings');
    await settings.waitFor();
    assert.equal(await settings.evaluate(n=>n.open),false);
    assert.equal(await p.evaluate(()=>localStorage.getItem('directbible.controls.collapsed')),'false');
    await settings.locator(':scope > summary').click();
    assert.equal(await settings.evaluate(n=>n.open),true);
    await p.goBack();
    await heading.waitFor({timeout:25000});
   }
   await p.goto(root+'#plans/sequence?scope=ot&section=wisdom-and-poetry');
   await loc('#pages h2').getByText('Wisdom and poetry without a secure date').waitFor();
   await loc('#pages').getByText('Supplementary reading: no secure date placement.').waitFor();
   console.log(width+'px: real reader entry points, route persistence, canonical and chronological plans, mapped witnesses, cached offline text and return to the Bible passed.');
  }finally{await c.close()}
 }

 for(const width of [1280,390]){
 const ctx=await browser.newContext({viewport:{width,height:900},hasTouch:width===390,colorScheme:width===390?'dark':'light',serviceWorkers:'block'});
 try{
  const p=await ctx.newPage();
  const f=p.frameLocator('#db-plan-frame'),get=id=>f.locator(id),cal=get('#plan-calendar');
  const date=iso=>get('[data-cal-date="'+iso+'"]');
  const tap=locator=>width===390?locator.tap():locator.click();
  await p.goto(root+'#plans?scope=ot&order=canonical&start=2028-02-27&days=12&day=1');
  await get('#pages .prose').first().waitFor({timeout:25000});
  const selected=get('#pages h2');assert.match(await selected.innerText(),/Day 1 · 2028-02-27/);
  await cal.locator('summary').click();
  await get('#cal-month').getByText('February 2028',{exact:true}).waitFor({timeout:25000});
  assert.equal(await get('#cal-month').innerText(),'February 2028');
  assert.equal(await get('#cal-prev').isEnabled(),false);
  const leap=date('2028-02-29'),first=date('2028-02-27');
  assert.equal(await leap.count(),1);
  assert.equal(await get('#cal-days button').count(),3);
  assert.equal(await leap.getAttribute('data-completed'),'false');
  assert.equal(await leap.getAttribute('aria-pressed'),null);
  assert.equal(await first.getAttribute('aria-current'),'true');
  const size=await leap.boundingBox();assert.ok(size.height>=44&&size.width>=32,'single touch target must be large');
  await tap(leap);await p.waitForURL(/day=3/);
  await get('#read').getByText('Mark day read',{exact:true}).waitFor({timeout:25000});
  assert.equal(await leap.getAttribute('aria-current'),'true');
  assert.equal(await leap.getAttribute('aria-pressed'),'false');
  assert.equal(await leap.locator('.calendar-completion').isVisible(),false);
  assert.match(await selected.innerText(),/Day 3 · 2028-02-29/);
  await tap(leap);assert.equal(await leap.getAttribute('aria-pressed'),'true');
  assert.equal(await leap.locator('.calendar-completion').isVisible(),true);
  await get('#read').getByText('Undo day completion',{exact:true}).waitFor();
  assert.match(await get('#cal-note').innerText(),/Marked read/);
  // Selecting another day or returning to a completed date never toggles it.
  await first.press('Enter');await p.waitForURL(/day=1/);
  await get('#read').getByText('Mark day read',{exact:true}).waitFor();
  assert.equal(await leap.getAttribute('data-completed'),'true');
  assert.equal(await leap.getAttribute('aria-pressed'),null);
  await leap.press('Enter');await p.waitForURL(/day=3/);
  await get('#read').getByText('Undo day completion',{exact:true}).waitFor();
  assert.equal(await leap.getAttribute('aria-pressed'),'true');
  await get('#cal-next').click();assert.equal(await get('#cal-month').innerText(),'March 2028');
  assert.equal(await get('#cal-next').isEnabled(),false);
  assert.match(await selected.innerText(),/Day 3 · 2028-02-29/);
  await p.reload();await get('#read').getByText('Undo day completion',{exact:true}).waitFor({timeout:25000});
  await cal.locator('summary').click();await leap.waitFor();assert.equal(await leap.getAttribute('aria-pressed'),'true');
  await ctx.setOffline(true);await tap(leap);assert.equal(await leap.getAttribute('aria-pressed'),'false');
  await get('#read').getByText('Mark day read',{exact:true}).waitFor();
  // Existing explicit completion button updates the same square.
  await leap.press('Enter');await get('#read').getByText('Undo day completion',{exact:true}).waitFor();
  await get('#read').click();assert.equal(await leap.getAttribute('aria-pressed'),'false');
  await ctx.setOffline(false);
  const layout=await get('body').evaluate(el=>({view:el.clientWidth,scroll:el.scrollWidth}));assert.ok(layout.scroll<=layout.view);
  await p.goto(root+'#plans/sequence?scope=ot');await get('#pages .prose').first().waitFor({timeout:25000});
  assert.equal(await cal.isVisible(),false);
  console.log(width+'px: single date square, select then toggle, touch/keyboard, leap day, persistence, offline undo, and explicit completion button passed');
 }finally{await ctx.close()}
 }

 for(const width of [1280,390]){
  const c=await browser.newContext({viewport:{width,height:870},acceptDownloads:true,serviceWorkers:'block'});try{
  const p=await c.newPage();
  const wave=Buffer.alloc(44+4*24000*2);
  wave.write('RIFF');wave.writeUInt32LE(wave.length-8,4);wave.write('WAVEfmt ',8);
  wave.writeUInt32LE(16,16);wave.writeUInt16LE(1,20);wave.writeUInt16LE(1,22);
  wave.writeUInt32LE(24000,24);wave.writeUInt32LE(48000,28);wave.writeUInt16LE(2,32);
  wave.writeUInt16LE(16,34);wave.write('data',36);wave.writeUInt32LE(wave.length-44,40);
  for(let i=44;i<wave.length;i+=2)wave.writeInt16LE(Math.round(Math.sin(i/24)*2000),i);
  await p.addInitScript(bytes=>{if(self!==top)return;window.fixtureReady=new Promise((resolve,reject)=>{
    const req=indexedDB.open('dgt-streaming-private-voice',1);req.onupgradeneeded=()=>req.result.createObjectStore('voice');
    req.onerror=()=>reject(req.error);req.onsuccess=()=>{const tx=req.result.transaction('voice','readwrite'),store=tx.objectStore('voice'),q=store.get('profiles');
     q.onsuccess=()=>{if(!q.result?.length)store.put([{id:'sample',name:'Test voice',blob:new Blob([new Uint8Array(bytes)],{type:'audio/wav'})}],'profiles');};
     tx.oncomplete=()=>{req.result.close();resolve(true)};tx.onerror=()=>reject(tx.error);
    };
  })},[...wave]);
  for(const [section,ref] of [['nt','#nt/matthew/2'],['ot','#ot/genesis/1/1-3?reading=mt']]){
   await p.goto(root+ref);await p.evaluate(()=>window.fixtureReady);
   const f=p.frameLocator('#reader');
   await openNarrationSettings(f);
   await f.getByRole('button',{name:'Manage voices',exact:true}).click();
   const dialog=f.getByRole('dialog',{name:'Manage voices'});
   await dialog.getByRole('option',{name:'Test voice',exact:true}).waitFor({state:'attached'});
   const exp=dialog.getByRole('button',{name:'Export profile',exact:true}),imp=dialog.getByRole('button',{name:'Import profile',exact:true});
   assert.equal(await exp.isEnabled(),false);assert.equal(await imp.isEnabled(),false);
   await dialog.getByRole('checkbox').check();
   const [download]=await Promise.all([p.waitForEvent('download'),exp.click()]);
   assert.equal(download.suggestedFilename(),'DirectBible-Test-voice.dgtvoice');
   const bytes=readFileSync(await download.path()),split=bytes.indexOf(10);
   assert.deepEqual(JSON.parse(bytes.subarray(0,split)),{schema:1,name:'Test voice',mime:'audio/wav'});
   assert.deepEqual(bytes.subarray(split+1),wave);
   const [failed]=await Promise.all([p.waitForEvent('filechooser'),imp.click()]);
   await failed.setFiles({name:'wrong.dgtvoice',mimeType:'application/octet-stream',buffer:Buffer.from('{}\nfoo')});
   await dialog.getByText(/Could not read this/).waitFor();
   const [chooser]=await Promise.all([p.waitForEvent('filechooser'),imp.click()]);
   await chooser.setFiles({name:'test.dgtvoice',mimeType:'application/octet-stream',buffer:bytes});
   const review=f.getByRole('dialog',{name:'Review your sample'});
   await review.waitFor();
   assert.equal(await review.getByRole('textbox',{name:'Voice name'}).inputValue(),'Test voice');
   assert.ok(await review.locator('audio[src^="blob:"]').count());
   if(section==='ot'){
    await review.getByRole('textbox',{name:'Voice name'}).fill('Imported QA voice');
    await review.getByRole('button',{name:'Save & use voice',exact:true}).click();
    await review.waitFor({state:'hidden'});
    await f.getByRole('combobox',{name:'Narrator'}).getByRole('option',{name:/Imported QA voice/}).waitFor({state:'attached'});
    const count=await p.evaluate(()=>new Promise((resolve,reject)=>{
      const q=indexedDB.open('dgt-streaming-private-voice',1);q.onerror=()=>reject(q.error);
      q.onsuccess=()=>{const db=q.result,t=db.transaction('voice','readonly'),g=t.objectStore('voice').get('profiles');g.onsuccess=()=>resolve(g.result.map(v=>v.name));t.oncomplete=()=>db.close();};
    }));
    assert.deepEqual(count,['Test voice','Imported QA voice']);
   }else await review.getByRole('button',{name:'Cancel',exact:true}).click();
   console.log(width,section,'consent, exact portable export, import preview and malformed rejection passed');
   // Add a disposable second sample, reload and choose it by its stable ID.
   // Deletion must not depend on recording consent or touch other profiles.
   const beforeDelete=await p.evaluate(()=>new Promise((resolve,reject)=>{
    const q=indexedDB.open('dgt-streaming-private-voice',1);q.onerror=()=>reject(q.error);q.onsuccess=()=>{
     const db=q.result,t=db.transaction('voice','readwrite'),store=t.objectStore('voice'),g=store.get('profiles');let original;
     g.onsuccess=()=>{original=g.result.map(v=>v.id);store.put([...g.result,{...g.result[0],id:'delete-qa',name:'Delete QA voice'}],'profiles');};
     t.oncomplete=()=>{db.close();resolve(original)};t.onerror=()=>reject(t.error);
    };
   }));
   await p.reload();
   await openNarrationSettings(f);
   const narrator=section==='nt'?f.locator('#db-narrator-choice'):f.getByRole('combobox',{name:'Narrator'});
   const selectedId=section==='nt'?'db-live:delete-qa':'delete-qa';
   await narrator.locator('option[value="'+selectedId+'"]').waitFor({state:'attached'});
   await narrator.selectOption(selectedId);
   await f.getByRole('button',{name:'Manage voices',exact:true}).click();
   const management=f.getByRole('dialog',{name:'Manage voices'});
   const saved=management.getByRole('combobox',{name:'Saved personal voice'});
   await saved.getByRole('option',{name:'Delete QA voice',exact:true}).waitFor({state:'attached'});
   await saved.selectOption('delete-qa');
   const remove=management.getByRole('button',{name:'Delete voice',exact:true});
   assert.equal(await management.getByRole('checkbox').isChecked(),false);
   assert.equal(await remove.isEnabled(),true);
   p.once('dialog',async d=>{assert.match(d.message(),/Delete QA voice/);await d.dismiss()});
   await remove.click();
   assert.equal(await saved.inputValue(),'delete-qa');
   p.once('dialog',async d=>{assert.match(d.message(),/Delete QA voice/);await d.accept()});
   await remove.click();
   await management.getByText('Deleted saved voice: Delete QA voice.').waitFor();
   assert.equal(await saved.getByRole('option',{name:'Delete QA voice',exact:true}).count(),0);
   await management.getByRole('button',{name:'Done',exact:true}).click();
   await narrator.locator('option[value="'+selectedId+'"]').waitFor({state:'detached'});
   assert.notEqual(await narrator.inputValue(),selectedId);
   const afterDelete=await p.evaluate(()=>new Promise((resolve,reject)=>{
    const q=indexedDB.open('dgt-streaming-private-voice',1);q.onerror=()=>reject(q.error);q.onsuccess=()=>{
     const db=q.result,t=db.transaction('voice','readonly'),g=t.objectStore('voice').get('profiles');
     g.onsuccess=()=>resolve(g.result.map(v=>v.id));t.oncomplete=()=>db.close();
    };
   }));
   assert.deepEqual(afterDelete,beforeDelete);
   assert.notEqual(await p.evaluate(()=>localStorage.getItem('directbible:saved-english-profile')),'delete-qa');
   console.log(width,section,'named deletion confirmation/cancel, consent unchecked, narrator selection refresh and other profiles preserved');

  }
  }finally{await c.close()}
 }

 await linkPage.goto(root+"#charts/divine-names/christ");
 await linkPage.locator("#dn-christ a[href='#nt/john/1/41']").waitFor();
 await linkPage.setViewportSize({width:1280,height:900});

 await linkPage.goto(root+"#nt/john/3/16");
 await linkPage.waitForFunction(()=>{const d=document.querySelector("#reader").contentDocument;return d.querySelector("#book")?.value==="john"&&d.querySelector("#chapter")?.value==="3"&&d.querySelector("#verse")?.value==="16"&&d.querySelector("#openTodayReading")?.disabled===false},{},{timeout:60000});
 await linkPage.goto(root+"#ot/genesis/1?reading=mt");
 await linkPage.waitForFunction(()=>{const d=document.querySelector("#reader").contentDocument;return d.querySelector("#book-select")?.value==="Genesis"&&d.querySelector("#chapter-select")?.value==="1"&&d.querySelector("#reading-mode")?.value==="mt"&&d.querySelector("#reader-controls")?.hidden===false},{},{timeout:60000});
 // A fresh deep link must render Paleo-Hebrew without opening Appearance.
 await linkPage.goto(root+"#ot/exodus/28/36?reading=mt&script=paleo&mtlayers=original,direct&manuscripts=none");
 await linkPage.waitForFunction(()=>{const d=document.querySelector("#reader").contentDocument;return d.querySelector("#book-select")?.value==="Exodus"&&d.querySelector("#chapter-select")?.value==="28"&&d.querySelector("#verse-select")?.value==="36"&&d.querySelector("#db-mt-script")?.value==="paleo"&&d.querySelector('.db-paleo-line')?.textContent.includes("𐤒𐤃𐤔")&&d.querySelector('input[data-toggle="mt.original"]')?.checked===true&&d.querySelector('input[data-toggle="mt.transliteration"]')?.checked===false},{},{timeout:60000});
 await linkPage.waitForFunction(()=>new URLSearchParams(location.hash.split("?")[1]).get("script")==="paleo");
 await linkPage.reload();
 await linkPage.waitForFunction(()=>document.querySelector("#reader").contentDocument.querySelector('.db-paleo-line')?.textContent.includes("𐤒𐤃𐤔"),{},{timeout:60000});
 await linkPage.goto(root+"#ot/exodus/28/36?reading=mt&script=pointed");
 await linkPage.waitForFunction(()=>{const d=document.querySelector("#reader").contentDocument;return d.querySelector("#db-mt-script")?.value==="pointed"&&!d.querySelector('.db-paleo-line')},{},{timeout:60000});
 // Hebrew traversal ends on MT Malachi 3:24; its mapped Greek is 4:5,
 // not 4:6 (the Moses verse that physically closes this manuscript book).
 const alexN628="https://archive.org/download/codex-alexandrinus/page/n628.jpg";
 const fixtureN628=route=>route.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="4096" height="6144"><rect width="4096" height="6144" fill="#eee"/></svg>'});
 await linkPage.route(alexN628,fixtureN628);
 const alexIIIF628=/^https:\/\/iiif\.archive\.org\/image\/iiif\/3\/codex-alexandrinus.*CodexAlexandrinus_0628\.jp2\//;
 await linkPage.route(alexIIIF628,fixtureN628);
 for (const [mt,lxx,greek,top] of [[24,5,/ἀποκαταστήσει/,504],[22,6,/Μνήσθητε/,540]]){
   await linkPage.goto(root+"#ot/malachi/3/"+mt+"?reading=parallel&manuscripts=alexandrinus");
   const mtNative=linkPage.frameLocator("#reader").locator('[data-verse-id="mt/wlc/Mal/3/'+mt+'"]:visible').first();
   const lxxNative=linkPage.frameLocator("#reader").locator('[data-verse-id="lxx/swete/Mal/4/'+lxx+'"]:visible').first();
   await mtNative.waitFor({timeout:60000});
   const crop=lxxNative.getByRole("button",{name:"Explore full manuscript page n628"});
   await crop.waitFor({timeout:60000});
   assert.match(await lxxNative.innerText(),greek);
   assert.match(await lxxNative.locator('[data-manuscript-page="n628"]').textContent(),/visual review/);
   await crop.click();
   const fullPage=linkPage.frameLocator("#reader").getByRole("dialog",{name:"Full manuscript page"});
   await fullPage.locator(".ms-overlay rect").waitFor({timeout:60000});
   assert.equal(await fullPage.locator(".ms-overlay rect").getAttribute("y"),String(top));
   await fullPage.getByRole("button",{name:/close/i}).click();
 }
 await linkPage.unroute(alexN628,fixtureN628);
 await linkPage.unroute(alexIIIF628,fixtureN628);
 // Isaiah 7:14 uses the same verified public-domain leaf, but requests only
 // a bounded IIIF region; a failed crop falls back to a smaller full image.
 const alexIIIF634=/^https:\/\/iiif\.archive\.org\/image\/iiif\/3\/codex-alexandrinus.*CodexAlexandrinus_0634\.jp2\//;
 const alexLegacy634="https://archive.org/download/codex-alexandrinus/page/n634.jpg";
 const requests634=[];let failCrop=false, failAll=false;
 const fixture634=route=>{
   const url=route.request().url();requests634.push(url);
   if(failAll||(failCrop&&!url.includes('/full/')))return route.abort();
   return fixtureN628(route);
 };
 await linkPage.route(alexIIIF634,fixture634);
 await linkPage.route(alexLegacy634,fixture634);
 async function isaiahCrop(){
   await linkPage.goto(root+"#ot/isaiah/7/14?reading=lxx&manuscripts=alexandrinus");
   const crop=linkPage.frameLocator("#reader").getByRole("button",{name:"Explore full manuscript page n634"});
   await crop.waitFor({timeout:60000});return crop;
 }
 let isaCrop=await isaiahCrop();
 await isaCrop.locator("img").waitFor({state:"visible",timeout:60000});
 assert.ok(requests634.some(u=>u.includes('/2048,2258,1361,379/1100,/0/default.jpg')),JSON.stringify(requests634));
 // Reload rather than merely toggling a preference to discard old DOM/state.
 failCrop=true;requests634.length=0;await linkPage.reload();isaCrop=await isaiahCrop();
 await isaCrop.locator("img").waitFor({state:"visible",timeout:60000});
 assert.ok(requests634.some(u=>u.includes('/full/1600,/0/default.jpg')),JSON.stringify(requests634));
 failAll=true;requests634.length=0;await linkPage.reload();isaCrop=await isaiahCrop();
 await isaCrop.getByText(/Photograph unavailable/).waitFor({timeout:60000});
 assert.equal(await isaCrop.locator("img, .ms-overlay").count(),0);
 assert.ok(requests634.some(u=>u===alexLegacy634),JSON.stringify(requests634));
 await linkPage.unroute(alexIIIF634,fixture634);await linkPage.unroute(alexLegacy634,fixture634);

 await linkPage.goto(root+"#nt/john/1/1?layers=original,direct&manuscripts=sinaiticus");
 await linkPage.waitForFunction(()=>{const d=document.querySelector("#reader").contentDocument;return d.querySelector("#openTodayReading")?.disabled===false&&d.querySelector('input[data-layer="greek"]')?.checked===true&&d.querySelector('input[data-layer="translit"]')?.checked===false&&d.querySelector("#showManuscript")?.checked===true},{},{timeout:60000});
 // The sticky toolbar is minimal at all widths; the native heading owns passage identity.
 const quickBar=linkPage.frameLocator("#reader").locator("#db-reading-bar");
 async function checkChapterBar(reference,width){
   await linkPage.setViewportSize({width,height:844});
   await linkPage.waitForFunction(ref=>{
    const d=document.querySelector("#reader").contentDocument;
    const heading=d.querySelector('#compactView:not([hidden]) #compactHeading')||d.querySelector('body.compact #chapter-heading');
    return heading?.textContent.trim()===ref&&heading.getClientRects().length>0&&d.querySelector('#db-quick-view')?.getAttribute('aria-label')==='Switch to Study reading mode';
   },reference,{timeout:60000});
   await quickBar.getByRole("button",{name:"Narrate",exact:true}).waitFor({timeout:60000});
   await quickBar.getByRole("button",{name:"Listen for voice commands",exact:true}).waitFor({timeout:60000});
   const layout=await quickBar.evaluate(bar=>{
    const previous=bar.querySelector("#db-previous"),next=bar.querySelector("#db-next");return {overflow:bar.scrollWidth-bar.clientWidth,previous:previous.innerText.trim(),next:next.innerText.trim(),previousHeight:previous.getBoundingClientRect().height,nextHeight:next.getBoundingClientRect().height,buttons:[...bar.querySelectorAll('button')].map(b=>b.getAttribute('aria-label')||b.textContent.trim()),repeated:!!bar.querySelector('.db-position')};
   });
   assert.ok(layout.overflow<=1,JSON.stringify(layout));
   assert.equal(layout.previous,"←");assert.equal(layout.next,"→");
   assert.ok(layout.previousHeight>=44&&layout.nextHeight>=44);
   assert.deepEqual(layout.buttons,['Previous passage','Home','Picker','Narrate','Listen for voice commands','Open voice commands','Switch to Study reading mode','Focus reading','Next passage']);
   assert.equal(layout.repeated,false);
   const box=linkPage.frameLocator("#reader").locator("#db-settings");
   if(await box.evaluate(n=>n.open))await box.locator(':scope > summary').click();
   await quickBar.getByRole('button',{name:'Narrate',exact:true}).waitFor();
   await box.locator(':scope > summary').click();
   assert.ok(await quickBar.getByRole('button',{name:'Narrate',exact:true}).isVisible());
   await box.locator(':scope > summary').click();
   // Assert the actual preference synchronously before an immediate reload:
   // the native queued toggle event is too late if the iframe disappears.
   const sameTask=await box.evaluate(n=>{n.querySelector(':scope > summary').click();const expanded=localStorage.getItem('directbible.controls.collapsed');n.querySelector(':scope > summary').click();return {expanded,closed:localStorage.getItem('directbible.controls.collapsed'),open:n.open}});
   assert.deepEqual(sameTask,{expanded:'false',closed:'true',open:false});
 }
 await linkPage.goto(root+"#nt/john/1?view=compact&layers=original,transliteration,literal,direct&manuscripts=none");
 for(const width of [390,320,1280])await checkChapterBar("John 1",width);
 await linkPage.setViewportSize({width:390,height:844});
 await quickBar.getByRole("button",{name:"Next passage",exact:true}).click();
 await linkPage.frameLocator('#reader').locator('#db-settings:not([open])').waitFor();
 await checkChapterBar("John 2",390);
 await quickBar.getByRole("button",{name:"Previous passage",exact:true}).click();
 await checkChapterBar("John 1",390);
 await linkPage.reload();await linkPage.frameLocator('#reader').locator('#db-settings:not([open])').waitFor();
 await linkPage.goto(root+"#nt/1-thessalonians/5?view=compact");
 for(const width of [320,390])await checkChapterBar("1 Thessalonians 5",width);
 await linkPage.goto(root+"#ot/genesis/1?view=compact&reading=mt");
 await checkChapterBar("Genesis 1",390);
 await linkPage.evaluate(()=>localStorage.setItem("directbible.controls.collapsed","false"));
 await linkPage.close();
 const errors=[];
 page.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
 await page.goto(process.env.DIRECTBIBLE_URL || "http://127.0.0.1:8000/");
 const appVersion=await page.locator('meta[name="directbible-version"]').getAttribute("content");
 assert.match(appVersion,/^\d+\.\d+\.\d+$/);
 assert.equal(await page.title(),"DirectBible — v"+appVersion);
 assert.ok((await page.locator(".welcome-version").innerText()).includes("v"+appVersion));
 assert.equal(await page.locator("#reader").isVisible(),false);
 assert.equal(await page.locator("#picker").isVisible(),false);
 assert.equal(await page.locator("#dn-start,#j-home").count(),0,"Study references must not clutter welcome screen");
 const a=await page.locator("#resume").boundingBox(),b=await page.locator("#quick-picker").boundingBox(),r=await page.locator("#open-resources").boundingBox();
 assert.ok(Math.abs(a.width-b.width)<1&&Math.abs(a.width-r.width)<1&&Math.abs(a.height-b.height)<1&&Math.abs(a.height-r.height)<1,"All three startup tiles must be equal");
 await page.locator("#open-resources").click();
 await page.locator("#resources-methodology").click();
 await page.locator("#db-methodology-title").waitFor();
 assert.equal(await page.locator("#db-methodology h2").count(),11);
 assert.match(await page.locator("#db-methodology article").getAttribute("data-methodology-sha256"),/^[a-f0-9]{64}$/);
 assert.match(await page.locator("#db-methodology").innerText(),/does not claim that AI-generated translations/);
 await page.locator("#db-resources-back").click();
 await page.locator("#db-home").click();
 await page.locator("#quick-picker").click();
 await page.locator("#picker-grid").getByRole("button",{name:"New Testament",exact:true}).click();
 await page.locator("#picker-grid").getByRole("button",{name:"John",exact:true}).click();
 await page.locator("#picker-grid").getByRole("button",{name:"1",exact:true}).click({timeout:60000});
 await page.locator("#picker-grid").getByRole("button",{name:"1",exact:true}).click({timeout:60000});
 const frame=page.frameLocator("#reader");
 const ntListen=frame.locator(".lab-tools").getByRole("button",{name:"Narration settings",exact:true});
 await openSettings(frame);await ntListen.click({timeout:60000});
 await frame.locator("#audioPassage").waitFor({state:"visible"});
 assert.equal(await frame.locator("#audioPanel").evaluate(e=>e.open),true,"Narration settings must open the NT player directly");
 assert.equal(await frame.locator("#recordedAudio").evaluate(e=>e.paused),true,"Opening narration settings must not begin playback");
 await frame.locator("#audioPanel > summary").click();
 await frame.locator("#db-audio-quick").waitFor({state:"visible"});
 await frame.locator("#db-study-tools").click({timeout:60000});
 assert.equal(await frame.getByRole("button",{name:"Explore",exact:true}).count(),0,"No redundant NT Explore shortcut");
 for(const id of ["nt-atlas-reader-link","nt-places-reader-link","nt-timeline-reader-link"])await frame.locator("#db-study-menu #"+id).waitFor({state:"visible"});
 assert.equal(await frame.locator("#appearancePanel #resetTypography").count(),1,"Typography reset belongs in Appearance");
 assert.equal(await frame.locator("#db-nt-detailed-statistics").count(),1,"Preserve native detailed statistics");
 await frame.locator("#nt-places-reader-link").click();
 await frame.locator("#placesSearch").waitFor({state:"visible"});
 await frame.locator("#placesClose").click();
 await frame.locator("#db-study-tools").click();
 await frame.locator("#db-study-close").click();
 await frame.locator("#db-nt-detailed-statistics").click();
 await frame.locator("#labPanel .stats-panel details[open]").waitFor({state:"visible"});
 assert.equal(await frame.locator("#labTitle").innerText(),"NT detailed statistics");
 await frame.locator("#labPanel .lab-head button").click();
 await frame.locator("#db-study-tools").click();
 for(const id of ["j-reader-link","kp-reader-link","world-history-reader-link"])await frame.locator("#db-study-menu #"+id).waitFor({state:"visible"});
 await frame.locator("#dn-reader-link").click();
 await page.locator("#divine-names-page").waitFor({state:"visible"});
 assert.ok(await page.locator("#dn-map a").count()>=10,"Clickable relationship map missing");
 await page.locator("#dn-filter").fill("JHWH");
 assert.equal(await page.locator("#dn-yhwh").isVisible(),true);
 assert.equal(await page.locator("#dn-theos").isVisible(),false);
 await page.locator("#dn-filter").fill("");
 await page.locator("#dn-map a[href='#dn-yhwh']").click();
 assert.equal(new URL(page.url()).hash,"#charts/divine-names/yhwh");
 assert.equal(await page.locator("#dn-yhwh").evaluate(e=>e.open),true);
 await page.locator("#dn-close").click();
 assert.equal(await page.locator("#reader").isVisible(),true);
 await frame.locator("#db-study-tools").click();
 await frame.locator("#j-reader-link").click();
 await page.locator("#db-jerusalem").waitFor({state:"visible"});
 assert.equal(await page.locator("#j-map .j-marker").count(),7);
 assert.equal(await page.locator("#j-city-layout .j-wall").count(),2);
 assert.ok(await page.locator("#j-city-layout").getByText("Temple precinct").count());
 await page.locator("#j-sites button").filter({hasText:"Pool of Bethesda"}).click();
 assert.ok((await page.locator("#j-detail").innerText()).includes("John 5:2"));
 assert.equal(await page.locator('#j-map .j-marker[aria-pressed=true]').getAttribute('data-id'),'bethesda');
 assert.equal(new URL(page.url()).hash,"#charts/jerusalem/bethesda");
 assert.equal(await page.locator('#j-map .j-marker[data-id=bethesda] .j-halo').evaluate(e=>getComputedStyle(e).opacity),'1');
 await page.locator('#j-map .j-marker[data-id=temple] .j-hit').click();
 assert.equal(await page.locator('#j-sites button[aria-pressed=true]').getAttribute('data-id'),'temple');
 assert.equal(await page.locator('#j-map .j-marker[data-id=bethesda] .j-halo').evaluate(e=>getComputedStyle(e).opacity),'0');
 await page.locator('#j-names').uncheck();
 assert.equal(await page.locator('#j-map .j-marker[aria-pressed=true]').getAttribute('data-id'),'temple');
 await page.locator('#j-names').check();
 await page.locator("#j-zoom-in").click();
 assert.notEqual(await page.locator("#j-map").getAttribute("viewBox"),"0 0 700 660");
 await page.locator("#j-reset").click();
 assert.equal(await page.locator("#j-map").getAttribute("viewBox"),"0 0 700 660");
 // Existing AD30 route and drawing remain available, new periods are sourced
 // schematic overlays with distinct route IDs and uncertain walls.
 for(const [period,count] of [['david',4],['solomon',5],['hezekiah',7],['nehemiah',5],['pre70',6]]){
  await page.locator('#j-period').selectOption(period);
  assert.equal(await page.locator('#j-map .j-marker').count(),count);
  assert.match(new URL(page.url()).hash,new RegExp('^#charts/jerusalem/'+period+'~'));
  assert.equal(await page.locator('#j-period-history').isVisible(),true);
  assert.ok(await page.locator('#j-detail a').count());
  for(const wall of await page.locator('#j-map [data-kind="wall"]').all())assert.notEqual(await wall.evaluate(n=>getComputedStyle(n).strokeDasharray),'none');
 }
 await page.locator('#j-period').selectOption('ad30');
 assert.equal(await page.locator('#j-map .j-marker').count(),7);
 assert.equal(await page.locator('#j-city-layout .j-wall').count(),2);
 assert.equal(new URL(page.url()).hash,'#charts/jerusalem/temple');
 await page.locator("#j-close").click();
 assert.equal(await page.locator("#reader").isVisible(),true);
 await frame.locator("#db-study-tools").click();
 await frame.locator("#g-reader-link").click();
 await page.locator("#db-genealogies").waitFor({state:"visible"});
 assert.equal(new URL(page.url()).hash,"#charts/genealogies");
 assert.equal(await page.locator('#db-genealogies [data-g-view="biblical"]').getAttribute("aria-pressed"),"true");
 assert.equal(await page.locator("#g-content .g-person").count(),119);
 assert.ok(await page.locator('#g-content a[href="#nt/luke/3/23"]').count());
 await page.locator('#db-genealogies [data-g-view="maternal"]').click();
 assert.equal(new URL(page.url()).hash,"#charts/genealogies/maternal");
 assert.ok((await page.locator("#g-content").innerText()).includes("Proposed daughter of Heli"));
 await page.locator('#db-genealogies [data-g-view="africanus"]').click();
 assert.equal(new URL(page.url()).hash,"#charts/genealogies/africanus");
 assert.ok((await page.locator("#g-content").innerText()).includes("Estha"));
 await page.goBack();
 await page.locator('#db-genealogies [data-g-view="maternal"][aria-pressed=true]').waitFor();
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Genealogy mobile overflow");
 await page.locator("#g-close").click();
 assert.equal(await page.locator("#reader").isVisible(),true);
 await page.setViewportSize({width:1280,height:900});

 await frame.locator("#db-study-tools").click();
 await frame.locator("#dn-reader-link").click();
 await page.locator("#dn-map a[href='#dn-theos']").first().click();
 await page.locator("#dn-theos").getByRole("button",{name:"NT · NT related forms",exact:true}).click();
 await frame.locator("#wordQuery").waitFor({state:"visible",timeout:60000});
 assert.equal(await frame.locator("#wordQuery").inputValue(),"G2316");
 assert.equal(await frame.locator("#wordKind").inputValue(),"lexical");
 await frame.locator("#wordResults li").first().waitFor({timeout:60000});
 for(const spelling of ["theos","christos","khristos"]){
   await frame.locator("#wordKind").selectOption("roman");
   await frame.locator("#wordQuery").fill(spelling);
   await frame.locator("#wordQuery").press("Enter");
   await frame.locator("#wordResults li").first().waitFor({timeout:60000});
   assert.match(await frame.locator("#wordStatus").innerText(),/\b[1-9][0-9]* verses\./);
 }
 await frame.locator("#labPanel").getByRole("button",{name:"Close",exact:true}).click();

 await frame.locator("#book option[value=john]").waitFor({state:"attached",timeout:60000});
 await frame.locator("#ref").fill("John 1:1");
 await frame.locator("#refForm").getByRole("button",{name:"Go",exact:true}).click();
 await frame.locator("body").getByText("In the beginning was the Word, and the Word was with God, and the Word was God.",{exact:false}).first().waitFor({timeout:60000});
 assert.ok(await frame.locator(".align-token").count(),"Original NT alignment missing");
 await frame.locator("#directbible-brand-bridge").waitFor({state:"attached"});
 assert.equal(await frame.locator("header .brand h1").isVisible(),true);
 assert.ok((await frame.locator("header .brand p").first().innerText()).includes("v"+appVersion));
 assert.ok(await frame.locator("#appVersion").count(),"NT version indicator removed");
 assert.equal(await page.locator("body > header").isVisible(),false);
 await frame.locator("#directbible-verse-nav-top").waitFor({state:"hidden"});
 await frame.locator("#prevVerse").waitFor({state:"hidden"});
 await frame.locator("#db-reading-bar").waitFor({state:"visible"});
 await frame.locator("#directbible-chapters").waitFor({state:"visible"});
 await frame.locator("#verseGrid").waitFor({state:"visible"});
 await frame.locator("#db-next").click();
 await page.waitForFunction(()=>document.querySelector("#reader").contentDocument.querySelector("#verse")?.value==="2");
 await frame.locator("#db-previous").click();
 await page.waitForFunction(()=>document.querySelector("#reader").contentDocument.querySelector("#verse")?.value==="1");
 // Exercise the actual publishing dialog and popup, not just shell navigation.
 async function pdfPreview(reference,preset,options={}){
   await frame.getByRole("button",{name:"PDF / print",exact:true}).click();
   const dialog=frame.locator("dialog").filter({has:frame.getByRole("heading",{name:"DirectBible PDF publishing",exact:true})});
   await dialog.getByRole("textbox",{name:"Verse reference"}).fill(reference);
   await dialog.getByLabel("Preset",{exact:true}).selectOption(preset);
   await dialog.locator("#db-publication-layers legend").getByText("Text layers to print",{exact:true}).waitFor();
   const sourcesGroup=dialog.locator("#db-publication-sources");
   const ntEdition=dialog.getByLabel("Greek NT",{exact:true});
   if(await ntEdition.count()){
     assert.equal(await ntEdition.count(),1,"Greek NT must be represented by one checkbox");
     const papyri=dialog.locator('#db-papyrus-publication-controls');
     await papyri.waitFor({state:'attached'});
     await papyri.evaluate(async (box,target)=>{const end=Date.now()+15000;while(box.dataset.ready!=='true'||box.dataset.target!==target){if(Date.now()>end)throw Error('Papyrus publication choices did not settle for '+target);await new Promise(r=>setTimeout(r,50));}},reference.trim());
     assert.equal(await ntEdition.isChecked(),true,"Native NT is included by default");
     const response=await fetch(root+'papyrus/data/index.json');assert.ok(response.ok,'verified papyri index');const corpus=await response.json();
     const m=/^(.+?) (\d+)(?::(\d+))?(?:-(\d+))?$/.exec(reference);
     const expectedWitness=!!m&&Object.entries(corpus.verses).some(([id,matches])=>{const [_,book,c,v]=id.split('/');if(book!==m[1].toLowerCase().replace(/\s/g,'')||!matches.some(x=>x.surviving))return false;return m[3]?(+c===+m[2]&&+v>=+m[3]&&+v<=+(m[4]||m[3])):(+c>=+m[2]&&+c<=+(m[4]||m[2]));});
     if(expectedWitness){assert.equal(await papyri.isVisible(),true);assert.equal(await ntEdition.isVisible(),true);assert.equal(await sourcesGroup.isVisible(),true);assert.equal(await papyri.locator('#db-papyrus-publication-enabled').isChecked(),false,"No papyrus should be implicitly selected");}
     else{assert.equal(await ntEdition.isVisible(),false);assert.equal(await sourcesGroup.isVisible(),/^Bible$/i.test(reference),"NT source group only appears for whole Bible or eligible papyrus");}
   }else{
     assert.equal(await sourcesGroup.isVisible(),true,"OT source options are independently grouped");
     assert.ok(await sourcesGroup.getByLabel("Hebrew/Aramaic MT",{exact:true}).count());
     assert.ok(await sourcesGroup.getByLabel("Greek LXX",{exact:true}).count());
   }
   for(const [label,value] of Object.entries(options)){
     const control=dialog.getByLabel(label,{exact:true});
     await control.evaluate(e=>{const group=e.closest("details");if(group)group.open=true});
     if(typeof value==='boolean')await control.setChecked(value);else await control.selectOption(value);
   }
   const opened=page.waitForEvent("popup");
   await dialog.getByRole("button",{name:"Preview / print",exact:true}).click();
   const report=await opened;
   await report.waitForFunction(()=>document.body.textContent.includes("Report not generated:")||[...document.querySelectorAll("button")].some(b=>b.textContent==="Print / Save PDF"&&!b.disabled),null,{timeout:120000});
   const failure=await report.locator("body").innerText();
   assert.ok(!failure.includes("Report not generated:"),failure.slice(0,500));
   await dialog.getByRole("button",{name:"Cancel",exact:true}).click();
   return report;
 }

 // Verify computed screen and print layout plus actual multicolumn study
 // block geometry, not just the option label or presence of a style rule.
 async function assertPublicationColumns(report,{flows,study,verses}){
   for(const media of ['screen','print']){
     await report.emulateMedia({media});
     const layout=await report.locator('.publication-double-columns').evaluateAll(containers=>containers.map(c=>{
       const blocks=[...c.querySelectorAll(':scope > section')];
       return {columns:getComputedStyle(c).columnCount,breaks:blocks.map(b=>getComputedStyle(b).breakInside),
         layers:blocks.map(b=>b.querySelectorAll('.layers > p').length),
         x:[...new Set(blocks.map(b=>Math.round(b.getBoundingClientRect().left)))].sort((a,b)=>a-b)};
     }));
     assert.equal(layout.length,flows,media+' column flows');
     for(const item of layout){
       assert.equal(item.columns,'2',media+' must honor the selected classic double column');
       if(study){assert.equal(item.breaks.length,verses);assert.ok(item.breaks.every(b=>b==='avoid'));assert.ok(item.layers.every(n=>n===4));if(media==='screen')assert.equal(item.x.length,2,'Study verse blocks must actually flow into both columns');}
     }
   }
   await report.emulateMedia({media:'screen'});
 }

 async function epubExport(reference,preset,options={}){
   await frame.getByRole("button",{name:"PDF / print",exact:true}).click();
   const dialog=frame.locator("#db-publish-dialog");
   await dialog.getByRole("textbox",{name:"Verse reference"}).fill(reference);
   await dialog.getByLabel("Preset",{exact:true}).selectOption(preset);
   await dialog.locator("#db-publication-layers legend").getByText("Text layers to print",{exact:true}).waitFor();
   const sourcesGroup=dialog.locator("#db-publication-sources");
   const ntEdition=dialog.getByLabel("Greek NT",{exact:true});
   if(await ntEdition.count()){
     assert.equal(await ntEdition.count(),1,"Greek NT must be represented by one checkbox");
     const papyri=dialog.locator('#db-papyrus-publication-controls');
     await papyri.waitFor({state:'attached'});
     await papyri.evaluate(async (box,target)=>{const end=Date.now()+15000;while(box.dataset.ready!=='true'||box.dataset.target!==target){if(Date.now()>end)throw Error('Papyrus publication choices did not settle for '+target);await new Promise(r=>setTimeout(r,50));}},reference.trim());
     assert.equal(await ntEdition.isChecked(),true,"Native NT is included by default");
     const response=await fetch(root+'papyrus/data/index.json');assert.ok(response.ok,'verified papyri index');const corpus=await response.json();
     const m=/^(.+?) (\d+)(?::(\d+))?(?:-(\d+))?$/.exec(reference);
     const expectedWitness=!!m&&Object.entries(corpus.verses).some(([id,matches])=>{const [_,book,c,v]=id.split('/');if(book!==m[1].toLowerCase().replace(/\s/g,'')||!matches.some(x=>x.surviving))return false;return m[3]?(+c===+m[2]&&+v>=+m[3]&&+v<=+(m[4]||m[3])):(+c>=+m[2]&&+c<=+(m[4]||m[2]));});
     if(expectedWitness){assert.equal(await papyri.isVisible(),true);assert.equal(await ntEdition.isVisible(),true);assert.equal(await sourcesGroup.isVisible(),true);assert.equal(await papyri.locator('#db-papyrus-publication-enabled').isChecked(),false,"No papyrus should be implicitly selected");}
     else{assert.equal(await ntEdition.isVisible(),false);assert.equal(await sourcesGroup.isVisible(),/^Bible$/i.test(reference),"NT source group only appears for whole Bible or eligible papyrus");}
   }else{
     assert.equal(await sourcesGroup.isVisible(),true,"OT source options are independently grouped");
     assert.ok(await sourcesGroup.getByLabel("Hebrew/Aramaic MT",{exact:true}).count());
     assert.ok(await sourcesGroup.getByLabel("Greek LXX",{exact:true}).count());
   }
   for(const [label,value] of Object.entries(options)){
     const control=dialog.getByLabel(label,{exact:true});
     await control.evaluate(e=>{const group=e.closest("details");if(group)group.open=true});
     await control.selectOption(value);
   }
   const pending=page.waitForEvent("download",{timeout:180000});
   await dialog.getByRole("button",{name:"Download EPUB",exact:true}).click();
   const download=await pending;
   const path=await download.path();
   const data=readFileSync(path);
   assert.equal(data.subarray(30,38).toString(),"mimetype");
   assert.equal(data.subarray(38,58).toString(),"application/epub+zip");
   // Independently parse the actual archive, XHTML, and cross-document links.
   const output=execFileSync("python3",["integration/verify-epub.py",path],{encoding:"utf8"});
   if(options["Hebrew MT script in export"]==="paleo"){
     const check=`import sys, zipfile, re, xml.etree.ElementTree as X
from pathlib import Path
with zipfile.ZipFile(sys.argv[1]) as z:
    xml = z.read("EPUB/package.opf")
    X.fromstring(xml)
    assert b"font/ttf" in xml
    assert z.read("EPUB/NotoSansPhoenician-Regular.ttf") == Path("integration/fonts/NotoSansPhoenician-Regular.ttf").read_bytes()
    assert b"SIL OPEN FONT LICENSE" in z.read("EPUB/phoenician-license.xhtml")
    content = " ".join(z.read(n).decode() for n in z.namelist() if n.startswith("EPUB/section-"))
    assert "hbo-Phnx" in content and 'dir="rtl"' in content
    assert re.search("[𐤀-𐤕]", content) and re.search("[א-ת]", content)
`;
     execFileSync("python3",["-c",check,path],{encoding:"utf8"});
   }
   if(process.env.DIRECTBIBLE_EPUB_DIR){
     const dir=process.env.DIRECTBIBLE_EPUB_DIR;
     mkdirSync(dir,{recursive:true});
     const name=reference.replace(/[^a-zA-Z0-9]+/g,"-")+(options["Whole Bible OT source"]?"-"+options["Whole Bible OT source"]:"")+".epub";
     copyFileSync(path,join(dir,name));
   }
   await dialog.getByRole("button",{name:"Cancel",exact:true}).click();
   return JSON.parse(output);
 }
 // Check real dialog actions rather than relying on text labels alone.
 await frame.getByRole("button",{name:"PDF / print",exact:true}).click();
 const publishDialog=frame.locator("#db-publish-dialog");
 for(const label of ["Preview / print","Download EPUB","Cancel","Close publishing dialog"]){
   const action=publishDialog.getByRole("button",{name:label,exact:true});
   assert.ok(await action.isVisible());
   const style=await action.evaluate(e=>({border:parseFloat(getComputedStyle(e).borderTopWidth),height:e.getBoundingClientRect().height}));
   assert.ok(style.border>=1&&style.height>=40,"Unrecognizable action: "+label);
 }
 const ntColumns=publishDialog.getByLabel('Reading columns',{exact:true});
 assert.ok(await ntColumns.isEnabled());
 await publishDialog.getByLabel('Preset',{exact:true}).selectOption('parallel');
 assert.ok(await ntColumns.isDisabled());assert.match(await publishDialog.locator('#db-publication-columns-hint').innerText(),/already displays layers side by side/);
 await publishDialog.getByLabel('Original language',{exact:true}).uncheck();assert.ok(await ntColumns.isEnabled(),'one layer has no side-by-side comparison');
 await publishDialog.getByLabel('Original language',{exact:true}).check();assert.ok(await ntColumns.isDisabled());
 await publishDialog.getByLabel('Preset',{exact:true}).selectOption('study');assert.ok(await ntColumns.isEnabled());
 await publishDialog.getByRole("button",{name:"Close publishing dialog",exact:true}).click();
 await publishDialog.waitFor({state:"detached"});
 await frame.getByRole("button",{name:"PDF / print",exact:true}).click();
 await publishDialog.getByRole("button",{name:"Cancel",exact:true}).click();
 await publishDialog.waitFor({state:"detached"});
 if(level!=="feature"){
 const johnEpub=await epubExport("John 1-2","reading",{"Chapter summaries":"yes"});
 assert.equal(johnEpub.nt,76);assert.ok(johnEpub.chapters.includes("John 1")&&johnEpub.chapters.includes("John 2"));assert.ok(johnEpub.text.includes("In the beginning was the Word"));
 const notesEpub=await epubExport("Hebrews 2:9","reading",{"Translation notes":"yes"});
 assert.ok(notesEpub.text.includes("χωρὶς θεοῦ")&&notesEpub.internalLinks>0);
 if(level==="full")for(const [edition,count] of [["mt",23213],["lxx",22958]]){
   const book=await epubExport("Bible","reading",{"Whole Bible OT source":edition});
   assert.equal(book.nt,7939);assert.equal(book.ot,count);assert.ok(book.chapters.includes("Genesis 1")&&book.chapters.includes("Revelation 22"));
   console.log("Full Bible EPUB verified",edition,book.nt,book.ot,book.sections);
 }

 const johnReport=await pdfPreview("John 1-2","reading",{"Reading columns":"2","Word statistics":"yes","Chapter summaries":"yes"});
 assert.equal(await johnReport.locator(".reading-paragraph sup").count(),76);
 assert.equal(await johnReport.locator(".reading-paragraph").count(),11);
 await assertPublicationColumns(johnReport,{flows:1,study:false});
 assert.ok(await johnReport.locator("body").innerText().then(t=>t.includes("In the beginning was the Word")&&t.includes("Scripture statistics")&&t.includes("SBL Greek New Testament")));
 assert.equal(await johnReport.locator(".editorial-overview").count(),2);
 const pdfBytes=await johnReport.pdf({preferCSSPageSize:true,printBackground:true});
 assert.equal(pdfBytes.subarray(0,5).toString(),"%PDF-");
 assert.ok(pdfBytes.length>10000,"PDF unexpectedly small");
 await johnReport.close();
 const hebrewsNotes=await pdfPreview("Hebrews 2:9","reading",{"Translation notes":"yes"});
 assert.ok(await hebrewsNotes.locator(".publication-notes p").count()>1,"Separate NT editorial note missing");
 assert.ok(await hebrewsNotes.locator(".publication-notes").innerText().then(t=>t.includes("Hebrews 2:9 (NT)")&&t.includes("χωρὶς θεοῦ")));
 assert.ok(await hebrewsNotes.locator(".publication-notes a").evaluateAll(links=>links.length>0&&links.every(a=>!!document.getElementById(decodeURIComponent(a.hash.slice(1))))));
 await hebrewsNotes.close();
 const photoRequests=[];
 const blockExportPhoto=async route=>{photoRequests.push(route.request().url());await route.abort()};
 await page.context().route(/theosislibrary\.com\/assets\/scans\//,blockExportPhoto);
 const studyAppendices=await pdfPreview("John 1:19-28","study",{"Reading columns":"2","Historical timeline (NT)":"yes","Geography (NT)":"yes","Manuscript (NT)":"yes"});
 await assertPublicationColumns(studyAppendices,{flows:1,study:true,verses:10});
 const previewViewport=studyAppendices.viewportSize();
 await studyAppendices.setViewportSize({width:390,height:840});
 assert.equal(await studyAppendices.locator('.publication-double-columns').evaluate(e=>getComputedStyle(e).columnCount),'2','phone-width PDF preview preserves the selected columns');
 assert.equal(await studyAppendices.locator('.publication-double-columns > section').count(),10);
 if(previewViewport)await studyAppendices.setViewportSize(previewViewport);
 assert.equal(await studyAppendices.locator('.publication-double-columns .publication-notes').count(),0,'endnotes must remain outside the column flow');
 assert.equal(await studyAppendices.locator('.publication-notes').count(),1);
 const studyPdf=await studyAppendices.pdf({preferCSSPageSize:true,printBackground:true});assert.equal(studyPdf.subarray(0,5).toString(),'%PDF-');assert.ok(studyPdf.length>10000);
 const appendixText=await studyAppendices.locator("body").innerText();
 assert.ok(appendixText.includes("Historical timeline")&&appendixText.includes("Biblical geography")&&appendixText.includes("Codex Sinaiticus references")&&appendixText.includes("Scripture connections"));
 assert.ok(!appendixText.includes("Unavailable:"),"Optional appendix failed: "+appendixText.slice(-2500));
 assert.ok(await studyAppendices.locator('svg[aria-label="Schematic coordinates of biblical place candidates"] circle').count()>0,"Mapped places missing");
 assert.equal(await studyAppendices.getByRole('link',{name:/Codex Sinaiticus Q80-1r.*source photograph/}).count(),1);
 assert.equal(await studyAppendices.locator('img').count(),0,"Export embedded a manuscript photograph");
 assert.deepEqual(photoRequests,[],"Export fetched a manuscript photograph");
 await page.context().unroute(/theosislibrary\.com\/assets\/scans\//,blockExportPhoto);
 assert.ok(appendixText.includes("CC BY-NC-SA 3.0")&&appendixText.toLowerCase().includes("openbible.info"),"Missing appendix attribution: "+appendixText.slice(-2500));
 const ntLayerSamples=await studyAppendices.locator('.verse-block').first().locator('.layers > p > span').allTextContents();
 assert.equal(ntLayerSamples.length,4);
 await studyAppendices.close();
 // Single-layer output must flow like a normal reading Bible even when Study
 // supplied the checkboxes. Compare exact content with the same Study record.
 const layerLabels=['Original language','Transliteration','Literal English','Direct English'];
 for(const [i,layer] of layerLabels.slice(0,3).entries()){
   const options=Object.fromEntries(layerLabels.map(name=>[name,name===layer]));
   options['Reading columns']='2';options['Verse numbers']=i===0?'no':'yes';
   const singleLayer=await pdfPreview('John 1:19-21','study',options);
   await assertPublicationColumns(singleLayer,{flows:1,study:false});
   const anchors=singleLayer.locator('.reading-paragraph > span[id]');
   assert.equal(await anchors.count(),3);assert.equal(await singleLayer.locator('.verse-block,.reading-paragraph small').count(),0);
   assert.equal(await singleLayer.locator('.reading-paragraph sup').count(),i===0?0:3);
   assert.equal(await anchors.first().evaluate(e=>{const copy=e.cloneNode(true);copy.querySelector('sup')?.remove();return copy.textContent.trim()}),ntLayerSamples[i],layer+' must use the selected exact layer');
   assert.equal(await singleLayer.locator('.chapter-heading').count(),1);assert.equal(await singleLayer.locator('.publication-notes').count(),1);
   await singleLayer.close();
 }


 if(level==="full"){
 // Full canonical reading export must use the completed installed corpus.
 const wholeBible=await pdfPreview("Bible","reading",{"Whole Bible OT source":"mt","Reading columns":"2","Word statistics":"yes"});
 const wholeText=await wholeBible.locator("body").innerText();
 assert.ok(!wholeText.includes("Whole Bible unavailable"),"Complete OT snapshot rejected");
 assert.ok(wholeText.includes("Old Testament — MT")&&wholeText.includes("New Testament"));
 assert.ok(wholeText.includes("Genesis 1")&&wholeText.includes("Malachi 3")&&wholeText.includes("Matthew 1")&&wholeText.includes("Revelation 22"));
 const ntHeadings=await wholeBible.locator(".chapter-heading").allTextContents();
 assert.ok(ntHeadings.includes("Matthew 1")&&ntHeadings.includes("Revelation 22"));
 assert.ok(wholeText.includes("Westminster Leningrad Codex")&&wholeText.includes("SBL Greek New Testament"));
 const wholePdf=await wholeBible.pdf({preferCSSPageSize:true,printBackground:true,timeout:180000});
 assert.equal(wholePdf.subarray(0,5).toString(),"%PDF-");
 assert.ok(wholePdf.length>1000000,"Full Bible PDF unexpectedly small");
 console.log("Whole Bible PDF generated:",wholePdf.length,"bytes");
 assert.equal(await wholeBible.locator(".publication-contents a").count(),66,"Missing book contents entries");
 const mtContents=await wholeBible.locator(".publication-contents a").evaluateAll(links=>links.map(a=>({label:a.textContent,target:!!document.getElementById(a.hash.slice(1))})));
 assert.ok(mtContents.every(x=>x.target),"Broken internal book link");
 assert.equal(mtContents[0].label,"Genesis");
 assert.equal(mtContents[65].label,"Revelation");
 assert.equal(await wholeBible.locator(".ot-reading-paragraph > span[id]").count(),23213,"Unexpected native OT record count");
 assert.equal(await wholeBible.locator(".reading-paragraph sup").count(),7939,"Unexpected native NT verse count");
 await wholeBible.close();
 const greekBible=await pdfPreview("Bible","reading",{"Whole Bible OT source":"lxx","Reading columns":"2","Word statistics":"yes"});
 const greekText=await greekBible.locator("body").innerText();
 assert.ok(greekText.includes("Old Testament — LXX")&&greekText.includes("New Testament"));
 assert.ok(greekText.includes("Genesis 1")&&greekText.includes("Malachi 3")&&greekText.includes("Matthew 1")&&greekText.includes("Revelation 22"));
 assert.ok(greekText.includes("Swete")&&greekText.includes("SBL Greek New Testament"));
 const greekPdf=await greekBible.pdf({preferCSSPageSize:true,printBackground:true,timeout:180000});
 assert.equal(greekPdf.subarray(0,5).toString(),"%PDF-");
 assert.ok(greekPdf.length>1000000,"LXX-based full Bible PDF unexpectedly small");
 console.log("LXX-based whole Bible PDF generated:",greekPdf.length,"bytes");
 assert.equal(await greekBible.locator(".publication-contents a").count(),66,"Missing book contents entries");
 const lxxContents=await greekBible.locator(".publication-contents a").evaluateAll(links=>links.map(a=>({label:a.textContent,target:!!document.getElementById(a.hash.slice(1))})));
 assert.ok(lxxContents.every(x=>x.target),"Broken internal book link");
 assert.equal(lxxContents[0].label,"Genesis");
 assert.equal(lxxContents[65].label,"Revelation");
 assert.equal(await greekBible.locator(".ot-reading-paragraph > span[id]").count(),22958,"Unexpected native OT record count");
 assert.equal(await greekBible.locator(".reading-paragraph sup").count(),7939,"Unexpected native NT verse count");
 await greekBible.close();
 } // full whole-Bible PDF checks
 } // sample publication checks


 await frame.locator("#ref").fill("connections Matthew");
 await frame.locator("#refForm").getByRole("button",{name:"Go",exact:true}).click();
 await frame.locator("#db-connections-dialog").getByText("Scripture Connections — Matthew",{exact:true}).waitFor();
 await frame.locator("#db-connections-dialog").getByText(connections.filter(row=>row[0].startsWith("Matthew ")).length+" indexed connections",{exact:false}).waitFor();
 await frame.locator("#db-connections-dialog").getByRole("button",{name:"Close",exact:true}).click();
 await frame.locator("#ref").fill("NT");
 await frame.locator("#ref").press("Enter");
 await frame.locator("#db-connections-dialog").getByText("Scripture Connections — New Testament",{exact:true}).waitFor();
 await frame.locator("#db-connections-dialog").getByText(connections.length+" indexed connections",{exact:false}).waitFor();
 await frame.locator("#db-connections-dialog").getByRole("button",{name:"Graphical explorer",exact:true}).click();
 const explorer=frame.locator("#db-connections-dialog");
 await explorer.getByText(/indexed connections · [1-9]\d* OT books · [1-9]\d* NT books/).waitFor();
 await explorer.locator('svg g[role="button"]').first().click({force:true});
 await explorer.getByRole("button",{name:"View passages",exact:true}).waitFor();
 await explorer.getByRole("button",{name:"Back to connections",exact:true}).click();
 await frame.locator("#db-connections-dialog").getByRole("button",{name:"Close",exact:true}).click();
 await frame.locator("#ref").fill("Matthew");
 await frame.locator("#ref").press("Enter");
 await page.waitForFunction(()=>document.querySelector("#reader").contentDocument.querySelector("#book")?.value==="matthew"&&document.querySelector("#reader").contentDocument.querySelector("#chapter")?.value==="1");
 assert.equal(await frame.locator("#db-connections-dialog").isVisible(),false);
 await frame.locator("#db-settings-tools").getByRole("button",{name:"Book connections",exact:true}).click();
 await frame.locator("#db-connections-dialog").getByText("Scripture Connections — Matthew",{exact:true}).waitFor();
 await frame.locator("#db-connections-dialog").getByRole("button",{name:"Close",exact:true}).click();
 await frame.locator("#db-picker-top").click();
 await page.locator("#picker-grid").getByRole("button",{name:"Old Testament",exact:true}).click();
 await page.locator("#picker-grid").getByRole("button",{name:"Genesis",exact:true}).click();
 await page.locator("#picker-grid").getByRole("button",{name:"1",exact:true}).click({timeout:60000});
 await page.locator("#picker-grid").getByRole("button",{name:"1",exact:true}).click({timeout:60000});
 await frame.locator("#book-select").waitFor({state:"visible",timeout:120000});
 await frame.locator("#passage-query").fill("Genesis 1:1");
 await frame.locator("#find-passage").click();
 await frame.locator(".study-card [data-tradition=mt] .layer-original").first().waitFor({timeout:120000});
 await frame.locator(".study-card [data-tradition=lxx] .layer-original").first().waitFor({timeout:120000});
 assert.ok(await frame.locator(".study-card button[data-token]").count(),"Original OT alignment missing");
 await frame.locator("#directbible-brand-bridge").waitFor({state:"attached"});
 assert.equal(await frame.locator("header.app-header h1").isVisible(),true);
 assert.ok(await frame.locator("#version-status").count(),"OT version indicator removed");
 await frame.locator(".passage-nav").first().waitFor({state:"hidden"});
 await frame.locator(".passage-nav").last().waitFor({state:"hidden"});
 await frame.locator("#db-next").click();
 await page.waitForFunction(()=>document.querySelector("#reader").contentDocument.querySelector("#verse-select")?.value==="2");
 await frame.locator("#db-previous").click();
 await page.waitForFunction(()=>document.querySelector("#reader").contentDocument.querySelector("#verse-select")?.value==="1");
 await frame.locator("#directbible-verses").waitFor({state:"visible"});
 await frame.locator("#directbible-chapters").waitFor({state:"visible"});
 await frame.locator("#directbible-verses").getByRole("button",{name:"2",exact:true}).click();
 await page.waitForFunction(()=>document.querySelector("#reader").contentDocument.querySelector("#verse-select")?.value==="2");
 await frame.locator("#directbible-verses").getByRole("button",{name:"1",exact:true}).click();
 await page.waitForFunction(()=>document.querySelector("#reader").contentDocument.querySelector("#verse-select")?.value==="1");
 await frame.locator('label[for="passage-query"]').waitFor();
 assert.equal((await frame.locator('label[for="passage-query"]').textContent()).trim(),"Passage lookup");
 const otTools=frame.locator(".lab-tools");
 await otTools.getByRole("button",{name:"Narration settings",exact:true}).click();
 const otListen=frame.locator("#db-ot-listen[open]");
 assert.deepEqual(await otListen.getByRole("combobox",{name:"Read aloud"}).locator("option").evaluateAll(nodes=>nodes.map(n=>n.value)),["english-mt","english-lxx","greek","hebrew"]);
 await otListen.getByRole("combobox",{name:"Narrator",exact:true}).getByRole("option",{name:"Built-in English · Alba",exact:true}).waitFor({state:"attached"});
 await otListen.getByRole("button",{name:"Manage voices"}).click();
 const otRecord=frame.getByRole("dialog",{name:"Manage voices"});
 assert.equal(await otRecord.getByRole("button",{name:"Start recording"}).isEnabled(),false,"Recorder must require explicit microphone/voice consent");
 await otRecord.getByRole("checkbox").check();
 assert.equal(await otRecord.getByRole("button",{name:"Start recording"}).isEnabled(),true);
 await otRecord.getByRole("button",{name:"Done"}).click();
 await otRecord.waitFor({state:"hidden"});
 assert.equal(await otListen.getByRole("button",{name:"Stop",exact:true}).isEnabled(),false);
 assert.equal(await otListen.locator("audio").isVisible(),false);
 await otListen.getByRole("button",{name:"Hide",exact:true}).click();
 assert.equal(await otTools.getByRole("button",{name:"Explore",exact:true}).count(),0,"Superseded OT Explore shortcut should not duplicate Charts");
 await frame.locator("#db-study-tools").click();
 for(const id of ["j-reader-link","kp-reader-link","world-history-reader-link"])await frame.locator("#db-study-menu #"+id).waitFor({state:"visible"});
 await frame.locator("#db-study-close").click();
 await frame.locator(".lab-tools").getByRole("button",{name:"Appearance",exact:true}).click();
 const appearanceClose=frame.locator("#labPanel").getByRole("button",{name:"Close",exact:true});
 assert.ok(await appearanceClose.isVisible());
 assert.ok(await appearanceClose.evaluate(e=>parseFloat(getComputedStyle(e).borderTopWidth)>=1&&e.getBoundingClientRect().height>=40));
 const mtScript=frame.locator("#db-mt-script");
 const mtLine=frame.locator('.study-card [data-tradition=mt] .layer-original').first();
 const lxxLine=frame.locator('.study-card [data-tradition=lxx] .layer-original').first();
 const pointed=await mtLine.textContent(),greek=await lxxLine.textContent();
 const ids=await mtLine.locator('button[data-token]').evaluateAll(nodes=>nodes.map(n=>n.dataset.token));
 await mtScript.selectOption("paleo");
 assert.ok((await mtLine.textContent()).includes("𐤁𐤓𐤀𐤔𐤉𐤕"));
 assert.equal(await mtLine.getAttribute("dir"),"rtl");
 assert.equal(await lxxLine.textContent(),greek);
 assert.deepEqual(await mtLine.locator('button[data-token]').evaluateAll(nodes=>nodes.map(n=>n.dataset.token)),ids);
 assert.ok(await mtLine.evaluate(async el=>{const f=await el.ownerDocument.fonts.load('20px DBPhoenician','𐤁');return f.some(x=>x.status==='loaded')}));
 await mtScript.selectOption("plain");
 assert.ok((await mtLine.textContent()).includes("בראשית"));
 await mtScript.selectOption("pointed");
 assert.equal(await mtLine.textContent(),pointed);
 await appearanceClose.click();
 await frame.locator("#labPanel").waitFor({state:"hidden"});
 if(level!=="feature"){
 const otEpub=await epubExport("Genesis 1:1-3","parallel",{"Translation notes":"yes"});
 assert.ok(otEpub.rtl>=3&&otEpub.text.includes("Westminster Leningrad Codex")&&otEpub.text.includes("Swete"));
 if(level==="full"){
   const mixed=await epubExport("Daniel 2:4","study",{"Hebrew MT script in export":"paleo"});
   assert.ok(mixed.text.includes("Paleo-Hebrew is a letter-shape projection"));
   const projected=await pdfPreview("Genesis 1:1-2","study",{"OT edition layout":"paired","Hebrew MT script in export":"paleo"});
   const first=projected.locator(".paleo-export").first();
   assert.match(await first.innerText(),/^𐤁𐤓𐤀𐤔𐤉𐤕/);
   assert.ok(await first.evaluate(e=>getComputedStyle(e).direction==="rtl"&&document.fonts.check("16px DirectBiblePaleo","𐤀")));
   assert.match(await projected.locator("body").innerText(),/ΕΝ ΑΡΧΗ/);
   await projected.close();
 }
 // The same study layers can be exported in either OT layout.
 await frame.getByRole("button",{name:"PDF / print",exact:true}).click();
 const otDialog=frame.locator("#db-publish-dialog");
 const otScope=otDialog.getByRole("textbox",{name:"Verse reference"});
 const layout=otDialog.getByLabel("OT edition layout",{exact:true});
 const source=otDialog.getByLabel("Whole Bible OT source",{exact:true});
 const numbering=otDialog.getByLabel("OT selection numbering",{exact:true});
 await otScope.fill("Genesis 1:1-3");
 assert.ok(await layout.isVisible()&&await source.isHidden()&&await numbering.isHidden());
 const otColumns=otDialog.getByLabel('Reading columns',{exact:true});
 await layout.selectOption("paired");assert.ok(await numbering.isVisible());assert.ok(await otColumns.isDisabled());assert.match(await otDialog.locator('#db-publication-columns-hint').innerText(),/already use aligned side-by-side columns/);
 await otDialog.getByLabel("Greek LXX",{exact:true}).uncheck();
 assert.ok(await layout.isHidden()&&await numbering.isHidden()&&await otColumns.isEnabled());
 await otDialog.getByLabel("Greek LXX",{exact:true}).check();assert.ok(await otColumns.isDisabled());
 await otScope.fill("Bible");assert.ok(await source.isVisible()&&await layout.isHidden()&&await numbering.isHidden());
 await otScope.fill("Genesis 1:1-3");assert.ok(await source.isHidden()&&await layout.isVisible());
 await otDialog.getByRole("button",{name:"Cancel",exact:true}).click();
 const separateReport=await pdfPreview("Genesis 1:1-3","study",{"Reading columns":"2"});
 await assertPublicationColumns(separateReport,{flows:2,study:true,verses:3});
 assert.ok((await separateReport.locator("body").innerText()).includes("MT and LXX are printed as independent native selections"));
 assert.ok(await separateReport.locator(".original-mt").count()===3);
 assert.ok(await separateReport.locator('[id^="note-source-lxx/"]').count()===3);
 const mtOriginalSample=await separateReport.locator('.original-mt > span').first().innerText();
 await separateReport.close();
 const singleReport=await pdfPreview("Genesis 1:1-3","study",{"Greek LXX":false,"Reading columns":"2"});
 await assertPublicationColumns(singleReport,{flows:1,study:true,verses:3});
 assert.equal(await singleReport.locator('.original-mt').count(),3);assert.equal(await singleReport.locator('[id^="note-source-lxx/"]').count(),0);
 const singlePdf=await singleReport.pdf({preferCSSPageSize:true,printBackground:true});assert.equal(singlePdf.subarray(0,5).toString(),'%PDF-');
 await singleReport.close();
 const mtOriginal=await pdfPreview('Genesis 1:1-3','study',{'Greek LXX':false,'Reading columns':'2','Transliteration':false,'Literal English':false,'Direct English':false});
 await assertPublicationColumns(mtOriginal,{flows:1,study:false});
 const mtFlow=mtOriginal.locator('.ot-reading-paragraph.original-mt');
 assert.equal(await mtFlow.count(),1);assert.equal(await mtFlow.locator(':scope > span[id]').count(),3);assert.equal(await mtFlow.locator('sup').count(),3);
 assert.equal(await mtFlow.locator(':scope > span[id] > span[dir="rtl"]').first().innerText(),mtOriginalSample);
 assert.equal(await mtOriginal.locator('.ot-reading-paragraph small,.ot-reading-paragraph .layers').count(),0);
 for(const media of ['screen','print']){
   await mtOriginal.emulateMedia({media});assert.deepEqual(await mtFlow.evaluate(e=>({dir:getComputedStyle(e).direction,align:getComputedStyle(e).textAlign})),{dir:'rtl',align:'left'});
 }
 const mtFlowPdf=await mtOriginal.pdf({preferCSSPageSize:true,printBackground:true});assert.equal(mtFlowPdf.subarray(0,5).toString(),'%PDF-');
 await mtOriginal.close();
 const otReport=await pdfPreview("Genesis 1:1-3","study",{"OT edition layout":"paired","Word statistics":"yes"});
 assert.equal(await otReport.locator('.publication-double-columns').count(),0,'paired MT/LXX must not nest a second column flow');
 // A standalone about:blank publication must not inherit the browser's dark canvas.
 await otReport.emulateMedia({colorScheme:"dark",media:"screen"});
 const paperColors=()=>otReport.evaluate(()=>({
   root:getComputedStyle(document.documentElement).backgroundColor,
   body:getComputedStyle(document.body).backgroundColor,
   ink:getComputedStyle(document.body).color,
   scheme:getComputedStyle(document.documentElement).colorScheme
 }));
 const expectedPaper={root:"rgb(255, 255, 255)",body:"rgb(255, 255, 255)",ink:"rgb(34, 34, 34)",scheme:"light only"};
 const screenPaper=await paperColors();
 assert.equal(screenPaper.root,expectedPaper.root);
 assert.equal(screenPaper.body,expectedPaper.body);
 assert.equal(screenPaper.ink,expectedPaper.ink);
 assert.ok(screenPaper.scheme.includes("light")&&screenPaper.scheme.includes("only"));
 await otReport.emulateMedia({colorScheme:"dark",media:"print"});
 const printPaper=await paperColors();
 assert.deepEqual(printPaper,screenPaper,"Print preview must retain paper and ink colors");
 await otReport.emulateMedia({colorScheme:"dark",media:"screen"});
 assert.ok(await otReport.locator(".original-mt").count()>=3,"Hebrew output missing");
 // Physical left alignment must not change the Hebrew bidirectional reading order.
 for(const media of ["screen","print"]){
   await otReport.emulateMedia({colorScheme:"dark",media});
   const hebrew=await otReport.locator(".original-mt").evaluateAll(nodes=>nodes.map(p=>({
     align:getComputedStyle(p).textAlign,
     direction:getComputedStyle(p).direction,
     textDirection:getComputedStyle(p.querySelector("span")).direction
   })));
   assert.ok(hebrew.length>=3&&hebrew.every(x=>x.align==="left"&&x.direction==="rtl"&&x.textDirection==="rtl"),"Hebrew must be left-aligned and RTL in "+media+": "+JSON.stringify(hebrew));
 }
 await otReport.emulateMedia({colorScheme:"dark",media:"screen"});
 assert.ok(await otReport.locator(".editions").count()>=3,"Mapped comparison missing");
 const otText=await otReport.locator("body").innerText();
 assert.ok(otText.includes("Westminster Leningrad Codex")&&otText.includes("Swete")&&otText.includes("Scripture statistics"));
 const otPdf=await otReport.pdf({preferCSSPageSize:true,printBackground:true});
 assert.equal(otPdf.subarray(0,5).toString(),"%PDF-");
 await otReport.close();
 const nativeNotes=await pdfPreview("Genesis 1","parallel",{"Translation notes":"yes"});
 const noteText=await nativeNotes.locator(".publication-notes").innerText();
 assert.ok(noteText.includes("(MT)")&&noteText.includes("(LXX)"),"Missing source-specific OT notes");
 assert.ok(await nativeNotes.locator(".publication-notes a").evaluateAll(links=>links.length>0&&links.every(a=>!!document.getElementById(decodeURIComponent(a.hash.slice(1))))));
 await nativeNotes.close();
 const manuscriptLinks=await pdfPreview("Genesis 1:1","parallel",{"OT manuscript material":"refs"});
 const manuscriptText=await manuscriptLinks.locator("body").innerText();
 assert.ok(manuscriptText.includes("Old Testament manuscripts")&&manuscriptText.includes("Leningrad Codex")&&manuscriptText.includes("Masoretica external lookup"));
 assert.ok(await manuscriptLinks.locator('a[href*="masoretica.org"]').count()>=2);
 await manuscriptLinks.close();
 const archiveRequests=[];
 const rejectArchivePhoto=async route=>{archiveRequests.push(route.request().url());await route.abort()};
 const archivePhoto=/archive\.org\/(?:download|services\/iiif)\//;
 await page.context().route(archivePhoto,rejectArchivePhoto);
 const unavailableCrop=await pdfPreview("Genesis 1:1","parallel",{"OT manuscript material":"alex"});
 assert.ok(await unavailableCrop.getByRole("link",{name:/Masoretica external lookup/}).count()>0);
 assert.equal(await unavailableCrop.getByRole("link",{name:/Codex Alexandrinus.*source photograph/}).count(),0);
 await unavailableCrop.close();
 const manuscriptSources=await pdfPreview("Genesis 1:26","parallel",{"OT manuscript material":"alex"});
 assert.ok(await manuscriptSources.getByRole("link",{name:/Codex Alexandrinus.*source photograph/}).count()>0);
 assert.equal(await manuscriptSources.locator("img").count(),0);
 assert.deepEqual(archiveRequests,[]);
 await manuscriptSources.close();
 await page.context().unroute(archivePhoto,rejectArchivePhoto);
 const oldGreekReport=await pdfPreview("Daniel 7:13","parallel",{"OT manuscript material":"refs"});
 assert.ok(await oldGreekReport.locator("body").innerText().then(t=>t.includes("Alexandrinus preserves Theodotion Daniel")));
 await oldGreekReport.close();
 } // sample OT publication checks


 // Inline manuscript slots attach to the exact native verse sections.
 await frame.locator('[data-view="chapter"]').click();
 await frame.locator("#show-leningrad").check();
 await frame.locator("#show-alexandrinus").check();
 await frame.locator(".study-card [data-tradition=mt] .db-inline-manuscript").first().waitFor();
 assert.ok(await frame.locator(".study-card [data-tradition=mt] .db-inline-manuscript").count()>1);
 const mtSources=frame.locator(".study-card [data-tradition=mt] .db-inline-manuscript");
 // The inline viewer hydrates on intersection, not on control activation.
 await mtSources.first().scrollIntoViewIfNeeded();
 // Wait until the asynchronous native folio lookup has replaced the initial source-only placeholder.
 const mtDetails=mtSources.first().locator("details.db-manuscript-details");
 await mtDetails.locator('a').filter({hasText:/Leningrad folio .*source photograph/}).first().waitFor({state:"attached",timeout:20000});
 assert.equal(await mtDetails.evaluate(n=>n.open),false,"Source details are collapsed initially");
 const mtCredit=mtDetails.locator('a').filter({hasText:/Photographs: West Semitic Research/});
 assert.equal(await mtCredit.count(),1);
 assert.equal(await mtCredit.isVisible(),false,"Credits should not dominate the verse layout");
 await mtDetails.locator("summary").click();
 await mtDetails.getByRole("link",{name:/Photographs: West Semitic Research/}).waitFor({timeout:20000});
 assert.ok(await mtDetails.getByRole("link",{name:/Leningrad folio .*source photograph/}).first().isVisible());
 await mtDetails.locator("summary").click();
 assert.equal(await mtCredit.isVisible(),false);
 assert.equal(await mtSources.locator("img").count(),0,"Leningrad source links must not embed photographs");
 assert.ok(await frame.locator(".study-card [data-tradition=lxx] .db-inline-manuscript").count()>1);
 assert.equal(await frame.locator("#manuscript-range").isVisible(),false);
 assert.ok(await frame.locator(".db-inline-manuscript").evaluateAll(nodes=>nodes.every(n=>n.dataset.nativeId===n.parentElement.dataset.verseId)));
 await frame.locator("#passage-query").fill("Genesis 1:1-3");
 await frame.locator("#find-passage").click();
 await frame.locator("body.range-mode").waitFor();
 const otLayout=frame.locator("#db-ot-manuscript-layout");
 assert.equal(await otLayout.inputValue(),"combined");
 await frame.locator("#manuscript-range").waitFor({state:"visible"});
 assert.equal(await frame.locator(".db-inline-manuscript").count(),0);
 await otLayout.selectOption("inline");
 await frame.locator(".study-card [data-tradition=mt] .db-inline-manuscript").first().waitFor();
 assert.equal(await frame.locator(".study-card [data-tradition=mt] .db-inline-manuscript").count(),3);
 await otLayout.selectOption("combined");
 await frame.locator("#manuscript-range").waitFor({state:"visible"});
 assert.equal(await frame.locator(".db-inline-manuscript").count(),0);
 await frame.locator("#show-leningrad").uncheck();
 await frame.locator("#show-alexandrinus").uncheck();
 assert.equal(await frame.locator(".db-inline-manuscript").count(),0);
 await frame.locator("#passage-query").fill("John 1:1");
 await frame.locator("#find-passage").click();
 // The shell forwards cross-testament lookups only after the native reader is
 // initialized. A visible input is not proof that the forwarded lookup finished.
 await page.waitForFunction(()=>{
  const d=document.querySelector("#reader")?.contentDocument;
  return document.querySelector("#lookup-status")?.textContent==="Reference sent to NT reader."&&
   d?.querySelector("#openTodayReading")?.disabled===false&&
   d?.querySelector("#book")?.value==="john"&&
   d?.querySelector("#studyPosition")?.textContent==="John 1:1"&&
   d?.querySelector("#studyView")?.hidden===false;
 },null,{timeout:120000});
 await frame.locator('[data-mode="chapter"]').click();
 await frame.locator("#chapterView").waitFor({state:"visible"});
 await frame.locator("#showChapterManuscript").check();
 await frame.locator("#chapterReading .db-inline-manuscript").first().waitFor();
 assert.equal(await frame.locator("#chapterReading .db-inline-manuscript").count(),51);
 assert.equal(await frame.locator("#chapterReading #v1 .db-inline-manuscript").getAttribute("data-native-id"),"john/1/1");
 await frame.locator("#ref").fill("John 1:1-3");
 await frame.locator("#refForm").getByRole("button",{name:"Go",exact:true}).click();
 try{
  await frame.locator("#rangeView").waitFor({state:"visible"});
 }catch(error){
  const diagnostic=await page.evaluate(()=>{
   const d=document.querySelector("#reader").contentDocument;
   return {lookup:d.querySelector("#ref")?.value,status:d.querySelector("#status")?.textContent,book:d.querySelector("#book")?.value,chapter:d.querySelector("#chapter")?.value,hash:d.defaultView.location.hash,rangeRows:d.querySelectorAll("#rangeReading .range-verse").length};
  });
  throw new Error("NT manuscript range lookup failed: "+JSON.stringify(diagnostic),{cause:error});
 }
 const ntLayout=frame.locator("#db-nt-range-manuscript-layout");
 assert.equal(await ntLayout.inputValue(),"combined");
 await frame.locator("#rangeManuscriptPanel").waitFor({state:"visible"});
 assert.equal(await frame.locator("#rangeReading .db-inline-manuscript").count(),0);
 await ntLayout.selectOption("inline");
 await frame.locator("#rangeReading .db-inline-manuscript").first().waitFor();
 assert.equal(await frame.locator("#rangeReading .db-inline-manuscript").count(),3);
 assert.equal(await frame.locator("#rangeManuscriptPanel").isVisible(),false);
 await ntLayout.selectOption("combined");
 await frame.locator("#rangeManuscriptPanel").waitFor({state:"visible"});
 assert.equal(await frame.locator("#rangeReading .db-inline-manuscript").count(),0);
 await frame.locator("#showRangeManuscript").uncheck();
 assert.equal(await frame.locator("#rangeReading .db-inline-manuscript").count(),0);
 await frame.locator("#ref").fill("John 1:1");
 await frame.locator("#refForm").getByRole("button",{name:"Go",exact:true}).click();
 await frame.locator("#studyView").waitFor({state:"visible"});
 const lookup=async ref=>{
   await page.evaluate(ref=>{document.querySelector("#reference").value=ref;document.querySelector("#lookup").requestSubmit()},ref);
 };
 
 await page.evaluate(()=>{const e=document.querySelector("#shared-literal");e.checked=false;e.dispatchEvent(new Event("change",{bubbles:true}))});
 assert.ok(await frame.locator('input[data-layer="literal"]').count());
 assert.equal(await frame.locator('input[data-layer="literal"]:checked').count(),0);
 
 await page.evaluate(()=>{const e=document.querySelector("#shared-greek");e.value="sbl";e.dispatchEvent(new Event("change",{bubbles:true}))});
 await page.evaluate(()=>{const e=document.querySelector("#shared-english");e.value="sans";e.dispatchEvent(new Event("change",{bubbles:true}))});
 assert.equal(await frame.locator("#greekFont").inputValue(),"sbl");
 assert.equal(await frame.locator("#englishFont").inputValue(),"sans");
 await page.evaluate(()=>{const e=document.querySelector("#shared-width");e.value="wide";e.dispatchEvent(new Event("change",{bubbles:true}))});
 assert.equal(await frame.locator("#widthSelect").inputValue(),"wide");
 await page.evaluate(()=>{const e=document.querySelector("#shared-theme");e.value="dark";e.dispatchEvent(new Event("change",{bubbles:true}))});
 await page.waitForFunction(()=>document.querySelector("#reader").contentDocument.querySelector("#themeSelect")?.value==="dark");
 await lookup("Genesis 1:1");
 await frame.locator("#book-select").waitFor({state:"visible",timeout:120000});
 await frame.locator(".study-card [data-tradition=mt] .layer-original").first().waitFor({timeout:120000});
 await page.waitForFunction(()=>document.querySelector("#lookup-status").textContent.includes("OT reader."));
 // Reader control grouping and consistent content edges at desktop and phone widths.
 await frame.locator("#db-overviews").waitFor({state:"visible"});
 assert.equal(await frame.locator("#navigation .db-shared-mode").count(),1);
 const nativeReading=frame.locator(".db-ot-layer-grid #db-native-reading-witnesses");
 const reading=frame.locator(".db-ot-layer-grid > #db-dss-reading-witnesses");
 await reading.waitFor({state:"visible"});
 assert.equal(await nativeReading.count(),1);assert.equal(await nativeReading.isVisible(),false);
 assert.equal(await reading.getByRole("checkbox").count(),3);
 assert.equal(await frame.locator(".db-ot-layer-grid > fieldset:has(input[data-toggle^='mt.'])").count(),1);
 assert.equal(await frame.locator(".db-ot-layer-grid > fieldset:has(input[data-toggle^='lxx.'])").count(),1);
 const dssToggle=reading.getByRole("checkbox",{name:"Dead Sea Scrolls",exact:true});
 const dssReading=frame.locator(".db-ot-layer-grid > #db-dss-controls");
 if(await dssToggle.isChecked())await dssToggle.uncheck();
 assert.equal(await dssReading.isVisible(),false);
 assert.equal(await frame.locator(".db-ot-layer-grid > fieldset:visible").count(),3);
 await dssToggle.check();await dssReading.waitFor({state:"visible"});
 assert.equal(await dssReading.getByRole("checkbox").count(),4);
 assert.equal(await frame.locator(".db-ot-layer-grid > fieldset:visible").count(),2);
 assert.equal(await dssReading.locator("legend").textContent(),"Text layers");
 const dssPicker=reading.locator("#db-dss-witness");
 await dssPicker.locator('option[value="4Q7"]').waitFor({state:"attached"});await dssPicker.selectOption("4Q7");
 assert.equal(await frame.locator(".db-ot-lookup-meta #copy-passage-link").count(),1);
 const originalViewport=page.viewportSize();
 for(const width of [1280,390,320]){
   await page.setViewportSize({width,height:900});
   const geometry=await frame.locator("#reader-controls").evaluate(form=>{
     const doc=form.ownerDocument,win=doc.defaultView;
     const bounds=selector=>{const r=doc.querySelector(selector).getBoundingClientRect();return {x:r.x,width:r.width}};
     return {form:bounds("#reader-controls"),overview:bounds("#db-overviews"),card:bounds(".study-card"),overflow:form.scrollWidth-form.clientWidth,viewport:win.innerWidth,groups:[...form.querySelectorAll(".db-ot-layer-grid > fieldset:has(input[data-toggle])")].map(e=>e.getBoundingClientRect().width),reading:bounds("#db-dss-reading-witnesses"),dss:bounds("#db-dss-controls")};
   });
   assert.ok(geometry.overflow<=1,"OT controls overflow at "+width+"px: "+JSON.stringify(geometry));
   assert.ok(Math.abs(geometry.card.x-geometry.overview.x)<=2&&Math.abs(geometry.card.width-geometry.overview.width)<=2,"OT overview alignment at "+width+"px: "+JSON.stringify(geometry));
   assert.ok(geometry.form.x>=0&&geometry.form.x+geometry.form.width<=geometry.viewport+1,"OT form outside viewport");
   assert.equal(geometry.groups.length,2);
   assert.ok(geometry.groups.every(w=>w===0),"Redundant MT/LXX layer controls are hidden during DSS comparison");
   assert.ok(geometry.reading.width>0&&geometry.reading.x>=0&&geometry.reading.x+geometry.reading.width<=geometry.viewport+1,"Reading view group outside viewport");
   assert.ok(geometry.dss.width>0&&geometry.dss.x>=0&&geometry.dss.x+geometry.dss.width<=geometry.viewport+1,"DSS witness group outside viewport");
 }
 await page.setViewportSize(originalViewport);
 await dssToggle.uncheck();await dssReading.waitFor({state:"hidden"});

 await frame.locator(".lab-tools").getByRole("button",{name:"Word study",exact:true}).click();
 await frame.locator("#search-tradition").selectOption("mt");
 await frame.locator("#search-kind").selectOption("transliteration");
 for(const spelling of ["elohim","yahweh","adonai"]){
   await frame.locator("#word-query").fill(spelling);
   await frame.locator("#find-word").click();
   await frame.locator("#word-results li").first().waitFor({timeout:120000});
   assert.match(await frame.locator("#word-status").innerText(),/[1-9][0-9]* matching native verses/);
 }
 await frame.locator("#search-kind").selectOption("lemma");
 await frame.locator("#word-query").fill("430");
 await frame.locator("#find-word").click();
 await frame.locator("#word-results li").first().waitFor({timeout:60000});
 await frame.locator("#labPanel").getByRole("button",{name:"Close",exact:true}).click();

 assert.equal(await frame.locator("#book-select").inputValue(),"Genesis");
 assert.equal(await frame.locator("#chapter-select").inputValue(),"1");
 assert.equal(await frame.locator("#theme-select").inputValue(),"dark");
 assert.equal(await frame.locator('input[data-toggle="mt.literal"]').isChecked(),false);
 assert.equal(await frame.locator('input[data-toggle="lxx.literal"]').isChecked(),false);
 assert.equal(await frame.locator(".study-card .layer-literal:visible").count(),0);
 await page.evaluate(()=>{const e=document.querySelector("#shared-literal");e.checked=true;e.dispatchEvent(new Event("change",{bubbles:true}))});
 assert.equal(await frame.locator('input[data-toggle="mt.literal"]').isChecked(),true);
 assert.equal(await frame.locator('input[data-toggle="lxx.literal"]').isChecked(),true);
 await page.evaluate(()=>{const e=document.querySelector("#shared-transliteration");e.checked=false;e.dispatchEvent(new Event("change",{bubbles:true}))});
 assert.equal(await frame.locator("#width-select").inputValue(),"wide");
 assert.equal(await frame.locator("#greek-font").inputValue(),"sblg");
 assert.equal(await frame.locator("#english-font").inputValue(),"sans");
 await page.evaluate(()=>{const e=document.querySelector("#shared-greek");e.value="gentium";e.dispatchEvent(new Event("change",{bubbles:true}))});
 await page.evaluate(()=>{const e=document.querySelector("#shared-english");e.value="georgia";e.dispatchEvent(new Event("change",{bubbles:true}))});
 assert.equal(await frame.locator("#greek-font").inputValue(),"gentium");
 assert.equal(await frame.locator("#english-font").inputValue(),"georgia");
 await page.evaluate(()=>{const e=document.querySelector("#shared-width");e.value="full";e.dispatchEvent(new Event("change",{bubbles:true}))});
 assert.equal(await frame.locator("#width-select").inputValue(),"full");
 await page.evaluate(()=>{const e=document.querySelector("#shared-theme");e.value="light";e.dispatchEvent(new Event("change",{bubbles:true}))});
 assert.equal(await frame.locator("#theme-select").inputValue(),"light");
 await lookup("John 3:16");
 await frame.locator("#ref").waitFor({timeout:60000});
 await page.waitForFunction(()=>document.querySelector("#lookup-status").textContent.includes("NT reader."));
 await frame.locator("body").getByText(/For God loved the world in this way/i).first().waitFor({timeout:60000});
 assert.equal(await frame.locator("#book").inputValue(),"john");
 assert.equal(await frame.locator("#chapter").inputValue(),"3");
 assert.equal(await frame.locator("#verse").inputValue(),"16");
 assert.equal(await frame.locator('input[data-layer="translit"]:checked').count(),0);
 assert.ok(await frame.locator('input[data-layer="literal"]:checked').count());
 assert.equal(await frame.locator("#themeSelect").inputValue(),"light");
 assert.equal(await frame.locator("#widthSelect").inputValue(),"full");
 assert.equal(await frame.locator("#greekFont").inputValue(),"gentium");
 assert.equal(await frame.locator("#englishFont").inputValue(),"georgia");
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem("directbible.last")||"null")?.label==="John 3:16");
 // A bookmarked passage reloads directly; explicitly test the welcome-screen Resume separately.
 await page.waitForFunction(()=>location.hash.startsWith("#nt/john/3/16"));
 await page.reload();
 await page.waitForFunction(()=>{const d=document.querySelector("#reader").contentDocument;return d.querySelector("#openTodayReading")?.disabled===false&&d.querySelector("#book")?.value==="john"&&d.querySelector("#chapter")?.value==="3"&&d.querySelector("#verse")?.value==="16"},{},{timeout:60000});
 await page.goto(root);
 await page.locator("#resume").waitFor({state:"visible"});
 assert.equal(await page.locator("#last-passage").textContent(),"John 3:16");
 await page.locator("#resume").click();
 await frame.locator("#book option[value=john]").waitFor({state:"attached",timeout:60000});
 assert.equal(await page.locator("#shared-transliteration").isChecked(),false);
 assert.equal(await page.locator("#shared-literal").isChecked(),true);
 assert.equal(await page.locator("#shared-theme").inputValue(),"light");
 assert.equal(await page.locator("#shared-width").inputValue(),"full");
 assert.equal(await page.locator("#shared-greek").inputValue(),"gentium");
 assert.equal(await page.locator("#shared-english").inputValue(),"georgia");
 await page.waitForFunction(()=>document.querySelector("#reader").contentDocument.querySelector("#greekFont")?.value==="gentium"&&document.querySelector("#reader").contentDocument.querySelector("#englishFont")?.value==="georgia");
 await page.waitForFunction(()=>document.querySelector("#reader").contentDocument.querySelector("#widthSelect")?.value==="full");
 await page.waitForFunction(()=>document.querySelector("#reader").contentDocument.querySelector("#themeSelect")?.value==="light");
 // Runtime parity: exercise native OT modes and shell resume with legacy apps blocked.
 const legacyRequests=[];
 await page.route(url=>{
   const host=url.hostname.toLowerCase(),path=url.pathname.toLowerCase();
   return (host==="darethehair.github.io"&&/^\/dgtbible(?:-ot)?(?:\/|$)/.test(path))||
     (["github.com","raw.githubusercontent.com","api.github.com"].includes(host)&&/^\/(?:repos\/)?darethehair\/dgtbible(?:-ot)?(?:\/|$)/.test(path));
 },route=>{legacyRequests.push(route.request().url());return route.abort()});
 await lookup("Genesis 1:1");
 await frame.locator(".study-card [data-tradition=mt] .layer-original").first().waitFor({timeout:120000});
 await frame.locator("#db-dss-reading-mt").uncheck();
 await frame.locator('[data-view="chapter"]').click();
 await frame.locator("#chapter-heading").waitFor({state:"visible"});
 await page.waitForFunction(()=>{
   const x=JSON.parse(localStorage.getItem("directbible.last")||"null");
   if(x?.key!=="ot")return false;
   const q=new URLSearchParams(x.hash.slice(1));
   return q.get("view")==="chapter"&&q.get("reading")==="lxx"&&q.get("ref")==="Genesis 1";
 });
 // Exercise Resume from the unqualified home URL, not a bookmarked route.
 await page.goto(root);
 await page.locator("#resume").waitFor({state:"visible"});
 await page.locator("#resume").click();
 await frame.locator('[data-view="chapter"][aria-pressed="true"]').waitFor({timeout:120000});
 await page.waitForFunction(()=>document.querySelector("#reader").contentDocument.querySelector("#reading-mode")?.value==="lxx");
 await frame.locator(".study-card [data-tradition=lxx] .layer-original").first().waitFor({timeout:120000});
 assert.equal(await frame.locator(".study-card [data-tradition=mt] .layer-original:visible").count(),0);
 await frame.locator('[data-view="compact"]').click();
 await frame.locator("#compact-prose").waitFor({state:"visible"});
 assert.ok((await frame.locator("#compact-prose").innerText()).includes("Greek LXX"));
 assert.ok(!(await frame.locator("#compact-prose").innerText()).includes("Hebrew MT"));
 await page.waitForFunction(()=>{
   const x=JSON.parse(localStorage.getItem("directbible.last")||"null");
   return x?.key==="ot"&&new URLSearchParams(x.hash.slice(1)).get("view")==="compact";
 });
 // Exercise Resume from the unqualified home URL, not a bookmarked route.
 await page.goto(root);
 await page.locator("#resume").waitFor({state:"visible"});
 await page.locator("#resume").click();
 await frame.locator("#compact-prose").waitFor({state:"visible",timeout:120000});
 assert.equal(await frame.locator("#reading-mode").inputValue(),"lxx");
 await frame.locator("#passage-query").fill("Genesis 1:1-3");
 await frame.locator("#find-passage").click();
 await frame.locator("body.range-mode").waitFor({timeout:120000});
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("dgt-ot-location")||"[]")[6]),"lxx","Native range anchor must reflect the new selection, even when a prior MT selection used the identical reference");
 await page.waitForFunction(()=>{
   const x=JSON.parse(localStorage.getItem("directbible.last")||"null");
   if(x?.key!=="ot")return false;
   const q=new URLSearchParams(x.hash.slice(1));
   return q.get("view")==="range"&&q.get("rangeTradition")==="lxx";
 });
 await frame.locator("#db-dss-reading-mt").check();
 await page.waitForFunction(()=>{
   const x=JSON.parse(localStorage.getItem("directbible.last")||"null");
   if(x?.key!=="ot")return false;
   const q=new URLSearchParams(x.hash.slice(1));
   return q.get("view")==="range"&&q.get("reading")==="parallel"&&q.get("rangeTradition")==="lxx";
 });
 // Exercise Resume from the unqualified home URL, not a bookmarked route.
 await page.goto(root);
 await page.locator("#resume").waitFor({state:"visible"});
 await page.locator("#resume").click();
 await frame.locator("body.range-mode").waitFor({timeout:120000});
 await page.waitForFunction(()=>document.querySelector("#reader").contentDocument.querySelector("#reading-mode")?.value==="parallel");
 assert.ok(await frame.locator(".study-card [data-tradition=mt] .layer-original:visible").count()>0);
 assert.ok(await frame.locator(".study-card [data-tradition=lxx] .layer-original:visible").count()>0);
 await lookup("John 3:16");
 await frame.locator("body").getByText(/For God loved the world in this way/i).first().waitFor({timeout:120000});
 assert.deepEqual(legacyRequests,[],"Core navigation attempted to access a legacy repository");
 console.log("OT chapter, compact and LXX-anchored parallel range resume verified with legacy URLs blocked");
 // Shared interactive statistics use the same publication counts.
 await frame.getByRole("button",{name:"Bible statistics",exact:true}).click();
 const stats=frame.locator("#db-statistics-dialog");
 await stats.getByLabel("Verse reference").fill("Genesis 1:1-3");
 await stats.getByLabel("Statistics OT tradition").selectOption("both");
 await stats.getByRole("button",{name:"Calculate",exact:true}).click();
 await stats.getByText("Statistics calculated.",{exact:true}).waitFor({timeout:120000});
 assert.match(await stats.locator("#db-statistics-results tr").nth(1).innerText(),/Native verse records\s+3\s+3/);
 await stats.getByLabel("Verse reference").fill("John 1-2");
 await stats.getByRole("button",{name:"Calculate",exact:true}).click();
 await stats.getByText("Statistics calculated.",{exact:true}).waitFor({timeout:120000});
 assert.match(await stats.locator("#db-statistics-results tr").nth(1).innerText(),/Native verse records\s+76/);
 await stats.getByRole("button",{name:"Close",exact:true}).click();
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Mobile shell horizontal overflow");
 assert.ok(await page.locator("#reader").isVisible(),"Mobile reader missing");
 assert.deepEqual(errors,[]);
 console.log("Existing NT and OT readers loaded and navigated through DirectBible");
 await verifyIsaiahScroll(browser,root);
 await verifyBiblicalManuscripts(browser,root);
 await verifyUnavailableNarrator(browser,root,false);
 await verifyConnectionMarkers(browser,root);
}finally{await browser.close()}
