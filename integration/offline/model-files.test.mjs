import assert from 'node:assert/strict';
import {createModelOfflineManager} from './root-model-files.mjs';
const maps=new Map();
globalThis.caches={open:async name=>{if(!maps.has(name))maps.set(name,new Map());const m=maps.get(name);return {match:async k=>m.get(k)?.clone(),put:async(k,v)=>m.set(k,v.clone())}}};
const manager=createModelOfflineManager(),all=manager.files(['english','encoder','hebrew','greek']);
assert.equal(all.length,16);assert.equal(all.reduce((n,r)=>n+r.bytes,0),364385050);
const en=manager.files(['english','encoder']),he=manager.files(['hebrew','encoder']);
assert.equal(en.find(x=>x.path.endsWith('model.onnx')).key,he.find(x=>x.path.endsWith('model.onnx')).key);
const g=manager.files(['greek']);assert.equal(g.length,9);
let fetched=0;globalThis.fetch=async()=>{fetched++;return new Response(new Uint8Array(1))};
let before=await manager.inspect(['greek']);assert.equal(before.verified,0);assert.equal(before.total,9);
await assert.rejects(manager.download(['greek'],{confirm:()=>false}),{name:'AbortError'});assert.equal(fetched,0);
const controller=new AbortController();controller.abort();
await assert.rejects(manager.download(['greek'],{signal:controller.signal}),{name:'AbortError'});assert.equal(fetched,0);
// Bad response never enters the cache. The progress bar must not claim success.
await assert.rejects(manager.download(['greek'],{confirm:()=>true}),/size mismatch|checksum mismatch/);assert.equal(fetched,1);
assert.equal((await manager.inspect(['greek'])).verified,0);
console.log('Model file groups: 16 exact assets, alias dedup, explicit consent, cancellation and corrupt response refusal');
