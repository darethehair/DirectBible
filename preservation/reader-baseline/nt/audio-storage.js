const AUDIO_DOWNLOAD_CACHE='dgtbible-audio-downloads-v1';
const AUDIO_CATALOG_CACHE='dgtbible-audio-catalog-v1';

function offlineAudioStore(base) {
 const url=file=>base+file.split('/').map(encodeURIComponent).join('/');
 const open=()=>caches.open(AUDIO_DOWNLOAD_CACHE);
 const fileFor=request=>decodeURIComponent(request.url.slice(base.length));
 async function catalog(data) {
  const cache=await caches.open(AUDIO_CATALOG_CACHE);
  const key=url('availability.json');
  if(data)return cache.put(key,new Response(JSON.stringify(data)));
  return (await cache.match(key))?.json();
 }
 async function entries() {
  const cache=await open();
  const results=new Map();
  const keys=(await cache.keys()).filter(request=>request.url.startsWith(base));
  for(let i=0;i<keys.length;i+=64){
   await Promise.all(keys.slice(i,i+64).map(async request=>{
    const response=await cache.match(request);
    if(response)results.set(fileFor(request),{
     bytes:Number(response.headers.get('Content-Length'))||0,
     revision:response.headers.get('X-DGT-Revision')||'',
    });
   }));
  }
  return results;
 }
 async function recording(file) {return (await (await open()).match(url(file)))?.blob()}
 async function save(file,blob,revision) {
  await (await open()).put(url(file),new Response(blob,{headers:{
   'Content-Type':'audio/ogg','Content-Length':String(blob.size),'X-DGT-Revision':revision||'',
  }}));
 }
 async function remove(files) {
  const cache=await open();
  for(const file of files)await cache.delete(url(file));
 }
 return {url,catalog,entries,recording,save,remove};
}
