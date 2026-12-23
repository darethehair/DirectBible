// Local prototype: authenticated optional live model assets, shared by NT/OT.
// Actual cold synthesis is a separate readiness gate; no personal voice data.
const pins={
  "sourcePins": {
    "pocket": "110f5251188e9407b4f724acdd8b0dfd0b20692a",
    "greek": "6b4b63629eade4a8fe97304421305ebe1d3e0deb"
  },
  "groups": {
    "english": [
      {
        "path": "en/manifest.json",
        "sha256": "c274819e9bd562d5669d23828635f5573ceb3191c7e6f8d98f40af3a909b2931",
        "bytes": 584
      },
      {
        "path": "en/assets.json",
        "sha256": "82db670c52c35d0dd9440339af0a02269b8e19f9531c97673b0f2244d37a9b23",
        "bytes": 1654421
      },
      {
        "path": "en/model.onnx",
        "sha256": "010c6701d007277e6b37440b909de098200802fddbe70f74e890763b5dd43745",
        "bytes": 176992315
      }
    ],
    "hebrew": [
      {
        "path": "he/manifest.json",
        "sha256": "c274819e9bd562d5669d23828635f5573ceb3191c7e6f8d98f40af3a909b2931",
        "bytes": 584
      },
      {
        "path": "he/assets.json",
        "sha256": "82db670c52c35d0dd9440339af0a02269b8e19f9531c97673b0f2244d37a9b23",
        "bytes": 1654421
      },
      {
        "path": "he/model.onnx",
        "sha256": "010c6701d007277e6b37440b909de098200802fddbe70f74e890763b5dd43745",
        "bytes": 176992315
      },
      {
        "path": "he/renikud.onnx",
        "sha256": "8b881a3a8f00283d86c6d1feea44d37e09c1ea6609a4de7d820d937e7f3dbbca",
        "bytes": 20620594
      }
    ],
    "encoder": [
      {
        "path": "en/encoder.onnx",
        "sha256": "89451a17187f589bb00d6b127e4bb82d99849d31472abd62c5546acd78df0246",
        "bytes": 39183564
      }
    ],
    "greek": [
      {
        "path": "greek/bundle.json",
        "sha256": "482545d2ad59487bfee8dbba3850126fa37f8fdf840a805782fba2a9fdfe1415",
        "bytes": 1237
      },
      {
        "path": "greek/tokenizer.json",
        "sha256": "bd5115d5d994a5b052e66fb15f9a5172a85ba6418845c6e6c5dc0e318506aa69",
        "bytes": 104215
      },
      {
        "path": "greek/mimi_init.bin",
        "sha256": "d8e6e57a0a6b306bcc53bc15ba26a27fdaa0f5e715c7d29a3077f0337d187b8f",
        "bytes": 2157988
      },
      {
        "path": "greek/text_conditioner.onnx",
        "sha256": "2e05ebb7ea2d643453e18be3910a8c849ef4444dd58da1bc5b43167b1e99e45b",
        "bytes": 4097581
      },
      {
        "path": "greek/flow_lm_main.onnx",
        "sha256": "1473e8d80cfd9a74ebac3269527da4ae848cfb6b8ad7d835c42231a281c0136e",
        "bytes": 76528630
      },
      {
        "path": "greek/flow_lm_flow.onnx",
        "sha256": "c6c88f03f173c0f18a372152dbbb0515e43c99a218eae501c1031745fb3cba27",
        "bytes": 10059573
      },
      {
        "path": "greek/mimi_decoder.onnx",
        "sha256": "604b03370d9c80ad4c0799a6d5945be744ae587028e0f6c6418764330bc7e812",
        "bytes": 22727703
      },
      {
        "path": "greek/voices/eleni.bin",
        "sha256": "a3294915c04ca96cff1d7eb16745c0c6bfcbb7feedc7f15dc7858160eb25c419",
        "bytes": 4595732
      },
      {
        "path": "greek/voices/kostas.bin",
        "sha256": "fb1037def6a24835da4218863af11d7554f578946cc8bb81d9de77091e612bec",
        "bytes": 4005908
      }
    ]
  }
};
const POCKET='https://huggingface.co/thewh1teagle/pocket-tts-onnx/resolve/'+pins.sourcePins.pocket+'/';
const GREEK='https://huggingface.co/justdataplz/pocket-tts-web/resolve/'+pins.sourcePins.greek+'/';
const CACHE={pocket:'pocket-tts-models-v2',greek:'dgt-pronunciation-pocket-greek-v1'};
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
function row(file){
 const greek=file.path.startsWith('greek/'),base=greek?GREEK:POCKET;
 const url=base+file.path,name=file.path.split('/').at(-1);
 const alias=!greek&&['model.onnx','encoder.onnx'].includes(name)?'https://cache.pocket-tts-onnx.invalid/'+name+'?v='+file.sha256.slice(0,16):url;
 return {...file,url,key:alias,cacheName:greek?CACHE.greek:CACHE.pocket};
}
function group(kinds){
 const files=new Map();for(const kind of kinds){
  if(!Array.isArray(pins.groups[kind]))throw Error('Unknown live model category: '+kind);
  for(const item of pins.groups[kind]){const r=row(item);const old=files.get(r.key);if(old&&old.sha256!==r.sha256)throw Error('Shared model hash mismatch');files.set(r.key,r)}
 }
 return [...files.values()];
}
async function verified(cache,r,signal){
 signal?.throwIfAborted();const hit=await cache.match(r.key);if(!hit?.ok)return false;
 const bytes=await hit.arrayBuffer();signal?.throwIfAborted();return bytes.byteLength===r.bytes&&await hash(bytes)===r.sha256;
}
export function createModelOfflineManager(){
 async function inspect(kinds,{signal,progress=()=>{}}={}){
  if(!globalThis.caches||!crypto.subtle)throw Error('Verified model caching requires supported HTTPS/browser storage.');
  const records=group(kinds),missing=[],status={ready:false,verified:0,bytes:0,total:records.length,totalBytes:records.reduce((n,r)=>n+r.bytes,0)};
  for(const r of records){
   const cache=await caches.open(r.cacheName);
   if(await verified(cache,r,signal)){status.verified++;status.bytes+=r.bytes}else missing.push(r);
   progress({...status,checking:r.path});
  }
  return {...status,ready:status.verified===status.total&&status.total>0,missing};
 }
 async function download(kinds,{signal,confirm=()=>true,progress=()=>{}}={}){
  const before=await inspect(kinds,{signal,progress});if(before.ready)return before;
  const remaining=before.totalBytes-before.bytes,estimate=await navigator.storage?.estimate?.().catch(()=>null);
  if(estimate?.quota!=null&&estimate.quota-estimate.usage<remaining)throw Error('Reported browser storage is insufficient. Existing model and personal voice data are unchanged.');
  if(!await confirm({remaining,total:before.totalBytes,files:before.missing.length}))throw new DOMException('Download declined','AbortError');
  await navigator.storage?.persist?.().catch(()=>false);
  let completedBytes=before.bytes,done=before.verified;
  for(const r of before.missing){
   signal?.throwIfAborted();const cache=await caches.open(r.cacheName);
   if(await verified(cache,r,signal)){done++;completedBytes+=r.bytes;continue}
   // At most one large model buffer at a time. Do not write incomplete or
   // checksum-mismatched files; keep all already verified assets intact.
   const response=await fetch(r.url,{signal,credentials:'omit'});if(!response.ok||!response.body)throw Error('Model download failed: '+r.path+' ('+response.status+')');
   const reader=response.body.getReader(),data=new Uint8Array(r.bytes);let at=0;
   try{for(;;){signal?.throwIfAborted();const {done:end,value}=await reader.read();if(end)break;if(at+value.byteLength>data.byteLength)throw Error('Model size mismatch: '+r.path);data.set(value,at);at+=value.byteLength;progress({done,total:before.total,bytes:completedBytes+at,totalBytes:before.totalBytes,downloading:r.path})}}
   finally{await reader.cancel().catch(()=>{})}
   signal?.throwIfAborted();if(at!==r.bytes||await hash(data)!==r.sha256)throw Error('Model checksum mismatch: '+r.path);
   await cache.put(r.key,new Response(data,{headers:{'Content-Length':String(r.bytes),'Content-Type':r.path.endsWith('.json')?'application/json':'application/octet-stream'}}));
   done++;completedBytes+=r.bytes;progress({done,total:before.total,bytes:completedBytes,totalBytes:before.totalBytes});
  }
  const result=await inspect(kinds,{signal});if(!result.ready)throw Error('Browser evicted model files before verification; retry setup.');
  return result;
 }
 return {inspect,download,files:group};
}
