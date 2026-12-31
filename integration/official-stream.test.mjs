import {openSettings,openNarrationSettings,playback,importGenesisQA,qaGenesisVoice} from './reader-settings.test-utils.mjs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,gunzipSync} from 'node:zlib';
const sha=b=>createHash('sha256').update(b).digest('hex');
async function checkEnhancedPCM(locator){
 const data=await locator.evaluate(async e=>{
  const blob=await(await fetch(e.src)).blob(),d=new DataView(await blob.arrayBuffer());
  if(blob.type!=='audio/wav'||d.byteLength<46||d.getUint32(0)!==0x52494646)return {type:blob.type,valid:false};
  let peak=0,energy=0,n=0;for(let i=44;i+1<d.byteLength;i+=2){const x=d.getInt16(i,true)/32768;peak=Math.max(peak,Math.abs(x));energy+=x*x;n++}
  return {type:blob.type,valid:true,peak,rms:20*Math.log10(Math.sqrt(energy/n)),seconds:n/d.getUint32(24,true)};
 });
 assert.ok(data.valid&&data.peak>0.1&&data.peak<=Math.pow(10,-2.5/20)+.0001&&data.rms>-26&&data.rms<-12,JSON.stringify(data));
 console.log('Enhanced verified PCM level ',JSON.stringify(data));
}

