import {createEngine,result,combineSinaiticusPassage} from './engine.mjs';
import {sinaiticus} from './providers.mjs';
import {detectInk,fallbackGeometry,calibratedQ802v} from './ink.mjs';
import {matchGeometry,SOURCE_BLOB} from './precomputed.mjs';
import {ntBookIds} from './sinaiticus-lines.mjs';
const known={
 'Q80-2v':calibratedQ802v,
 'Q80-1r':{xs:[75,252,417,586],width:143,top:198,bottom:774},
 'Q80-1v':{xs:[279,453,624,789],width:147,top:190,bottom:784},
 'Q81-3v':{xs:[251,423,597,766],width:143,top:193,bottom:790},
 'Q81-4r':{xs:[75,250,426,601],width:148,top:190,bottom:786}
};
const BOOKS=new Map(),PHOTOS=new Map();
let geometryPromise=null;
function loadGeometry(){
 if(!geometryPromise)geometryPromise=fetch(new URL('./geometry-index.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('No precomputed geometry');return r.json()}).then(g=>{if(g.schema!==1||g.source_blob!==SOURCE_BLOB)throw Error('Unexpected geometry index');return g}).catch(()=>{geometryPromise=null;return null});
 return geometryPromise;
}
function remember(cache,key,value,limit){cache.set(key,value);if(cache.size>limit)cache.delete(cache.keys().next().value);return value}
async function loadBook(slug){
 if(!Object.hasOwn(ntBookIds,slug))throw Error('Unknown New Testament book.');
 if(BOOKS.has(slug))return BOOKS.get(slug);
 const p=(async()=>{const r=await fetch(new URL('./data/'+slug+'.json',import.meta.url));if(!r.ok)throw Error('Manuscript index not available (HTTP '+r.status+').');const data=await r.json();if(data.schema!==1||data.book!==slug||!data.verses||!data.pages)throw Error('Unexpected manuscript index.');return data})();
 remember(BOOKS,slug,p,8);try{return await p}catch(e){BOOKS.delete(slug);throw e}
}
const allowed=url=>typeof url==='string'&&/^https:\/\/theosislibrary\.com\/assets\/scans\/sinaiticus-folios\/[A-Za-z0-9_-]+\.(jpg|jpeg|png)$/i.test(url);
function probe(url,cors){return new Promise(resolve=>{const im=new Image();let done=false;const finish=x=>{if(done)return;done=true;clearTimeout(timer);im.onload=im.onerror=null;resolve(x)};const timer=setTimeout(()=>finish(null),6500);if(cors)im.crossOrigin='anonymous';im.onload=()=>finish(im.naturalWidth>100&&im.naturalHeight>100?im:null);im.onerror=()=>finish(null);im.src=url})}
async function photograph(pid,info){
 if(PHOTOS.has(pid))return PHOTOS.get(pid);
 const pending=(async()=>{
  const index=await loadGeometry();
  const preferred=index?.pages?.[pid]?.url;
  const published=[...(info?.urls||[]),...(info?.candidates||[])];
  const urls=[...new Set([...(allowed(preferred)&&preferred.includes('-'+pid.replace('-','_')+'_')?[preferred]:[]),...published])].filter(allowed);
  for(const url of urls){
   // A normal image can display even when the image host disallows canvas access.
   let im=await probe(url,url!==preferred),canvasReadable=!!im&&url!==preferred;
   if(!im&&url!==preferred)im=await probe(url,false);
   if(!im)continue;
   let geometry=known[pid]||fallbackGeometry(pid),method=known[pid]?'folio calibration (approximate)':'conservative estimated layout (approximate)';
   const precomputed=matchGeometry(index,pid,url,im.naturalWidth,im.naturalHeight,geometry);
   if(precomputed){geometry=precomputed;method='precomputed geometry (approximate)';}
   else if(canvasReadable)try{const detected=detectInk(im,pid);geometry=detected;method=detected.columns.every(c=>c.rows?.length===49)?'automatic ink rows (approximate)':'automatic ink columns / estimated rows'}catch{}
   return {url,width:im.naturalWidth,height:im.naturalHeight,geometry,method,verified:info?.urls?.includes(url)||!!precomputed}
  }
  return null
 })();
 remember(PHOTOS,pid,pending,32);const p=await pending;if(!p)PHOTOS.delete(pid);return p
}
export async function lookupSinaiticus(ref){
 const data=await loadBook(ref.slug),entry=data.verses[ref.chapter+':'+ref.verse];
 if(!entry?.groups?.length)return {status:'unavailable',pages:[],message:entry?'No physical manuscript text was located for this verse.':'No corresponding verse identifier in the Sinaiticus transcription.',metadata:{source:data.source}};
 const ids=[...new Set(entry.groups.map(g=>g.page))];
 const pairs=await Promise.all(ids.map(async id=>[id,await photograph(id,data.pages[id])]));
 const photos=Object.fromEntries(pairs.filter(x=>x[1]));
 const pages=sinaiticus(entry.groups,photos);
 for(const page of pages){page.metadata.source='Codex Sinaiticus Project / Theosis Library';page.metadata.rights='CC BY-NC-SA 3.0';page.metadata.photoMatch=photos[page.id].verified?'Published folio URL':'Matched folio filename';page.metadata.correctionOnly=entry.correctionOnly}
 const missing=ids.filter(id=>!photos[id]);
 const metadata={source:data.source,missing,correctionOnly:entry.correctionOnly,groups:entry.groups};
 if(!pages.length)return {status:'unavailable',pages:[],message:'Manuscript location found ('+ids.join(', ')+'), but no photograph is available.',metadata};
 return result(pages,metadata)
}
// Bound simultaneous photograph probes. Reuse the existing book and photo
// caches rather than fetching and rendering separate full-page images per verse.
export async function lookupSinaiticusPassage(refs){
 const items=[];
 for(let i=0;i<refs.length;i+=4){
  const batch=await Promise.all(refs.slice(i,i+4).map(async ref=>{
   try{return {ref,result:await lookupSinaiticus(ref)}}catch{return {ref,result:result([])}}
  }));
  items.push(...batch);
 }
 return combineSinaiticusPassage(items);
}
export function createSinaiticusEngine(){return createEngine({sinaiticus:{lookup:ref=>Array.isArray(ref.refs)?lookupSinaiticusPassage(ref.refs):lookupSinaiticus(ref)}})}
