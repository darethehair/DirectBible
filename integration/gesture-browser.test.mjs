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
 async function expectRoute(p,re){await p.waitForURL(re,{timeout:20000});}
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
   await surface.evaluate(n=>n.scrollIntoView({block:'start'}));t=await pos(surface);
   await swipe(p,t.x-67,t.y,140,2);await expectRoute(p,new RegExp('#'+ed+'/'+book+'/2/3(?:[?]|$)'));
   await surface.evaluate(n=>n.scrollIntoView({block:'start'}));t=await pos(surface);const old=p.url();
   await swipe(p,t.x,t.y,25,2);await p.waitForTimeout(220);assert.equal(p.url(),old,'short movement should not navigate');
   await swipe(p,t.x,t.y,3,-140);await p.waitForTimeout(220);assert.equal(p.url(),old,'vertical scroll must not navigate');
   await surface.evaluate(n=>n.scrollIntoView({block:'start'}));t=await pos(surface);await swipe(p,t.x+70,t.y,-120,125);await p.waitForTimeout(220);assert.equal(p.url(),old,'diagonal/vertical-dominant movement must not navigate');
   assert.ok(await f.locator('body').evaluate(n=>n.ownerDocument.defaultView.scrollY)>0);
   // Settings switches remain clickable, disabling gestures in both readers.
   if(!await settings.evaluate(n=>n.open))await settings.locator(':scope > summary').click();
   await f.locator('#db-gesture-navigation').uncheck();assert.equal(await f.locator('#db-gesture-navigation').isChecked(),false);
   await settings.locator(':scope > summary').click();await surface.evaluate(n=>n.scrollIntoView({block:'start'}));t=await pos(surface);
   await swipe(p,t.x+60,t.y,-132,0);await p.waitForTimeout(220);assert.equal(p.url(),old,'disabled touch gesture');
   // Explicit arrows remain active when gesture navigation is disabled.
   await f.locator('#db-next').click();await expectRoute(p,new RegExp('#'+ed+'/'+book+'/2/4(?:[?]|$)'));
   if(!await settings.evaluate(n=>n.open))await settings.locator(':scope > summary').click();await f.locator('#db-gesture-navigation').check();
   await p.close();
   const d=await open(desktop,'#'+ed+'/'+book+'/2/3'+(ed==='ot'?'?reading=mt':''),ed);
   const rect=await d.surface.boundingBox();const mouse={x:rect.x-24,y:Math.max(100,Math.min(350,rect.y+100))};
   assert.ok(mouse.x>30);
   await drag(d.p,mouse,-125,0);await expectRoute(d.p,new RegExp('#'+ed+'/'+book+'/2/4(?:[?]|$)'));
   await d.surface.evaluate(n=>n.scrollIntoView({block:'start'}));const r2=await d.surface.boundingBox();
   await drag(d.p,{x:r2.x+r2.width+24,y:mouse.y},125,0);await expectRoute(d.p,new RegExp('#'+ed+'/'+book+'/2/3(?:[?]|$)'));
   const textNode=d.surface.locator(ed==='nt'?'.align-token':'.study-card [data-occurrence-id],.study-card .word-token,.study-card .token,.study-card p,.study-card h1').first();
   await textNode.scrollIntoViewIfNeeded();const b=await textNode.boundingBox();assert.ok(b);
   const url=d.p.url();await drag(d.p,{x:b.x+b.width/2,y:b.y+b.height/2},100,0);await d.p.waitForTimeout(220);assert.equal(d.p.url(),url,'text drag must not change passage');
   await d.p.close();
   console.log(ed,'PASS touch next/previous/short/vertical/disabled, explicit arrows, desktop gutter drag and text protection');
  }
  for(const [ed,book] of [['nt','john'],['ot','genesis']]){
   const a=await open(touch,'#'+ed+'/'+book+'/2?view=compact'+(ed==='ot'?'&reading=mt':''),ed),t=await pos(a.surface);
   const before=await a.f.locator('body').evaluate(n=>n.ownerDocument.defaultView.scrollY);
   await swipe(a.p,t.x,t.y,0,-150);await a.p.waitForTimeout(250);
   assert.ok(await a.f.locator('body').evaluate(n=>n.ownerDocument.defaultView.scrollY)>before+20,'vertical chapter scrolling remains available');
   await a.surface.evaluate(n=>n.scrollIntoView({block:'start'}));const fresh=await pos(a.surface);
   await swipe(a.p,fresh.x+67,fresh.y,-140,2);await expectRoute(a.p,new RegExp('#'+ed+'/'+book+'/3(?:[?]|$)'));
   await a.p.close();console.log(ed,'PASS swipe follows chapter navigation in compact mode');
  }
  const a=await open(touch,'#ot/isaiah/1/2?witnesses=mt,lxx,scroll&scrollphoto=on','ot');
  const scroll=a.f.locator('[data-isaiah-id="mt/wlc/Isa/1/2"]');await scroll.waitFor({timeout:30000});await scroll.scrollIntoViewIfNeeded();const photo=scroll.locator("img").first();await photo.waitFor({timeout:30000});await photo.scrollIntoViewIfNeeded();
  const r=await photo.boundingBox(),old=a.p.url();assert.ok(r.width>150);const x=Math.min(345,r.x+r.width*.8),y=Math.max(80,Math.min(740,r.y+r.height/2));
  await swipe(a.p,x,y,-125,0);await a.p.waitForTimeout(250);assert.equal(a.p.url(),old,'manuscript swipe must not navigate');
  await a.p.close();console.log('PASS Great Isaiah Scroll photograph retains its touch interaction');
 }finally{await touch.close();await desktop.close()}
}
