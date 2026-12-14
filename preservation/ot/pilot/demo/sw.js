// Cache exactly one deployed reader and Scripture version. External images
// and the live version check bypass the service worker.
const VERSION='__DGT_DEPLOYMENT__';
const PREFIX='dgt-ot-core-';
const CACHE=PREFIX+VERSION;
const BASE=self.registration.scope;
const DATA_FILES=/* DGT_CORPUS_FILES */[];
const CORE=['index.html','reader.mjs','highlight.mjs','version-check.js','offline.js','manifest.webmanifest','icon.svg','corpus.mjs','lexicon.mjs','ot-lexicon-h.json','ot-lexicon-g.json',...DATA_FILES,'manuscript-engine/engine.mjs','manuscript-engine/viewer.mjs','manuscript-engine/leningrad.mjs','manuscript-engine/alexandrinus.mjs','manuscript-engine/alexandrinus-index.mjs','manuscript-engine/alexandrinus-dgt-index.mjs','manuscript-engine/alexandrinus-gap-index.mjs','manuscript-engine/alexandrinus-pages.mjs'].map(p=>new URL(p,BASE).href);
const SHELL=CORE[0];
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{const cache=await caches.open(CACHE);try{await cache.addAll(CORE.map(url=>new Request(url,{cache:'reload'})))}catch(e){await caches.delete(CACHE);throw e}})());
});
self.addEventListener('message',event=>{if(event.data==='DGT_OT_ACTIVATE')event.waitUntil(self.skipWaiting());});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
 await self.clients.claim();
})());});
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(BASE))return;
 const canonical=new URL(url.pathname,url.origin).href;
 if(canonical===new URL('version.json',BASE).href)return;
 if(req.mode==='navigate'&&(canonical===BASE||canonical===SHELL)){
  event.respondWith((async()=>{const cache=await caches.open(CACHE);return (await cache.match(SHELL))||fetch(req);})());return;
 }
 if(CORE.includes(canonical)){
  event.respondWith((async()=>{const cache=await caches.open(CACHE);return (await cache.match(canonical))||fetch(req);})());return;
 }
 if(canonical.startsWith(new URL('manuscript-engine/data/',BASE).href)&&url.pathname.endsWith('.json')){
  event.respondWith((async()=>{const cache=await caches.open(CACHE);const cached=await cache.match(canonical);if(cached)return cached;const response=await fetch(req);if(response.ok)try{await cache.put(canonical,response.clone())}catch{}return response;})());
 }
});
