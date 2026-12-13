import {ChapterPlayer} from './chapter-player.mjs';
import {waveBlob} from '../live-greek.mjs';
const $=id=>document.getElementById(id);
const base='https://huggingface.co/justdataplz/pocket-tts-web/resolve/6b4b63629eade4a8fe97304421305ebe1d3e0deb/english/';
let worker,ready=false,busy=false,rows=[],pending=null,urls=[],generation=0;
function status(s){$('status').textContent=s;}
function controls(){for(const id of ['voice','passage','verse'])$(id).disabled=busy;$('load').disabled=busy||ready;$('generate').disabled=busy||!ready||!rows.length;$('start').disabled=busy||!ready||!rows.length;}
function setBusy(v){busy=v;controls();}
function fail(s){pending?.reject(Error(s));}
function send(message,expected){return new Promise((resolve,reject)=>{pending={expected,resolve,reject};worker.postMessage(message);});}
const speak=(row,voice)=>send({type:'speak',voice,phonemes:row.text,verse:true,speed:1,guard:true},'audio');
async function loadRows(){const token=++generation;try{const path=$('passage').value;const response=await fetch('../data/'+path+'.json');if(!response.ok)throw Error('Passage unavailable');const data=await response.json();if(token!==generation)return;rows=data.verses.map(v=>({ref:data.book+' '+data.chapter+':'+v.v,text:v.dgt,number:v.v}));$('verse').replaceChildren(...rows.map((v,i)=>new Option(v.ref,i)));$('rows').replaceChildren(...rows.map(v=>{const li=document.createElement('li');li.textContent=v.text;return li;}));updateText();controls();}catch(e){if(token===generation){rows=[];status(e.message);controls();}}}
function updateText(){$('text').textContent=rows[Number($('verse').value)]?.text||'';}
$('passage').onchange=loadRows;$('verse').onchange=updateText;
$('load').onclick=async()=>{setBusy(true);try{worker?.terminate();worker=new Worker('./engine.js');worker.onmessage=({data:m})=>{if(m.type==='status'){status(m.text);return;}const p=pending;if(!p)return;if(m.type==='error'){pending=null;p.reject(Error(m.text));}else if(m.type===p.expected){pending=null;p.resolve(m);}};worker.onerror=e=>{ready=false;fail(e.message||'Worker failed');status(e.message||'Worker failed');};await send({type:'load',kind:'pocket',language:'english',base,cacheName:'dgt-pronunciation-pocket-english-v1'},'ready');ready=true;status('English model ready.');}catch(e){ready=false;status(e.message);}finally{setBusy(false);}};
$('generate').onclick=async()=>{setBusy(true);const row=rows[Number($('verse').value)],voice=$('voice').value;try{const m=await speak(row,voice),samples=new Float32Array(m.samples),url=URL.createObjectURL(waveBlob([{samples,rate:m.rate}]));urls.push(url);if(urls.length>16){URL.revokeObjectURL(urls.shift());$('clips').firstElementChild?.remove();}const box=document.createElement('div'),label=document.createElement('p'),audio=document.createElement('audio');label.textContent=row.ref+' · '+voice+' · '+(m.ms/1000).toFixed(2)+' s generation · '+(samples.length/m.rate/(m.ms/1000)).toFixed(2)+'× real-time';audio.controls=true;audio.src=url;box.append(label,audio);$('clips').append(box);status('Comparison clip ready.');}catch(e){status(e.message);}finally{setBusy(false);}};
$('clear').onclick=()=>{for(const u of urls)URL.revokeObjectURL(u);urls=[];$('clips').replaceChildren();};
const chapter=new ChapterPlayer({send:(row,o)=>{speak(row,o.voice).then(m=>chapter.accept(m),e=>chapter.reject(e.message));},idle:()=>setBusy(false),update:s=>{$('chapterStatus').textContent=s.phase+' · '+s.played+'/'+s.length+' played · '+(s.genMs?s.audioSec/(s.genMs/1000):0).toFixed(2)+'× real-time · '+s.gaps+' gaps ('+s.gapSec.toFixed(2)+' s)';$('pause').disabled=!s.active;$('pause').textContent=s.paused?'Resume':'Pause';$('skip').disabled=!s.active;$('stop').disabled=!s.active;[...$('rows').children].forEach((el,i)=>el.setAttribute('aria-current',String(s.active&&i===s.index)));}});
$('start').onclick=()=>{setBusy(true);void chapter.start(rows,{voice:$('voice').value});};$('pause').onclick=()=>void chapter.toggle();$('skip').onclick=()=>chapter.skip();$('stop').onclick=()=>chapter.stop();
if('serviceWorker'in navigator)void navigator.serviceWorker.register('./sw.js').catch(()=>{});
void loadRows();controls();
