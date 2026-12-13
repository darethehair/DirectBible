const PACKAGE_TYPE='dgtbible-narrator';
const PACKAGE_VERSION=1;
const PACKAGE_LAYERS=['dgt','transliteration','greek','literal'];
const ZIP_MANIFEST_LIMIT=8*1024*1024;
const ZIP_CLIP_LIMIT=32*1024*1024;
const SHA256_PATTERN=/^[a-f0-9]{64}$/;
const packagePath=/^([A-Za-z0-9]+)\/(\d{3})\/(\d{3})\.([a-z0-9]+)$/;
const sha256=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
 value=>value.toString(16).padStart(2,'0')).join('');

async function checkZipDirectory(file){
 const tailOffset=Math.max(0,file.size-65557);
 const tail=new DataView(await file.slice(tailOffset).arrayBuffer());
 for(let i=tail.byteLength-22;i>=0;i--){
  if(tail.getUint32(i,true)!==0x06054b50||i+22+tail.getUint16(i+20,true)!==tail.byteLength)continue;
  const entries=tail.getUint16(i+10,true), size=tail.getUint32(i+12,true), offset=tail.getUint32(i+16,true);
  if(tail.getUint16(i+4,true)||tail.getUint16(i+6,true)||tail.getUint16(i+8,true)!==entries||
     entries>20000||size>16*1024*1024||offset+size>tailOffset+i)
   throw new Error('Unsupported or oversized ZIP directory. Use a single ZIP32 archive.');
  return;
 }
 throw new Error('The package is not a complete ZIP archive.');
}

async function readZipEntry(entry, limit, mime='application/octet-stream'){
 if(!entry||entry.directory||entry.encrypted||!Number.isSafeInteger(entry.uncompressedSize)||
    entry.uncompressedSize<1||entry.uncompressedSize>limit)throw new Error('Invalid or oversized ZIP entry.');
 const parts=[];
 let total=0;
 await entry.getData(new WritableStream({write(chunk){
  total+=chunk.byteLength;
  if(total>limit||total>entry.uncompressedSize)throw new Error('ZIP entry exceeds its declared size.');
  parts.push(chunk);
 }}),{checkSignature:true,useWebWorkers:false});
 if(total!==entry.uncompressedSize)throw new Error('ZIP entry size does not match.');
 return new Blob(parts,{type:mime});
}

function parseNarratorManifest(manifest,entries,books){
 const raw=manifest.narrator;
 if(manifest.type!==PACKAGE_TYPE||manifest.version!==PACKAGE_VERSION||!raw||typeof raw.id!=='string'||!PERSONAL_ID.test(raw.id)||
    typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>80||
    raw.corpus!==AUDIO_CORPUS||raw.corpusVersion!==AUDIO_CORPUS_VERSION||
    !PACKAGE_LAYERS.includes(raw.layer)||!Object.hasOwn(AUDIO_FORMATS,raw.format)||
    !Array.isArray(manifest.recordings)||!manifest.recordings.length)
  throw new Error('Unsupported audio package manifest, corpus, or narrator.');
 const narrator={id:raw.id,name:raw.name.trim(),corpus:raw.corpus,corpusVersion:raw.corpusVersion,
  layer:raw.layer,format:raw.format,origin:'imported'};
 const bookSlugs=new Set(books.map(book=>book.slug));
 const keys=new Set(), paths=new Set(), records=[];
 for(const item of manifest.recordings){
  const match=typeof item?.path==='string'&&item.path.match(packagePath);
  if(!match)throw new Error('Invalid recording path.');
  const [,book,chapter,verse,extension]=match;
  const normalized=book.toLowerCase(), slug=AUDIO_BOOKS[normalized]||normalized;
  const key=`${slug}/${+chapter}/${+verse}`;
  const entry=entries.get(item.path);
  if(!bookSlugs.has(slug)||+chapter<1||+verse<1||keys.has(key)||paths.has(item.path)||
     extension!==AUDIO_FORMATS[narrator.format].extension||!entry||entry.directory||entry.encrypted||
     !Number.isSafeInteger(item.bytes)||item.bytes<1||item.bytes>ZIP_CLIP_LIMIT||entry.uncompressedSize!==item.bytes||
     typeof item.textSha256!=='string'||!SHA256_PATTERN.test(item.textSha256)||
     typeof item.audioSha256!=='string'||!SHA256_PATTERN.test(item.audioSha256))
   throw new Error(`Invalid or duplicate recording: ${item.path}.`);
  keys.add(key);paths.add(item.path);
  records.push({key,path:item.path,bytes:item.bytes,textSha256:item.textSha256,audioSha256:item.audioSha256});
 }
 if(entries.size!==records.length+1)throw new Error('The ZIP contains files outside its manifest.');
 return {narrator,records};
}

