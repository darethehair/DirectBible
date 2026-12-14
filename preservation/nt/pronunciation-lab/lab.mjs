import {encodePhonemes,wavBlob} from './phonemes.mjs';
import {WordAudioCache,audioKey,monotonicGreek} from './audio-cache.mjs';
import {verseSamples,greekVerseInput,verseMetrics} from './verses.mjs';
import {chapterSamples} from './chapter-samples.mjs';
import {ChapterPlayer} from './chapter-player.mjs';
const $=id=>document.getElementById(id);
const samples={Greek:[['λόγος','Word','ˈloɣos'],['θεός','God','θeˈos'],['ἀγάπη','Love','aˈɣapi'],['Ἰησοῦς','Jesus','ieˈsus'],['ἐποίησεν','Made','eˈpiisen']],Hebrew:[['בְּרֵאשִׁית','Beginning','bəreˈʃit'],['אֱלֹהִים','God','ʔeloˈhim'],['בָּרָא','Created','baˈraʔ'],['שָׁלוֹם','Peace','ʃaˈlom'],['יִשְׂרָאֵל','Israel','jisraˈʔel']],Aramaic:[['מַלְכָּא','King','malˈka'],['אֱלָהּ','God','ʔeˈlah'],['דִּי','Who / that','di'],['שְׁמַיָּא','Heavens','ʃəmaˈja'],['מַלְכוּ','Kingdom','malˈku']]};
const HF='https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/';
const cacheName='dgt-pronunciation-model-v1',modelPath='onnx/model_quantized.onnx';
const PIPER='https://huggingface.co/rhasspy/piper-voices/resolve/';
const engines={
 pocket:{kind:'pocket',base:'https://huggingface.co/justdataplz/pocket-tts-web/resolve/6b4b63629eade4a8fe97304421305ebe1d3e0deb/greek/',cacheName:'dgt-pronunciation-pocket-greek-v1',label:'PocketTTS Greek',note:'Modern Greek PocketTTS, Eleni and Kostas. One shared model (~116 MB plus two small voice files), downloaded on demand. Monotonic spelling is used only for speech. Not a verified historical Koine voice.'},
 mms:{kind:'mms',base:'https://huggingface.co/willwade/mms-tts-multilingual-models-onnx/resolve/main/grc/',cacheName:'dgt-pronunciation-mms-grc-v1',label:'MMS Ancient Greek',note:'Meta Ancient Greek MMS, converted to ONNX by Will Wade. Reads Greek spelling directly, not IPA. CC BY-NC 4.0; non-commercial evaluation only. First download is larger than Piper. The upstream revision is not yet pinned.'},
 kokoro:{kind:'kokoro',base:HF,modelPath,cacheName,label:'Kokoro English',note:'English-trained baseline. Natural voice, but not reliable for unfamiliar biblical sounds.'},
 greek:{kind:'piper',modelUrl:PIPER+'217ddc79818708b078d0d14a8fae9608b9d77141/el/el_GR/rapunzelina/low/el_GR-rapunzelina-low.onnx',cacheName:'dgt-pronunciation-piper-greek-v1',label:'Piper Greek',note:'Modern Greek voice (Rapunzelina, 16 kHz); trained on Greek speech, not historical Koine.'},
 greekMedium:{kind:'piper',modelUrl:PIPER+'6249c8a/el/el_GR/rapunzelina/medium/el_GR-rapunzelina-medium.onnx',cacheName:'dgt-pronunciation-piper-greek-medium-v1',label:'Piper Greek medium',note:'Rapunzelina medium (22.05 kHz), a separate model for comparison. Not a verified Koine voice.'},
 hebrew:{kind:'piper',modelUrl:PIPER+'04ca88f5685ca5253c701af3687e155b113bd512/he/he_IL/saspeech/medium/he_IL-saspeech-medium.onnx',cacheName:'dgt-pronunciation-piper-hebrew-v1',label:'Piper Hebrew',note:'Modern Hebrew SASPEECH voice (22.05 kHz); personal/non-commercial evaluation only. Aramaic is experimental, not native.'}
};
let worker,ready=false,busy=false,audioURL=null,request=null,verseURL=null,verseKind=null;
const clips=[];
const wordCache=typeof caches!=='undefined'?new WordAudioCache(caches,new URL('./',location.href)):null;
function setting(key,fallback){try{return localStorage.getItem('dgt-pronunciation-'+key)??fallback}catch{return fallback}}
function saveSetting(key,value){try{localStorage.setItem('dgt-pronunciation-'+key,value)}catch{}}
$('remember-audio').checked=setting('remember-audio','true')==='true';
$('audio-limit').value=setting('audio-limit','25');
if(!$('audio-limit').value)$('audio-limit').value='25';
function cacheLimit(){return Number($('audio-limit').value)*1000000}
async function usage(){try{if(!wordCache)throw Error('Cache unavailable');const u=await wordCache.usage();$('audio-usage').textContent=u.count+' saved · '+(u.bytes/1e6).toFixed(2)+' / '+$('audio-limit').value+' MB';}catch{$('audio-usage').textContent='Persistent audio cache unavailable.'}}
$('remember-audio').onchange=()=>{saveSetting('remember-audio',String($('remember-audio').checked));void usage()};
$('audio-limit').onchange=async()=>{saveSetting('audio-limit',$('audio-limit').value);try{await wordCache?.trim(cacheLimit())}catch{}await usage()};
$('clear-audio').onclick=async()=>{try{await wordCache?.clear()}catch{}await usage()};
void (async()=>{try{await wordCache?.trim(cacheLimit())}catch{}await usage()})();
const nativeGreek=new Map([['λόγος','lˈoɣos'],['θεός','θeˈos'],['ἀγάπη','aɣˈapi'],['Ἰησοῦς','ˌiisˈus'],['ἐποίησεν','epˈiisˌen']]);
function setGreekControls(){
 const greek=['greek','greekMedium'].includes($('engine').value);
 $('greek-diagnostics').hidden=!greek;
 const mms=$('engine').value==='mms',pocket=$('engine').value==='pocket';$('phoneme-field').hidden=mms||pocket;$('mms-note').hidden=!mms;$('pocket-note').hidden=!pocket;$('pocket-voice-field').hidden=!pocket;$('speed-field').hidden=pocket;$('pocket-input').textContent=monotonicGreek($('word').value.trim());
 $('native-cue').disabled=!nativeGreek.has($('word').value);
 $('original-cue').disabled=!samples.Greek.some(row=>row[0]===$('word').value);
}
$('native-cue').onclick=()=>{const p=nativeGreek.get($('word').value);if(p)$('phonemes').value=p};
$('original-cue').onclick=()=>{const row=samples.Greek.find(row=>row[0]===$('word').value);if(row)$('phonemes').value=row[2]};
$('word').oninput=setGreekControls;
function engine(){return engines[$('engine').value]}
function resetEngine(){worker?.terminate();worker=null;ready=false;setBusy(false);$('progress').hidden=true;$('engine-note').textContent=engine().note;status('Selected voice not loaded.');setGreekControls();}
$('engine').onchange=()=>{resetEngine();syncVerse();syncChapter()};
$('engine-note').textContent=engine().note;
$('clear-clips').onclick=()=>{for(const url of clips.splice(0))URL.revokeObjectURL(url);$('comparison').replaceChildren()};
async function addClip(m){
 const rate=m.rate||24000,blob=wavBlob(new Float32Array(m.samples),rate);
 if(request.mode==='verse'){
  try{
   const metrics=verseMetrics(m.ms,m.samples.byteLength/4,rate);
   if(verseURL)URL.revokeObjectURL(verseURL);
   verseURL=URL.createObjectURL(blob);$('verse-audio').src=verseURL;
   $('verse-result').textContent=request.label+' · '+request.ref+'\nGenerated in '+metrics.elapsed.toFixed(2)+' s · Audio '+metrics.seconds.toFixed(2)+' s · '+metrics.rtfx.toFixed(2)+'× real-time\nFresh synthesis; model load and caching excluded.';
   $('verse-audio').play().catch(()=>{});
  }catch(e){$('verse-result').textContent=e.message}
  setBusy(false);return;
 }
 let warning='';
 if(request.cache&&wordCache){try{await wordCache.put(request.key,blob,cacheLimit())}catch{warning=' · cache write unavailable';}}
 showClip(blob,m.ms.toFixed(0)+' ms',(m.samples.byteLength/4/rate).toFixed(2)+' seconds'+warning);
 void usage();
}
function showClip(blob,timing,detail){
 if(audioURL)URL.revokeObjectURL(audioURL);audioURL=URL.createObjectURL(blob);$('audio').src=audioURL;
 const url=URL.createObjectURL(blob);clips.push(url);
 const row=document.createElement('div'),label=document.createElement('small'),player=document.createElement('audio');
 label.textContent=request.label+' · '+request.word+' · '+request.phonemes+' · '+timing;
 player.controls=true;player.src=url;row.append(label,player);$('comparison').append(row);
 $('result').textContent=timing+' · '+detail+'. No audio sent to a server.';
 setBusy(false);$('audio').play().catch(()=>{});
}
function select(row){$('word').value=row[0];$('phonemes').value=row[2];$('result').textContent='';setGreekControls();}
function language(name){
 for(const b of $('languages').children)b.setAttribute('aria-pressed',String(b.textContent===name));
 $('samples').replaceChildren();
 for(const row of samples[name]){const b=document.createElement('button'),s=document.createElement('strong'),c=document.createElement('small');s.textContent=row[0];c.textContent=row[1];b.append(s,c);b.onclick=()=>select(row);$('samples').append(b)}
 select(samples[name][0]);
}
for(const name of Object.keys(samples)){const b=document.createElement('button');b.textContent=name;b.onclick=()=>language(name);$('languages').append(b)}language('Greek');
$('speed').oninput=()=>{$('rate').textContent=Number($('speed').value).toFixed(2)};
function setBusy(value){busy=value;$('load').disabled=value||ready;$('clear').disabled=value;$('speak').disabled=value||!ready;$('engine').disabled=value;$('pocket-voice').disabled=value;$('remember-audio').disabled=value;$('audio-limit').disabled=value;$('clear-audio').disabled=value;$('speak-verse').disabled=value||!ready||!verseSamples[$('engine').value];$('verse-sample').disabled=value;$('verse-text').disabled=value;$('verse-cue').disabled=value;$('speed').disabled=value;$('chapter-start').disabled=value||!ready||!chapterSamples[$('engine').value];}
function status(s){$('status').textContent=s}
async function shell(){
 if(!('serviceWorker' in navigator)){ $('offline').textContent='Offline shell unavailable in this browser.';return;}
 try{const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./'});if(reg.scope!==new URL('./',location.href).href)throw Error('Wrong worker scope');await navigator.serviceWorker.ready;$('offline').textContent='Offline page registered; voice cache is separate.'}catch(e){$('offline').textContent='Offline shell registration failed: '+e.message}
}
void shell();
$('load').onclick=async()=>{
 if(busy||ready)return;setBusy(true);status('Initializing local engine…');$('progress').hidden=false;
 try{
  worker=new Worker(new URL('./engine.js',import.meta.url));
  worker.onmessage=e=>{
   const m=e.data;
   if(m.type==='status')status(m.text);
   if(m.type==='ready'){ready=true;setBusy(false);$('progress').hidden=true;status(m.text)}
   if(m.type==='audio'){if(request?.mode==='chapter')chapter.accept(m);else addClip(m);}
   if(m.type==='error'){if(request?.mode==='chapter'&&chapter.inflight!==null){chapter.reject(m.text);return;}const wasReady=ready;setBusy(false);$('progress').hidden=true;if(wasReady)$(request?.mode==='verse'?'verse-result':'result').textContent=m.text;else{status(m.text);worker.terminate();worker=null}}
  };
  worker.onerror=e=>{ready=false;if(request?.mode==='chapter'&&chapter.inflight!==null)chapter.reject(e.message);else if(chapter.active)chapter.stop();setBusy(false);$('progress').hidden=true;status('Engine error: '+e.message);worker?.terminate();worker=null};
  worker.postMessage({type:'load',...engine()});
 }catch(e){setBusy(false);$('progress').hidden=true;status(e.message)}
};
$('speak').onclick=async()=>{if(!ready||busy)return;setBusy(true);$('result').textContent='Generating…';const greek=['greek','greekMedium'].includes($('engine').value),stable=greek&&$('stable').checked,terminal=greek&&$('terminal').checked;
 const mms=engine().kind==='mms',pocket=engine().kind==='pocket',original=(pocket?monotonicGreek($('word').value):mms?$('word').value:$('phonemes').value).trim(),input=(terminal||pocket)&&!/[.!?]$/.test(original)?original+'.':original;
 if(pocket&&!/^[\p{Script=Greek}\p{M}]+[.]?$/u.test(input)){setBusy(false);$('result').textContent='Enter one Greek word.';return;}
 request={label:engine().label+(pocket?' · '+$('pocket-voice').value:'')+(stable?' (lower variation)':'')+(greek?($('legacy-padding').checked?' · extra pad':' · no extra pad'):''),word:$('word').value,phonemes:input};
 const options={type:'speak',phonemes:input,speed:pocket?1:Number($('speed').value),stable,guard:greek||mms||pocket,initialPad:!greek||$('legacy-padding').checked,...(pocket?{voice:$('pocket-voice').value}:{})};
 request.cache=$('remember-audio').checked;request.key=audioKey(engine(),options);
 if(request.cache&&wordCache){try{const hit=await wordCache.get(request.key);if(hit){showClip(hit,'Cached recording','No synthesis required');void usage();return;}}catch{}}
 worker.postMessage(options)};
function updateVerseNote(){
 const hebrew=verseKind==='hebrew';
 $('verse-note').textContent=hebrew?'This sample uses a manually prepared approximate modern Hebrew phonetic cue. If you change the original text, enter its matching cue; arbitrary Hebrew conversion is not implemented.':'Spoken input: '+monotonicGreek($('verse-text').value.trim())+' · Modern Greek pronunciation.';
}
function selectVerse(){
 const sample=verseSamples[verseKind]?.[Number($('verse-sample').value)];
 if(!sample)return;
 $('verse-text').value=sample.text;$('verse-cue').value=sample.cue||'';updateVerseNote();
}
function syncVerse(){
 const next=$('engine').value,samples=verseSamples[next];
 $('verse-fields').hidden=!samples;$('verse-unavailable').hidden=!!samples;
 if(!samples){verseKind=null;return;}
 if(verseKind!==next){
  verseKind=next;$('verse-sample').replaceChildren();
  samples.forEach((sample,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=sample.ref;$('verse-sample').append(o)});
  $('verse-cue-field').hidden=next!=='hebrew';selectVerse();
  $('verse-result').textContent='';
  $('verse-audio').pause();$('verse-audio').removeAttribute('src');$('verse-audio').load();
  if(verseURL){URL.revokeObjectURL(verseURL);verseURL=null;}
 }
}
$('verse-sample').onchange=selectVerse;
$('verse-text').oninput=()=>{
 if(verseKind==='hebrew')$('verse-cue').value='';
 updateVerseNote();
};
$('speak-verse').onclick=()=>{
 if(busy||!ready||!verseSamples[$('engine').value])return;
 const pocket=engine().kind==='pocket',text=$('verse-text').value.trim();
 try{
  let input;
  if(pocket)input=greekVerseInput(text);
  else{
   if(!/\p{Script=Hebrew}/u.test(text))throw Error('Enter Hebrew source text.');
   input=$('verse-cue').value.trim();
   if(!input)throw Error('Enter matching Hebrew phonetic cues for the source text.');
   if(Array.from(input.normalize('NFD')).length>400)throw Error('Limit this experiment to 400 phoneme symbols.');
  }
  const sample=verseSamples[verseKind][Number($('verse-sample').value)];
  const ref=sample&&sample.text===text?' '+sample.ref:'Custom verse';
  request={mode:'verse',label:engine().label+(pocket?' · '+$('pocket-voice').value:''),ref,cache:false};
  setBusy(true);$('verse-result').textContent='Generating full verse…';
  worker.postMessage({type:'speak',verse:true,phonemes:input,speed:pocket?1:Number($('speed').value),stable:false,initialPad:true,guard:true,...(pocket?{voice:$('pocket-voice').value}:{})});
 }catch(e){$('verse-result').textContent=e.message;setBusy(false)}
};
syncVerse();
function syncChapter(){
 const data=chapterSamples[$('engine').value];
 $('chapter-fields').hidden=!data;$('chapter-unavailable').hidden=!!data;
 if(!data)return;
 $('chapter-title').textContent=data.title;
 $('chapter-rows').replaceChildren();
 for(const v of data.rows){
  const row=document.createElement('div'),label=document.createElement('small'),text=document.createElement('span');
  label.textContent=v.ref;text.textContent=v.text;text.dir='auto';row.append(label,text);$('chapter-rows').append(row);
 }
 $('chapter-status').textContent=ready?'Ready to narrate.':'Load the voice first.';
 $('chapter-metrics').textContent='';
}
const chapter=new ChapterPlayer({
 send:(row,options)=>{
  const input=options.pocket?greekVerseInput(row.text):row.cue;
  if(!input)throw Error('Missing prepared phonetic cue for '+row.ref);
  worker.postMessage({type:'speak',verse:true,phonemes:input,speed:options.speed,stable:false,initialPad:true,guard:true,...(options.pocket?{voice:options.voice}:{})});
 },
 idle:()=>{request=null;setBusy(false)},
 update:s=>{
  $('chapter-status').textContent=s.phase+' · '+s.buffered+' upcoming ready'+(s.inflight!==null?' · generating verse '+(s.inflight+1):'');
  $('chapter-metrics').textContent='Played '+s.played+' / '+s.length+' · skipped '+s.skipped+' · generated '+s.generated+'\\nStartup '+(s.startup===null?'—':s.startup.toFixed(2)+' s')+' · synthesis '+(s.genMs/1000).toFixed(2)+' s · '+(s.genMs?s.audioSec/(s.genMs/1000):0).toFixed(2)+'× real-time\\nPlayback gaps '+s.gaps+' · '+s.gapSec.toFixed(3)+' s total';
  $('chapter-pause').disabled=!s.active;$('chapter-pause').textContent=s.paused?'Resume':'Pause';
  $('chapter-next').disabled=!s.active;$('chapter-stop').disabled=!s.active;
  [...$('chapter-rows').children].forEach((el,i)=>el.setAttribute('aria-current',String(s.active&&i===s.index)));
 }
});
$('chapter-start').onclick=()=>{
 if(!ready||busy)return;
 const data=chapterSamples[$('engine').value];if(!data)return;
 for(const audio of document.querySelectorAll('audio'))audio.pause();
 request={mode:'chapter'};setBusy(true);
 const pocket=engine().kind==='pocket';
 void chapter.start(data.rows,{pocket,voice:$('pocket-voice').value,speed:pocket?1:Number($('speed').value)});
};
$('chapter-pause').onclick=()=>void chapter.toggle();
$('chapter-next').onclick=()=>chapter.skip();
$('chapter-stop').onclick=()=>chapter.stop();
syncChapter();
$('clear').onclick=async()=>{if(busy)return;worker?.terminate();worker=null;ready=false;setBusy(false);try{await caches.delete(engine().cacheName);status('Selected voice cache removed. Other voices and the lab page are retained.')}catch(e){status(e.message)}};
