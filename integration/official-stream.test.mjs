import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {gzipSync,gunzipSync} from 'node:zlib';
const sha=b=>createHash('sha256').update(b).digest('hex');
const official='https://darethehair.github.io/DirectBible-Audio/',prefix='recorded-english-v1/';
const catalogPin='c825f07ab91f40ca72caff82428db9490ed939fc9bafa6d67d4b6441a9ba9594';
const fetchBytes=async(path,expected,size)=>{const r=await fetch(official+path,{signal:AbortSignal.timeout(15000)});assert.ok(r.ok,path);const b=Buffer.from(await r.arrayBuffer());assert.equal(sha(b),expected,path);if(size!==undefined)assert.equal(b.length,size);return b};
const zip=(manifest,entry,clip)=>execFileSync('python3',['-c','import sys,json,zipfile,io,base64; a=json.load(sys.stdin); b=io.BytesIO(); z=zipfile.ZipFile(b,"w",compression=zipfile.ZIP_STORED); z.writestr("manifest.json",json.dumps(a["manifest"])); z.writestr(a["path"],base64.b64decode(a["clip"])); z.close(); sys.stdout.buffer.write(b.getvalue())'],{input:JSON.stringify({manifest:{...manifest,recordings:[entry]},path:entry.path,clip:clip.toString('base64')})});
export async function verifyOfficialStreams(browser,root) {
 // Raw editorial reader pass intentionally has no stage adapter. Gzip public
 // pass MUST include it; never skip the regression if staging omitted a file.
 const raw=await fetch(root+'nt/data/jude/01.json');
 if(raw.ok)return;
 const compressed=await fetch(root+'nt/data/jude/01.json.gz');assert.ok(compressed.ok,'Neither raw nor public gzip Scripture found');
 const adapter=await fetch(root+'nt/nt-stream-adapter.js');assert.ok(adapter.ok,'Compressed stage omitted official stream adapter');
 assert.match(await adapter.text(),/dbOfficialNTStreamId/);
 const service=await fetch(root+'stream-service.mjs');assert.ok(service.ok,'Compressed stage omitted recorded stream service');
 const cat=await fetchBytes('catalog.json',catalogPin),catalog=JSON.parse(cat);
 assert.equal(catalog.packs.length,66);
 const resources=new Map([['catalog.json',cat]]),sources=new Map();
 for(const [witness,book] of [['mt','Ps'],['mt','Obad'],['nt','Jude']]){
  const row=catalog.packs.find(r=>r.witness===witness&&r.book===book);assert.ok(row);
  const path=prefix+witness+'/'+book+'/',buf=await fetchBytes(path+'manifest.json',row.manifestSha256),manifest=JSON.parse(buf);
  resources.set(path+'manifest.json',buf);sources.set(witness+'/'+book,{path,manifest});
  const entries=manifest.recordings.filter(v=>v.nativeId.split('/')[3]==='1').slice(0,6);
  for(const e of entries)resources.set(path+e.path,await fetchBytes(path+e.path,e.audioSha256,e.bytes));
 }
 const localBase=new URL('/DirectBible-Audio/',root).href;
 for(const width of [390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});
  try{
   await ctx.addInitScript(()=>{localStorage.setItem('directbible.controls.collapsed','true');if(!localStorage.getItem('db-test-prior-recorded-preferences')){localStorage.setItem('db-test-prior-recorded-preferences','yes');localStorage.setItem('directbible:recorded-book-voice','db-bookpack:personal-db-darethehair-mt');localStorage.setItem('directbible:nt-recorded-book-choice','yes')}});
   const p=await ctx.newPage();p.on('dialog',d=>d.accept());const f=p.frameLocator('#reader');let network='normal',hits=[];
   await p.route(localBase+'**',r=>{const path=r.request().url().slice(localBase.length);hits.push(path);if(network==='offline')return r.abort();if(network==='bad'&&path.endsWith('.opus'))return r.fulfill({body:'corrupt audio',contentType:'audio/ogg'});const b=resources.get(path);return b?r.fulfill({body:b,contentType:path.endsWith('.opus')?'audio/ogg':'application/json'}):r.fulfill({status:404})});
   await p.goto(root+'#ot/psalms/1?view=compact&reading=mt');
   await f.locator('#db-ot-audio-dock').getByRole('button',{name:'Voice'}).click();const panel=f.locator('#db-ot-listen'),narrator=panel.getByLabel('Narrator');
   assert.equal(await narrator.inputValue(),'db-stream:personal-db-darethehair-mt','Prior MT recorded choice did not migrate to the same streaming narrator');
   // Existing official imported local clip: verify exact manifest/audio is reused.
   const ps=sources.get('mt/Ps'),first=ps.manifest.recordings.find(e=>e.nativeId==='mt/wlc/Ps/1/1');
   await panel.getByText('Manage downloads',{exact:true}).click();
   await panel.getByLabel('Import recorded book ZIP').setInputFiles({name:'psalm-local.zip',mimeType:'application/zip',buffer:zip(ps.manifest,first,resources.get(ps.path+first.path))});
   await panel.getByRole('status').filter({hasText:/Imported 1 verified recordings/}).waitFor();
   await narrator.selectOption('db-stream:personal-db-darethehair-mt');
   await panel.getByRole('button',{name:'Play',exact:true}).click();await panel.getByText(/Playing Ps 1:1/).waitFor();assert.ok(await panel.locator('audio').evaluate(e=>!e.paused&&e.src.startsWith('blob:')));
   assert.ok(!hits.includes(ps.path+first.path),'Matching existing local book clip was downloaded again');
   await panel.getByRole('button',{name:'Pause',exact:true}).click();assert.ok(await panel.locator('audio').evaluate(e=>e.paused));await panel.getByRole('button',{name:'Resume',exact:true}).click();await panel.getByText(/Playing Ps 1:1/).waitFor();await panel.getByRole('button',{name:'Stop'}).click();
   network='offline';await panel.getByRole('button',{name:'Play',exact:true}).click();await panel.getByText(/Playing Ps 1:1/).waitFor();await panel.getByRole('button',{name:'Stop'}).click();network='normal';
   await panel.getByLabel('Read aloud').selectOption('english-lxx');await panel.getByRole('button',{name:'Play',exact:true}).click();await panel.getByText(/only for MT/).first().waitFor();assert.ok(await panel.locator('audio').evaluate(e=>e.paused&&!e.src.startsWith('blob:')));
   await p.goto(root+'#nt/jude/1/1');await f.locator('#db-nt-quick-launch').click();
   assert.equal(await f.locator('#db-narrator-choice').inputValue(),'personal-db-stream-nt','Prior NT recorded choice did not migrate to the same streaming narrator');
   const jude=sources.get('nt/Jude'),j1=jude.manifest.recordings[0];
   await f.locator('#audioPanel').getByText('Manage downloads',{exact:true}).click();
   await f.locator('#personalImport').setInputFiles({name:'jude-local.zip',mimeType:'application/zip',buffer:zip(jude.manifest,j1,resources.get(jude.path+j1.path))});
   await f.locator('#personalAudioStatus').getByText(/Imported 1/).waitFor();
   await f.locator('#db-narrator-choice').selectOption('personal-db-stream-nt');
   await f.locator('#audioPassage').fill('Jude 1:1-2');await f.locator('#audioPlay').click();
   await f.locator('#recordedAudio').evaluate(e=>new Promise((resolve,reject)=>{if(!e.paused&&e.src.startsWith('blob:'))return resolve();e.addEventListener('playing',resolve,{once:true});setTimeout(()=>reject(Error('NT audio timeout')),15000)}));
   assert.ok(!hits.includes(jude.path+j1.path),'Matching NT local clip was downloaded again');
   await f.locator('#audioPlay').click();assert.ok(await f.locator('#recordedAudio').evaluate(e=>e.paused));await f.locator('#audioPlay').click();await f.locator('#audioStop').click();
   // A wrong current Scripture shard must fail before audio (adapter text cache is new after reload).
   const ch=await fetch(root+'nt/data/jude/01.json.gz');const payload=JSON.parse(gunzipSync(Buffer.from(await ch.arrayBuffer())));payload.verses.find(v=>v.v===1).dgt='Deliberately wrong Scripture text';
   await p.route(root+'nt/data/jude/01.json.gz',r=>r.fulfill({body:gzipSync(JSON.stringify(payload)),contentType:'application/gzip'}));
   await p.reload();await f.locator('#db-nt-quick-launch').click();await f.locator('#db-narrator-choice').selectOption('personal-db-stream-nt');await f.locator('#audioPassage').fill('Jude 1:1');await f.locator('#audioPlay').click();await f.locator('#audioStatus').getByText(/Scripture text changed/).waitFor();assert.ok(await f.locator('#recordedAudio').evaluate(e=>e.paused));await p.unroute(root+'nt/data/jude/01.json.gz');
   await p.goto(root+'#ot/obadiah/1?view=compact&reading=mt');await f.locator('#db-ot-audio-dock').getByRole('button',{name:'Voice'}).click();const op=f.locator('#db-ot-listen');await op.getByLabel('Narrator').selectOption('db-stream:personal-db-darethehair-mt');network='bad';await op.getByRole('button',{name:'Play',exact:true}).click();await op.getByText(/checksum or format mismatch/).first().waitFor();assert.ok(await op.locator('audio').evaluate(e=>e.paused&&!e.src.startsWith('blob:')));
   console.log('Official MT/NT streams: exact imported reuse, actual audio, pause/resume, offline replay, witness/text/audio refusal at '+width+'px');
  }finally{await ctx.close()}
 }
}
