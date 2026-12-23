/* Generated inventory digest is substituted by prepare-core.py; not a wildcard cache. */
const PIN='b777895854b88cc453c7bbabdedaeb3548a0e5fcdcc2b76e64d8b6bcb6289a2a', VERSION='0.3.57';
const BASE=self.registration.scope,CACHE='directbible-root-'+VERSION+'-'+PIN.slice(0,16),INV=new URL('offline-inventory.json',BASE).href;
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
let manifestPromise;
async function checkedManifest(network=false){
 const cache=await caches.open(CACHE);
 const r=network?await fetch(INV,{cache:'reload'}):await cache.match(INV);
 if(!r?.ok)throw Error('Offline inventory unavailable');
 const bytes=await r.arrayBuffer();if(await hash(bytes)!==PIN)throw Error('Offline inventory checksum mismatch');
 const data=JSON.parse(new TextDecoder().decode(bytes));
 if(data.version!==VERSION||!Array.isArray(data.files)||data.files.length>5000)throw Error('Invalid offline inventory');
 if(network)await cache.put(INV,new Response(bytes,{headers:{'Content-Type':'application/json'}}));
 return data;
}
const manifest=()=>manifestPromise??=checkedManifest().catch(e=>{manifestPromise=null;throw e});
async function validate(r,file){
 if(!r?.ok)return null;
 const b=await r.arrayBuffer();
 if(b.byteLength!==file.bytes||await hash(b)!==file.sha256)return null;
 const headers=new Headers({'Content-Type':r.headers.get('Content-Type')||'application/octet-stream'});
 for(const name of ['Cross-Origin-Opener-Policy','Cross-Origin-Embedder-Policy','Cross-Origin-Resource-Policy','Content-Security-Policy','X-Content-Type-Options']){const value=r.headers.get(name);if(value)headers.set(name,value)}
 return new Response(b,{headers});
}
const candidates=async()=> (await caches.keys()).filter(k=>k!==CACHE&&(/^(?:dgt-ot-core-|dgtbible-v\d+|directbible-root-)/.test(k)));
async function reused(url,file,old){
 for(const key of old){const c=await caches.open(key),r=await c.match(url,{ignoreSearch:true}),ok=await validate(r,file);if(ok)return ok}
 return null;
}
async function notify(done,total,category){for(const c of await self.clients.matchAll({includeUncontrolled:true}))c.postMessage({kind:'DB_ROOT_PROGRESS',done,total,category})}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 try{const inv=await checkedManifest(true),old=await candidates();let done=0;const core=inv.files.filter(f=>!f.optional);
  for(let i=0;i<core.length;i+=4){await Promise.all(core.slice(i,i+4).map(async file=>{
    const url=new URL(file.path,BASE).href;
    const cached=await validate(await cache.match(url),file),prior=cached||await reused(url,file,old);
    const answer=prior||await validate(await fetch(url,{cache:'reload'}),file);
    if(!answer)throw Error('Asset integrity mismatch: '+file.path);
    await cache.put(url,answer);if(++done%25===0||done===core.length)await notify(done,core.length,file.category);
   }))}
  // Carry forward optional images already downloaded and checksum-matching;
  // never fetch uncached optional files during a version update.
  const oldRoots=old.filter(k=>k.startsWith('directbible-root-')),oldKeys=new Map();
  for(const name of oldRoots){const c=await caches.open(name);for(const request of await c.keys())if(!oldKeys.has(request.url))oldKeys.set(request.url,c)}
  const optional=inv.files.filter(f=>f.optional&&oldKeys.has(new URL(f.path,BASE).href));
  for(let i=0;i<optional.length;i+=4)await Promise.all(optional.slice(i,i+4).map(async f=>{const url=new URL(f.path,BASE).href;const old=await validate(await oldKeys.get(url).match(url),f);if(old)await cache.put(url,old)}));
 }catch(e){await caches.delete(CACHE);throw e}
})()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
let repairPromise;
self.addEventListener('message',event=>{
 if(!['DB_ROOT_STATUS','DB_ROOT_REPAIR','DB_ROOT_FETCH_PHOTOS','DB_ROOT_RUNTIME_STATUS'].includes(event.data?.kind)||!event.ports[0])return;
 event.waitUntil((async()=>{
  const inv=await manifest(),cache=await caches.open(CACHE),categories={};
  if(event.data.kind==='DB_ROOT_REPAIR'||event.data.kind==='DB_ROOT_FETCH_PHOTOS'){
   repairPromise??=(async()=>{let done=0;let old=await candidates();const targets=inv.files.filter(f=>event.data.kind==='DB_ROOT_FETCH_PHOTOS'?f.category==='Cleared Scroll photographs':!f.optional);
    for(let i=0;i<targets.length;i+=4){await Promise.all(targets.slice(i,i+4).map(async f=>{const url=new URL(f.path,BASE).href;if(!await validate(await cache.match(url),f)){const fresh=await reused(url,f,old)||await validate(await fetch(url,{cache:'reload'}),f);if(!fresh)throw Error('Repair checksum mismatch: '+f.path);await cache.put(url,fresh)}if(++done%25===0||done===targets.length)await notify(done,targets.length,f.category)}))}
   })().finally(()=>repairPromise=null);
   await repairPromise;
  }
  const runtime=event.data.kind==='DB_ROOT_RUNTIME_STATUS'?event.data.category:null;
  if(runtime&&!['English / Hebrew speech runtime','Greek speech runtime'].includes(runtime))throw Error('Unknown speech runtime');
  const keys=new Set((await cache.keys()).map(r=>r.url));
  for(const f of inv.files){if(runtime&&f.category!==runtime)continue;
   const c=categories[f.category]??={ready:0,total:0,bytes:0,readyBytes:0,optional:!!f.optional};c.total++;c.bytes+=f.bytes;const url=new URL(f.path,BASE).href;
   if(keys.has(url)&&await validate(await cache.match(url),f)){c.ready++;c.readyBytes+=f.bytes}
  }
  event.ports[0].postMessage({ready:Object.values(categories).every(c=>c.optional||c.ready===c.total),categories,version:VERSION});
 })().catch(e=>event.ports[0].postMessage({ready:false,message:e.message})));
});
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||req.headers.has('range')||!u.href.startsWith(BASE)||u.pathname.endsWith('/version.json')||u.pathname.endsWith('.opus'))return;
 event.respondWith((async()=>{
  const inv=await manifest(),cache=await caches.open(CACHE),canonical=new URL(u.pathname,u.origin).href;
  const path=canonical===BASE?'index.html':canonical.slice(BASE.length);
  if(canonical===INV)return await cache.match(INV)||Response.error();
  const f=inv.files.find(f=>f.path===path||f.path===path+'index.html');if(!f)return fetch(req);
  const url=new URL(f.path,BASE).href,answer=await validate(await cache.match(url),f);if(answer)return answer;
  const fresh=await reused(url,f,await candidates())||await validate(await fetch(url,{cache:'reload'}),f);
  if(!fresh)throw Error('Offline asset checksum mismatch: '+path);
  await cache.put(url,fresh.clone());return fresh;
 })().catch(()=>Response.error()));
});
