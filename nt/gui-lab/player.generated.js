const AUDIO_BASE='https://darethehair.github.io/DGTBible-Audio/dgt-audio-24k/';
function audioTimeout(pending,ms=15000){
 const timer=setTimeout(()=>pending.abort(),ms);
 return ()=>clearTimeout(timer);
}

const AUDIO_BOOKS={matt:'matthew','1cor':'1corinthians','2cor':'2corinthians',rom:'romans',gal:'galatians',
 eph:'ephesians',phil:'philippians',col:'colossians','1thess':'1thessalonians','2thess':'2thessalonians',
 '1tim':'1timothy','2tim':'2timothy',phlm:'philemon',heb:'hebrews',jas:'james','1pet':'1peter',
 '2pet':'2peter',rev:'revelation'};

function recordedAudioSource(base,registry,storage=offlineAudioStore(base)){
 const slots=new Map(),missing=new Map(), personalFiles=new Map();
 const personalPrefix='personal:';
 let metadata={}, online=true;
 const liveFiles=new Map(), englishFiles=new Map();
 let liveReady=false;
 let liveChapter=null,liveChapterKey='',liveTail=Promise.resolve();
 async function loadLive(status){const {greekSpeech}=await import('../live-greek.mjs').catch(()=>{
     throw Error('Greek speech module unavailable. Reload the reader and try again.');
    });await greekSpeech.load(status);}
 let inventoryId,checked=0,refreshing;
 function refresh(force=false){
  if(refreshing)return refreshing;
  if(!force&&Date.now()-checked<30000)return Promise.resolve();
  const controller=new AbortController(),cancelTimeout=audioTimeout(controller);
  refreshing=(async()=>{
   let data;
   try{
    if(!navigator.onLine)throw new Error('Offline');
    const response=await fetch(`${base}availability.json?t=${Math.floor(Date.now()/60000)}`,
     {cache:'no-store',signal:controller.signal});
    if(!response.ok)throw new Error('The audio library could not be reached.');
    data=await response.json();
    if(data.version!==1||!Array.isArray(data.files))throw new Error('The audio library inventory is unavailable.');
    online=true;
    void storage.catalog(data).catch(()=>{});
   }catch(error){
    online=false;
    data=await storage.catalog().catch(()=>null);
    if(!data){
     const local=await storage.entries().catch(()=>new Map());
     if(!local.size)throw error;
     data={files:[...local.keys()]};
    }
   }
   metadata=data.metadata||{};
   const id=JSON.stringify(data.files);
   if(id!==inventoryId){
    slots.clear();missing.clear();
    for(const file of data.files){
     if(typeof file!=='string')continue;
     const match=file.match(/^slot-(0[1-4])\/([\p{L}\p{N} _-]+)\/(\d{3})\/(\d{3})\.opus$/u);
     if(!match)continue;
     const [,slot,book,chapter,verse]=match;
     const normalized=book.toLowerCase().replace(/[^a-z0-9]/g,'');
     const key=`${AUDIO_BOOKS[normalized]||normalized}/${Number(chapter)}/${Number(verse)}`;
     if(!slots.has(slot))slots.set(slot,new Map());
     slots.get(slot).set(key,file);
    }
    inventoryId=id;
   }
   checked=Date.now();
  })().finally(()=>{cancelTimeout();refreshing=null});
  return refreshing;
 }
 function isMissing(file){
  const until=missing.get(file);
  if(until>Date.now())return true;
  missing.delete(file);
  return false;
 }
 async function prepare(id){
  if(isLabLive(id)){
   if(!liveReady){const index=await loadScriptureIndex();for(const [slug,chapters] of Object.entries(index))chapters.forEach((entry,i)=>{const numbers=Array.isArray(entry)?entry:Array.from({length:entry},(_,j)=>j+1);for(const v of numbers){const key=slug+'/'+(i+1)+'/'+v;liveFiles.set(key,'live:'+key);englishFiles.set(key,'english:'+key);}});liveReady=true;}
   return;
  }
  if(!PERSONAL_ID.test(id))return refresh();
  if(!registry.get(id))throw new Error('This personal narrator is unavailable on this device. Import its audio package to listen.');
  const keys=await registry.keys(id);
  personalFiles.set(id,new Map(keys.map(key=>[key,`${personalPrefix}${id}:${key}`])));
 }
 async function recording(file,controller,pronunciation='modern'){
  const english=file.startsWith('english:');if(english||file.startsWith('live:')){
   const job=liveTail.then(async()=>{try{
    const [slug,ch,v]=file.slice(file.indexOf(':')+1).split('/'),key=slug+'/'+ch;
    if(controller.signal.aborted)return {kind:'temporary'};
    if(liveChapterKey!==key||!liveChapter){const r=await fetch('data/'+slug+'/'+ch.padStart(2,'0')+'.json',{signal:controller.signal});if(!r.ok)throw Error('Chapter unavailable');liveChapter=await r.json();liveChapterKey=key;}
    const text=liveChapter.verses.find(row=>Number(row.v)===Number(v))?.[english?'dgt':'greek'];
    if(!text)throw Error('Verse unavailable');
    if(english)return {kind:'ready',blob:await pocketReader.speak(text,controller.signal)};
    const {greekSpeech}=await import('../live-greek.mjs').catch(()=>{
     throw Error('Greek speech module unavailable. Reload the reader and try again.');
    });
    return {kind:'ready',blob:await greekSpeech.synthesize(text,{signal:controller.signal,pronunciation})};
   }catch(error){return {kind:'temporary',error:error.message};}});
   liveTail=job.catch(()=>{});return job;
  }
  if(file.startsWith(personalPrefix)){
   const [,id,key]=file.split(':');
   const record=await registry.recording(id,key).catch(()=>null);
   return record?.blob?{kind:'ready',blob:record.blob}:{kind:'missing'};
  }
  const local=await storage.recording(file).catch(()=>null);
  if(local)return {kind:'ready',blob:local};
  if(!navigator.onLine)return {kind:'offline'};
  if(isMissing(file))return {kind:'missing'};
  const cancelTimeout=audioTimeout(controller);
  try{
   const response=await fetch(storage.url(file),{signal:controller.signal});
   if(response.status===404||response.status===410){
    missing.set(file,Date.now()+120000);
    return {kind:'missing'};
   }
   if(response.ok)return {kind:'ready',blob:await response.blob()};
  }catch{/* The request may be offline, timed out, or cancelled. */}
  finally{cancelTimeout()}
  return {kind:'temporary'};
 }
 return {refresh,prepare,recording,isMissing,files:slot=>slot===POCKET_ID?englishFiles:slot===LIVE_GREEK.id?liveFiles:personalFiles.get(slot)||slots.get(slot)||new Map(),storage,loadLive,
  metadata:file=>metadata[file],online:()=>online};

}

