// Prototype: optional verified full-book saving using the existing stream
// cache and its exact pinned catalog. No ZIP import or alternate voice.
import {createRecordedStreams} from './stream-service.mjs';
const CACHE='directbible-verified-recorded-streams-v1';
const CATALOG_SHA='c825f07ab91f40ca72caff82428db9490ed939fc9bafa6d67d4b6441a9ba9594';
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
export function createOfflineRecordingManager({audioBase=new URL('/DirectBible-Audio/',location.origin),scriptureBase=new URL('./',location.href),parallel=4}={}){
 const stream=createRecordedStreams(audioBase);
 const json=async(path,signal,gzip=false)=>{
  signal?.throwIfAborted();const r=await fetch(new URL(path,scriptureBase),{signal});
  if(!r.ok||!r.body)throw Error('Verified Scripture data unavailable: '+path);
  return gzip?new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json():r.json();
 };
 // Load complete actual Direct English source, independently of audio manifest
 // clipping. Compare every native ID and exact text digest; never substitute MT.
 async function textMap(witness,book,manifest,signal){
  const map=new Map(),add=(id,text)=>{if(map.has(id)||typeof text!=='string'||!text.trim())throw Error('Invalid or duplicate Scripture text: '+id);map.set(id,text)};
  if(witness==='mt'){
   const idx=await json('ot/corpus/index.json',signal);
   const prefix='mt/wlc/'+manifest.row.book+'/';
   const expected=idx.navigation.filter(r=>r.id.startsWith(prefix)).map(r=>r.id);
   for(const part of idx.parts.verses.filter(x=>x.book===manifest.row.book)){
    if(!/^verses-[a-f0-9]{64}\.json\.gz$/.test(part.file))throw Error('Invalid Scripture shard.');
    const rows=await json('ot/corpus/'+part.file,signal,true);
    for(const r of rows)if(r.id.startsWith(prefix))add(r.id,r.layers.direct.text);
   }
   if(expected.length!==map.size||expected.some(id=>!map.has(id)))throw Error('Incomplete MT Scripture source.');
  }else if(witness==='nt'){
   const slug=manifest.row.slug;
   if(!/^[a-z0-9]+$/.test(slug??''))throw Error('Invalid NT book source.');
   const idx=await json('nt/scripture-index.json',signal), chapters=idx[slug];
   if(!Array.isArray(chapters))throw Error('Unknown NT book.');
   for(let c=1;c<=chapters.length;c++){
    const data=await json('nt/data/'+slug+'/'+String(c).padStart(2,'0')+'.json.gz',signal,true);
    const expected=Array.isArray(chapters[c-1])?chapters[c-1]:Array.from({length:chapters[c-1]},(_,i)=>i+1);
    if(data.verses.length!==expected.length||expected.some((v,i)=>Number(data.verses[i].v)!==v))throw Error('Incomplete NT chapter.');
    for(const row of data.verses)add('nt/dgt/'+manifest.row.book+'/'+c+'/'+Number(row.v),row.dgt);
   }
  }else throw Error('No verified recorded English for '+witness);
  const ids=[...map.keys()];
  if(ids.length!==manifest.clips.size||ids.some(id=>!manifest.clips.has(id)))throw Error('Recorded text and complete current book have different verse inventories.');
  for(const [id,text] of map){signal?.throwIfAborted();if(await hash(new TextEncoder().encode(text))!==manifest.clips.get(id).textSha256)throw Error('Recording text changed at '+id+'. No other narrator was substituted.')}
  return map;
 }
 async function prepare(witness,book,signal){
  if(!['mt','nt'].includes(witness))throw Error('Recorded English available for MT and NT only.');
  const m=await stream.manifest(witness,book);signal?.throwIfAborted();
  const texts=await textMap(witness,book,m,signal);
  return {m,texts};
 }
 async function inspect({m,texts},{signal,progress=()=>{}}={}){
  if(!globalThis.caches)throw Error('Browser offline storage unavailable.');
  const cache=await caches.open(CACHE),missing=[],result={total:m.clips.size,verified:0,bytes:0,totalBytes:0,missing};
  const f=async(url,pin)=>{const r=await cache.match(url);return !!r?.ok&&await hash(await r.arrayBuffer())===pin};
  result.metadataReady=await f(new URL('catalog.json',audioBase),CATALOG_SHA)&&await f(new URL('manifest.json',m.root),m.row.manifestSha256);
  let done=0;
  const entries=[...m.clips];
  for(let i=0;i<entries.length;i+=parallel){
   signal?.throwIfAborted();
   const rows=await Promise.all(entries.slice(i,i+parallel).map(async([id,entry])=>{
    const r=await cache.match(new URL(entry.path,m.root));if(!r?.ok)return [id,entry,false];
    const data=await r.arrayBuffer();return [id,entry,data.byteLength===entry.bytes&&await hash(data)===entry.audioSha256];
   }));
   for(const [id,entry,ok] of rows){result.totalBytes+=entry.bytes;if(ok){result.verified++;result.bytes+=entry.bytes}else missing.push(id);done++}
   if(i%Math.max(parallel,parallel*12)===0||done===result.total)progress({...result,done,missing:undefined});
  }
  return {...result,ready:result.metadataReady&&result.verified===result.total&&result.total>0};
 }
 async function download(prepared,{signal,progress=()=>{},confirm=()=>true}={}){
  const before=await inspect(prepared,{signal});if(before.ready)return before;
  const remaining=before.totalBytes-before.bytes,q=await navigator.storage?.estimate?.().catch(()=>null);
  if(q?.quota!=null&&q.quota-q.usage<remaining)throw Error('Reported browser storage is insufficient; existing recordings are retained.');
  if(!await confirm({remaining,total:before.total,verified:before.verified}))throw new DOMException('Download declined','AbortError');
  signal?.throwIfAborted();await navigator.storage?.persist?.().catch(()=>false);
  if(!before.metadataReady)await createRecordedStreams(audioBase).manifest(prepared.m.row.witness,prepared.m.row.book);
  let done=before.verified,bytes=before.bytes;
  const {m,texts}=prepared;
  for(let i=0;i<before.missing.length;i+=parallel){
   signal?.throwIfAborted();
   // Wait for all started requests to settle before reporting cancellation,
   // avoiding in-flight writes from a previous download attempt.
   const group=before.missing.slice(i,i+parallel);
   const rows=await Promise.allSettled(group.map(async id=>{
    const blob=await stream.clip(m,id,texts.get(id),{signal,save:true});
    signal?.throwIfAborted();done++;bytes+=blob.size;
   }));
   progress({done,total:before.total,bytes,totalBytes:before.totalBytes});
   const failure=rows.find(r=>r.status==='rejected');if(failure)throw failure.reason;
  }
  const after=await inspect(prepared,{signal});if(!after.ready)throw Error('Some clips were not retained by browser storage; retry to continue.');
  return after;
 }
 return {prepare,inspect,download};
}

