import {openSettings,openNarrationSettings,playback,importGenesisQA,qaGenesisVoice} from './reader-settings.test-utils.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

export async function verifyPlanAudioScroll(browser,root){
 // Validate the exact inline queue builder against a many-to-one LXX
 // correspondence spanning two native batches and an absent MT reference.
 const shell=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 const plan=JSON.parse(shell.match(/dbPlanFrame.srcdoc=("(?:[^"\\]|\\.)*");/)[1]);
 const builder=plan.slice(plan.indexOf('function buildDayAudio('),plan.indexOf("$('play-day').onclick"));
 const fn=new Function('groupAssignment','label',builder+'\nreturn buildDayAudio;')(rows=>[rows.slice(0,2),rows.slice(2,4)],(a,b)=>a.name+' '+a.chapter+':'+a.verse+'–'+b.verse);
 const rows=[1,2,3,4].map(verse=>({testament:'ot',slug:'genesis',name:'Genesis',chapter:1,verse,id:'mt/wlc/Gen/1/'+verse}));
 const mapping=new Map([[rows[0].id,['lxx/swete/Gen/1/1']],[rows[1].id,['lxx/swete/Gen/1/2']],[rows[2].id,['lxx/swete/Gen/1/2','lxx/swete/Gen/1/3']]]);
 const planned=fn(rows,{witness:'lxx'},{mapped:mapping});
 assert.deepEqual(planned.queue.map(x=>x.audioIds),[['lxx/swete/Gen/1/1','lxx/swete/Gen/1/2'],['lxx/swete/Gen/1/3']]);
 assert.equal(planned.unmapped,1);
 console.log('PASS no duplicate LXX mapped audio across ranges, unmapped count is explicit');
 for(const width of [390,820]){
  const c=await browser.newContext({viewport:{width,height:800},serviceWorkers:'block'});
  try{
   const p=await c.newPage();p.on('pageerror',e=>console.log('pageerror',e.message));
   p.on('dialog',d=>d.accept());
   await p.route('**/assets/worker-CQgztgCF.js',r=>r.fulfill({contentType:'text/javascript',body:`
self.onmessage=({data:d})=>{
 if(d.kind==='load')return postMessage({id:d.id,kind:'ready',manifest:{voices:['alba','anna','liat','michael','omer'],sampleRate:24000},defaultVoice:d.options?.language==='hebrew'?'omer':'alba',defaults:{}});
 if(d.kind==='speak'){postMessage({id:d.id,kind:'frame',frame:new Float32Array(240000)});postMessage({id:d.id,kind:'done'});}
};
`}));
   await p.addInitScript(()=>{window.__spoken=[];const orig=Worker.prototype.postMessage;
    Worker.prototype.postMessage=function(d,...r){if(d?.kind==='speak')window.__spoken.push(d.text);return orig.call(this,d,...r)};
   });
   const plan=p.frameLocator('#db-plan-frame'),f=p.frameLocator('#reader');
   await p.goto(root+'#ot/genesis/1?view=compact&reading=mt');await f.locator('#compact-prose section').first().waitFor();await openNarrationSettings(f);await importGenesisQA(f,root);
   await p.goto(root+'#plans?scope=bible&order=canonical&start=2027-01-01&days=365&day=1');
   await plan.locator('#play-day').waitFor({state:'visible',timeout:30000});
   await plan.locator('#play-day').click({timeout:30000});
   await f.locator('#db-plan-listening').waitFor({timeout:30000});
   await f.locator('#db-ot-listen').getByText(/Playing Gen 1:1 · Darethehair/).waitFor({state:'attached',timeout:30000});
   assert.equal(await f.locator('#db-settings').evaluate(n=>n.open),false,'Healthy plan narration begins with Settings collapsed');
   assert.match(await f.locator('#db-plan-listening').innerText(),/Day audio 1 \/ [2-9]/);
   // Use actual decoded audio but shorten the test by dispatching the last
   // verse ends. The normal player owns the queue and status transitions.
   const d=f.locator('#db-ot-listen'),a=d.locator('audio');
   await f.locator('body.db-plan-compact').waitFor();
   assert.equal(await f.locator('#db-plan-compact .db-plan-verse').count(),31);
   assert.equal(await f.locator('#db-plan-compact .db-audio-current[data-verse-id="mt/wlc/Gen/1/1"]').count(),1);
   await playback(f,'Pause').click();
   const paused=await a.evaluate(n=>({src:n.src,time:n.currentTime,paused:n.paused}));
   assert.equal(paused.paused,true);
   const planRange=await f.locator('#db-plan-listening').innerText();
   await openSettings(f);
   await f.locator('[data-view="chapter"]').click();
   assert.equal(await f.locator('#db-plan-compact').isVisible(),false);
   assert.equal(await f.locator('body.range-mode').count(),1);
   assert.equal(await f.locator('#chapter-heading').innerText(),'Genesis 1:1-31');
   await f.locator('[data-view="compact"]').click();
   assert.equal(await f.locator('#db-plan-compact .db-plan-verse').count(),31);
   assert.equal(await f.locator('#db-plan-listening').innerText(),planRange);
   assert.equal(await f.locator('#db-plan-compact .db-audio-current[data-verse-id="mt/wlc/Gen/1/1"]').count(),1);
   assert.deepEqual(await a.evaluate(n=>({src:n.src,time:n.currentTime,paused:n.paused})),paused);
   await playback(f,'Resume').click();
   console.log(width,'PASS OT defaults Compact; changing Chapter/Compact preserves exact range and paused clip');
   for(let i=1;i<=31;i++){
    await d.getByText(new RegExp('Playing Gen 1:'+i+' · Darethehair')).waitFor({state:'attached',timeout:20000});
    await a.evaluate(n=>n.dispatchEvent(new Event('ended')));
   }
   await f.locator('#db-plan-listening').getByText(/Day audio 2 \/ /).waitFor({timeout:30000});
   const nextOT=f.locator('#db-ot-listen');
   await nextOT.getByText(/selected recorded voice is not ready for this passage/).waitFor({timeout:30000});
   await nextOT.locator('[data-audio-region=delivery]').getByText('Unavailable',{exact:true}).waitFor();
   assert.equal(await p.evaluate(()=>window.__spoken.length),0,'No silent narrator substitution at plan boundary');
   await nextOT.getByRole('combobox',{name:'Narrator'}).selectOption('');
   await playback(f,'Narrate').click();
   await nextOT.getByText(/Playing Gen 2:/).waitFor({timeout:30000});
   await f.locator('#db-plan-listening').getByRole('button',{name:'Return to plan'}).click();
   await plan.locator('#pages .prose').first().waitFor({timeout:30000});
   assert.equal(await plan.locator('#read').innerText(),'Mark day read');
   console.log(width,'PASS day queue advances and returns without marking read');
   // Use a partial chapter plan, not Genesis 1:1-31, to catch the original
   // accidental full-chapter expansion regardless of the display mode.
   await p.goto(root+'#ot/genesis/1?view=compact&reading=mt');await f.locator('#compact-prose section').first().waitFor();await openSettings(f);if(!await f.locator('#db-ot-listen').evaluate(n=>n.open))await openNarrationSettings(f);await f.locator('#db-ot-listen').getByLabel('Narrator').selectOption(qaGenesisVoice);
   await p.goto(root+'#plans?scope=ot&order=canonical&start=2027-01-01&days=1500&day=1');
   const title=await plan.locator('#pages .prose h3 a').first().innerText({timeout:30000});
   const range=title.match(/Genesis 1:1–(\d+)/);assert.ok(range&&+range[1]<31,title);
   await plan.locator('#play-day').click({timeout:30000});
   await f.locator('#db-plan-compact').waitFor({timeout:30000});
   await f.locator('#db-ot-listen').getByText(/Playing Gen 1:1 · Darethehair/).waitFor({state:'attached',timeout:30000});
   assert.equal(await f.locator('#db-settings').evaluate(n=>n.open),false,'Healthy plan narration begins with Settings collapsed');
   assert.equal(await f.locator('#db-plan-compact .db-plan-verse').count(),+range[1]);
   await playback(f,'Pause').click();
   await openSettings(f);
   await f.locator('[data-view="chapter"]').click();
   await f.locator('[data-view="compact"]').click();
   assert.equal(await f.locator('#db-plan-compact .db-plan-verse').count(),+range[1]);
   assert.match(await f.locator('#db-plan-listening').innerText(),new RegExp('Genesis 1:1-'+range[1]));
   await playback(f,'Resume').click();
   await f.locator('#db-plan-listening').getByRole('button',{name:'Return to plan'}).click();
   console.log(width,'PASS partial OT range stays partial after pause and mode toggles');
   // NT uses its existing chosen prerecorded narrator and exact native range.
   // The intercepted Opus is only a QA fixture; requested filenames prove routing.
   const clip=await (await p.request.get(root+'ot-recorded-pilot/001.opus')).body(),ntRequests=[];
   await p.route('**/DGTBible-Audio/dgt-audio-24k/**',r=>{
    const url=r.request().url();
    if(url.includes('availability.json'))return r.fulfill({json:{version:1,files:Array.from({length:25},(_,i)=>'slot-02/Matt/001/'+String(i+1).padStart(3,'0')+'.opus')},headers:{'Access-Control-Allow-Origin':'*'}});
    ntRequests.push(url);return r.fulfill({body:clip,contentType:'audio/ogg',headers:{'Access-Control-Allow-Origin':'*'}});
   });
   await p.evaluate(()=>localStorage.setItem('lab-narrator','02'));
   await p.goto(root+'#plans?scope=nt&order=canonical&start=2027-01-01&days=365&day=1');
   await plan.locator('#play-day').click({timeout:30000});
   await f.locator('#db-plan-listening').getByText(/Day audio 1 \/ .*Matthew 1:1-25/).waitFor({timeout:30000});
   await p.waitForFunction(()=>{const d=document.querySelector('#reader').contentDocument;return d.querySelector('#audioPlay')?.textContent==='Pause'&&d.querySelector('#audioSummary')?.textContent.includes('Matthew 1:1')},{},{timeout:30000});
   assert.ok(ntRequests.some(u=>u.endsWith('/slot-02/Matt/001/001.opus')));
   assert.equal(await f.locator('#db-settings').evaluate(n=>n.open),false,'Healthy NT day narration leaves Settings collapsed');
   assert.equal(await f.locator('#audioPassage').inputValue(),'Matthew 1:1-25');
   await f.locator('body.db-plan-compact').waitFor();
   assert.equal(await f.locator('#rangeReading .db-plan-verse').count(),25);
   await playback(f,'Pause').click();
   const ntAudio=await f.locator('#recordedAudio').evaluate(a=>({src:a.src,time:a.currentTime,paused:a.paused}));
   await openSettings(f);
   await f.locator('[data-mode="chapter"]').click();
   assert.equal(await f.locator('#rangeView').isVisible(),true);
   await f.locator('[data-mode="compact"]').click();
   assert.equal(await f.locator('#rangeReading .db-plan-verse').count(),25);
   assert.equal(await f.locator('#rangeReading .audio-current').count(),1);
   assert.equal(await f.locator('#audioPassage').inputValue(),'Matthew 1:1-25');
   assert.deepEqual(await f.locator('#recordedAudio').evaluate(a=>({src:a.src,time:a.currentTime,paused:a.paused})),ntAudio);
   await playback(f,'Resume').click();
   console.log(width,'PASS NT mode toggle preserves paused exact range and clip');
   await f.locator('#db-plan-listening').getByRole('button',{name:'Return to plan'}).click();
   await plan.locator('#read').getByText('Mark day read',{exact:true}).waitFor({timeout:30000});
   console.log(width,'PASS NT plan uses selected prerecorded narrator and exact range');
   if(width===390){
    // An incomplete prerecorded range must not silently move to the next.
    const fail=await browser.newContext({viewport:{width,height:800},serviceWorkers:'block'});
    try{
     const q=await fail.newPage();await q.addInitScript(()=>localStorage.setItem('lab-narrator','02'));
     await q.route('**/DGTBible-Audio/dgt-audio-24k/**',r=>r.request().url().includes('availability.json')
      ?r.fulfill({json:{version:1,files:['slot-02/Matt/001/001.opus']},headers:{'Access-Control-Allow-Origin':'*'}})
      :r.fulfill({body:clip,contentType:'audio/ogg',headers:{'Access-Control-Allow-Origin':'*'}}));
     await q.goto(root+'#plans?scope=nt&order=canonical&start=2027-01-01&days=100&day=1');
     await q.frameLocator('#db-plan-frame').locator('#play-day').click({timeout:30000});
     const rf=q.frameLocator('#reader');await rf.locator('#db-plan-listening').waitFor({timeout:30000});
     await rf.locator('#audioSummary').getByText(/Matthew 1:1/).waitFor({state:'attached',timeout:30000});
     await rf.locator('#recordedAudio').evaluate(a=>a.dispatchEvent(new Event('ended')));
     await rf.locator('#audioStatus').getByText(/Playback finished.*Skipped/).waitFor({state:'attached',timeout:30000});
     assert.match(await rf.locator('#db-plan-listening').innerText(),/Day audio 1 \/ /);
     await rf.locator('#db-plan-listening').getByRole('button',{name:'Return to plan'}).click();
     await q.frameLocator('#db-plan-frame').locator('#read').getByText('Mark day read',{exact:true}).waitFor({timeout:30000});
     console.log('PASS incomplete NT recording halts day queue without marking read');
    }finally{await fail.close()}
   }
   // LXX must not substitute recorded MT even when preferred.
   await p.goto(root+'#plans?scope=ot&order=canonical&start=2027-01-01&days=365&day=1&witness=lxx');
   await plan.locator('#witness').selectOption('lxx');await p.evaluate(()=>window.__spoken=[]);await plan.locator('#play-day').click({timeout:30000});
   await f.locator('#db-plan-listening').waitFor({timeout:30000});
   const read=f.locator('#db-ot-listen').getByRole('combobox',{name:'Read aloud'});
   assert.equal(await read.inputValue(),'english-lxx');
   const lxxPanel=f.locator('#db-ot-listen');
   await lxxPanel.locator('[data-audio-region=delivery]').getByText('Unavailable',{exact:true}).waitFor();
   assert.equal(await p.evaluate(()=>window.__spoken.length),0);
   await lxxPanel.getByRole('combobox',{name:'Narrator'}).selectOption('');
   await playback(f,'Narrate').click();
   await p.waitForFunction(()=>window.__spoken.length>=2,{},{timeout:30000});
   assert.match((await p.evaluate(()=>window.__spoken))[1],/unseen and unprepared/);
   await f.locator('#db-plan-listening').getByRole('button',{name:'Return to plan'}).click();
   console.log(width,'PASS LXX plan sends its own text to the live engine');
   // Simulate the native verse highlighting and pre-existing scroll that
   // placed part of a compact verse beneath the sticky unified toolbar.
   await p.goto(root+'#nt/revelation/12?view=compact');
   await f.locator('#compact-v12').waitFor({timeout:30000});
   await f.locator('#db-reading-bar').waitFor();
   const metrics=await f.locator('#compact-v12').evaluate(async n=>{
    const d=n.ownerDocument,w=d.defaultView,bar=d.getElementById('db-reading-bar');
    d.getElementById('audioScroll').checked=true;
    d.getElementById('audioPlay').textContent='Pause'; // simulated active native player
    w.scrollTo({top:w.scrollY+n.getBoundingClientRect().top-8,behavior:'instant'});
    n.classList.add('audio-current');n.setAttribute('aria-current','true');
    await new Promise(r=>w.requestAnimationFrame(()=>w.requestAnimationFrame(r)));
    return {top:n.getBoundingClientRect().top,bottom:bar.getBoundingClientRect().bottom};
   });
   assert.ok(metrics.top>=metrics.bottom+10,JSON.stringify(metrics));
   console.log(width,'PASS Revelation compact active verse below sticky bar',metrics);
   // Re-render a paused native mark, with the user's own scroll position.
   const pausedScroll=await f.locator('#compact-v12').evaluate(async n=>{
    const d=n.ownerDocument,w=d.defaultView,play=d.getElementById('audioPlay');
    play.textContent='Resume';w.scrollTo({top:0,behavior:'instant'});
    const frame=()=>new Promise(r=>w.requestAnimationFrame(()=>w.requestAnimationFrame(r)));
    await frame();const before=w.scrollY;
    const rebuilt=n.cloneNode(true);n.replaceWith(rebuilt);await frame();
    return {before,after:w.scrollY,marked:rebuilt.classList.contains('audio-current')};
   });
   assert.equal(pausedScroll.after,pausedScroll.before,JSON.stringify(pausedScroll));assert.ok(pausedScroll.marked);
   console.log(width,'PASS paused NT repaint preserves manual scroll and mark');
  }finally{await c.close()}
 }
}