async function validatePackageText(narrator,records){
 const chapters=new Map();
 for(const record of records){
  const [slug,chapter]=record.key.split('/');
  const key=slug+'/'+chapter;
  if(!chapters.has(key))chapters.set(key,[]);
  chapters.get(key).push(record);
 }
 const encoder=new TextEncoder();
 for(const [key,items] of chapters){
  const [slug,chapter]=key.split('/');
  const response=await fetch(`data/${slug}/${chapter.padStart(2,'0')}.json`);
  if(!response.ok)throw new Error(`Unknown or unavailable Scripture chapter: ${key}.`);
  const data=await response.json();
  const verses=new Map(data.verses.map(verse=>[verse.v,verse]));
  for(const record of items){
   const verse=verses.get(Number(record.key.split('/').at(-1)));
   const text=narrator.layer==='transliteration'?
    verse?.alignment?.translit?.map(token=>token.text+token.after).join(''):verse?.[narrator.layer];
   if(typeof text!=='string'||await sha256(encoder.encode(text))!==record.textSha256)
    throw new Error(`Scripture text or reference mismatch: ${record.path}.`);
  }
 }
}

function validOpus(buffer){
 const data=new Uint8Array(buffer);
 const header=new TextDecoder();
 let offset=0, lastFlags=0;
 while(offset<data.length){
  if(offset+27>data.length||header.decode(data.subarray(offset,offset+4))!=='OggS'||data[offset+4]!==0)return false;
  const segments=data[offset+26], start=offset+27+segments;
  if(start>data.length)return false;
  let payload=0;
  for(let pos=offset+27;pos<start;pos++)payload+=data[pos];
  lastFlags=data[offset+5];
  if(!offset&&(!(lastFlags&2)||payload<19||header.decode(data.subarray(start,start+8))!=='OpusHead'||!data[start+9]))return false;
  offset=start+payload;
 }
 return offset===data.length&&!!(lastFlags&4);
}

