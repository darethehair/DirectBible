import assert from 'node:assert/strict';
import {openSettings} from './reader-settings.test-utils.mjs';
const voices=['alba','anna','michael','liat'];
const options=['alba','anna','liat','michael','omer'];
const manifest={voices:options,voiceLanguages:{alba:'en',anna:'en',michael:'en',liat:'he',omer:'he'},sampleRate:24000};
const label=name=>'Built-in English · '+name[0].toUpperCase()+name.slice(1);
const workerHeader={'Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Resource-Policy':'same-origin','Cross-Origin-Opener-Policy':'same-origin'};
function fixtureWorker(available=options){return `self.onmessage=({data:d})=>{if(d.kind==='load'){postMessage({id:d.id,kind:'ready',manifest:{...${JSON.stringify(manifest)},voices:${JSON.stringify(available)}},modelsUrl:'fixture',hasPhonemes:true,defaultVoice:d.options?.language==='hebrew'?'omer':'alba',defaults:{decodeSteps:2,temperature:.2}})}else if(d.kind==='speak'){postMessage({id:d.id,kind:'frame',frame:new Float32Array(240000)});postMessage({id:d.id,kind:'done'})}else if(d.kind==='clone'){postMessage({id:d.id,kind:'error',message:'Unexpected encoder use for a built-in voice'})}};`;}
async function traceContext(browser,{realModel=null,width=1280,available=options}={}){
 const c=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
 if(realModel){
  await c.route(/https:\/\/huggingface\.co\/thewh1teagle\/pocket-tts-onnx\/resolve\/110f5251188e9407b4f724acdd8b0dfd0b20692a\/en\/(manifest\.json|assets\.json|model\.onnx)(\?.*)?$/,async r=>{
   const name=new URL(r.request().url()).pathname.split('/').at(-1);
   // Developer-only exact-byte local model fixture, avoids copying 177 MB through CDP.
   await r.fulfill({status:302,headers:{location:realModel+'/en/'+name,'Access-Control-Allow-Origin':'*','Cross-Origin-Resource-Policy':'cross-origin'}});
  });
 }else await c.route('**/assets/worker-CQgztgCF.js',r=>r.fulfill({contentType:'text/javascript',headers:workerHeader,body:fixtureWorker(available)}));
 await c.addInitScript(()=>{
  if(window===window.top)window.__presetTrace=[];
  const send=Worker.prototype.postMessage,observed=new WeakSet();
  const mediaPlay=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(...args){const promise=mediaPlay.apply(this,args);promise?.then(()=>{try{window.top.__presetTrace?.push({kind:'played',duration:this.duration})}catch{}},()=>{});return promise};
  Worker.prototype.postMessage=function(d,...args){
   if(!observed.has(this)){observed.add(this);this.addEventListener('message',e=>{const data=e.data;if(data?.kind==='frame'&&data.frame){let peak=0;for(const x of data.frame)peak=Math.max(peak,Math.abs(x));try{window.top.__presetTrace?.push({kind:'pcm',peak})}catch{}}})}
   if(['load','speak','clone'].includes(d?.kind)){
    try{window.top.__presetTrace?.push({kind:d.kind,voice:typeof d.voice==='string'?d.voice:undefined,text:d.text,language:d.options?.language})}catch{}
   }
   return send.call(this,d,...args);
  };
 });
 return c;
}
async function openReader(p,root,edition){
 const f=p.frameLocator('#reader'),nt=edition==='nt';
 await p.goto(root+(nt?'#nt/john/11/35?view=study':'#ot/genesis/1/3?reading=mt'));
 await openSettings(f);await f.locator(nt?'#db-nt-quick-launch':'#db-ot-voice-launch').click();
 const panel=f.locator(nt?'#audioPanel':'#db-ot-listen');
 await panel.waitFor({state:'visible'});
 const pick=nt?f.locator('#db-narrator-choice'):panel.getByRole('combobox',{name:'Narrator',exact:true});
 const ids=nt?['live-english',...voices.slice(1).map(v=>'db-builtin:'+v)]:['',...voices.slice(1).map(v=>'db-builtin:'+v)];
 for(let i=0;i<voices.length;i++){const opt=pick.getByRole('option',{name:label(voices[i]),exact:true});await opt.waitFor({state:'attached',timeout:30000});assert.equal(await opt.getAttribute('value'),ids[i])}
 if(nt)await f.locator('#audioPassage').fill('John 11:35');else await panel.getByLabel('Read aloud').selectOption('english-mt');
 return {f,pick,panel,ids,quick:f.locator(nt?'#db-audio-quick':'#db-ot-quick-play'),stop:panel.getByRole('button',{name:'Stop',exact:true}),status:nt?f.locator('#audioStatus'):f.locator('#db-reading-feedback')};
}
async function play(p,h,voice,id,{real=false}={}){
 await h.pick.selectOption(id);
 assert.equal(await h.pick.inputValue(),id);
 assert.equal(await p.evaluate(()=>localStorage.getItem('directbible:built-in-english-voice')),voice);
 const start=(await p.evaluate(()=>window.__presetTrace.length));
 await h.quick.click();
 await p.waitForFunction(({start,voice})=>window.__presetTrace.slice(start).some(x=>x.kind==='speak'&&x.voice===voice),{start,voice},{timeout:real?150000:30000});
 const req=await p.evaluate(start=>window.__presetTrace.slice(start).filter(x=>x.kind==='speak'),start);
 assert.ok(req.length&&req.every(x=>x.voice===voice));assert.ok(req.every(x=>x.text?.length>0));
 if(real){
  await p.waitForFunction(start=>{const trace=window.__presetTrace.slice(start);return trace.some(x=>x.kind==='played'&&Number.isFinite(x.duration)&&x.duration>0)&&trace.some(x=>x.kind==='pcm'&&x.peak>0.00001)},start,{timeout:150000});
 }
 if(await h.stop.isEnabled())await h.stop.click();
 const trace=await p.evaluate(start=>window.__presetTrace.slice(start),start);assert.ok(!trace.some(x=>x.kind==='clone'),'built-in voice requested cloning');
 console.log(real?'Real synthesis route':'Controlled synthesis route',voice,req[0].text);
}
async function verifyPausedPresetSwitch(p,h){
 await h.pick.selectOption(h.ids[0]);const start=await p.evaluate(()=>window.__presetTrace.length);
 await h.quick.click();
 await p.waitForFunction(start=>window.__presetTrace.slice(start).some(x=>x.kind==='played'),start,{timeout:30000});
 await h.quick.click();
 await h.pick.selectOption(h.ids[2]);
 assert.equal(await h.pick.inputValue(),h.ids[2]);
 const before=await p.evaluate(()=>window.__presetTrace.length);
 await h.quick.click();
 await p.waitForFunction(before=>window.__presetTrace.slice(before).some(x=>x.kind==='speak'&&x.voice==='michael'),before,{timeout:30000});
 const result=await p.evaluate(({start,before})=>({first:window.__presetTrace.slice(start,before).find(x=>x.kind==='speak'),next:window.__presetTrace.slice(before).find(x=>x.kind==='speak')}),{start,before});
 assert.equal(result.first.text,result.next.text);assert.equal(result.next.voice,'michael');
 if(await h.stop.isEnabled())await h.stop.click();
 // Retain the shared last selected preset for the cross-reader assertion.
 await h.pick.selectOption(h.ids[3]);
}
export async function verifyBuiltinEnglish(browser,root,{realModel=null,width=1280}={}){
 const c=await traceContext(browser,{realModel,width});
 try{
  const p=await c.newPage();p.on('dialog',d=>d.accept());p.on('pageerror',e=>console.log('VOICE PAGE ERROR',e.message));
  const nt=await openReader(p,root,'nt');
  for(let i=0;i<voices.length;i++)await play(p,nt,voices[i],nt.ids[i],{real:!!realModel});
  if(!realModel)await verifyPausedPresetSwitch(p,nt);
  const ot=await openReader(p,root,'ot');assert.equal(await ot.pick.inputValue(),'db-builtin:liat','shared English preset must carry into OT');
  for(let i=0;i<voices.length;i++)await play(p,ot,voices[i],ot.ids[i],{real:!!realModel});
  if(!realModel)await verifyPausedPresetSwitch(p,ot);
  await p.reload();const reloaded=p.frameLocator('#reader');await openSettings(reloaded);await reloaded.locator('#db-ot-voice-launch').click();assert.equal(await reloaded.locator('#db-ot-listen').getByRole('combobox',{name:'Narrator',exact:true}).inputValue(),'db-builtin:liat');
  if(!realModel){
   const lab=await c.newPage();lab.on('dialog',d=>d.accept());
   await lab.goto(root+'nt/streaming-lab/');await lab.locator('#load').click();
   await lab.locator('#voice option[value=alba]').waitFor({state:'attached',timeout:30000});
   await lab.locator('#voice').selectOption('liat');
   await lab.locator('#sample').selectOption('john');await lab.locator('#play').click();
   await lab.waitForFunction(()=>window.__presetTrace.some(x=>x.kind==='speak'&&x.voice==='liat'&&/In the beginning was the Word/i.test(x.text)),{},{timeout:30000});
   assert.ok(!(await lab.locator('#metrics').innerText()).includes('Passage unavailable'));
   if(await lab.locator('#stop').isEnabled())await lab.locator('#stop').click();await lab.close();
  }
 }finally{await c.close()}
 if(!realModel){
  const missing=await traceContext(browser,{width,available:['alba']});
  try{const p=await missing.newPage();p.on('dialog',d=>d.accept());
   for(const edition of ['nt','ot']){const h=await openReader(p,root,edition);await h.pick.selectOption(h.ids[3]);const before=await p.evaluate(()=>window.__presetTrace.length);await h.quick.click();await h.panel.getByText(/Selected built-in English voice unavailable/).first().waitFor({timeout:30000});assert.ok(!await p.evaluate(before=>window.__presetTrace.slice(before).some(x=>x.kind==='speak'),before),'No fallback voice may speak');}
  }finally{await missing.close()}
  console.log('Four built-in English voice IDs, shared preference, paused switching, missing-voice refusal and compressed lab passage verified');
 }
}
