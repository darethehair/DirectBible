let pocketEngine;
let session,vocab,voice,encode,encodePiper,parseMmsTokens,encodeMms,config,kind,rate=24000;
const report=text=>postMessage({type:'status',text});
const dbGreekPins={"https://huggingface.co/justdataplz/pocket-tts-web/resolve/6b4b63629eade4a8fe97304421305ebe1d3e0deb/greek/bundle.json":{"sha256":"482545d2ad59487bfee8dbba3850126fa37f8fdf840a805782fba2a9fdfe1415","bytes":1237},"https://huggingface.co/justdataplz/pocket-tts-web/resolve/6b4b63629eade4a8fe97304421305ebe1d3e0deb/greek/tokenizer.json":{"sha256":"bd5115d5d994a5b052e66fb15f9a5172a85ba6418845c6e6c5dc0e318506aa69","bytes":104215},"https://huggingface.co/justdataplz/pocket-tts-web/resolve/6b4b63629eade4a8fe97304421305ebe1d3e0deb/greek/mimi_init.bin":{"sha256":"d8e6e57a0a6b306bcc53bc15ba26a27fdaa0f5e715c7d29a3077f0337d187b8f","bytes":2157988},"https://huggingface.co/justdataplz/pocket-tts-web/resolve/6b4b63629eade4a8fe97304421305ebe1d3e0deb/greek/text_conditioner.onnx":{"sha256":"2e05ebb7ea2d643453e18be3910a8c849ef4444dd58da1bc5b43167b1e99e45b","bytes":4097581},"https://huggingface.co/justdataplz/pocket-tts-web/resolve/6b4b63629eade4a8fe97304421305ebe1d3e0deb/greek/flow_lm_main.onnx":{"sha256":"1473e8d80cfd9a74ebac3269527da4ae848cfb6b8ad7d835c42231a281c0136e","bytes":76528630},"https://huggingface.co/justdataplz/pocket-tts-web/resolve/6b4b63629eade4a8fe97304421305ebe1d3e0deb/greek/flow_lm_flow.onnx":{"sha256":"c6c88f03f173c0f18a372152dbbb0515e43c99a218eae501c1031745fb3cba27","bytes":10059573},"https://huggingface.co/justdataplz/pocket-tts-web/resolve/6b4b63629eade4a8fe97304421305ebe1d3e0deb/greek/mimi_decoder.onnx":{"sha256":"604b03370d9c80ad4c0799a6d5945be744ae587028e0f6c6418764330bc7e812","bytes":22727703},"https://huggingface.co/justdataplz/pocket-tts-web/resolve/6b4b63629eade4a8fe97304421305ebe1d3e0deb/greek/voices/eleni.bin":{"sha256":"a3294915c04ca96cff1d7eb16745c0c6bfcbb7feedc7f15dc7858160eb25c419","bytes":4595732},"https://huggingface.co/justdataplz/pocket-tts-web/resolve/6b4b63629eade4a8fe97304421305ebe1d3e0deb/greek/voices/kostas.bin":{"sha256":"fb1037def6a24835da4218863af11d7554f578946cc8bb81d9de77091e612bec","bytes":4005908}};
async function asset(cache,url){
 const pin=dbGreekPins[url],verify=async b=>!pin||(b.byteLength===pin.bytes&&Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('')===pin.sha256);
 const hit=await cache.match(url);if(hit){const b=await hit.arrayBuffer();if(await verify(b))return b;await cache.delete(url)}
 report('Downloading '+url.split('/').at(-1)+' …');
 const response=await fetch(url);if(!response.ok)throw Error('Download failed: '+response.status);
 const b=await response.arrayBuffer();if(!await verify(b))throw Error('Greek speech model checksum mismatch: '+url);
 await cache.put(url,new Response(b,{headers:{'Content-Length':String(b.byteLength)}}));return b;
}
onmessage=async e=>{
 try{const m=e.data;
  if(m.type==='load'){
   ({encodePhonemes:encode,encodePiper,parseMmsTokens,encodeMms}=await import('./phonemes.mjs'));kind=m.kind||'kokoro';
   importScripts('./runtime/ort.wasm.min.js');
   ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=new URL('./runtime/',self.location.href).href;
   const cache=await caches.open(m.cacheName);
   let model;
   if(kind==='pocket'){
    const {openPocket}=await import('./pocket-core.mjs');
    const get=async name=>new Uint8Array(await asset(cache,m.base+name));
    pocketEngine=await openPocket(ort,get);
    const language=m.language||'greek';
    if(!['greek','english'].includes(language)||pocketEngine.meta.language!==language||pocketEngine.sr!==24000)throw Error('Unexpected PocketTTS '+language+' bundle');
    if(language==='english'){postMessage({type:'ready',text:'English PocketTTS ready · WASM CPU'});return;}
    report('Loading Eleni and Kostas voice states…');
    await pocketEngine.voice('eleni');await pocketEngine.voice('kostas');
    postMessage({type:'ready',text:'Greek PocketTTS ready · both speakers loaded · WASM CPU'});
    return;
   }
   if(kind==='kokoro'){
    const t=await asset(cache,m.base+'tokenizer.json');vocab=JSON.parse(new TextDecoder().decode(t)).model.vocab;
    voice=new Float32Array(await asset(cache,m.base+'voices/af_heart.bin'));
    model=await asset(cache,m.base+m.modelPath);rate=24000;
   }else if(kind==='mms'){
    const t=await asset(cache,m.base+'tokens.txt');vocab=parseMmsTokens(new TextDecoder().decode(t));
    // Verify the converted vocabulary corresponds to the original MMS grc checkpoint.
    for(const [c,id] of Object.entries({'ἤ':0,'λ':39,'ό':83,'γ':20,'ο':77,'ς':23,'θ':9,'ε':96}))if(vocab[c]!==id)throw Error('Unexpected Ancient Greek vocabulary: '+c);
    model=await asset(cache,m.base+'model.onnx');rate=16000;
   }else{
    config=JSON.parse(new TextDecoder().decode(await asset(cache,m.modelUrl+'.json')));
    if(!config.phoneme_id_map||!config.audio?.sample_rate||config.num_speakers!==1)throw Error('Unexpected Piper voice configuration.');
    rate=config.audio.sample_rate;model=await asset(cache,m.modelUrl);
   }
   report('Loading model into WebAssembly…');
   session=await ort.InferenceSession.create(model,{executionProviders:['wasm']});
   const required=kind==='kokoro'?['input_ids','style','speed']:kind==='mms'?['x','x_length','noise_scale','length_scale','noise_scale_w']:['input','input_lengths','scales'];
   if(required.some(name=>!session.inputNames.includes(name)))throw Error('Unexpected model inputs: '+session.inputNames.join(', '));
   postMessage({type:'ready',text:'Neural model ready · cached locally · WASM CPU'});
  }else if(m.type==='speak'){
   if(kind==='pocket'){
    if(!pocketEngine)throw Error('Load PocketTTS first.');
    const voices=pocketEngine.meta.language==='english'?['alba','jane','george','michael']:['eleni','kostas'];
    if(!voices.includes(m.voice))throw Error('Unknown PocketTTS speaker');
    const start=performance.now();
    const {samples,sr}=await pocketEngine.synth(m.phonemes,m.voice);
    if(!samples.length||!samples.every(Number.isFinite)||!samples.some(x=>Math.abs(x)>1e-5))throw Error('Invalid or silent PocketTTS audio.');
    if(samples.length/sr>Math.max(3,Array.from(m.phonemes).length*.35))throw Error('Unusually long recording; possible repetition. Try again with audio cache disabled.');
    postMessage({type:'audio',samples:samples.buffer,rate:sr,ms:performance.now()-start},[samples.buffer]);
    return;
   }
   if(!session)throw Error('Load voice first.');
   const start=performance.now();
   let feeds;
   if(kind==='kokoro'){
    const ids=encode(m.phonemes,vocab),n=ids.length-2;
    if((n+1)*256>voice.length)throw Error('Voice style length out of range.');
    feeds={input_ids:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]),style:new ort.Tensor('float32',voice.slice(n*256,(n+1)*256),[1,256]),speed:new ort.Tensor('float32',Float32Array.of(m.speed),[1])};
   }else if(kind==='mms'){
    const ids=encodeMms(m.phonemes,vocab);
    const scalar=x=>new ort.Tensor('float32',Float32Array.of(x),[1]);
    feeds={x:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]),x_length:new ort.Tensor('int64',BigInt64Array.of(BigInt(ids.length)),[1]),noise_scale:scalar(.667),length_scale:scalar(1/m.speed),noise_scale_w:scalar(.8)};
   }else{
    const ids=encodePiper(m.phonemes,config.phoneme_id_map,m.initialPad!==false,m.verse&&m.phonemes.length<=500?400:100),inf=config.inference||{};
    feeds={input:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]),input_lengths:new ort.Tensor('int64',BigInt64Array.of(BigInt(ids.length)),[1]),scales:new ort.Tensor('float32',Float32Array.of(m.stable?0.2:(inf.noise_scale??.667),(inf.length_scale??1)/m.speed,m.stable?0.15:(inf.noise_w??.8)),[3])};
    if(session.inputNames.includes('sid'))feeds.sid=new ort.Tensor('int64',BigInt64Array.of(0n),[1]);
   }
   const result=await session.run(feeds);
   const samples=new Float32Array(result[session.outputNames[0]].data);
   if(!samples.length||!samples.every(Number.isFinite))throw Error('Invalid synthesized audio.');
   if(m.guard&&samples.length/rate>Math.max(3,Array.from(m.phonemes).length*.35)/m.speed)throw Error('Voice produced unusually long audio ('+(samples.length/rate).toFixed(2)+' s). Rejected rather than playing a likely runaway. Try a different engine or word.');
   postMessage({type:'audio',samples:samples.buffer,rate,ms:performance.now()-start},[samples.buffer]);
  }
 }catch(err){postMessage({type:'error',text:err.message||String(err)})}
};