function createPersonalAudioManager(registry,books){
 const el=id=>document.getElementById(id);
 const list=el('personalNarrator'), status=el('personalAudioStatus'), progress=el('personalAudioProgress');
 let busy=false;
 const report=message=>{status.textContent=message};
 function options(){
  const selected=list.value;
  list.replaceChildren(...registry.list().filter(item=>item.origin==='imported').map(({id,name})=>new Option(name,id)));
  if([...list.options].some(option=>option.value===selected))list.value=selected;
  buttons();
 }
 function buttons(){
  for(const id of ['personalExport','personalRemove'])el(id).disabled=busy||!list.value;
  el('personalImport').disabled=busy;
 }
 function handle(operation){
  return async event=>{
   if(busy)return;
   busy=true;buttons();
   try{await operation(event)}
   catch(error){report(error.name==='QuotaExceededError'?'Storage is full. Successfully saved entries are retained.':error.message)}
   finally{busy=false;progress.hidden=true;options()}
  };
 }
 async function exclusive(action){
  if(!navigator.locks)return action();
  return navigator.locks.request('dgtbible-personal-audio',action);
 }
 el('personalImport').onchange=handle(async event=>{
  const file=event.target.files[0];
  event.target.value='';
  if(!file)return;
  report('Reading package manifest…');
  if(file.size>=4*1024**3)throw new Error('This ZIP exceeds the 4 GiB package limit.');
  await checkZipDirectory(file);
  const reader=new zip.ZipReader(new zip.BlobReader(file),{useWebWorkers:false});
  try{
   const entries=new Map();
   for await(const entry of reader.getEntriesGenerator()){
    if(entry.directory)continue;
    if(entries.has(entry.filename)||entries.size>=20000)throw new Error('Duplicate entry or too many ZIP entries.');
    entries.set(entry.filename,entry);
   }
   const manifest=JSON.parse(await (await readZipEntry(entries.get('manifest.json'),ZIP_MANIFEST_LIMIT)).text());
   const {narrator,records}=parseNarratorManifest(manifest,entries,books);
   report('Checking Scripture references and text checksums…');
   await validatePackageText(narrator,records);
   await exclusive(async()=>{
    await registry.restore();
    const existing=registry.get(narrator.id);
    if(existing&&['corpus','corpusVersion','layer','format'].some(key=>existing[key]!==narrator[key]))
     throw new Error('This narrator ID already uses a different corpus, text version, layer, or format.');
    let skipped=0, conflicts=0, stored=0;
    const replace=el('personalReplace').checked;
    const needed=[];
    let required=0, net=0;
    for(const record of records){
     const old=await registry.recording(narrator.id,record.key);
     if(old?.audioSha256===record.audioSha256&&old.blob){skipped++;continue}
     if(old?.blob&&!replace){conflicts++;continue}
     needed.push(record);
     net+=record.bytes-(old?.blob?.size||0);
     required=Math.max(required,net);
    }
    if(!needed.length){report(`Nothing to import. ${skipped} identical, ${conflicts} kept.`);return}
    const estimate=await navigator.storage?.estimate?.().catch(()=>null);
    if(estimate?.quota&&required>estimate.quota-(estimate.usage||0))throw new Error('Not enough browser storage for this package.');
    const total=needed.reduce((sum,record)=>sum+record.bytes,0);
    if(!confirm(`Import ${needed.length} recordings for ${existing?.name||narrator.name} (${audioSize(total)}, up to ${audioSize(required)} additional storage)?${replace?' Different existing recordings will be replaced.':''}`)){
     report('Import cancelled.');return;
    }
    void navigator.storage?.persist?.().catch(()=>{});
    progress.max=needed.length;progress.value=0;progress.hidden=false;
    try{
     for(const record of needed){
      const blob=await readZipEntry(entries.get(record.path),ZIP_CLIP_LIMIT,AUDIO_FORMATS[narrator.format].mime);
      const buffer=await blob.arrayBuffer();
      if((narrator.format==='opus'&&!validOpus(buffer))||
         await sha256(buffer)!==record.audioSha256)
       throw new Error(`Invalid audio or recording checksum: ${record.path}.`);
      await registry.save(existing||narrator,{...record,blob});
      progress.value=++stored;
      report(`Imported ${stored} of ${needed.length} recordings…`);
     }
    }catch(error){throw new Error(`${stored} saved before import stopped. ${error.message}`)}
    finally{if(stored)registry.changed()}
    report(`Imported ${stored}; ${skipped} identical and ${conflicts} existing recordings kept.`);
   });
  }finally{await reader.close()}
 });
 el('personalExport').onclick=handle(async()=>{
  const narrator=registry.get(list.value);
  let stream;
  if(window.showSaveFilePicker){
   try{
    const handle=await showSaveFilePicker({suggestedName:narrator.id+'.zip',types:[{
     description:'Narrator ZIP',accept:{'application/zip':['.zip']},
    }]});
    stream=await handle.createWritable();
   }catch(error){if(error.name==='AbortError')return;}
  }
  let output;
  try{
   output=await exclusive(async()=>{
    const keys=await registry.keys(narrator.id);
    const writer=new zip.ZipWriter(stream||new zip.BlobWriter('application/zip'),{useWebWorkers:false,zip64:false});
    const recordings=[];
    progress.max=keys.length;progress.value=0;progress.hidden=false;
    for(const key of keys){
     const {blob,path,bytes,textSha256,audioSha256}=await registry.recording(narrator.id,key);
     await writer.add(path,new zip.BlobReader(blob),{level:0});
     recordings.push({path,bytes,textSha256,audioSha256});
     progress.value=recordings.length;
     report(`Exported ${recordings.length} of ${keys.length} recordings…`);
    }
    await writer.add('manifest.json',new zip.TextReader(JSON.stringify({
     type:PACKAGE_TYPE,version:PACKAGE_VERSION,narrator,recordings,
    })),{level:0});
    return writer.close();
   });
  }catch(error){if(stream)await stream.abort().catch(()=>{});throw error}
  if(!stream){
   const url=URL.createObjectURL(output);
   const a=document.createElement('a');
   a.href=url;a.download=narrator.id+'.zip';a.click();
   setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  report(`Export ready for ${narrator.name}.`);
 });
 el('personalRemove').onclick=handle(async()=>{
  const narrator=registry.get(list.value);
  if(!confirm(`Remove ${narrator.name} and all of its local recordings from this browser?`))return;
  await exclusive(()=>registry.remove(narrator.id));
  report(`Removed ${narrator.name} from this device.`);
 });
 list.onchange=buttons;
 document.addEventListener('narrators-changed',options);
 options();
}