const bookOptions={"mt":[["Gen","Genesis","genesis"],["Exod","Exodus","exodus"],["Lev","Leviticus","leviticus"],["Num","Numbers","numbers"],["Deut","Deuteronomy","deuteronomy"],["Josh","Joshua","joshua"],["Judg","Judges","judges"],["Ruth","Ruth","ruth"],["1Sam","1 Samuel","1-samuel"],["2Sam","2 Samuel","2-samuel"],["1Kgs","1 Kings","1-kings"],["2Kgs","2 Kings","2-kings"],["1Chr","1 Chronicles","1-chronicles"],["2Chr","2 Chronicles","2-chronicles"],["Ezra","Ezra","ezra"],["Neh","Nehemiah","nehemiah"],["Esth","Esther","esther"],["Job","Job","job"],["Ps","Psalms","psalms"],["Prov","Proverbs","proverbs"],["Eccl","Ecclesiastes","ecclesiastes"],["Song","Song of Songs","song-of-songs"],["Isa","Isaiah","isaiah"],["Jer","Jeremiah","jeremiah"],["Lam","Lamentations","lamentations"],["Ezek","Ezekiel","ezekiel"],["Dan","Daniel","daniel"],["Hos","Hosea","hosea"],["Joel","Joel","joel"],["Amos","Amos","amos"],["Obad","Obadiah","obadiah"],["Jonah","Jonah","jonah"],["Mic","Micah","micah"],["Nah","Nahum","nahum"],["Hab","Habakkuk","habakkuk"],["Zeph","Zephaniah","zephaniah"],["Hag","Haggai","haggai"],["Zech","Zechariah","zechariah"],["Mal","Malachi","malachi"]],"nt":[["matthew","Matthew","matthew"],["mark","Mark","mark"],["luke","Luke","luke"],["john","John","john"],["acts","Acts","acts"],["romans","Romans","romans"],["1corinthians","1 Corinthians","1corinthians"],["2corinthians","2 Corinthians","2corinthians"],["galatians","Galatians","galatians"],["ephesians","Ephesians","ephesians"],["philippians","Philippians","philippians"],["colossians","Colossians","colossians"],["1thessalonians","1 Thessalonians","1thessalonians"],["2thessalonians","2 Thessalonians","2thessalonians"],["1timothy","1 Timothy","1timothy"],["2timothy","2 Timothy","2timothy"],["titus","Titus","titus"],["philemon","Philemon","philemon"],["hebrews","Hebrews","hebrews"],["james","James","james"],["1peter","1 Peter","1peter"],["2peter","2 Peter","2peter"],["1john","1 John","1john"],["2john","2 John","2john"],["3john","3 John","3john"],["jude","Jude","jude"],["revelation","Revelation","revelation"]]};

