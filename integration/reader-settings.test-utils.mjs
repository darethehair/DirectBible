import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
export async function openSettings(f){
 const box=f.locator('#db-settings');await box.waitFor();
 if(!await box.evaluate(n=>n.open))await box.locator(':scope > summary').click();
}
export async function openNarrationSettings(f){
 await openSettings(f);
 await f.locator('.lab-tools').getByRole('button',{name:'Narration settings',exact:true}).click();
}
export const playback=(f,label)=>f.locator('#db-reading-bar').getByRole('button',{name:label==='Narrate'?label:label+' narration',exact:true});
const sha=b=>createHash('sha256').update(b).digest('hex');
const fixtureCache=new Map();
async function genesisZip(root,corrupt=false){
 if(!fixtureCache.has(root))fixtureCache.set(root,(async()=>{
  const get=async(path)=>{const r=await fetch(root+path);assert.ok(r.ok,path);return Buffer.from(await r.arrayBuffer())};
  const pilot=JSON.parse(await get('ot-recorded-pilot/index.json')),pin=sha(await get('ot/corpus/index.json'));
  const recordings=[],files={};
  for(const [nativeId,row] of Object.entries(pilot.clips)){
   const bytes=await get('ot-recorded-pilot/'+row.file);assert.equal(sha(bytes),row.sha256);
   const path='Gen/001/'+String(+nativeId.split('/').at(-1)).padStart(3,'0')+'.opus';
   recordings.push({nativeId,path,bytes:row.size,seconds:row.seconds,textSha256:row.textSha256,audioSha256:row.sha256});
   files[path]=bytes.toString('base64');
  }
  assert.equal(recordings.length,31);
  return {manifest:{type:'directbible-narrator',version:2,narrator:{id:'personal-db-qa-genesis',name:'Darethehair QA imported MT',witness:'mt',layer:'direct',format:'opus'},source:{publicRevision:pilot.publicSource,pin},book:'Gen',recordings},files};
 })());
 const fixture=await fixtureCache.get(root),files={...fixture.files};if(corrupt){const path=Object.keys(files)[0],b=Buffer.from(files[path],'base64');b[b.length-1]^=1;files[path]=b.toString('base64')}
 return execFileSync('python3',['-c','import sys,json,zipfile,io,base64; a=json.load(sys.stdin); b=io.BytesIO(); z=zipfile.ZipFile(b,"w",compression=zipfile.ZIP_STORED); z.writestr("manifest.json",json.dumps(a["manifest"])); [z.writestr(k,base64.b64decode(v)) for k,v in a["files"].items()]; z.close(); sys.stdout.buffer.write(b.getvalue())'],{input:JSON.stringify({manifest:fixture.manifest,files}),maxBuffer:4*1024*1024});
}
export const qaGenesisVoice='db-bookpack:personal-db-qa-genesis';
export async function importGenesisQA(f,root,{corrupt=false}={}){
 const panel=f.locator('#db-ot-listen[open]');
 const offline=panel.getByText('Offline audio',{exact:true});
 if(!await offline.evaluate(e=>e.parentElement.open))await offline.click();
 const advanced=panel.getByText('Advanced archive import',{exact:true});
 if(!await advanced.evaluate(e=>e.parentElement.open))await advanced.click();
 await panel.getByLabel('Import recorded book ZIP').setInputFiles({name:'qa-genesis.zip',mimeType:'application/zip',buffer:await genesisZip(root,corrupt)});
 if(corrupt){await panel.getByRole('status').filter({hasText:/Invalid Opus or checksum/}).waitFor();return}
 await panel.getByRole('status').filter({hasText:/Imported 31 verified recordings/}).waitFor({timeout:60000});
 await panel.getByLabel('Narrator').selectOption(qaGenesisVoice);
 await advanced.click();await offline.click();
}
