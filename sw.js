/* Generated inventory digest is substituted by prepare-core.py; not a wildcard cache. */
const PIN='8adbbc5844b45f22d4d84fc96e4d60c65d7f5bc1bd42c65be65d75210dcf69fc', VERSION='0.3.104';
const BASE=self.registration.scope,PREF='directbible-offline-selection-v1',SELECTION=new URL('offline-selection.json',BASE).href,CACHE='directbible-root-'+VERSION+'-'+PIN.slice(0,16),INV=new URL('offline-inventory.json',BASE).href;
const SCOPE=new URL(BASE);
function inScope(value){try{const u=new URL(value);return u.origin===SCOPE.origin&&u.pathname.startsWith(SCOPE.pathname)}catch{return false}}
async function localWindows(){return (await self.clients.matchAll({type:'window',includeUncontrolled:true})).filter(c=>inScope(c.url))}
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
let manifestPromise;
async function checkedManifest(network=false){
 const cache=await caches.open(CACHE);
 const r=network?await fetch(INV,{cache:'reload'}):await cache.match(INV);
 if(!r?.ok)throw Error('Offline inventory unavailable');
 const bytes=await r.arrayBuffer();if(await hash(bytes)!==PIN)throw Error('Offline inventory checksum mismatch');
 const data=JSON.parse(new TextDecoder().decode(bytes));
 if(data.version!==VERSION||!Array.isArray(data.files)||data.files.length>5000||!data.packages?.all||!data.packages?.nt||!data.packages?.ot)throw Error('Invalid offline inventory');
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
const choices=new Set(['app','nt-reading','nt-search','nt-charts','whole-search','ot-reading','scroll','dss','papyri','papyrus-photos','nt','ot','all']);
function members(inv,choice){
 if(!choices.has(choice))throw Error('Unknown Scripture package');
 return inv.files.filter(f=>!f.optional&&(choice==='all'||f.packages?.includes(choice)) || choice==='papyrus-photos'&&f.optional&&f.packages?.includes(choice)&&f.category==='Cleared NT papyri photographs');
}
function selectedMembers(inv,selection){const selected=new Set(selection.flatMap(choice=>members(inv,choice).map(f=>f.path)));return inv.files.filter(f=>selected.has(f.path))}
function union(a,b){const keys=[...new Set([...a,...b])];return keys.includes('all')?['all',...keys.filter(k=>k==='papyrus-photos')]:keys}
async function preferred(){
 const c=await caches.open(PREF);
 const r=await c.match(SELECTION);
 if(!r)return ['all']; // Existing unified installations retain the complete core.
 try{const p=await r.json();if(Array.isArray(p.choices)&&p.choices.length&&p.choices.every(k=>choices.has(k)))return [...new Set(p.choices)];if(choices.has(p.choice))return [p.choice]}catch{}
 // Invalid preference never authorizes fresh bulk downloads.
 throw Error('Invalid offline package preference; choose the package again.');
}
async function savePreference(selection){
 if(!Array.isArray(selection)||!selection.length||!selection.every(k=>choices.has(k)))throw Error('Unknown Scripture package');
 const c=await caches.open(PREF);await c.put(SELECTION,new Response(JSON.stringify({choices:selection}),{headers:{'Content-Type':'application/json'}}));
}
async function notify(done,total,category){for(const c of await localWindows())c.postMessage({kind:'DB_ROOT_PROGRESS',done,total,category})}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 try{const inv=await checkedManifest(true),old=await candidates();let done=0;const core=selectedMembers(inv,await preferred());
  for(let i=0;i<core.length;i+=4){await Promise.all(core.slice(i,i+4).map(async file=>{
    const url=new URL(file.path,BASE).href;
    const cached=await validate(await cache.match(url),file),prior=cached||await reused(url,file,old);
    const answer=prior||await validate(await fetch(url,{cache:'reload'}),file);
    if(!answer)throw Error('Asset integrity mismatch: '+file.path);
    await cache.put(url,answer);if(++done%25===0||done===core.length)await notify(done,core.length,file.category);
   }))}
  // Carry forward any previously cached checksum-matching assets; never fetch
  // uncached files outside the explicitly selected package during updates.
  const oldRoots=old.filter(k=>k.startsWith('directbible-root-')),oldKeys=new Map();
  for(const name of oldRoots){const c=await caches.open(name);for(const request of await c.keys())if(!oldKeys.has(request.url))oldKeys.set(request.url,c)}
  const selected=new Set(core.map(f=>f.path));
  const optional=inv.files.filter(f=>!selected.has(f.path)&&oldKeys.has(new URL(f.path,BASE).href));
  for(let i=0;i<optional.length;i+=4)await Promise.all(optional.slice(i,i+4).map(async f=>{const url=new URL(f.path,BASE).href;const old=await validate(await oldKeys.get(url).match(url),f);if(old)await cache.put(url,old)}));
 }catch(e){await caches.delete(CACHE);throw e}
})()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
let repairPromise,repairKey;
self.addEventListener('message',event=>{
 if(!inScope(event.source?.url)||!['DB_ROOT_STATUS','DB_ROOT_REPAIR','DB_ROOT_FETCH_PHOTOS','DB_ROOT_RUNTIME_STATUS','DB_ROOT_PREPARE_PACKAGE'].includes(event.data?.kind)||!event.ports[0])return;
 event.waitUntil((async()=>{
  const inv=await manifest(),cache=await caches.open(CACHE),categories={};
  if(event.data.kind==='DB_ROOT_REPAIR'||event.data.kind==='DB_ROOT_FETCH_PHOTOS'||event.data.kind==='DB_ROOT_PREPARE_PACKAGE'){
   const requested=event.data.kind+'|'+(event.data.category||'');
   if(repairPromise&&repairKey!==requested)throw Error('Another offline preparation is running. Let it finish, then retry.');
   repairKey=requested;repairPromise??=(async()=>{let done=0;let old=await candidates();const choice=event.data.kind==='DB_ROOT_PREPARE_PACKAGE'?event.data.category:'all';const targets=event.data.kind==='DB_ROOT_FETCH_PHOTOS'?inv.files.filter(f=>f.category==='Cleared Scroll photographs'):members(inv,choice);
    for(let i=0;i<targets.length;i+=4){await Promise.all(targets.slice(i,i+4).map(async f=>{const url=new URL(f.path,BASE).href;if(!await validate(await cache.match(url),f)){const fresh=await reused(url,f,old)||await validate(await fetch(url,{cache:'reload'}),f);if(!fresh)throw Error('Repair checksum mismatch: '+f.path);await cache.put(url,fresh)}if(++done%25===0||done===targets.length)await notify(done,targets.length,f.category)}))}
    if(event.data.kind!=='DB_ROOT_FETCH_PHOTOS')await savePreference(union(await preferred(),[choice]));
   })().finally(()=>{repairPromise=null;repairKey=null});
   await repairPromise;
  }
  const runtime=event.data.kind==='DB_ROOT_RUNTIME_STATUS'?event.data.category:null;
  if(runtime&&!['English / Hebrew speech runtime','Greek speech runtime'].includes(runtime))throw Error('Unknown speech runtime');
  const keys=new Set((await cache.keys()).map(r=>r.url)),verified=new Set();
  for(const f of inv.files){if(runtime&&f.category!==runtime)continue;
   const c=categories[f.category]??={ready:0,total:0,bytes:0,readyBytes:0,optional:!!f.optional};c.total++;c.bytes+=f.bytes;const url=new URL(f.path,BASE).href;
   if(keys.has(url)&&await validate(await cache.match(url),f)){c.ready++;c.readyBytes+=f.bytes;verified.add(f.path)}
  }
  const packages={};if(!runtime)for(const key of choices){const files=members(inv,key),present=files.filter(f=>verified.has(f.path));packages[key]={...inv.packages[key],ready:present.length,readyBytes:present.reduce((sum,f)=>sum+f.bytes,0)}}
  event.ports[0].postMessage({ready:!runtime&&packages.all.ready===packages.all.total,categories,packages,version:VERSION});
 })().catch(e=>event.ports[0].postMessage({ready:false,message:e.message})));
});
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||req.headers.has('range')||!inScope(u.href)||u.pathname.endsWith('/version.json')||u.pathname.endsWith('.opus'))return;
 event.respondWith((async()=>{
  const inv=await manifest(),cache=await caches.open(CACHE),canonical=new URL(u.pathname,u.origin).href;
  const path=canonical===BASE?'index.html':canonical.slice(BASE.length);
  if(canonical===INV)return await cache.match(INV)||Response.error();
  const f=inv.files.find(f=>f.path===path||f.path===path+'index.html');if(!f)return fetch(req);
  const url=new URL(f.path,BASE).href,answer=await validate(await cache.match(url),f);if(answer)return answer;
  const fresh=await reused(url,f,await candidates())||await validate(await fetch(url,{cache:'reload'}),f);
  if(!fresh)throw Error('Offline asset checksum mismatch: '+path);
  await cache.put(url,fresh.clone());return fresh;
 })().catch(async()=>{try{const inv=await manifest(),path=u.pathname.slice(new URL(BASE).pathname.length),f=inv.files.find(f=>f.path===path||f.path===path+'index.html');if(f){for(const c of await localWindows())c.postMessage({kind:'DB_ROOT_ASSET_UNAVAILABLE',category:f.category,path:f.path})}}catch{}return Response.error()}));
});