let active=null,recordedManager;
const mounts=new Set(),mb=n=>(n/1e6).toFixed(1)+' MB';
export function mountRecordedOffline(doc,parent,coreReady){
 const el=(tag,text)=>{const n=doc.createElement(tag);if(text)n.textContent=text;return n};
 const box=el('details');box.id='db-offline-recorded-books';box.append(el('summary','Recorded English — save a book'));
 const body=el('div');body.style.cssText='display:grid;gap:.55rem;padding:.5rem 0';
 const help=el('p','Save a complete MT or NT book for offline narration. Already played, verified clips are reused. LXX and Scroll recordings are not available. No ZIP file is needed.');help.style.margin='0';
 const scope=el('select');scope.setAttribute('aria-label','Recorded audio testament');
 for(const [id,label] of [['mt','Old Testament — MT English'],['nt','New Testament — Direct English']]){const o=el('option',label);o.value=id;scope.append(o)}
 const book=el('select');book.setAttribute('aria-label','Recorded audio book');
 const current=location.hash.match(/^#(ot|nt)\/([^/?#]+)/);scope.value=current?.[1]==='ot'?'mt':'nt';
 const setBooks=()=>{book.replaceChildren(...bookOptions[scope.value].map(([id,label])=>{const o=el('option',label);o.value=id;return o}));if(current){const found=bookOptions[scope.value].find(x=>x[2]===current[2]);if(found)book.value=found[0]}};
 setBooks();
 const status=el('p','Not checked. Select a book and check saved audio or download.');status.setAttribute('role','status');status.style.margin='0';
 const actions=el('div');actions.style.cssText='display:flex;flex-wrap:wrap;gap:.5rem';
 const btn=(label)=>{const b=el('button',label);b.type='button';b.style.minHeight='44px';return b};
 const check=btn('Check saved audio'),save=btn('Save book offline'),cancel=btn('Cancel download');actions.append(check,save,cancel);
 body.append(help,scope,book,status,actions);box.append(body);parent.append(box);
 const view={box,scope,book,status,check,save,cancel,coreReady,last:'Not checked. Select a book and check saved audio or download.'};mounts.add(view);
 const refresh=()=>{
  for(const v of [...mounts]){if(!v.box.isConnected){mounts.delete(v);continue}
   const ready=v.coreReady(v.scope.value);v.scope.disabled=v.book.disabled=!!active;v.check.disabled=v.save.disabled=!ready||!!active;v.cancel.hidden=!active;v.cancel.disabled=!active;
   v.status.textContent=active?active.label+' · '+active.message:!ready?'Prepare the selected Testament offline and finish any legacy migration first.':v.last;
  }
 };
 const report=(message)=>{if(active)active.message=message;refresh()};
 const format=r=>(r.ready?'Ready':r.verified?'Partial':'Not downloaded')+' · '+r.verified+'/'+r.total+' verified verses · '+mb(r.bytes)+' of '+mb(r.totalBytes)+(r.metadataReady?'':' · catalog or manifest missing');
 const execute=async(download)=>{
  if(active||!coreReady(scope.value))return;const witness=scope.value,id=book.value,label=book.selectedOptions[0].textContent;
  const abort=new AbortController(),signal=abort.signal;active={abort,label,message:'Checking current Scripture and recording metadata…'};refresh();
  try{
   recordedManager??=createOfflineRecordingManager();
   const prepared=await recordedManager.prepare(witness,id,signal);
   const before=await recordedManager.inspect(prepared,{signal,progress:r=>report('Checking saved audio '+r.done+'/'+r.total)});
   if(!download||before.ready){view.last=label+' · '+format(before);return}
   const result=await recordedManager.download(prepared,{signal,confirm:({remaining})=>doc.defaultView.confirm('Save '+label+' in recorded English? '+mb(remaining)+' remaining. Existing recordings and voice profiles are kept.'),progress:r=>report('Saving '+r.done+'/'+r.total+' · '+mb(r.bytes)+' of '+mb(r.totalBytes))});
   view.last=label+' · '+format(result);
  }catch(e){view.last=label+' · '+(signal.aborted||e.name==='AbortError'?'Cancelled. Verified clips already saved are retained; retry to continue.':'Could not complete: '+e.message+' Verified clips are retained; retry to continue.')}
  finally{active=null;refresh()}
 };
 scope.onchange=()=>{setBooks();view.last='Not checked.';refresh()};book.onchange=()=>{view.last='Not checked.';refresh()};
 check.onclick=()=>void execute(false);save.onclick=()=>void execute(true);cancel.onclick=()=>active?.abort.abort();box.addEventListener('toggle',refresh);
 refresh();return refresh;
}
