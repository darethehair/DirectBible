// One worker request at a time. Bounded decoded-audio lookahead. Web Audio
// schedules the next buffer at the prior buffer's end when ready; if late,
// record the scheduling gap. No persistent verse audio.
export const LOOKAHEAD=3;
export function nextGeneration(index,length,queued,inflight){
 if(inflight!==null)return null;
 for(let i=index;i<Math.min(length,index+1+LOOKAHEAD);i++)if(!queued.has(i))return i;
 return null;
}
export class ChapterPlayer{
 constructor({send,update,idle,contextFactory=()=>new AudioContext()}){
  Object.assign(this,{send,update,idle,contextFactory});this.active=false;this.inflight=null;this.queue=new Map();this.serial=0;
 }
 snapshot(){
  const s=this.stats||{played:0,generated:0,genMs:0,audioSec:0,gaps:0,gapSec:0,startup:null,skipped:0};
  return {...s,active:this.active,paused:this.paused||false,index:this.index??0,buffered:[...this.queue.keys()].filter(i=>i>this.index).length,inflight:this.inflight,phase:this.phase||'Ready',length:this.rows?.length||0};
 }
 emit(){this.update(this.snapshot())}
 async start(rows,options){
  if(this.active||this.inflight!==null)return;
  this.rows=rows;this.options=options;this.index=0;this.queue.clear();this.current=null;this.next=null;this.inflight=null;this.paused=false;this.active=true;this.phase='Starting audio…';this.serial++;
  this.stats={played:0,generated:0,genMs:0,audioSec:0,gaps:0,gapSec:0,startup:null,skipped:0};
  this.startedAt=performance.now();this.previousEnd=null;this.initial=true;
  this.emit();
  const serial=this.serial;
  let timer;
  try{
   this.ctx=this.contextFactory();
   await Promise.race([this.ctx.resume(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Audio output could not start. Check browser audio permissions and audio device.')),15000)})]);
   if(!this.active||this.serial!==serial)return;
   if(this.ctx.state!=='running')throw Error('Audio output is not running: '+this.ctx.state);
   this.phase='Preparing first verses…';this.pump()
  }catch(e){if(this.active&&this.serial===serial)this.fail(e.message)}finally{clearTimeout(timer)}
 }
 pump(){
  if(!this.active||this.paused){this.emit();return;}
  // A buffer already playing/scheduled is no longer in queue. Mark it
  // present so it cannot be generated twice.
  const held=new Map(this.queue);if(this.current)held.set(this.current.index,true);if(this.next)held.set(this.next.index,true);
  const i=nextGeneration(this.index,this.rows.length,held,this.inflight);
  if(i!==null){
   this.inflight=i;
   try{this.send(this.rows[i],this.options)}catch(e){this.inflight=null;this.fail(e.message);return}
  }
  this.playIfReady();this.emit();
 }
 accept(m){
  const i=this.inflight;this.inflight=null;
  if(!this.active){this.idle();this.emit();return;}
  if(i===null){this.fail('Unexpected verse response');return;}
  try{
   const samples=new Float32Array(m.samples),rate=m.rate;
   if(!samples.length||!Number.isFinite(rate)||rate<=0||!samples.every(Number.isFinite)||!samples.some(x=>Math.abs(x)>1e-5))throw Error('Invalid verse audio');
   const buffer=this.ctx.createBuffer(1,samples.length,rate);buffer.copyToChannel(samples,0);
   this.stats.generated++;this.stats.genMs+=m.ms;this.stats.audioSec+=buffer.duration;
   if(i>=this.index)this.queue.set(i,buffer);
   this.pump();
  }catch(e){this.fail(e.message)}
 }
 reject(message){
  this.inflight=null;
  if(this.active)this.fail(message);else{this.idle();this.emit()}
 }
 makeSource(i,when){
  const buffer=this.queue.get(i);this.queue.delete(i);
  const src=this.ctx.createBufferSource();src.buffer=buffer;src.connect(this.ctx.destination);
  const item={index:i,src,start:when,end:when+buffer.duration};
  const serial=this.serial;src.onended=()=>{if(this.active&&this.serial===serial)this.ended(item)};
  src.start(when);return item;
 }
 playIfReady(){
  if(!this.active||this.paused||!this.ctx)return;
  if(!this.current){
   if(!this.queue.has(this.index)){this.phase=this.initial?'Preparing first verses…':'Waiting for next verse…';return}
   // Initial buffer of two verses (or one at end) prevents a short first
   // verse from immediately starving. Subsequent starts need only one.
   if(this.initial&&this.index+1<this.rows.length&&!this.queue.has(this.index+1))return;
   const at=this.ctx.currentTime+0.025;
   if(this.previousEnd!==null){
    const gap=Math.max(0,at-this.previousEnd);
    if(gap>.04){this.stats.gaps++;this.stats.gapSec+=gap;}
   }
   if(this.stats.startup===null)this.stats.startup=(performance.now()-this.startedAt)/1000+.025;
   this.initial=false;this.current=this.makeSource(this.index,at);this.phase='Playing '+this.rows[this.index].ref;
  }
  // Schedule one following verse in the audio clock, not with a JS timer.
  // If generation finishes late, record the actual scheduled delay.
  const following=this.current.index+1;
  if(!this.next&&following<this.rows.length&&this.queue.has(following)){
   const at=Math.max(this.current.end,this.ctx.currentTime+.015);
   const gap=at-this.current.end;
   this.next=this.makeSource(following,at);
   this.next.gap=gap;
  }
 }
 ended(item){
  if(this.current!==item)return;
  this.stats.played++;this.index=item.index+1;this.previousEnd=item.end;this.current=this.next;this.next=null;
  if(this.index>=this.rows.length){this.finish('Completed');return}
  if(this.current){
   if(this.current.gap>.04){this.stats.gaps++;this.stats.gapSec+=this.current.gap}
   this.phase='Playing '+this.rows[this.index].ref;
  }else this.phase='Waiting for next verse…';
  this.pump();
 }
 async toggle(){
  if(!this.active||!this.ctx)return;
  try{
   if(this.paused){await this.ctx.resume();if(!this.active)return;this.paused=false;this.phase=this.current?'Playing '+this.rows[this.index].ref:'Preparing next verse…';this.pump()}
   else{this.paused=true;await this.ctx.suspend();if(!this.active)return;this.phase='Paused';this.emit()}
  }catch(e){this.fail(e.message)}
 }
 cancelSources(){
  this.serial++;
  for(const item of [this.current,this.next])if(item){item.src.onended=null;try{item.src.stop()}catch{}}
  this.current=this.next=null;
 }
 skip(){
  if(!this.active)return;
  const target=this.index+1;this.stats.skipped++;if(this.next)this.queue.set(this.next.index,this.next.src.buffer);this.cancelSources();this.index=target;this.previousEnd=null;this.initial=false;
  for(const i of this.queue.keys())if(i<target)this.queue.delete(i);
  if(target>=this.rows.length){this.finish('Completed after skip');return}
  this.phase='Skipping to '+this.rows[target].ref;this.pump();
 }
 finish(phase){
  this.active=false;this.cancelSources();this.queue.clear();this.paused=false;this.phase=phase;
  const ctx=this.ctx;this.ctx=null;if(ctx)void ctx.close().catch(()=>{});
  if(this.inflight===null)this.idle();else this.phase+=' · finishing outstanding synthesis';
  this.emit();
 }
 stop(){if(this.active)this.finish('Stopped')}
 fail(message){this.finish('Error: '+message)}
}
