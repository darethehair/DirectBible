import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const template=readFileSync(new URL('../integration/offline/root-sw-core-template.js',import.meta.url),'utf8');
const base='https://darethehair.github.io/DirectBible/';
const names=['helioclock-chatgpt-v139-abc','unrelated-weather','dgtbible-v100','dgt-ot-core-abc','directbible-root-0.3.80-0000000000000000'];
function mock(){
 const calls=[],listeners={},cacheNames=[...names],messages=[];
 const clients=[base,base+'nt/index.html',base+'ot/index.html',base+'#welcome','https://darethehair.github.io/HelioClock-ChatGPT/','https://darethehair.github.io/DirectBible-other/','https://other.example/DirectBible/'].map(url=>({url,postMessage:data=>messages.push({url,data})}));
 const context=vm.createContext({URL,Response,Request,console,self:{registration:{scope:base},clients:{matchAll:async options=>{calls.push(['matchAll',options.type,options.includeUncontrolled]);return clients},claim:async()=>calls.push(['claim'])},addEventListener:(k,f)=>{listeners[k]=f}},caches:{keys:async()=>cacheNames,open:async()=>({match:async()=>null}),delete:async k=>{calls.push(['delete',k]);if(cacheNames.includes(k))cacheNames.splice(cacheNames.indexOf(k),1)}},fetch:async()=>{throw Error('network unavailable')}});
 vm.runInContext(template.replace('__INVENTORY_PIN__','0'.repeat(64)).replace('__VERSION__','0.3.81'),context);
 return {context,listeners,calls,cacheNames,messages};
}
test('DirectBible root worker does not intercept neighboring app or origin requests',async()=>{
 const x=mock();let responded=0;let pending;
 const send=url=>x.listeners.fetch({request:new Request(url),respondWith:p=>{responded++;pending=p}});
 for(const url of ['https://darethehair.github.io/HelioClock-ChatGPT/','https://darethehair.github.io/DirectBible-other/','https://other.example/DirectBible/'])send(url);
 assert.equal(responded,0);
 send(base+'index.html');assert.equal(responded,1);await pending;
});
test('progress and incoming root requests are confined to DirectBible clients',async()=>{
 const x=mock();await vm.runInContext('notify(1,2,"test")',x.context);
 assert.equal(x.messages.length,4);
 assert.ok(x.messages.every(m=>m.url.startsWith(base)&&m.data.kind==='DB_ROOT_PROGRESS'));
 let waits=0,pending; const send=url=>x.listeners.message({source:{url},data:{kind:'DB_ROOT_STATUS'},ports:[{postMessage(){}}],waitUntil:p=>{waits++;pending=p}});
 send('https://darethehair.github.io/HelioClock-ChatGPT/');send('https://darethehair.github.io/DirectBible-other/');assert.equal(waits,0);
 send(base+'ot/index.html');assert.equal(waits,1);await pending;
});
test('failed install and activation leave neighboring app caches untouched',async()=>{
 const x=mock();const candidate=await vm.runInContext('candidates()',x.context);
 assert.ok(!candidate.includes(names[0])&&!candidate.includes(names[1]));assert.ok(candidate.includes(names[2]));
 let p;x.listeners.install({waitUntil:q=>{p=q}});await assert.rejects(p,/network unavailable/);
 const deleted=x.calls.filter(c=>c[0]==='delete').map(c=>c[1]);
 assert.deepEqual(deleted,['directbible-root-0.3.81-'+'0'.repeat(16)]);
 // Mock existing shared-origin app caches including prior Bible caches remain.
 assert.ok(names.every(n=>x.cacheNames.includes(n)));
 x.listeners.activate({waitUntil:q=>{p=q}});await p;assert.equal(x.calls.filter(c=>c[0]==='claim').length,1);
});
