const assert=require('node:assert/strict');
const {firefox}=require('playwright');
(async()=>{
 const browser=await firefox.launch({headless:true,firefoxUserPrefs:{'media.autoplay.default':0}});
 try{
  const context=await browser.newContext(),page=await context.newPage();
  page.on('pageerror',e=>console.error('PAGE ERROR',e.message));
  await page.goto('http://127.0.0.1:8765/');
  await page.locator('#openAudio').click({timeout:120000});
  const ids=await page.locator('#audioNarrator option').evaluateAll(a=>a.map(x=>x.value));
  for(const id of ['01','02','03','04','live-greek'])assert.ok(ids.includes(id));
  await page.locator('#audioNarrator').selectOption('live-greek');
  await page.locator('#audioPassage').fill('John 11:35-36');
  await page.waitForFunction(()=>document.querySelector('#audioAvailability').textContent.includes('2 of 2 verses available'),{},{timeout:30000});
  await page.locator('#audioRate').selectOption('0.75');
  await page.locator('#audioPlay').click();
  async function waitPlaying(ref){
   try{await page.waitForFunction(ref=>{const a=document.querySelector('#recordedAudio');return !a.paused&&document.querySelector('#audioSummary').textContent.includes(ref)&&!!document.querySelector('.audio-current')},ref,{timeout:300000});}
   catch(e){throw Error('Waiting for '+ref+': '+await page.locator('#audioStatus').innerText()+' '+e.message)}
  }
  await waitPlaying('John 11:35');
  await page.locator('#audioPlay').click();
  await page.waitForFunction(()=>document.querySelector('#recordedAudio').paused);
  await page.locator('#audioPlay').click();
  await waitPlaying('John 11:35');
  await waitPlaying('John 11:36');
  await page.waitForFunction(()=>document.querySelector('#audioStatus').textContent.includes('Playback finished'),{},{timeout:120000});
  await page.locator('#audioPassage').fill('John 11:35');
  await page.locator('#audioPlay').click();
  await waitPlaying('John 11:35');
  await page.locator('#audioStop').click();
  assert.match(await page.locator('#audioStatus').innerText(),/Playback stopped/);
  await page.locator('#audioNarrator').selectOption('02');
  assert.equal(await page.locator('#audioNarrator').inputValue(),'02');
  console.log('PASS: real Greek range playback, highlighting, pause, resume, completion, stop and preserved narrator selection.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});