function createRecordedAudio({books,reader,reference,source,registry}){
 const element=id=>document.getElementById(id);
 const launch=element('openAudio'),dock=element('audioDock'),panel=element('audioPanel');
 const passage=element('audioPassage'),narrator=element('audioNarrator'),rate=element('audioRate');
 const greekPronunciation=element('audioGreekPronunciation')||document.createElement('select'),greekPronunciationLabel=element('audioGreekPronunciationLabel')||document.createElement('label');
 if(!greekPronunciation.isConnected){greekPronunciation.id='audioGreekPronunciation';greekPronunciationLabel.id='audioGreekPronunciationLabel';greekPronunciationLabel.append('Greek pronunciation ',greekPronunciation);greekPronunciationLabel.hidden=true;greekPronunciationLabel.style.display='none';rate.closest('label').after(greekPronunciationLabel);for(const [id,name] of [['earlier-stops-approx','Earlier Koine approximation (default · experimental)'],['roman-vowels-approx','Historical vowels approximation (experimental)'],['modern','Modern Greek']])greekPronunciation.add(new Option(name,id));}
 const greekPronunciationKey='directbible:greek-pronunciation-v1',greekPronunciationModes=['earlier-stops-approx','roman-vowels-approx','modern'];
 const readGreekPronunciation=()=>{try{const v=localStorage.getItem(greekPronunciationKey);return greekPronunciationModes.includes(v)?v:'earlier-stops-approx'}catch{return 'earlier-stops-approx'}};
 greekPronunciation.value=readGreekPronunciation();
 const autoScroll=element('audioScroll'),audio=element('recordedAudio'),play=element('audioPlay');

 let run=null,request=0,clipUrl='',mode='idle',current=null;
 let inventoryReady=false,coverageRequest=0,edited=false,retry=null,message='';
 let inputTimer, assignment;
 const pendingAssignment = () => assignment?.verses.filter(verse=>!assignment.played.has(verse.key));
 const rates=[0.5,0.65,0.75,0.8,0.9,1,1.1,1.25,1.5,1.75,2];
 function narratorOptions(){
  const preferred=narrator.value||localStorage.getItem('lab-narrator')||localStorage.getItem('dgt-audio-narrator');
  const liveGroup=document.createElement('optgroup'), recordedGroup=document.createElement('optgroup');
  liveGroup.label='Live narration';recordedGroup.label='Prerecorded narration';
  liveGroup.append(new Option('English',POCKET_ID),new Option('Greek',LIVE_GREEK.id));
  for(const {id,name} of registry.list())if(!isLabLive(id))recordedGroup.append(new Option(name,id));
  narrator.replaceChildren(liveGroup,recordedGroup);
  narrator.value=preferred===POCKET_ID||registry.get(preferred)?preferred:'02';
 }
 narratorOptions();
 document.addEventListener('narrators-changed',()=>{
  const previous=narrator.value;
  narratorOptions();applyLabRate();
  if(previous!==narrator.value){assignment=null;cancel();syncPassage()}
  if(!dock.hidden&&panel.open)void coverage();
 });
 rate.replaceChildren(...rates.map(value=>new Option(value+'×',value)));
 rate.value=rates.includes(Number(localStorage.getItem('dgt-audio-rate')))?localStorage.getItem('dgt-audio-rate'):'1';
 function applyLabRate(){
  const saved=localStorage.getItem(labRateKey(narrator.value))||localStorage.getItem('dgt-audio-rate');
  rate.value=rates.includes(Number(saved))?saved:'1';
  element('pocketSettings').hidden=narrator.value!==POCKET_ID;
 }
 applyLabRate();
 autoScroll.checked=localStorage.getItem('dgt-audio-scroll')!=='off';
 audio.preservesPitch=true;
 audio.webkitPreservesPitch=true;

 function selections(){
  const {slug}=reference();
  return scriptureSelection(passage.value,books,slug);
 }
 async function refresh(){
  await source.prepare(narrator.value);
  inventoryReady=true;
  for(const {id,name} of registry.list()){
   const count=source.files(id).size;
   const option=[...narrator.options].find(item=>item.value===id);
   if(option&&id!==LIVE_GREEK.id)option.textContent=count?`${name} · ${count.toLocaleString()} recorded`:name;
  }
 }
 async function coverage(){
  const tick=++coverageRequest,availability=element('audioAvailability');
  try{
   await refresh();
   const selected=pendingAssignment()??expandScriptureSelection(selections(),await loadScriptureIndex(),books);
   if(tick!==coverageRequest)return;
   const files=source.files(narrator.value);
   const count=selected.filter(verse=>files.has(verse.key)&&!source.isMissing(files.get(verse.key))).length;
   if(narrator.value===POCKET_ID)availability.textContent=count.toLocaleString()+' verses · live English · first download ~179 MB';
   else if(narrator.value===LIVE_GREEK.id)availability.textContent=`${count.toLocaleString()} of ${selected.length.toLocaleString()} verses available for local synthesis · first use downloads the model (~116 MB)`;
   else if(PERSONAL_ID.test(narrator.value))availability.textContent=`${count.toLocaleString()} of ${selected.length.toLocaleString()} verses saved locally`;
   else if(!source.online()||!navigator.onLine){
    const local=await source.storage.entries().catch(()=>new Map());
    if(tick!==coverageRequest)return;
    const available=selected.filter(verse=>local.has(files.get(verse.key))).length;
    availability.textContent=`${available.toLocaleString()} of ${selected.length.toLocaleString()} verses available offline`;
   }else availability.textContent=`${count.toLocaleString()} of ${selected.length.toLocaleString()} verses recorded`;
  }catch(error){
   if(tick===coverageRequest)availability.textContent=inventoryReady?error.message:'Audio availability is temporarily unavailable. Try Play to retry.';
  }
 }
 const describe=verses=>verses.slice(0,2).map(verse=>verse.label).join(', ')+(verses.length>2?` and ${verses.length-2} more`:'');
 function mark(scroll=false){
  for(const node of document.querySelectorAll('.audio-current')){
   node.classList.remove('audio-current');
   node.removeAttribute('aria-current');
  }
  if(current)reader.mark(current,scroll&&autoScroll.checked);
 }
 function clock(seconds){
  return `${Math.floor(seconds/60)}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;
 }
 function timeline(){
  const duration=Number.isFinite(audio.duration)?audio.duration:0;
  element('audioTimeline').hidden=!current;
  element('audioProgress').max=duration||1;
  element('audioProgress').value=audio.currentTime||0;
  element('audioTime').textContent=duration?`${clock(audio.currentTime)} / ${clock(duration)}`:'';
 }
 function nearby(direction){
  if(!run)return -1;
  for(let i=run.position+direction;i>=0&&i<run.queue.length;i+=direction){
   if(!source.isMissing(run.queue[i].file))return i;
  }
  return -1;
 }
 function render(){
  const active=!!run&&['playing','paused','loading'].includes(mode);
  greekPronunciationLabel.hidden=narrator.value!==LIVE_GREEK.id;
  greekPronunciationLabel.style.display=greekPronunciationLabel.hidden?'none':'';
  greekPronunciation.disabled=mode==='checking'||(active&&mode!=='paused');
  const suffix=[];
  if(run?.missing.size)suffix.push(`Skipped ${run.missing.size.toLocaleString()} missing (${describe([...run.missing.values()])}).`);
  if(run?.offline.size)suffix.push(`${run.offline.size.toLocaleString()} unavailable offline.`);
  if(run?.failed.size)suffix.push(`${run.failed.size} temporary ${run.failed.size===1?'failure':'failures'} (${describe([...run.failed.values()])}).`);
  element('audioStatus').textContent=[message,...suffix].filter(Boolean).join(' ');
  element('audioSummary').textContent=current?`${current.label} · ${run.position+1}/${run.queue.length}${mode==='paused'?' · Paused':''}`:'';
  if(heldVoice){
   element('audioSummary').textContent=heldVoice.label+' · Paused';
   play.textContent='Resume';
   play.disabled=false;
   element('audioStop').disabled=false;
   element('audioPrevious').disabled=element('audioNext').disabled=true;
   element('audioRetry').hidden=true;
   timeline();
   return;
  }
  play.textContent=mode==='paused'?'Resume':active?'Pause':'Play';
  play.disabled=mode==='checking';
  element('audioStop').disabled=!active&&mode!=='checking';
  element('audioPrevious').disabled=!active||nearby(-1)<0;
  element('audioNext').disabled=!active||nearby(1)<0;
  element('audioRetry').hidden=active||(!retry&&!run?.failed.size);
  timeline();
 }
 function clearClip(){
  audio.onloadedmetadata=null;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  if(clipUrl)URL.revokeObjectURL(clipUrl);
  clipUrl='';
 }
 function dispose(){
  if(run)for(const {controller} of run.downloads.values())controller.abort();
  clearClip();
  current=null;
  mark();
 }
 let heldVoice=null;
 function holdVoice(){
  if(heldVoice)return;
  if(!run||!['playing','loading','paused'].includes(mode)){cancel();return}
  const verse=run.queue[run.position];
  if(!verse){cancel();return}
  const fraction=current&&Number.isFinite(audio.duration)&&audio.duration>0
   ?Math.min(0.999,Math.max(0,audio.currentTime/audio.duration)):0;
  const point={selection:run.selection,ordinal:verse.ordinal,fraction,label:verse.label};
  cancel();
  heldVoice=point;
  mode='paused';
  message='Paused. Resume with the selected voice.';
  render();
 }
 element('pocketSettings').addEventListener('beforevoicesetup',holdVoice);
 function cancel(status=''){
  heldVoice=null;
  request++;
  dispose();
  run=null;
  mode='idle';
  retry=null;
  message=status;
  render();
 }
 function download(session,verse){
  let entry=session.downloads.get(verse.file);
  if(!entry){
   const controller=new AbortController();
   const promise=source.recording(verse.file,controller,session.pronunciation);
   entry={controller,promise};
   session.downloads.set(verse.file,entry);
   promise.then(result=>{
    if(result.kind==='temporary'&&session.downloads.get(verse.file)===entry)
     session.downloads.delete(verse.file);
   });
  }
  return entry.promise;
 }
 function retain(session,files){
  for(const [file,{controller}] of session.downloads){
   if(!files.includes(file)){controller.abort();session.downloads.delete(file)}
  }
 }
 function finish(session){
  dispose();
  mode='idle';
  message=session.played?'Playback finished.':session.failed.size
   ?'Playback could not start. Check your connection and retry.':'No recordings are available for this selection and narrator.';
  render();
  void coverage();
 }
 async function playClip(session,turn){
  const valid=()=>run===session&&session.turn===turn;
  try{
   await audio.play();
   if(!valid()||mode==='paused')return;
  }catch(error){
   if(!valid()||mode==='paused')return;
   if(error.name==='NotAllowedError'){
    mode='paused';message='Tap Resume to allow audio playback.';render();
   }else{
    failClip(session,turn);
   }
   return;
  }
  mode='playing';
  message='';
  session.played=true;
  const verse=current;
  render();
  await reader.follow(verse,()=>valid()&&current===verse);
  if(valid()&&current===verse)mark(true);
 }
 function failClip(session,turn){
  if(run!==session||session.turn!==turn||!current)return;
  session.failed.set(current.key,current);
  void advance(session.position+1);
 }
 async function advance(position,paused=false,direction=1){
  const session=run,turn=++session.turn,origin=session.position;
  clearClip();
  current=null;
  mark();
  mode=paused?'paused':'loading';
  for(let i=position;i>=0&&i<session.queue.length;i+=direction){
   const fraction=session.resumeFraction;
   session.resumeFraction=0;
   const verse=session.queue[i],next=session.queue[i+1];
   session.position=i;
   message=`Loading ${verse.label}…`;
   render();
   const upcoming=session.queue.slice(i+1,i+(session.live?4:2));
   retain(session,[verse.file,...upcoming.map(v=>v.file)]);
   const wasPrefetch=session.prefetched.delete(verse.file)&&session.downloads.has(verse.file);
   const currentDownload=download(session,verse);
   if(session.live)for(const upcomingVerse of upcoming){session.prefetched.add(upcomingVerse.file);void download(session,upcomingVerse);}
   let clip=await currentDownload;
   // Buffer the next verse before initial live playback; later lookahead overlaps playback.
   if(session.live&&!session.played&&next&&clip.kind==='ready')await download(session,next);
   if(run!==session||session.turn!==turn)return;
   // A failed look-ahead is retried once when the verse actually becomes due.
   if(clip.kind==='temporary'&&wasPrefetch){
    clip=await download(session,verse);
    if(run!==session||session.turn!==turn)return;
   }
   if(clip.kind==='missing'){session.missing.set(verse.key,verse);continue}
   if(clip.kind==='offline'){session.offline.set(verse.key,verse);continue}
   if(clip.kind==='temporary'){session.failed.set(verse.key,verse);if(session.live){dispose();mode='idle';message=clip.error||'Speech synthesis failed. Retry to continue.';retry=()=>start(session.queue.slice(i));render();return}continue}
   session.failed.delete(verse.key);
   current=verse;
   clipUrl=URL.createObjectURL(clip.blob);
   if(fraction>0){
    audio.onloadedmetadata=()=>{
     audio.onloadedmetadata=null;
     if(run!==session||turn!==session.turn||current!==verse)return;
     if(Number.isFinite(audio.duration))audio.currentTime=fraction*audio.duration;
    };
   }
   audio.src=clipUrl;
   audio.playbackRate=Number(rate.value);
   if(next&&!source.isMissing(next.file)){
    session.prefetched.add(next.file);
    void download(session,next);
   }
   if(mode==='paused'){message='Paused.';render()}
   else await playClip(session,turn);
   return;
  }
  if(direction<0)await advance(origin,paused);
  else finish(session);
 }
 async function start(failed=null,point=null){
  if(point)failed=point.selection;
  cancel('Checking recordings…');
  const tick=request, sessionAssignment=assignment, pronunciation=greekPronunciation.value;
  mode='checking';
  render();
  try{
   const format=isLabLive(narrator.value)?{mime:'audio/wav'}:AUDIO_FORMATS[registry.get(narrator.value)?.format];
   if(!format||!audio.canPlayType(format.mime))throw new Error('This browser does not support the selected narrator’s audio format.');
   const explicit=failed??pendingAssignment();
   const parsed=explicit?null:selections();
   const [index]=await Promise.all([loadScriptureIndex(),refresh()]);
   if(tick!==request)return;
   const selection=explicit??expandScriptureSelection(parsed,index,books);
   const files=source.files(narrator.value),queue=[],missing=new Map(),offline=new Map();
   const live=isLabLive(narrator.value);
   if(narrator.value===POCKET_ID){
    await pocketReader.ready(text=>{if(tick===request){message=text;render()}},()=>tick===request);
    if(tick!==request)return;
   }else if(live){message='Loading Greek speech model…';render();await source.loadLive(text=>{if(tick===request){message=text;render()}});if(tick!==request)return;}
   const local=!live&&!navigator.onLine&&!PERSONAL_ID.test(narrator.value)?await source.storage.entries().catch(()=>new Map()):null;
   if(tick!==request)return;
   for(const [ordinal,verse] of selection.entries()){
    const file=files.get(verse.key);
    if(local&&!local.has(file))offline.set(verse.key,verse);
    else if(file&&!source.isMissing(file))queue.push({...verse,file,ordinal});
    else missing.set(verse.key,verse);
   }
   run={selection,queue,missing,offline,live,pronunciation,failed:new Map(),downloads:new Map(),prefetched:new Set(),position:0,turn:0,played:false,assignment:sessionAssignment};
   void coverage();
   if(!point){
    if(!queue.length){finish(run);return}
    await advance(0);
    return;
   }
   const position=queue.findIndex(verse=>verse.ordinal>=point.ordinal);
   if(position<0){
    cancel('No remaining verses are available with this voice. Choose another narrator.');
    heldVoice=point;
    render();
    return;
   }
   if(queue[position].ordinal===point.ordinal)run.resumeFraction=point.fraction;
   await advance(position);
  }catch(error){
   if(tick!==request)return;
   mode='idle';
   message=error instanceof TypeError||error.name==='AbortError'?'The audio library is temporarily unavailable. Check your connection and retry.':error.message;
   heldVoice=point;retry=()=>start(failed,point);
   render();
  }
 }
 play.onclick=()=>{
  if(heldVoice){void start(null,heldVoice);return}
  if(mode==='playing'||mode==='loading'){
   mode='paused';audio.pause();message='Paused.';render();
  }else if(mode==='paused'){
   mode='loading';
   if(current)void playClip(run,run.turn);
   render();
  }else void start();
 };
 element('audioPrevious').onclick=()=>advance(run.position-1,mode==='paused',-1);
 element('audioNext').onclick=()=>advance(run.position+1,mode==='paused');
 element('audioStop').onclick=()=>cancel('Playback stopped.');
 element('audioRetry').onclick=()=>{
  if(retry)void retry();
  else if(run?.failed.size)void start([...run.failed.values()]);
 };
 audio.addEventListener('ended',()=>{
  if(!run||mode!=='playing'||!current)return;
  const session=run, verse=current, selected=session.assignment;
  if(selected&&!selected.played.has(verse.key)){
   selected.played.add(verse.key);
   selected.onCompleted(verse);
  }
  if(run===session)void advance(session.position+1);
 });
 audio.addEventListener('error',()=>{if(audio.error&&run)failClip(run,run.turn)});
 for(const event of ['timeupdate','durationchange'])audio.addEventListener(event,timeline);
 rate.onchange=()=>{
  audio.playbackRate=Number(rate.value);
  localStorage.setItem(labRateKey(narrator.value),rate.value);
 };
 autoScroll.onchange=()=>{
  localStorage.setItem('dgt-audio-scroll',autoScroll.checked?'on':'off');
  if(autoScroll.checked)mark(true);
 };
 greekPronunciation.onchange=()=>{
  try{localStorage.setItem(greekPronunciationKey,greekPronunciation.value)}catch{}
  if(mode==='paused'||heldVoice)holdVoice();
  else cancel('Pronunciation changed. Press Play.');
 };
 narrator.onchange=()=>{greekPronunciation.value=readGreekPronunciation();applyLabRate();
  localStorage.setItem('lab-narrator',narrator.value);
  if(mode==='paused'||heldVoice)holdVoice();
  else cancel();
  void coverage();
 };
 passage.oninput=()=>{
  assignment=null;
  edited=true;
  cancel();
  clearTimeout(inputTimer);
  inputTimer=setTimeout(coverage,200);
 };
 function syncPassage(following=false){
  // Player-driven navigation keeps a manually entered range available for replay.
  if(assignment&&(following||['checking','loading','playing','paused'].includes(mode)))return;
  if(following&&edited)return;
  assignment=null;
  edited=false;
  const text=reference().text;
  if(passage.value===text)return;
  passage.value=text;
  // The field is the next selection. The active queue is owned by start().
  clearTimeout(inputTimer);
  if(!dock.hidden&&panel.open)void coverage();
 }
 launch.onclick=()=>{
  if(!dock.hidden&&panel.open){panel.open=false;if(!current&&mode==='idle')dock.hidden=true;return}
  if(!edited)syncPassage();
  dock.hidden=false;
  panel.open=true;
  void coverage();
 };
 panel.addEventListener('toggle',()=>launch.setAttribute('aria-expanded',String(!dock.hidden&&panel.open)));
 element('audioHide').onclick=()=>{
  panel.open=false;
  if(mode==='idle')dock.hidden=true;
 };
 new ResizeObserver(()=>document.body.style.setProperty('--audio-dock-height',dock.offsetHeight+'px')).observe(dock);
 document.addEventListener('offline-audio-changed',()=>{if(!dock.hidden&&panel.open)void coverage()});
 setInterval(()=>{if(!dock.hidden&&panel.open&&!document.hidden)void coverage()},60000);
 launch.disabled=false;
 render();
 function playAssignment(verses, slot, onCompleted){
  if(!verses.length)return;
  if(!registry.get(slot))throw new Error('The plan’s narrator is unavailable on this device. Import its audio package.');
  assignment={verses,onCompleted,played:new Set()};
  edited=true;
  narrator.value=slot;applyLabRate();
  passage.value=`Reading assignment · ${verses.length} verses`;
  dock.hidden=false;
  panel.open=true;
  void start();
 }
 function stopAssignment(){
  if(!assignment)return;
  assignment=null;
  cancel('Reading plan playback stopped.');
  syncPassage();
 }
 return {mark,syncPassage,playAssignment,stopAssignment};
}
