const C='dgt-pronunciation-shell-v13',base=self.registration.scope;
const core=['index.html','english.html','english.mjs','lab.mjs','phonemes.mjs','engine.js','audio-cache.mjs','verses.mjs','chapter-samples.mjs','chapter-player.mjs','pocket-core.mjs','POCKET-CORE-LICENSE.txt','README.md'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(core.map(p=>new URL(p,base)))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('dgt-pronunciation-shell-')&&k!==C)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||!u.href.startsWith(base))return;
 const canonical=new URL(u.pathname,u.origin).href;
 e.respondWith((async()=>{const c=await caches.open(C),key=e.request.mode==='navigate'&&(canonical===base||canonical===base+'index.html')?base+'index.html':canonical;const hit=await c.match(key);if(hit)return hit;const r=await fetch(e.request);if(r.ok)await c.put(key,r.clone());return r})());
});
