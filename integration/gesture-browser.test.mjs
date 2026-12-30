import assert from 'node:assert/strict';
export async function verifyReaderGestures(browser,root){
 // A short phone viewport keeps the study scroll test meaningful after the compact toolbar releases vertical space.
 const touch=await browser.newContext({viewport:{width:390,height:650},hasTouch:true,isMobile:true,serviceWorkers:'block'});
 const desktop=await browser.newContext({viewport:{width:1280,height:850},serviceWorkers:'block'});
 async function open(ctx,hash,ed){
  const p=await ctx.newPage();await p.goto(root+hash);
  const f=p.frameLocator('#reader');await f.locator('#db-reading-bar').waitFor({timeout:60000});
  const settings=f.locator('#db-settings');if(await settings.evaluate(n=>n.open))await settings.locator(':scope > summary').click();
  const surface=f.locator(ed==='nt'?'#studyView:visible,#chapterView:visible,#compactView:visible,#rangeView:visible,#chronologicalView:visible':'#passages:visible').first();
  await surface.waitFor();await p.waitForFunction(()=>location.hash.startsWith('#'+(location.hash.includes('/john/')?'nt':'ot')+'/')&&!!document.querySelector('#reader')?.contentDocument?.querySelector('#db-next:not(:disabled)'));
  await surface.evaluate(n=>n.scrollIntoView({block:'start'}));
  await p.waitForTimeout(350);return {p,f,settings,surface};
 }
 // Route state alone can precede the asynchronous native reader paint.
 async function expectRoute(p,re){
  await p.waitForURL(re,{timeout:20000});
  await p.waitForFunction(()=>{
   const m=location.hash.match(/^#(nt|ot)\/(john|genesis)\/(\d+)(?:\/(\d+))?/),d=document.querySelector('#reader')?.contentDocument;
   if(!m||!d)return false;const nt=m[1]==='nt',name=nt?'John':'Genesis',chapter=m[3],verse=m[4];
   const visible=n=>!!n?.getClientRects().length;
   if(verse){
    if(nt){const r=d.querySelector('#reference');return visible(r)&&r.textContent.trim()===name+' '+chapter+':'+verse&&!!d.querySelector('#studyView .align-token')}
    return [...d.querySelectorAll('.study-card:not([hidden]) section[data-verse-id]')].some(n=>visible(n)&&n.dataset.verseId==='mt/wlc/Gen/'+chapter+'/'+verse);
   }
   const h=d.querySelector(nt?'#compactHeading':'#chapter-heading'),reading=d.querySelector(nt?'#compactReading':'#compact-prose');
   return visible(h)&&h.textContent.trim()===name+' '+chapter&&visible(reading)&&reading.textContent.trim().length>20;
  },null,{timeout:20000});
 }
 // A real vertical swipe may have momentum after touchend. Let the reader
 // settle, then align the actual visible card without starting another
 // gesture during native scrolling (which correctly cancels navigation).
 async function align(surface){
  await surface.evaluate(async n=>{
   const w=n.ownerDocument.defaultView;let last=w.scrollY,stable=0;
   for(let i=0;i<80&&stable<5;i++){await new Promise(r=>w.setTimeout(r,50));const now=w.scrollY;stable=Math.abs(now-last)<1?stable+1:0;last=now}
   if(stable<5)throw Error('Reading scroll did not settle');
   n.scrollIntoView({block:'start',behavior:'instant'});
   await new Promise(r=>w.requestAnimationFrame(()=>w.requestAnimationFrame(r)));
  });
 }
 async function pos(surface,which='center'){
  const r=await surface.boundingBox();assert.ok(r&&r.width>180&&r.height>100);
  const vy=Math.max(85,Math.min(360,r.y+130));
  return {x:which==='left'?r.x+4:which==='right'?r.x+r.width-4:r.x+r.width/2,y:vy};
 }
 async function swipe(p,x,y,dx,dy){
  const c=await p.context().newCDPSession(p),point=(x,y)=>[{x,y,id:1}];
  try{await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:point(x,y)});
   for(let i=1;i<=7;i++){await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:point(x+dx*i/7,y+dy*i/7)});await p.waitForTimeout(16)}
   await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }finally{await c.detach()}
 }
 async function drag(p,start,dx,dy){await p.mouse.move(start.x,start.y);await p.mouse.down();await p.mouse.move(start.x+dx,start.y+dy,{steps:8});await p.mouse.up();}
 try{
  for(const [ed,book] of [['nt','john'],['ot','genesis']]){
   const a=await open(touch,'#'+ed+'/'+book+'/2/3'+(ed==='ot'?'?reading=mt':''),ed);
   const {p,f,settings,surface}=a;let t=await pos(surface,'center');
   await swipe(p,t.x+67,t.y,-140,2);await expectRoute(p,new RegExp('#'+ed+'/'+book+'/2/4(?:[?]|$)'));
   await align(surface);t=await pos(surface);
   await swipe(p,t.x-67,t.y,140,2);await expectRoute(p,new RegExp('#'+ed+'/'+book+'/2/3(?:[?]|$)'));
   await align(surface);t=await pos(surface);const old=p.url();
   await swipe(p,t.x,t.y,25,2);await p.waitForTimeout(220);assert.equal(p.url(),old,'short movement should not navigate');
   // Measure the actual vertical swipe before the following diagonal gesture.
   // Keep both touch endpoints inside the viewport: a swipe starting near the
   // previous top-aligned card could otherwise leave the screen at y < 0.
   await align(surface);
   const vertical=await surface.evaluate(n=>{const d=n.ownerDocument,w=d.defaultView,r=n.getBoundingClientRect(),top=Math.max(r.top,65),bottom=Math.min(r.bottom,w.innerHeight-12);return {x:r.left+r.width/2,y:Math.min(bottom-12,Math.max(top+160,190)),before:w.scrollY,remaining:d.documentElement.scrollHeight-w.innerHeight-w.scrollY}});
   assert.ok(vertical.remaining>30&&vertical.y>155,'Study viewport must have room for a real vertical scroll');
   await swipe(p,vertical.x,vertical.y,3,-120);
   await p.waitForFunction(before=>document.querySelector('#reader')?.contentWindow?.scrollY>before+8,vertical.before,{timeout:10000});
   assert.equal(p.url(),old,'vertical scroll must not navigate');
   await align(surface);t=await pos(surface);await swipe(p,t.x+70,t.y,-120,125);await p.waitForTimeout(220);assert.equal(p.url(),old,'diagonal/vertical-dominant movement must not navigate');
   // Settings switches remain clickable, disabling gestures in both readers.
   if(!await settings.evaluate(n=>n.open))await settings.locator(':scope > summary').click();
   await f.locator('#db-gesture-navigation').uncheck();assert.equal(await f.locator('#db-gesture-navigation').isChecked(),false);
   await settings.locator(':scope > summary').click();await align(surface);t=await pos(surface);
   await swipe(p,t.x+60,t.y,-132,0);await p.waitForTimeout(220);assert.equal(p.url(),old,'disabled touch gesture');
   // Explicit arrows remain active when gesture navigation is disabled.
   await f.locator('#db-next').click();await expectRoute(p,new RegExp('#'+ed+'/'+book+'/2/4(?:[?]|$)'));
   if(!await settings.evaluate(n=>n.open))await settings.locator(':scope > summary').click();await f.locator('#db-gesture-navigation').check();
   await p.close();
   const d=await open(desktop,'#'+ed+'/'+book+'/2/3'+(ed==='ot'?'?reading=mt':''),ed);
   const rect=await d.surface.boundingBox();const mouse={x:rect.x-24,y:Math.max(100,Math.min(350,rect.y+100))};
   assert.ok(mouse.x>30);
   await drag(d.p,mouse,-125,0);await expectRoute(d.p,new RegExp('#'+ed+'/'+book+'/2/4(?:[?]|$)'));
   await align(d.surface);const r2=await d.surface.boundingBox();
   await drag(d.p,{x:r2.x+r2.width+24,y:mouse.y},125,0);await expectRoute(d.p,new RegExp('#'+ed+'/'+book+'/2/3(?:[?]|$)'));
   const textNode=d.surface.locator(ed==='nt'?'.align-token':'.study-card [data-occurrence-id],.study-card .word-token,.study-card .token,.study-card p,.study-card h1').first();
   await textNode.scrollIntoViewIfNeeded();const b=await textNode.boundingBox();assert.ok(b);
   const url=d.p.url();await drag(d.p,{x:b.x+b.width/2,y:b.y+b.height/2},100,0);await d.p.waitForTimeout(220);assert.equal(d.p.url(),url,'text drag must not change passage');
   await d.p.close();
   console.log(ed,'PASS touch next/previous/short/vertical/disabled, explicit arrows, desktop gutter drag and text protection');
  }
  for(const [ed,book] of [['nt','john'],['ot','genesis']]){
   const a=await open(touch,'#'+ed+'/'+book+'/2?view=compact'+(ed==='ot'?'&reading=mt':''),ed),t=await pos(a.surface);
   await align(a.surface);
   const vertical=await a.surface.evaluate(n=>{const w=n.ownerDocument.defaultView,r=n.getBoundingClientRect();return {x:r.left+r.width/2,y:Math.min(r.bottom-12,w.innerHeight-12,Math.max(r.top+170,200)),before:w.scrollY}});
   assert.ok(vertical.y>170,'Chapter swipe endpoints must stay on screen');
   const initial=a.p.url();await swipe(a.p,vertical.x,vertical.y,0,-150);
   await a.p.waitForFunction(before=>document.querySelector('#reader')?.contentWindow?.scrollY>before+20,vertical.before,{timeout:10000});
   assert.equal(a.p.url(),initial,'vertical chapter scrolling must not navigate');
   await align(a.surface);const fresh=await pos(a.surface);
   // Source/connection markers extend the inline verse controls. A fixed
   // coordinate can land on a button (which correctly blocks swipes).
   // Choose real, visible compact prose and preserve the same gesture distance.
   const start=await a.p.evaluate(({x,y})=>{const f=document.querySelector('#reader'),r=f.getBoundingClientRect(),d=f.contentDocument,selector='#compactReading,#compact-prose',area=d.querySelector(selector);if(!area?.getClientRects().length)return null;
    const interactive='a,button,input,select,textarea,label,summary,details,dialog,[role=button],[role=dialog],img,svg,canvas';
    const boxes=[...area.querySelectorAll(interactive)].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect());
    // Chromium touch-target adjustment can retarget a tap to a nearby button
    // even when elementFromPoint identifies prose. Keep a real clearance.
    let best=null;for(let yy=Math.max(90,y-40);yy<Math.min(innerHeight-40,y+260);yy+=10)for(let xx=180;xx<innerWidth-35;xx+=12){const px=xx-r.x,py=yy-r.y,t=d.elementFromPoint(px,py);if(!t||!area.contains(t)||t.closest(interactive))continue;const clearance=Math.min(1000,...boxes.map(b=>Math.hypot(Math.max(b.left-px,0,px-b.right),Math.max(b.top-py,0,py-b.bottom))));if(clearance>=35&&(!best||clearance>best.clearance))best={x:xx,y:yy,clearance};}return best;},{x:fresh.x+67,y:fresh.y});
   assert.ok(start,'A visible noninteractive compact Scripture point is required');
   await swipe(a.p,start.x,start.y,-140,2);await expectRoute(a.p,new RegExp('#'+ed+'/'+book+'/3(?:[?]|$)'));
   await a.p.close();console.log(ed,'PASS swipe follows chapter navigation in compact mode');
  }
  const a=await open(touch,'#ot/isaiah/1/2?witnesses=mt,lxx,scroll&scrollphoto=on','ot');
  const scroll=a.f.locator('[data-isaiah-id="mt/wlc/Isa/1/2"]');await scroll.waitFor({timeout:30000});await scroll.scrollIntoViewIfNeeded();const photo=scroll.locator("img").first();await photo.waitFor({timeout:30000});await photo.scrollIntoViewIfNeeded();
  const r=await photo.boundingBox(),old=a.p.url();assert.ok(r.width>150);const x=Math.min(345,r.x+r.width*.8),y=Math.max(80,Math.min(a.p.viewportSize().height-20,r.y+r.height/2));
  await swipe(a.p,x,y,-125,0);await a.p.waitForTimeout(250);assert.equal(a.p.url(),old,'manuscript swipe must not navigate');
  await a.p.close();console.log('PASS Great Isaiah Scroll photograph retains its touch interaction');
 }finally{await touch.close();await desktop.close()}
}