const official='https://darethehair.github.io/DirectBible-Audio/',prefix='recorded-english-v1/';
const catalogPin='1c16ffb2091e0730c5df88ff7b8cc60977b12eb859c280e9f78a9494cbb65582';
const fetchBytes=async(path,expected,size)=>{const r=await fetch(official+path,{signal:AbortSignal.timeout(15000)});assert.ok(r.ok,path);const b=Buffer.from(await r.arrayBuffer());assert.equal(sha(b),expected,path);if(size!==undefined)assert.equal(b.length,size);return b};
const zip=(manifest,entry,clip)=>execFileSync('python3',['-c','import sys,json,zipfile,io,base64; a=json.load(sys.stdin); b=io.BytesIO(); z=zipfile.ZipFile(b,"w",compression=zipfile.ZIP_STORED); z.writestr("manifest.json",json.dumps(a["manifest"])); z.writestr(a["path"],base64.b64decode(a["clip"])); z.close(); sys.stdout.buffer.write(b.getvalue())'],{input:JSON.stringify({manifest:{...manifest,recordings:[entry]},path:entry.path,clip:clip.toString('base64')})});
// Both actual recorded players must retain current-verse contrast through
// pause, view changes and focus, and restore the normal text on stop.
async function verifyNarrationEmphasis(frame,active=true,requireSurroundings=false){
 const body=frame.locator('body');
 const snapshot=()=>body.evaluate((b)=>{
  const d=b.ownerDocument,w=d.defaultView,visible=n=>!!n?.getClientRects().length;
  const marks=[...d.querySelectorAll('.audio-current,.db-audio-current')].filter(visible);
  const raw=w.CSS?.highlights?.get('db-narrated'),mutedRaw=w.CSS?.highlights?.get('db-narration-muted');
  const compact=[...d.querySelectorAll('#compactReading,#compact-prose,#db-compact-narration-projection,#db-plan-compact')].find(visible);
  const candidate=compact&&[...compact.querySelectorAll('.compact-verse,[data-db-compact-verse-id],.db-plan-verse')].find(n=>visible(n)&&!n.closest('.audio-current,.db-audio-current'));
  const color=n=>n?w.getComputedStyle(n).color:null;
  const muted=w.getComputedStyle(b).getPropertyValue('--db-narration-muted').trim();
  const norm=w.getComputedStyle(b).getPropertyValue('--ink').trim();
  const hasActive=marks.length>0||!!raw?.size;
  const colors=[];
  const c=d.createElement('canvas');c.width=c.height=1;const ctx=c.getContext('2d');
  function rgba(value){ctx.clearRect(0,0,1,1);ctx.fillStyle=value;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data]}
  function normal(c){return rgba(c).slice(0,3).join(',')}
  function luminosity(rgb){return rgb.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)).reduce((sum,v,i)=>sum+[.2126,.7152,.0722][i]*v,0)}
  const paper=w.getComputedStyle(b).getPropertyValue('--paper').trim()||w.getComputedStyle(b).getPropertyValue('--card').trim();
  const contrast=(x,y)=>{const a=luminosity(rgba(x)),z=luminosity(rgba(y));return (Math.max(a,z)+.05)/(Math.min(a,z)+.05)}
  const tinted=marks.some(n=>{
   const bg=w.getComputedStyle(n).backgroundColor;
   return rgba(bg)[3]>0&&normal(bg)!==normal(paper);
  });
  const isMuted=!!candidate&&normal(color(candidate))===normal(muted);
  const disjoint=!raw||!mutedRaw||[...raw].every(a=>[...mutedRaw].every(m=>a.startContainer!==m.startContainer));
  return {hasActive,marks:marks.length,raw:raw?.size||0,mutedRaw:mutedRaw?.size||0,hasCandidate:!!candidate,isMuted,tinted,disjoint,contrast:contrast(muted,paper),activeContrast:contrast(norm,paper),mutedIsDistinct:normal(muted)!==normal(norm),otState:b.classList.contains('db-ot-narration-emphasis')};
 });
 let result;
 for(let i=0;i<30;i++){
  result=await snapshot();
  if(result.hasActive===active&&(!active||!requireSurroundings||result.isMuted||result.mutedRaw))break;
  await new Promise(resolve=>setTimeout(resolve,40));
 }
 assert.equal(result.hasActive,active,JSON.stringify(result));
 assert.ok(!result.tinted,'Spoken verse retained a colored background: '+JSON.stringify(result));
 if(active){
  assert.ok(result.mutedIsDistinct&&result.contrast>=4.5&&result.contrast<=5.8&&result.activeContrast>=result.contrast+2&&result.disjoint,JSON.stringify(result));
  if(requireSurroundings)assert.ok(result.isMuted||result.mutedRaw>0,'Surrounding verses not dimmed '+JSON.stringify(result));
 }else assert.ok(!result.otState&&!result.mutedRaw&&!result.isMuted,'Narration emphasis survived Stop '+JSON.stringify(result));
}
async function verifyPausedQuickViews(frame,audio){
 const state=()=>audio.evaluate(e=>({paused:e.paused,src:e.src,time:e.currentTime}));
 const prior=await state(),mode=frame.locator('#db-quick-view'),focus=frame.locator('#db-focus-reading'),initial=(await mode.innerText()).trim();
 assert.ok(prior.paused&&prior.src.startsWith('blob:'));
 await verifyNarrationEmphasis(frame,true,initial==='Study');
 await focus.click();await frame.locator('body.db-focus-reading').waitFor();
 await mode.click();await mode.filter({hasText:initial==='Study'?'Compact':'Study'}).waitFor();
 const changed=await state();assert.equal(changed.src,prior.src);assert.ok(changed.paused&&Math.abs(changed.time-prior.time)<.15,'View switch moved paused audio');
 await verifyNarrationEmphasis(frame,true,initial==='Compact');
 await mode.click();await mode.filter({hasText:initial}).waitFor();
 await focus.click();await frame.locator('body:not(.db-focus-reading)').waitFor();
 const restored=await state();assert.equal(restored.src,prior.src);assert.ok(restored.paused&&Math.abs(restored.time-prior.time)<.15,'Focus/view round trip moved paused audio');
 await verifyNarrationEmphasis(frame,true,initial==='Study');
}
export async function verifyOfficialStreams(browser,root) {
 // Raw editorial reader pass intentionally has no stage adapter. Gzip public
 // pass MUST include it; never skip the regression if staging omitted a file.
 const raw=await fetch(root+'nt/data/jude/01.json');
 if(raw.ok)return;
 const compressed=await fetch(root+'nt/data/jude/01.json.gz');assert.ok(compressed.ok,'Neither raw nor public gzip Scripture found');
 const adapter=await fetch(root+'nt/nt-stream-adapter.js');assert.ok(adapter.ok,'Compressed stage omitted official stream adapter');
 assert.match(await adapter.text(),/dbOfficialNTStreamId/);
 const service=await fetch(root+'stream-service.mjs');assert.ok(service.ok,'Compressed stage omitted recorded stream service');
 const cat=await fetchBytes('catalog-v2.json',catalogPin),catalog=JSON.parse(cat);
 assert.equal(catalog.packs.length,66);
 const resources=new Map([['catalog-v2.json',cat]]),sources=new Map();
 for(const [witness,book] of [['mt','Ps'],['mt','Obad'],['nt','Jude']]){
  const row=catalog.packs.find(r=>r.witness===witness&&r.book===book);assert.ok(row);
  const path=prefix+witness+'/'+book+'/',buf=await fetchBytes(path+'manifest.json',row.manifestSha256),manifest=JSON.parse(buf);
  resources.set(path+'manifest.json',buf);sources.set(witness+'/'+book,{path,manifest});
  const entries=manifest.recordings.filter(v=>v.nativeId.split('/')[3]==='1').slice(0,6);
  for(const e of entries)resources.set(path+e.path,await fetchBytes(path+e.path,e.audioSha256,e.bytes));
 }
 const localBase=new URL('/DirectBible-Audio/',root).href;
 for(const width of [390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block',colorScheme:width===390?'dark':'light'});
  try{
   await ctx.addInitScript(()=>{localStorage.setItem('directbible.controls.collapsed','true');if(!localStorage.getItem('db-test-prior-recorded-preferences')){localStorage.setItem('db-test-prior-recorded-preferences','yes');localStorage.setItem('directbible:recorded-book-voice','db-bookpack:personal-db-darethehair-mt');localStorage.setItem('directbible:nt-recorded-book-choice','yes')}});
   const p=await ctx.newPage();p.on('dialog',d=>d.accept());const f=p.frameLocator('#reader');let network='normal',hits=[];
   await p.route(localBase+'**',r=>{const path=r.request().url().slice(localBase.length);hits.push(path);if(network==='offline')return r.abort();if(network==='bad'&&path.endsWith('.opus'))return r.fulfill({body:'corrupt audio',contentType:'audio/ogg'});const b=resources.get(path);return b?r.fulfill({body:b,contentType:path.endsWith('.opus')?'audio/ogg':'application/json'}):r.fulfill({status:404})});
   await p.goto(root+'#ot/psalms/1?view=compact&reading=mt');
   await openNarrationSettings(f);const panel=f.locator('#db-ot-listen'),narrator=panel.getByLabel('Narrator');
   assert.equal(await narrator.inputValue(),'db-stream:personal-db-darethehair-mt','Prior MT recorded choice did not migrate to the same streaming narrator');
   // Existing official imported local clip: verify exact manifest/audio is reused.
   const ps=sources.get('mt/Ps'),first=ps.manifest.recordings.find(e=>e.nativeId==='mt/wlc/Ps/1/1');
   await panel.getByText('Offline audio',{exact:true}).click();
   await panel.getByText('Advanced archive import',{exact:true}).click();
   await panel.getByLabel('Import recorded book ZIP').setInputFiles({name:'psalm-local.zip',mimeType:'application/zip',buffer:zip(ps.manifest,first,resources.get(ps.path+first.path))});
   await panel.getByRole('status').filter({hasText:/Imported 1 verified recordings/}).waitFor();
   await narrator.selectOption('db-stream:personal-db-darethehair-mt');
   await playback(f,'Narrate').click();await panel.getByText(/Playing Ps 1:1/).waitFor();assert.ok(await panel.locator('audio').evaluate(e=>!e.paused&&e.src.startsWith('blob:')));
   assert.ok(!hits.includes(ps.path+first.path),'Matching existing local book clip was downloaded again');
   const enhancement=panel.getByRole('checkbox',{name:'Voice enhancement'});assert.ok(await enhancement.isChecked(),'Default recorded enhancement must be on');
   await checkEnhancedPCM(panel.locator('audio'));

   await playback(f,'Pause').click();assert.ok(await panel.locator('audio').evaluate(e=>e.paused));await verifyPausedQuickViews(f,panel.locator('audio'));await playback(f,'Resume').click();await panel.getByText(/Playing Ps 1:1/).waitFor();await panel.getByRole('button',{name:'Stop'}).click();await verifyNarrationEmphasis(f,false);
   await enhancement.uncheck();
   network='offline';await playback(f,'Narrate').click();await panel.getByText(/Playing Ps 1:1/).waitFor();
   const originalBytes=await panel.locator('audio').evaluate(async e=>Array.from(new Uint8Array(await (await fetch(e.src)).arrayBuffer())));assert.equal(sha(Buffer.from(originalBytes)),first.audioSha256,'Turning enhancement off must play byte-exact original');
   await panel.getByRole('button',{name:'Stop'}).click();network='normal';
   await panel.getByLabel('Read aloud').selectOption('english-lxx');await playback(f,'Narrate').click();await panel.getByText(/only for MT/).first().waitFor();assert.ok(await panel.locator('audio').evaluate(e=>e.paused&&!e.src.startsWith('blob:')));
   await p.goto(root+'#nt/jude/1/1');await openNarrationSettings(f);
   assert.equal(await f.locator('#db-narrator-choice').inputValue(),'personal-db-stream-nt','Prior NT recorded choice did not migrate to the same streaming narrator');
   assert.equal(await f.locator('#db-narrator-choice option[value="03"]').count(),0,'Legacy custom NT narrator is redundant once official stream is available');
   await p.evaluate(()=>{localStorage.setItem('lab-narrator','03');localStorage.removeItem('directbible:nt-recorded-book-choice')});
   await p.reload();await openNarrationSettings(f);
   await f.locator('#db-narrator-choice').evaluate(n=>{if(n.value!=='personal-db-stream-nt')throw Error('Legacy recorded choice did not migrate to the verified NT stream: '+n.value)});
   assert.equal(await f.locator('#db-narrator-choice option[value="03"]').count(),0);

   const jude=sources.get('nt/Jude'),j1=jude.manifest.recordings[0];
   await f.locator('#audioPanel').getByText('Offline audio',{exact:true}).click();
   await f.locator('#audioPanel').getByText('Advanced archive import',{exact:true}).click();
   await f.locator('#personalImport').setInputFiles({name:'jude-local.zip',mimeType:'application/zip',buffer:zip(jude.manifest,j1,resources.get(jude.path+j1.path))});
   await f.locator('#personalAudioStatus').getByText(/Imported 1/).waitFor();
   await f.locator('#db-narrator-choice').selectOption('personal-db-stream-nt');
   const ntEnhance=f.locator('#audioPanel').getByRole('checkbox',{name:'Voice enhancement'});assert.ok(!await ntEnhance.isChecked(),'OT enhancement preference did not carry to NT');await ntEnhance.check();
   await f.locator('#audioPassage').fill('Jude 1:1-2');await f.locator('#db-audio-quick').click();
   await f.locator('#recordedAudio').evaluate(e=>new Promise((resolve,reject)=>{if(!e.paused&&e.src.startsWith('blob:'))return resolve();e.addEventListener('playing',resolve,{once:true});setTimeout(()=>reject(Error('NT audio timeout')),15000)}));
   assert.ok(!hits.includes(jude.path+j1.path),'Matching NT local clip was downloaded again');
   await checkEnhancedPCM(f.locator('#recordedAudio'));

   await f.locator('#db-audio-quick').click();assert.ok(await f.locator('#recordedAudio').evaluate(e=>e.paused));await verifyPausedQuickViews(f,f.locator('#recordedAudio'));await f.locator('#db-audio-quick').click();await f.locator('#audioStop').click();await verifyNarrationEmphasis(f,false);
   // A wrong current Scripture shard must fail before audio (adapter text cache is new after reload).
   const ch=await fetch(root+'nt/data/jude/01.json.gz');const payload=JSON.parse(gunzipSync(Buffer.from(await ch.arrayBuffer())));payload.verses.find(v=>v.v===1).dgt='Deliberately wrong Scripture text';
   await p.route(root+'nt/data/jude/01.json.gz',r=>r.fulfill({body:gzipSync(JSON.stringify(payload)),contentType:'application/gzip'}));
   await p.reload();await openNarrationSettings(f);await f.locator('#db-narrator-choice').selectOption('personal-db-stream-nt');await f.locator('#audioPassage').fill('Jude 1:1');await f.locator('#db-audio-quick').click();await f.locator('#audioStatus').getByText(/Scripture text changed/).waitFor();assert.ok(await f.locator('#recordedAudio').evaluate(e=>e.paused));await p.unroute(root+'nt/data/jude/01.json.gz');
   await p.goto(root+'#ot/obadiah/1?view=compact&reading=mt');await openNarrationSettings(f);const op=f.locator('#db-ot-listen');await op.getByLabel('Narrator').selectOption('db-stream:personal-db-darethehair-mt');network='bad';await playback(f,'Narrate').click();await op.getByText(/checksum or format mismatch/).first().waitFor();assert.ok(await op.locator('audio').evaluate(e=>e.paused&&!e.src.startsWith('blob:')));
   console.log('Official MT/NT streams: exact imported reuse, actual audio, pause/resume, offline replay, witness/text/audio refusal at '+width+'px');
  }finally{await ctx.close()}
 }
}


// This acceptance check requires the final root offline adapter. Calling it
// before stage-offline.py would test a file that deliberately does not exist.
// Require the actual staged module byte-for-byte; no test substitute.
export async function verifyCorrectedStreams(browser,root) {
 const moduleResponse=await fetch(root+'root-recorded-offline.mjs');
 assert.ok(moduleResponse.ok,'Final stage omitted root recorded-offline module');
 const actual=Buffer.from(await moduleResponse.arrayBuffer());
 assert.equal(sha(actual),sha(readFileSync(new URL('./offline/root-recorded-offline.mjs',import.meta.url))),'Staged offline manager differs from reviewed source');
 const cat=await fetchBytes('catalog-v2.json',catalogPin),catalog=JSON.parse(cat);
 assert.equal(catalog.packs.length,66);
 const resources=new Map([['catalog-v2.json',cat]]);
 // Corrected verses exercise the same real Pages service, not a substitute voice.
 const fixes=[['mt','Exod','mt/wlc/Exod/4/9','mt/wlc/Exod/4/8'],['nt','John','nt/dgt/John/5/2','nt/dgt/John/5/1']];
 for(const [witness,book,repaired,adjacent] of fixes){
  const row=catalog.packs.find(r=>r.witness===witness&&r.book===book);assert.equal(row.streamTag,'recorded-english-v2');
  const path=row.streamTag+'/'+witness+'/'+book+'/',buf=await fetchBytes(path+'manifest.json',row.manifestSha256),manifest=JSON.parse(buf);
  resources.set(path+'manifest.json',buf);
  for(const id of [repaired,adjacent]){
   const e=manifest.recordings.find(v=>v.nativeId===id);assert.ok(e);
   const clipPath=(row.replacementIds.includes(id)?row.streamTag:'recorded-english-v1')+'/'+witness+'/'+book+'/'+e.path;
   resources.set(clipPath,await fetchBytes(clipPath,e.audioSha256,e.bytes));
  }
 }
 const localBase=new URL('/DirectBible-Audio/',root).href;
 for(const width of [390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});
  try{
   const p=await ctx.newPage();
   await p.route(localBase+'**',r=>{const path=r.request().url().slice(localBase.length),b=resources.get(path);return b?r.fulfill({body:b,contentType:path.endsWith('.opus')?'audio/ogg':'application/json'}):r.fulfill({status:404})});
   await p.goto(root+'#ot/exodus/4/9?view=compact&reading=mt');
   // The actual in-app offline manager verifies the entire Scripture/recorded
   // book text inventory and the shared stream service uses versioned URLs.
   const repaired=await p.evaluate(async({root,fixes})=>{
    const {createRecordedStreams}=await import(new URL('stream-service.mjs',root));
    const {createOfflineRecordingManager}=await import(new URL('root-recorded-offline.mjs',root));
    const audioBase=new URL('/DirectBible-Audio/',location.origin),scriptureBase=new URL(root);
    const stream=createRecordedStreams(audioBase),manager=createOfflineRecordingManager({audioBase,scriptureBase});
    const results=[];
    for(const [w,book,repaired,adjacent] of fixes){
     const prepared=await manager.prepare(w,book);
     const m=await stream.manifest(w,book);
     for(const id of [repaired,adjacent]){
      const blob=await stream.clip(m,id,prepared.texts.get(id),{save:true});
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
      if(digest!==m.clips.get(id).audioSha256)throw Error('Wrong corrected stream bytes');
      const tag=id===repaired?'recorded-english-v2':'recorded-english-v1';
      if(!m.clipURL(m.clips.get(id)).pathname.includes(tag+'/'))throw Error('Wrong clip route');
     }
     const state=await manager.inspect(prepared);
     if(!state.metadataReady||state.verified<2)throw Error('Corrected/prior cached clip proof missing');
     results.push([w,book,prepared.texts.get(repaired),state.verified]);
    }
    return results;
   },{root,fixes});
   assert.equal(repaired.length,2);assert.match(repaired[0][2],/and do not heed your voice/);assert.match(repaired[1][2],/Bethesda/);
   console.log('Actual corrected MT and NT streams, whole-book text checks and mixed cached versioned URLs at '+width+'px');
  }finally{await ctx.close()}
 }
}
