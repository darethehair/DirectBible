const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const index=JSON.parse(fs.readFileSync('geography/generated/nt-index.json'));
const romeLink=index.verseLinks['acts.28.16'].find(l=>index.places[l.id].name==='Rome');
assert(romeLink);
const base='http://127.0.0.1:8765/';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({serviceWorkers:'block'});
  await page.route('https://s3.amazonaws.com/**',r=>r.abort());
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'#acts.28.16');
  const mapLink=page.getByRole('link',{name:'Map: Rome',exact:true});
  await mapLink.waitFor({timeout:30000});
  const href=await mapLink.getAttribute('href');
  assert(href.includes(romeLink.id)&&href.includes('acts.28.16'));
  await mapLink.click();
  const frame=page.frameLocator('#geographyFrame');
  await frame.locator('#map[data-place-name="Rome"]').waitFor({timeout:20000});
  assert.equal(await frame.locator('#detail h2').textContent(),'Rome');
  assert(await frame.locator('#map .place').count()>0,'Rome marker must be in view');
  const grid=frame.locator('#coordinateGridLayer'),toggle=frame.getByRole('checkbox',{name:'Coordinate grid'});
  assert.equal(await toggle.isChecked(),false);
  assert.equal(await grid.locator('line').count(),0);
  await toggle.check();
  assert(await grid.locator('line').count()>0,'Grid must be drawn');
  assert(await grid.locator('text').count()>0,'Grid must have degree labels');
  const localInterval=Number(await grid.getAttribute('data-interval'));
  assert(localInterval>0);
  const center=await frame.locator('#map').boundingBox();
  await page.mouse.move(center.x+center.width*.5,center.y+center.height*.5);
  const readout=await frame.locator('#coordinateReadout').textContent();
  assert(/\d+\.\d{4}°N, \d+\.\d{4}°E/.test(readout),'Cursor coordinates must be geographic: '+readout);
  const copy=frame.getByRole('button',{name:/Copy coordinates:/}).first();
  assert(/^\d+\.\d{5}, \d+\.\d{5}$/.test(await copy.textContent()));
  await frame.locator('#wide').click();
  assert(Number(await grid.getAttribute('data-interval'))>localInterval,'Wide grid must use coarser degree intervals');
  await toggle.uncheck();
  assert.equal(await grid.locator('line').count(),0);
  assert(await frame.locator('#coordinateReadout').isHidden());
  await frame.locator('#locate').click();
  console.log('Coordinate grid: off by default, labeled adaptive intervals, pointer coordinates, candidate copy control and toggle verified.');
  await frame.locator('#wideRelief[data-loaded="true"]').waitFor({state:'attached',timeout:20000});
  await frame.getByRole('button',{name:'Wide',exact:true}).click();
  assert(await frame.locator('#wideRelief').isVisible(),'Wide relief must be visible');
  assert(await frame.locator('#map .place').count()>0,'Rome marker must remain visible in wide view');
  await page.goto(base+'#acts.19.40');
  await page.waitForFunction(()=>document.querySelector('#studyPosition')?.textContent.includes('19:40'));
  assert.equal(await page.getByRole('link',{name:'Map: Rome',exact:true}).count(),0);
  await page.goto(base+'#revelation.1.11');
  const all=page.getByRole('link',{name:'Map: All places (7)',exact:true});await all.waitFor({timeout:30000});await all.click();
  await frame.locator('#map[data-place-name]').waitFor();
  await frame.locator('#wideRelief[data-loaded="true"]').waitFor({state:'attached',timeout:20000});
  const ids=await frame.locator('#map .place').evaluateAll(nodes=>[...new Set(nodes.map(n=>n.dataset.placeId))]);
  assert.equal(ids.length,7,'All seven churches should be visible together');
  assert.deepEqual(errors,[]);
  // Deterministic browser-level tile fixtures: exercise rendering without
  // burdening public map servers or relying on their availability in CI.
  const tile=await browser.newPage({viewport:{width:1200,height:900},serviceWorkers:'block'});
  const tileErrors=[];tile.on('pageerror',e=>tileErrors.push(e.message));
  // Generate a real 256x256 PNG with a constant Terrarium elevation.
  const terrainPng=await tile.evaluate(()=>{
    const c=document.createElement('canvas');c.width=c.height=256;
    const ctx=c.getContext('2d');ctx.fillStyle='rgb(128,100,0)';ctx.fillRect(0,0,256,256);
    return c.toDataURL('image/png').split(',')[1];
  });
  let allowTiles=true,terrainRequests=0,modernRequests=0;
  await tile.route('https://s3.amazonaws.com/**',async r=>{
    terrainRequests++;
    if(!allowTiles)return r.abort();
    await r.fulfill({status:200,contentType:'image/png',headers:{'access-control-allow-origin':'*'},body:Buffer.from(terrainPng,'base64')});
  });
  await tile.route('https://tile.openstreetmap.org/**',async r=>{
    modernRequests++;
    if(!allowTiles)return r.abort();
    await r.fulfill({status:200,contentType:'image/png',body:Buffer.from(terrainPng,'base64')});
  });
  await tile.goto(base+'geography/nt.html?place='+romeLink.id+'&ref=acts.28.16&name=Rome');
  await tile.locator('#map[data-place-name="Rome"]').waitFor();
  await tile.locator('#mapStyle').selectOption('terrain');
  await tile.getByRole('button',{name:'Local',exact:true}).click();
  await tile.waitForFunction(()=>document.querySelector('#terrain').textContent.includes('Detailed shaded terrain'),{},{timeout:30000});
  assert(terrainRequests>0,'Detailed terrain tiles must be requested');
  assert(await tile.locator('#map image[href^="data:image/png"]').count()>0,'Shaded tiles must be painted');
  const before=await tile.locator('#map').getAttribute('viewBox');
  await tile.getByRole('button',{name:'Zoom in'}).click();
  assert.notEqual(await tile.locator('#map').getAttribute('viewBox'),before);
  await tile.locator('#mapStyle').selectOption('modern');
  await tile.waitForFunction(()=>document.querySelector('#terrain').textContent.startsWith('Modern map ·'),{},{timeout:30000});
  assert(modernRequests>0,'Modern tiles must be requested');
  assert(await tile.locator('#map image[href^="https://tile.openstreetmap.org/"]').count()>0);
  const bounds=await tile.locator('#map').boundingBox();
  const priorPan=await tile.locator('#map').getAttribute('viewBox');
  await tile.mouse.move(bounds.x+bounds.width*.65,bounds.y+bounds.height*.4);
  await tile.mouse.down();await tile.mouse.move(bounds.x+bounds.width*.55,bounds.y+bounds.height*.45,{steps:5});await tile.mouse.up();
  assert.notEqual(await tile.locator('#map').getAttribute('viewBox'),priorPan,'Dragging must change the view');
  // Force a new modern zoom level while tile requests fail.
  allowTiles=false;
  await tile.getByRole('button',{name:'Wide',exact:true}).click();
  await tile.waitForFunction(()=>document.querySelector('#terrain').textContent.includes('fallback'),{},{timeout:30000});
  assert(await tile.locator('#wideRelief').isVisible(),'Bundled regional relief remains available after tile failure');
  await tile.setViewportSize({width:390,height:844});
  assert(await tile.locator('#map').isVisible(),'Atlas remains visible on mobile viewport');
  assert(await tile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Mobile atlas must not overflow horizontally');
  assert.deepEqual(tileErrors,[]);
  // Test actual painted colors, not just successful image requests.
  // The sea must stay blue even when detailed elevation tiles cover it.
  await tile.setViewportSize({width:1200,height:900});
  allowTiles=true;
  await tile.goto(base+'geography/nt.html');
  await tile.locator('#map[data-place-name="Capernaum"]').waitFor();
  // Selecting a small settlement from a wide map must choose local scale.
  await tile.getByRole('button',{name:'Wide',exact:true}).click();
  await tile.locator('#placeSearch').fill('Caesarea Philippi');
  await tile.locator('#places').getByRole('button',{name:'Caesarea Philippi',exact:true}).click();
  assert.equal(await tile.locator('#map').getAttribute('data-place-name'),'Caesarea Philippi');
  assert((await tile.locator('#mapScale').textContent()).startsWith('Local'),'A settlement outside Galilee must open locally');
  await tile.waitForFunction(()=>document.querySelector('#terrain').textContent.includes('Detailed shaded terrain'),{},{timeout:30000});
  await tile.getByRole('button',{name:'Wide',exact:true}).click();
  await tile.getByRole('button',{name:'Locate',exact:true}).click();
  assert((await tile.locator('#mapScale').textContent()).startsWith('Local'),'Locate must restore settlement scale');
  await tile.locator('#placeSearch').fill('Land of Israel');
  await tile.locator('#places').getByRole('button',{name:'Land of Israel',exact:true}).click();
  assert(!(await tile.locator('#mapScale').textContent()).startsWith('Local'),'A historical region must not be treated as a small settlement');
  await tile.locator('#placeSearch').fill('Capernaum');
  await tile.locator('#places').getByRole('button',{name:'Capernaum'}).click();
  await tile.getByRole('button',{name:'Region',exact:true}).click();
  await tile.waitForFunction(()=>document.querySelector('#terrain').textContent.includes('Detailed shaded terrain'),{},{timeout:30000});
  async function sampleColors(points){
    const png=await tile.locator('#map').screenshot({animations:'disabled',scale:'css'});
    return tile.evaluate(async({png,points})=>{
      const geo=await import('./geometry.mjs');
      const pilot=await fetch('./galilee.json').then(r=>r.json());
      const b=geo.extent(pilot.bounds),svg=document.querySelector('#map'),rect=svg.getBoundingClientRect();
      const img=new Image();img.src='data:image/png;base64,'+png;await img.decode();
      const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
      const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
      return points.map(p=>{
        const [x,y]=geo.local(p,b),sp=svg.createSVGPoint();sp.x=x;sp.y=y;
        const q=sp.matrixTransform(svg.getScreenCTM());
        const px=Math.round((q.x-rect.left)*img.width/rect.width),py=Math.round((q.y-rect.top)*img.height/rect.height);
        if(px<0||py<0||px>=img.width||py>=img.height)throw Error('Sample outside map: '+p);
        return Array.from(ctx.getImageData(px,py,1,1).data).slice(0,3);
      });
    },{png:png.toString('base64'),points});
  }
  const blue=rgb=>rgb[2]>rgb[0]+15&&rgb[1]>rgb[0]+15;
  for(let i=0;i<2;i++){
    await tile.waitForFunction(()=>document.querySelector('#terrain').textContent.includes('Detailed shaded terrain'));
    const [sea,land]=await sampleColors([[34.5,32.7],[35.2,32.7]]);
    assert(blue(sea),'Mediterranean must be blue: '+sea);
    assert(!blue(land),'Inland Galilee must not be colored as sea: '+land);
    if(i===0)await tile.getByRole('button',{name:'Zoom in'}).click();
  }
  await tile.getByRole('button',{name:'Wide',exact:true}).click();
  await tile.waitForFunction(()=>!document.querySelector('#terrain').textContent.includes('Detailed shaded terrain'));
  const [wideSea]=await sampleColors([[30,34.5]]);
  assert(blue(wideSea),'Wide Mediterranean must be blue: '+wideSea);
  console.log('Rendered pixel checks passed: blue Mediterranean and dry land at regional, closer and wide zoom levels.');
  assert.deepEqual(tileErrors,[]);
  await tile.close();
  console.log('Detailed terrain, modern tiles, zoom, dragging, network fallback and mobile layout browser tests passed.');
  // Simulate a provider failure isolated to one tile zoom level.
  // The next coarser detailed level should render, not the z6 relief mosaic.
  const zoomFallback=await browser.newPage({viewport:{width:1200,height:900},serviceWorkers:'block'});
  let blockedZoom=null,permitAll=false,failedTiles=0;
  const zoomErrors=[];zoomFallback.on('pageerror',e=>zoomErrors.push(e.message));
  await zoomFallback.route('https://s3.amazonaws.com/**',async r=>{
    const match=/terrarium\/(\d+)\//.exec(r.request().url());
    if(!match)return r.abort();
    const z=Number(match[1]);if(blockedZoom===null)blockedZoom=z;
    if(!permitAll&&z===blockedZoom){failedTiles++;return r.abort()}
    await r.fulfill({status:200,contentType:'image/png',headers:{'access-control-allow-origin':'*'},body:Buffer.from(terrainPng,'base64')});
  });
  await zoomFallback.goto(base+'geography/nt.html');
  await zoomFallback.waitForFunction(()=>document.querySelector('#terrain')?.textContent.includes('nearby zoom fallback'),{},{timeout:30000});
  const fallbackLevel=Number(await zoomFallback.locator('#tileLayer').getAttribute('data-zoom'));
  assert(failedTiles>0,'Must exercise failed tile requests');
  assert.equal(fallbackLevel,blockedZoom-1,'Adjacent detailed level must replace the missing zoom');
  assert(await zoomFallback.locator('#tileLayer image').count()>0);
  assert.equal(Number(await zoomFallback.locator('#tileLayer').getAttribute('data-requested-zoom')),blockedZoom);
  permitAll=true;
  // A previous complete layer may remain visible during the debounced load.
  // Wait for the actual target of each transition, not a stale matching pair.
  await zoomFallback.locator('#regional').click();
  await zoomFallback.waitForFunction(z=>{const d=document.querySelector('#tileLayer').dataset;return !!d.zoom&&d.zoom===d.requestedZoom&&Number(d.zoom)<z},blockedZoom,{timeout:30000});
  await zoomFallback.locator('#locate').click();
  await zoomFallback.waitForFunction(z=>{const d=document.querySelector('#tileLayer').dataset;return Number(d.requestedZoom)===z&&Number(d.zoom)===z},blockedZoom,{timeout:30000});
  assert.equal(Number(await zoomFallback.locator('#tileLayer').getAttribute('data-zoom')),blockedZoom);
  assert(!(await zoomFallback.locator('#terrain').textContent()).includes('nearby zoom fallback'),'Recovered zoom must no longer report fallback');
  assert.deepEqual(zoomErrors,[]);
  await zoomFallback.close();
  console.log('Terrain zoom fallback passed: one unavailable zoom uses its adjacent detailed level and recovers when available.');
  // Routes reuse the reviewed atlas index and keep every stop in narrative order.
  const routePage=await browser.newPage({serviceWorkers:'block'});
  await routePage.route('https://s3.amazonaws.com/**',r=>r.abort());
  const routeErrors=[];routePage.on('pageerror',e=>routeErrors.push(e.message));
  await routePage.goto(base+'geography/nt.html?journey=paul-1');
  await routePage.locator('#journeyDetails [data-stop="0"]').waitFor();
  assert.equal(await routePage.locator('#journeySelect').inputValue(),'paul-1');
  assert.equal(await routePage.locator('#journeyDetails [data-stop]').count(),15);
  assert(await routePage.locator('#journeyLayer [data-leg]').count()>=8);
  await routePage.getByRole('button',{name:'Next',exact:true}).click();
  assert.equal(await routePage.locator('#journeyDetails [data-stop="1"]').getAttribute('aria-pressed'),'true');
  assert.equal(await routePage.locator('#journeyDetails a.ref').getAttribute('href'),'../#acts.13.4');
  await routePage.getByRole('button',{name:'Locate stop',exact:true}).click();
  await routePage.getByRole('button',{name:'Fit route',exact:true}).click();
  await routePage.locator('#journeySelect').selectOption('paul-rome');
  assert(await routePage.locator('#journeyLayer [data-leg]').count()>=8);
  await routePage.locator('#journeyDetails [data-stop]').last().click();
  assert.equal(await routePage.locator('#map').getAttribute('data-place-name'),'Rome');
  await routePage.locator('#journeySelect').selectOption('jesus-mark');
  assert(await routePage.locator('#journeyLayer [data-leg]').count()>=6);
  await routePage.locator('#journeySelect').selectOption('');
  assert.equal(await routePage.locator('#journeyLayer [data-leg]').count(),0);
  assert.deepEqual(routeErrors,[]);
  await routePage.close();
  console.log('Journey browser tests passed: route selection, ordered navigation, verse links, route fitting and return to place mode.');
  // Simulate unavailable full atlas data. Never display Bethsaida or another place.
  const fallback=await browser.newPage({serviceWorkers:'block'});
  await fallback.route('**/geography/generated/context.json',r=>r.abort());
  await fallback.goto(base+'geography/nt.html?place='+romeLink.id+'&ref=acts.28.16&name=Rome');
  await fallback.getByRole('heading',{name:'Rome — map unavailable'}).waitFor({timeout:15000});
  assert(await fallback.locator('#panel').isHidden());
  console.log('Browser regression passed: reader opens Rome; wide zoom keeps Rome and regional elevation; missing data never substitutes a Galilee place');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
