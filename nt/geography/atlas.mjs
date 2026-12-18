import {JOURNEYS,resolveJourney} from './journeys.mjs?v=139';
import {Z,WORLD,extent,local,contextExtent,clampAtlas,centeredAtlas,scaleBarKm,latitudeAt,tileRange,elevation,kmPerPixel} from './geometry.mjs';
import {adaptIndex,validRef as isValidRef,refLabel,within,initialPlace} from './nt-atlas-data.mjs?v=131';
const pilot=await fetch('./galilee.json').then(r=>{if(!r.ok)throw Error('Map data unavailable');return r.json()});
const $=id=>document.getElementById(id),svg=$('map'),NS='http://www.w3.org/2000/svg',b=extent(pilot.bounds);
const getJson=url=>fetch(url).then(r=>{if(!r.ok)throw Error('Data unavailable');return r.json()}).catch(()=>null);
const params=new URLSearchParams(location.search),embedded=params.get('embed')==='1';
const requestedRef=params.get('ref')||'',validRef=isValidRef(requestedRef);
const [index,wideContext,pilotContext]=await Promise.all([getJson('./generated/nt-index.json'),getJson('./generated/context.json'),getJson('./context.json')]);
const adapted=adaptIndex(wideContext?index:null,pilot,requestedRef),data={...pilot,places:adapted.places};
const requestedId=params.get('place')||'';
const first=initialPlace(data.places,adapted.focus,requestedId,requestedRef);
if(first<0||requestedRef&&!validRef||requestedRef&&!adapted.full&&!data.places[first]?.refs.some(r=>{const m=/^(\w+) (\d+):(\d+)$/.exec(r);return m&&m[1].toLowerCase()+'.'+m[2]+'.'+m[3]===requestedRef})){
 const name=params.get('name')||'Requested location';
 $('atlasTitle').textContent=name+' — map unavailable';
 $('atlasIntro').textContent='The requested geographical record could not be loaded. No substitute location is being shown. Refresh the Bible reader and try again.';
 $('panel').hidden=true;
 $('places').closest('aside').hidden=true;
 $('atlasFoot').textContent='The full geography data may be unavailable or cached assets may be out of date.';
 throw Error('Requested geographical record unavailable: '+requestedId+' '+requestedRef);
}
const context=wideContext||pilotContext;
const outer=context?contextExtent(wideContext?.bounds||[8,22,52,48],b):{x:0,y:0,w:b.w,h:b.h};
const isGalilee=p=>p&&p[0]>=pilot.bounds[0]&&p[0]<=pilot.bounds[2]&&p[1]>=pilot.bounds[1]&&p[1]<=pilot.bounds[3];
const selectedPoint=()=>data.places[selected]?.candidates[active]?.coordinates;
const focusIndices=()=>data.places.map((p,i)=>i).filter(i=>!adapted.focus||adapted.focus.has(data.places[i].id));
const groupView=params.get('all')==='1'&&adapted.full&&adapted.focus?.size>1;
if(adapted.full){$('atlasTitle').textContent='The world of the New Testament';$('atlasIntro').textContent='Explore source-derived places in the current verse or search the entire atlas.';$('atlasFoot').textContent='Verse associations have individual Greek review, automated cross-checking, or pending verification. Regional markers are representative points, not exact sites; modern coastlines are not ancient borders. Source scores are not probabilities. Regional elevation is generalized modern relief.'}
let showAll=!adapted.focus, search='',journey=null,journeyStops=[],journeyStep=0;
const returnLink=document.getElementById('returnReader');
if(validRef){returnLink.href='../#'+requestedRef;returnLink.textContent='Return to verse'}
if(embedded){returnLink.hidden=true;document.body.classList.add('embedded');for(const a of document.querySelectorAll('a')){a.target='_blank';a.rel='noopener'}}
let view={x:0,y:0,w:b.w,h:b.h}, selected=0, active=0, drag=null, moved=false;
function el(tag,attrs={},parent=svg){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent.append(e);return e}
function txt(parent,x,y,t,attrs={}){const e=el('text',{x,y,...attrs},parent);e.textContent=t;return e}
function path(rings){return rings.map(r=>r.map((p,i)=>{const [x,y]=local(p,b);return (i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)}).join(' ')+' Z').join(' ')}
el('rect',{x:outer.x,y:outer.y,width:outer.w,height:outer.h,fill:'#9fc3c6'});
let wideRelief=null,wideReliefLoaded=false,localReliefLoaded=false;
function terrainStatus(){
 if(tileReady){$('terrain').textContent=mapStyle==='modern'?'Modern map · © OpenStreetMap contributors':'Detailed shaded terrain'+(renderedZoom<targetZoom?' (nearby zoom fallback)':'')+' · Mapzen / USGS / NOAA';return}
 if(mapStyle==='modern'){$('terrain').textContent='Modern map unavailable/loading · terrain fallback';return}
 $('terrain').textContent=localReliefLoaded&&isGalilee(selectedPoint())&&view.w<=b.w*2.5?'Galilee detailed relief · Mapzen / USGS':wideReliefLoaded?'Regional shaded elevation · Mapzen / USGS / NOAA':'Generalized land and water · elevation unavailable';
}
if(context){
 for(const rings of context.land)el('path',{d:path(rings),fill:'#e7e4cf','fill-rule':'evenodd'});
 if(wideContext){
  const defs=el('defs'),clip=el('clipPath',{id:'terrainLand',clipPathUnits:'userSpaceOnUse'},defs);
  for(const rings of context.land)el('path',{d:path(rings),'clip-rule':'evenodd'},clip);
  wideRelief=el('image',{id:'wideRelief',x:outer.x,y:outer.y,width:outer.w,height:outer.h,preserveAspectRatio:'none','clip-path':'url(#terrainLand)'});
  wideRelief.addEventListener('load',()=>{wideReliefLoaded=true;wideRelief.dataset.loaded='true';apply()});
  wideRelief.addEventListener('error',()=>{wideReliefLoaded=false;terrainStatus()});
  // No packaged regional raster; basemap below and live tiles remain available.
 }
 for(const rings of context.lakes)el('path',{d:path(rings),fill:'#9fc3c6','fill-rule':'evenodd'});
}
const localLand=el('rect',{x:0,y:0,width:b.w,height:b.h,fill:'#e7e4cf'});
const relief=el('image',{x:0,y:0,width:b.w,height:b.h,preserveAspectRatio:'none'});
el('path',{d:path(data.lake.coordinates),fill:'#9fc3c6',stroke:'#6a999e','stroke-width':1.3,'fill-rule':'evenodd','vector-effect':'non-scaling-stroke'});
const tileLayer=el('g',{id:'tileLayer','pointer-events':'none'}),waterOverlay=el('g',{'pointer-events':'none'}),gridLayer=el('g',{id:'coordinateGridLayer','pointer-events':'none','aria-hidden':'true'}),labels=el('g'),journeyLayer=el('g',{id:'journeyLayer'}),markers=el('g'),ornaments=el('g');
// Explicitly paint the ocean above every terrain raster. SVG image/group
// clipping alone is not reliable across browsers and elevation is not a
// water mask: dry land can be below sea level.
waterOverlay.id='waterOverlay';
if(context){
 const ocean='M '+outer.x+' '+outer.y+' h '+outer.w+' v '+outer.h+' h '+(-outer.w)+' Z';
 el('path',{d:ocean+' '+context.land.map(path).join(' '),fill:'#9fc3c6','fill-rule':'evenodd'},waterOverlay);
 for(const rings of context.lakes)el('path',{d:path(rings),fill:'#9fc3c6','fill-rule':'evenodd'},waterOverlay);
}
el('path',{d:path(data.lake.coordinates),fill:'#9fc3c6',stroke:'#6a999e','stroke-width':1.3,'fill-rule':'evenodd','vector-effect':'non-scaling-stroke'},waterOverlay);
waterOverlay.style.display='';
const styleSelect=document.createElement('select');styleSelect.id='mapStyle';styleSelect.setAttribute('aria-label','Map style');
for(const [value,label] of [['terrain','Terrain'],['modern','Modern map']]){const o=document.createElement('option');o.value=value;o.textContent=label;styleSelect.append(o)}
$('plus').before(styleSelect);
const gridToggle=document.createElement('input');gridToggle.type='checkbox';gridToggle.id='coordinateGrid';
const gridLabel=document.createElement('label');gridLabel.htmlFor=gridToggle.id;gridLabel.style.cssText='display:inline-flex;align-items:center;gap:4px;white-space:nowrap;font-size:13px;padding:4px';
gridLabel.append(gridToggle,document.createTextNode('Coordinate grid'));$('plus').before(gridLabel);
const gridReadout=document.createElement('span');gridReadout.id='coordinateReadout';gridReadout.hidden=true;gridReadout.style.fontVariantNumeric='tabular-nums';$('terrain').after(gridReadout);
const coordinateHint='Move pointer over map for coordinates';
function longitudeAt(x){return x/WORLD*360-180}
function coordinatesAt(x,y){return [longitudeAt(b.x+x),latitudeAt(b.y+y)]}
function coordinateLabel(value,axis,precision){
 const rounded=Number(value.toFixed(precision));
 return Math.abs(rounded).toFixed(precision)+'°'+(rounded===0?'':axis==='lon'?(rounded<0?'W':'E'):(rounded<0?'S':'N'));
}
function drawGrid(){
 gridLayer.replaceChildren();delete gridLayer.dataset.interval;
 if(!gridToggle.checked)return;
 const [west,north]=coordinatesAt(view.x,view.y),[east,south]=coordinatesAt(view.x+view.w,view.y+view.h);
 const r=svg.getBoundingClientRect(),scale=Math.min(r.width/view.w,r.height/view.h);
 if(!(scale>0))return;
 const px=1/scale,target=Math.max((east-west)*100/Math.max(1,view.w*scale),(north-south)*75/Math.max(1,view.h*scale));
 const power=10**Math.floor(Math.log10(target)),step=([1,2,5,10].find(k=>k*power>=target)||10)*power;
 const precision=Math.max(0,-Math.floor(Math.log10(step)+1e-9));
 gridLayer.dataset.interval=String(step);
 const lineAttrs={stroke:'#344b4c','stroke-opacity':'.4','stroke-width':'1','stroke-dasharray':'4 4','vector-effect':'non-scaling-stroke'};
 const textAttrs={'font-size':11*px,fill:'#30464a','stroke-width':3*px};
 for(let i=Math.ceil(west/step-1e-9);i<=Math.floor(east/step+1e-9);i++){
  const lon=i*step,[x]=local([lon,0],b);
  el('line',{x1:x,y1:view.y,x2:x,y2:view.y+view.h,...lineAttrs},gridLayer);
  if(x>view.x+50*px&&x<view.x+view.w-50*px)txt(gridLayer,x,view.y+14*px,coordinateLabel(lon,'lon',precision),{...textAttrs,'text-anchor':'middle'});
 }
 for(let i=Math.ceil(south/step-1e-9);i<=Math.floor(north/step+1e-9);i++){
  const lat=i*step,[,y]=local([0,lat],b);
  el('line',{x1:view.x,y1:y,x2:view.x+view.w,y2:y,...lineAttrs},gridLayer);
  if(y>view.y+30*px&&y<view.y+view.h-42*px)txt(gridLayer,view.x+5*px,y-3*px,coordinateLabel(lat,'lat',precision),textAttrs);
 }
}
gridToggle.onchange=()=>{gridReadout.hidden=!gridToggle.checked;gridReadout.textContent=coordinateHint;drawGrid()};
svg.addEventListener('pointermove',e=>{
 if(!gridToggle.checked)return;
 const matrix=svg.getScreenCTM();if(!matrix)return;
 const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform(matrix.inverse());
 if(q.x<view.x||q.x>view.x+view.w||q.y<view.y||q.y>view.y+view.h){gridReadout.textContent=coordinateHint;return}
 const [lon,lat]=coordinatesAt(q.x,q.y);
 gridReadout.textContent=coordinateLabel(lat,'lat',4)+', '+coordinateLabel(lon,'lon',4);
});
svg.addEventListener('pointerleave',()=>{gridReadout.textContent=coordinateHint});
new ResizeObserver(drawGrid).observe(svg);
const journeyPanel=document.createElement('section');
journeyPanel.id='journeyPanel';journeyPanel.style.cssText='border-bottom:1px solid #dce1d7;padding-bottom:12px;margin-bottom:12px';
const journeyHeading=document.createElement('label');journeyHeading.htmlFor='journeySelect';journeyHeading.textContent='Biblical journeys';journeyHeading.className='eyebrow';journeyPanel.append(journeyHeading);
const journeySelect=document.createElement('select');journeySelect.id='journeySelect';journeySelect.setAttribute('aria-label','Biblical journeys');journeySelect.style.cssText='width:100%;margin:5px 0;padding:6px';
for(const [id,title] of [['','Places only'],...JOURNEYS.map(j=>[j.id,j.title])]){const o=document.createElement('option');o.value=id;o.textContent=title;journeySelect.append(o)}
journeyPanel.append(journeySelect);
const journeyDetails=document.createElement('div');journeyDetails.id='journeyDetails';journeyPanel.append(journeyDetails);
if(adapted.full)$('placeSearch').closest('aside').prepend(journeyPanel);
journeySelect.onchange=()=>chooseJourney(journeySelect.value);

let mapStyle='terrain',tileTimer,tileGeneration=0,activeTileKey='',tileReady=false,activeCoverage=null,renderedZoom=null,targetZoom=null;
const tileCache=new Map();
function loadImage(url,cors){return new Promise((resolve,reject)=>{const image=new Image();if(cors)image.crossOrigin='anonymous';image.onload=()=>resolve(image);image.onerror=reject;image.src=url})}
async function shadeTile(z,x,y){
 const key=z+'/'+x+'/'+y;
 if(tileCache.has(key))return tileCache.get(key);
 const url='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+key+'.png';
 // A corrupted cached tile must not permanently disable a zoom level.
 const req=new Request(url,{mode:'cors'});
 let cache;try{cache=await caches.open('dgt-terrain-v1')}catch{}
 async function decode(res){
  if(!res?.ok)throw Error('Terrain unavailable');
  const objectUrl=URL.createObjectURL(await res.blob());
  try{return await loadImage(objectUrl,false)}finally{URL.revokeObjectURL(objectUrl)}
 }
 let img;
 try{const cached=await cache?.match(req);if(cached)img=await decode(cached)}catch{try{await cache?.delete(req)}catch{}}
 if(!img){
  const res=await fetch(req,{signal:AbortSignal.timeout(8000)});
  img=await decode(res.clone());
  if(cache)try{await cache.put(req,res);const keys=await cache.keys();for(const old of keys.slice(0,Math.max(0,keys.length-180)))await cache.delete(old)}catch{}
 }
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
 const im=ctx.getImageData(0,0,256,256),a=im.data,h=new Float32Array(65536);
 for(let i=0;i<h.length;i++)h[i]=elevation(a[i*4],a[i*4+1],a[i*4+2]);
 const factor=2**(Z-z),meters=kmPerPixel(latitudeAt((y+.5)*256*factor))*1000*factor;
 for(let j=0;j<256;j++)for(let i=0;i<256;i++){const k=j*256+i,v=h[k],dx=(h[j*256+Math.min(255,i+1)]-h[j*256+Math.max(0,i-1)])/(2*meters),dy=(h[Math.min(255,j+1)*256+i]-h[Math.max(0,j-1)*256+i])/(2*meters),light=(.55*dx+.55*dy+.78)/Math.hypot(1,dx*1.7,dy*1.7),shade=Math.max(.62,Math.min(1.25,1+(light-.78)*.8)),f=Math.max(0,Math.min(1,v/1800)),rgb=[215-10*f,220-36*f,183-20*f];for(let n=0;n<3;n++)a[k*4+n]=rgb[n]*shade;a[k*4+3]=255}
 ctx.putImageData(im,0,0);const result=c.toDataURL();tileCache.set(key,result);if(tileCache.size>100)tileCache.delete(tileCache.keys().next().value);return result;
}
function scheduleTiles(){
 ++tileGeneration;clearTimeout(tileTimer);tileTimer=setTimeout(updateTiles,180);
}
function clearTiles(){
 tileLayer.replaceChildren();activeTileKey='';activeCoverage=null;tileReady=false;renderedZoom=null;
 delete tileLayer.dataset.zoom;waterOverlay.style.display='';terrainStatus();
}
function tileSpec(z,v,style){
 const size=256*2**(Z-z),world=2**z;
 const x0=Math.max(0,Math.floor((v.x+b.x)/size)),x1=Math.min(world-1,Math.floor((v.x+b.x+v.w)/size));
 const y0=Math.max(0,Math.floor((v.y+b.y)/size)),y1=Math.min(world-1,Math.floor((v.y+b.y+v.h)/size));
 return {z,size,x0,x1,y0,y1,key:[style,z,x0,x1,y0,y1].join('/')};
}
async function updateTiles(){
 const generation=++tileGeneration,style=mapStyle,r=svg.getBoundingClientRect(),v={...view};
 const z=Math.max(3,Math.min(style==='terrain'?13:17,Math.ceil(Z+Math.log2(Math.max(256,r.width)/v.w))));
 targetZoom=z;tileLayer.dataset.requestedZoom=String(z);
 if(style==='terrain'&&z<=7){clearTiles();return}
 if(tileSpec(z,v,style).key===activeTileKey&&tileReady)return;
 // Retain a complete, previously painted terrain view until a replacement
 // is ready. Never retain partial coverage or a different map style.
 const a=activeCoverage;
 const covers=a&&a.style===style&&a.x<=v.x&&a.y<=v.y&&a.x+a.w>=v.x+v.w&&a.y+a.h>=v.y+v.h;
 if(!covers||style==='modern')clearTiles();
 const levels=style==='terrain'?[z,...[z-1,z-2].filter(k=>k>=8)]:[z];
 for(const level of levels){
  if(generation!==tileGeneration||style!==mapStyle)return;
  const {size,x0,x1,y0,y1,key}=tileSpec(level,v,style);
  if((x1-x0+1)*(y1-y0+1)>48)continue;
  if(key===activeTileKey&&tileReady){terrainStatus();return}
  const jobs=[];for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)jobs.push({x,y});
  try{
   const results=await Promise.all(jobs.map(async ({x,y})=>{const href=style==='terrain'?await shadeTile(level,x,y):'https://tile.openstreetmap.org/'+level+'/'+x+'/'+y+'.png';if(style==='modern')await loadImage(href,false);return {x,y,href}}));
   if(generation!==tileGeneration||style!==mapStyle)return;
   // Swap only after a complete level has loaded. A single missing tile
   // tries a nearby level instead of falling directly to the z6 mosaic.
   tileLayer.replaceChildren();if(style==='terrain'&&wideContext)tileLayer.setAttribute('clip-path','url(#terrainLand)');else tileLayer.removeAttribute('clip-path');
   waterOverlay.style.display=style==='modern'?'none':'';
   for(const {x,y,href} of results)el('image',{x:x*size-b.x,y:y*size-b.y,width:size,height:size,href,preserveAspectRatio:'none'},tileLayer);
   activeTileKey=key;tileReady=true;renderedZoom=level;tileLayer.dataset.zoom=String(level);
   activeCoverage={style,x:x0*size-b.x,y:y0*size-b.y,w:(x1-x0+1)*size,h:(y1-y0+1)*size};
   terrainStatus();return;
  }catch{if(generation!==tileGeneration||style!==mapStyle)return}
 }
 if(generation===tileGeneration){if(!covers||!tileReady)clearTiles();else terrainStatus()}
}
styleSelect.onchange=()=>{mapStyle=styleSelect.value;tileGeneration++;clearTiles();apply()};
window.addEventListener('resize',scheduleTiles);window.addEventListener('online',scheduleTiles);
function apply(){svg.setAttribute('viewBox',[view.x,view.y,view.w,view.h].join(' '));const localScale=view.w<=b.w*2.5;localLand.style.display=!wideContext&&localScale&&(!wideReliefLoaded||localReliefLoaded)?'':'none';relief.style.display=!wideContext&&localScale&&localReliefLoaded?'':'none';terrainStatus();$('mapScale').textContent=view.w<=b.w*2.5?(isGalilee(selectedPoint())?'Local · Galilee':'Local view'):view.w<=b.w*15?'Regional context':'Wider biblical world';$('plus').disabled=view.w<=b.w/4*1.001;$('minus').disabled=view.w>=outer.w*.999;$('regional').disabled=!context;$('wide').disabled=!context;draw();scheduleTiles()}
function draw(){drawGrid();labels.replaceChildren();markers.replaceChildren();ornaments.replaceChildren();journeyLayer.replaceChildren();const s=view.w/b.w;
const zoomRatio=view.w/b.w;
if(context&&zoomRatio>2.5){
 for(const city of context.cities){
  if(zoomRatio<12&&city.scale!=='regional')continue;
  if(zoomRatio>=22&&city.scale==='regional'&&city.name!=='Jerusalem'&&city.name!=='Damascus')continue;
  const [x,y]=local(city.coordinates,b);if(x<view.x||x>view.x+view.w||y<view.y||y>view.y+view.h)continue;
  el('circle',{cx:x,cy:y,r:2.5*s,fill:'#52665b'},labels);
  txt(labels,x+5*s,y-4*s,city.name,{'font-size':11*s,fill:'#425b50','stroke-width':2.5*s});
 }
 const waters=[['Mediterranean Sea', [25,34]],['Black Sea',[34,43]],['Red Sea',[38,23.5]],['Persian Gulf',[50.5,27]]];
 for(const [name,p] of waters){const [x,y]=local(p,b);txt(labels,x,y,name,{'font-family':'Georgia,serif','font-style':'italic','font-size':14*s,'text-anchor':'middle',fill:'#315b65','stroke-width':2*s})}
}
const [lx,ly]=local([35.59,32.82],b);
if(zoomRatio<=2.5&&within([lx,ly],view)){
txt(labels,lx,ly-5*s,'Sea of Galilee',{fill:'#315b65','font-family':'Georgia,serif','font-style':'italic','font-size':19*s,'text-anchor':'middle'});
txt(labels,lx,ly+13*s,'Lake Tiberias',{fill:'#4d777e','font-family':'Georgia,serif','font-size':10*s,'text-anchor':'middle'});
}
if(journey)drawJourney(s);
for(const [i,p] of data.places.entries()){
 if(journey)continue;
 if(!p.candidates.length)continue;
 if(i!==selected&&(adapted.full?(!adapted.focus||!adapted.focus.has(p.id)):zoomRatio>2.5))continue;
 const candidates=i===selected?(zoomRatio>2.5?[p.candidates[active]]:p.candidates):p.candidates.slice(0,1);
 candidates.forEach((c,index)=>{
 const j=zoomRatio>2.5&&i===selected?active:index;
 const [x,y]=local(c.coordinates,b),on=i===selected&&j===active,alt=j>0;if(!within([x,y],view))return;
 const g=el('g',{class:'place','data-place-id':p.id,role:'button',tabindex:'0','aria-label':p.name+' — '+c.label},markers);
 const title=el('title',{},g);title.textContent=p.name+' — '+c.label+' ('+c.confidence+')';
 if(on)el('circle',{cx:x,cy:y,r:11*s,fill:'none',stroke:'#a34d37','stroke-width':1.5*s},g);
 el('circle',{cx:x,cy:y,r:(on?5.6:4.1)*s,fill:alt?'#fffdf4':on?'#a34d37':'#344d45',stroke:alt?'#a34d37':'#f9f5e7','stroke-width':1.7*s},g);
 if(!alt||on){const right=p.name==='Bethsaida';let dx=right?9:-9,dy=p.name==='Capernaum'?-10:4;
 if(on&&alt){dx=10;dy=14}
 txt(g,x+dx*s,y+dy*s,alt?c.label:p.name+(p.candidates.length>1?' ?':''),{'font-family':'Georgia,serif','font-size':(on?16:13)*s,'font-weight':on?'bold':'normal',fill:on?'#863b27':'#263e38','text-anchor':dx>0?'start':'end','stroke-width':3*s})}
 g.addEventListener('click',()=>{if(!moved)select(i,j)});g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(i,j)}})
 });
}
const x=view.x+16*s,y=view.y+view.h-20*s,lat=latitudeAt(b.y+y),km=scaleBarKm(view.w,lat),len=km/kmPerPixel(lat);
el('path',{d:'M '+x+' '+(y-4*s)+' V '+y+' H '+(x+len)+' V '+(y-4*s),stroke:'#324b43','stroke-width':1.5*s,fill:'none'},ornaments);
txt(ornaments,x+len/2,y-7*s,km+' km',{'font-size':10*s,'text-anchor':'middle',fill:'#324b43','stroke-width':2*s});
const nx=view.x+view.w-21*s,ny=view.y+19*s;
txt(ornaments,nx,ny,'N',{'font-size':12*s,'text-anchor':'middle',fill:'#324b43'});
el('path',{d:'M '+nx+' '+(ny+5*s)+' l '+(-5*s)+' '+(16*s)+' '+(5*s)+' '+(-4*s)+' '+(5*s)+' '+(4*s)+' Z',fill:'#324b43'},ornaments);
}
// Initial scale follows the geographical feature, never its proximity to
// the original Galilee pilot or the previously selected place.
function preferredWidth(){
 const p=data.places[selected],c=p?.candidates[active];
 if(!c)return b.w;
 const type=[p.type,c.type,c.coordinateType].filter(Boolean).join(' ').toLowerCase();
 const radius=Number(c.radiusMeters);
 if(/region|territor|country|province|kingdom|district|island|sea|river|road|route|representative|centroid|area/.test(type)){
  const scale=/sea|country|kingdom|province/.test(type)?12:7;
  return Math.max(b.w*scale,Number.isFinite(radius)?radius/1000*3/kmPerPixel(c.coordinates[1]):0);
 }
 if(Number.isFinite(radius)&&radius>0)return Math.max(b.w/2,radius/1000*3/kmPerPixel(c.coordinates[1]));
 return b.w/2;
}
function focusPlace(width){const p=selectedPoint();if(p)view=centeredAtlas(local(p,b),width,b,outer)}
function fitPoints(pts){
 if(!pts.length)return;
 const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
 const w=Math.max(b.w,(x1-x0)*1.35,(y1-y0)*b.w/b.h*1.35);
 view=centeredAtlas([(x0+x1)/2,(y0+y1)/2],w,b,outer);apply()
}
function fitJourney(){fitPoints(journeyStops.filter(s=>s.coordinates).map(s=>local(s.coordinates,b)))}
function chooseJourney(id){
 journey=JOURNEYS.find(j=>j.id===id)||null;journeyStep=0;
 journeyStops=journey?resolveJourney(journey,index):[];
 journeySelect.value=journey?.id||'';
 renderJourney();
 if(journey){fitJourney();activateStop(0,false)}else apply();
}
function activateStop(i,center=false){
 if(!journey||i<0||i>=journeyStops.length)return;
 journeyStep=i;const stop=journeyStops[i];
 if(stop.placeId){const p=data.places.findIndex(p=>p.id===stop.placeId);if(p>=0){selected=p;active=0;svg.dataset.placeId=stop.placeId;svg.dataset.placeName=data.places[p].name;renderDetails();if(center)focusPlace(preferredWidth())}}
 renderJourney();apply();
}
function renderJourney(){
 journeyDetails.replaceChildren();if(!journey)return;
 dom('p',journey.passage+' · '+journeyStops.length+' ordered waypoints',journeyDetails,'note');
 dom('p','Schematic connections, not reconstructed roads or sailing courses. Blue dashed = sea; brown dashed = land; grey dotted = unspecified. Some waypoints are passing references.',journeyDetails,'note');
 const missing=journeyStops.filter(s=>!s.coordinates);if(missing.length)dom('p',missing.length+' waypoint(s) unavailable; no line drawn across missing positions.',journeyDetails,'note');
 const tools=dom('div','',journeyDetails,'tools');
 for(const [label,action,disabled] of [['Previous',()=>activateStop(journeyStep-1),journeyStep===0],['Next',()=>activateStop(journeyStep+1),journeyStep===journeyStops.length-1],['Fit route',fitJourney,false],['Locate stop',()=>activateStop(journeyStep,true),!journeyStops[journeyStep]?.coordinates]]){
  const q=dom('button',label,tools);q.type='button';q.disabled=disabled;q.onclick=action;
 }
 const list=dom('div','',journeyDetails,'places');list.style.cssText='max-height:210px;overflow:auto;margin:8px 0';
 for(const [i,stop] of journeyStops.entries()){
  const q=dom('button',stop.number+'. '+stop.place+(stop.coordinates?'':' (unmapped)'),list);q.type='button';q.dataset.stop=String(i);q.setAttribute('aria-pressed',String(i===journeyStep));q.onclick=()=>activateStop(i);
 }
 const current=journeyStops[journeyStep];if(current){
  const a=dom('a',refLabel(current.ref),journeyDetails,'ref');a.href='../#'+current.ref;if(embedded){a.target='_blank';a.rel='noopener'}
  if(current.note)dom('p',current.note,journeyDetails,'note');
  if(current.alternativeCount>1)dom('p','Mapped using the first ranked atlas identification; alternatives exist.',journeyDetails,'note');
 }
 list.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest'});
}
function drawJourney(s){
 const coords=journeyStops.map(p=>p.coordinates?local(p.coordinates,b):null);
 for(let i=1;i<coords.length;i++){
  const a=coords[i-1],z=coords[i];if(!a||!z)continue;
  const travel=journeyStops[i].travel,color=travel==='sea'?'#326d95':travel==='land'?'#a34d37':'#656e6b';
  el('path',{d:'M '+a.join(' ')+' L '+z.join(' '),fill:'none',stroke:color,'stroke-width':2.5*s,'stroke-dasharray':travel==='unspecified'?(2*s)+' '+(5*s):(7*s)+' '+(4*s),'data-leg':i,'pointer-events':'none'},journeyLayer);
  const dx=z[0]-a[0],dy=z[1]-a[1],length=Math.hypot(dx,dy);
  if(length>18*s){const x=(a[0]+z[0])/2,y=(a[1]+z[1])/2,ux=dx/length,uy=dy/length;
   el('path',{d:'M '+(x-5*s*ux+3*s*uy)+' '+(y-5*s*uy-3*s*ux)+' L '+(x+4*s*ux)+' '+(y+4*s*uy)+' L '+(x-5*s*ux-3*s*uy)+' '+(y-5*s*uy+3*s*ux),fill:'none',stroke:color,'stroke-width':2*s,'pointer-events':'none'},journeyLayer)
  }
 }
 // Co-located return visits remain distinct in the ordered list.
 const unique=new Map();coords.forEach((p,i)=>{if(!p)return;const key=p.join(',');if(!unique.has(key)||i===journeyStep)unique.set(key,i)});
 const visible=[...unique.values()].filter(i=>within(coords[i],view)).sort((a,b)=>Number(b===journeyStep)-Number(a===journeyStep));
 const occupied=visible.map(i=>{const [x,y]=coords[i];return [x-9*s,y-9*s,x+9*s,y+9*s]});
 const overlaps=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
 for(const i of visible){
  const p=coords[i];if(!within(p,view))continue;const stop=journeyStops[i],on=i===journeyStep;
  const g=el('g',{class:'place',role:'button',tabindex:'0','aria-label':stop.number+'. '+stop.place,'data-journey-stop':i},journeyLayer);
  el('circle',{cx:p[0],cy:p[1],r:7*s,fill:on?'#a34d37':'#344d45',stroke:'#fffdf4','stroke-width':1.5*s},g);
  txt(g,p[0],p[1]+2.8*s,String(stop.number),{'font-size':8*s,'font-weight':'bold','text-anchor':'middle',fill:'white',style:'stroke:none'},g);
  const font=(on?14:12)*s,width=Math.max(20,stop.place.length*7.5)*s;
  const choices=[[11,-8,'start'],[-11,-8,'end'],[11,17,'start'],[-11,17,'end']];
  for(const [dx,dy,anchor] of choices){
   const x=p[0]+dx*s,y=p[1]+dy*s,box=[x-(anchor==='end'?width:0)-2*s,y-font-2*s,x+(anchor==='start'?width:0)+2*s,y+4*s];
   if(box[0]<view.x||box[2]>view.x+view.w||box[1]<view.y||box[3]>view.y+view.h||occupied.some(o=>overlaps(box,o)))continue;
   txt(g,x,y,stop.place,{'font-size':font,'font-weight':on?'bold':'normal','text-anchor':anchor,fill:on?'#863b27':'#263e38','stroke-width':3*s});occupied.push(box);break;
  }
  const title=el('title',{},g);title.textContent=stop.place+' · '+refLabel(stop.ref);
  g.onclick=()=>{if(!moved)activateStop(i)};g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activateStop(i)}}
 }
}
function fitPlaces(){const pts=focusIndices().map(i=>data.places[i].candidates[0]?.coordinates).filter(Boolean).map(p=>local(p,b));if(!pts.length)return;const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);const w=Math.max(b.w,(x1-x0)*1.45,(y1-y0)*b.w/b.h*1.45);view=centeredAtlas([(x0+x1)/2,(y0+y1)/2],w,b,outer);apply()}
$('fitPlaces').hidden=!(adapted.full&&adapted.focus?.size>1);$('fitPlaces').onclick=fitPlaces;
function select(i,j=0,focus=false){selected=i;active=j;svg.dataset.placeId=data.places[i].id;svg.dataset.placeName=data.places[i].name;if(focus)focusPlace(preferredWidth());renderDetails();apply()}
function dom(tag,text,parent,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;parent.append(n);return n}
function renderList(){
 const list=$('places');list.replaceChildren();
 const indices=showAll?data.places.map((_,i)=>i):focusIndices();
 const matches=indices.filter(i=>data.places[i].name.toLowerCase().includes(search.toLowerCase()));
 $('placeCount').textContent=matches.length+' place'+(matches.length===1?'':'s');
 for(const i of matches){const p=data.places[i],q=dom('button',p.name,list);q.setAttribute('aria-pressed',String(i===selected));q.onclick=()=>{if(journey)chooseJourney('');select(i,0,true)};if(p.candidates.length>1)dom('span','?',q,'small')}
}
$('placeSearch').oninput=e=>{search=e.target.value;renderList()};
$('allPlaces').hidden=!adapted.full||!adapted.focus;
$('allPlaces').onclick=()=>{showAll=!showAll;$('allPlaces').textContent=showAll?'Current verse':'All NT places';renderList()};
function renderDetails(){renderList();
 const p=data.places[selected],d=$('detail');d.replaceChildren();dom('div','Ancient place',d,'eyebrow');dom('h2',p.name,d);if(p.greek)dom('div',p.greek,d,'greek');const review=index?.verseLinks?.[requestedRef]?.find(l=>l.id===p.id)?.reviewStatus;if(review)dom('p',review==='greek-reviewed'?'Explicit Greek place reference reviewed.':review==='greek-cross-checked'?'Automatically cross-checked against Greek lexical and morphological evidence.':review==='review-required'?'Provisional source association — needs Greek review.':'Provisional source association — automated name match, not individually reviewed.',d,'note');
 dom('p',!p.candidates.length?'No usable mapped coordinates are available.':p.candidates.length>1?'Multiple source identifications. Select a candidate to see its position.':adapted.full?'One mapped source identification; the location may still be approximate.':'The pilot source reports high agreement on this location.',d);
 for(const [j,c] of p.candidates.entries()){const row=dom('div','',d,'candidate'),left=dom('div','',row);dom('strong',c.label,left);dom('div',c.confidence+(adapted.full?' · '+(c.coordinateType||'coordinate type unspecified'): ' confidence'),left,'note');if(Array.isArray(c.coordinates)&&c.coordinates.every(Number.isFinite)){
  const [lon,lat]=c.coordinates,coordinates=lat.toFixed(5)+', '+lon.toFixed(5);
  const copy=dom('button',coordinates,left);copy.type='button';copy.className='note';copy.style.cssText='display:block;margin-top:4px;padding:3px 5px;font-size:11px;text-align:left;overflow-wrap:anywhere';
  copy.title='Copy latitude, longitude';copy.setAttribute('aria-label','Copy coordinates: '+coordinates);
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(coordinates);copy.textContent='Copied!';setTimeout(()=>{copy.textContent=coordinates},1200)}catch{const selection=window.getSelection(),range=document.createRange();range.selectNodeContents(copy);selection.removeAllRanges();selection.addRange(range);copy.title='Coordinates selected; press Ctrl+C or use Copy'}};
 }const q=dom('button',j===active?'Selected':'Locate',row);q.onclick=()=>select(selected,j,true)}
 if(p.refs.length){dom('div',adapted.full?'Source-associated NT verses':'Selected NT references',d,'eyebrow');for(const ref of p.refs){const m=ref.match(/^(\w+) (\d+):(\d+)$/),key=isValidRef(ref)?ref:m?m[1].toLowerCase()+'.'+m[2]+'.'+m[3]:'';const a=dom('a',isValidRef(ref)?refLabel(ref):ref,d,'ref');a.href=key?'../#'+key:'../';if(embedded){a.target='_blank';a.rel='noopener'}a.title='Open verse in the Bible reader'}}
 else dom('p','Context marker; no direct verse association.',d,'note');
 if(p.id.startsWith('region-'))dom('p','DGTBible historical region supplement. Approximate illustrative marker, not a surveyed boundary. See Joshua 15 and 19; Matthew 2 and 4.',d,'note');
 else {const a=dom('a','OpenBible.info identification details ↗',d,'small');a.href='https://www.openbible.info/geo/ancient/'+p.id;if(embedded){a.target='_blank';a.rel='noopener'}}
}
function zoom(k,fx=.5,fy=.5){const w=Math.max(b.w/4,Math.min(outer.w,view.w*k)),h=w*b.h/b.w;view=clampAtlas({x:view.x+(view.w-w)*fx,y:view.y+(view.h-h)*fy,w},b,outer);apply()}
$('plus').onclick=()=>zoom(.7);$('minus').onclick=()=>zoom(1/.7);$('reset').onclick=()=>{focusPlace(b.w);apply()};$('regional').onclick=()=>{if(adapted.full)focusPlace(b.w*9);else view=centeredAtlas(local([35.4,31.8],b),b.w*9,b,outer);apply()};$('wide').onclick=()=>{view={...outer};apply()};$('locate').onclick=()=>{if(journey)activateStop(journeyStep,true);else{focusPlace(preferredWidth());apply()}};$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('panel').requestFullscreen()}catch{ $('terrain').textContent='Full-screen display not supported.' }};
svg.addEventListener('wheel',e=>{e.preventDefault();const r=svg.getBoundingClientRect();zoom(e.deltaY>0?1.15:1/1.15,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)},{passive:false});
svg.addEventListener('pointerdown',e=>{if(e.button!==0)return;moved=false;drag={x:e.clientX,y:e.clientY,v:{...view},id:e.pointerId};if(!e.target.closest('.place'))svg.setPointerCapture(e.pointerId)});
svg.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>4)moved=true;if(!moved)return;svg.classList.add('drag');const r=svg.getBoundingClientRect();view=clampAtlas({x:drag.v.x-dx/r.width*drag.v.w,y:drag.v.y-dy/r.height*drag.v.h,w:drag.v.w},b,outer);apply()});
for(const event of ['pointerup','pointercancel','pointerleave'])svg.addEventListener(event,()=>{drag=null;svg.classList.remove('drag');if(event!=='pointerup')moved=false});
select(first,0,adapted.full);if(groupView)fitPlaces();
if(adapted.full&&JOURNEYS.some(j=>j.id===params.get('journey')))chooseJourney(params.get('journey'));
async function terrain(){
 const t=tileRange(b),w=(t.x1-t.x0+1)*256,h=(t.y1-t.y0+1)*256,c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true}),jobs=[];
 for(let x=t.x0;x<=t.x1;x++)for(let y=t.y0;y<=t.y1;y++)jobs.push(new Promise((resolve,reject)=>{const img=new Image();img.crossOrigin='anonymous';img.onload=()=>{ctx.drawImage(img,(x-t.x0)*256,(y-t.y0)*256);resolve()};img.onerror=()=>reject(Error('Terrain tile unavailable'));img.src='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+Z+'/'+x+'/'+y+'.png'}));
 await Promise.race([Promise.all(jobs),new Promise((_,reject)=>setTimeout(()=>reject(Error('Terrain timeout')),15000))]);
 const im=ctx.getImageData(0,0,w,h),a=im.data,z=new Float32Array(w*h);for(let i=0;i<z.length;i++)z[i]=elevation(a[4*i],a[4*i+1],a[4*i+2]);
 const meters=kmPerPixel(32.83)*1000;
 const palette=[[-220,[224,218,180]],[0,[218,222,181]],[250,[195,204,161]],[550,[200,190,150]],[950,[190,166,134]],[1600,[225,214,192]]];
 function color(v){let j=1;while(j<palette.length-1&&v>palette[j][0])j++;const [l,c1]=palette[j-1],[r,c2]=palette[j],f=Math.max(0,Math.min(1,(v-l)/(r-l)));return c1.map((x,k)=>x+(c2[k]-x)*f)}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,dx=(z[y*w+Math.min(w-1,x+1)]-z[y*w+Math.max(0,x-1)])/(2*meters),dy=(z[Math.min(h-1,y+1)*w+x]-z[Math.max(0,y-1)*w+x])/(2*meters),light=(.55*dx+.55*dy+.78)/Math.hypot(1,dx*1.7,dy*1.7),shade=Math.max(.68,Math.min(1.22,1+(light-.78)*.75)),rgb=color(z[i]);for(let k=0;k<3;k++)a[4*i+k]=Math.min(255,rgb[k]*shade);a[4*i+3]=255}
 ctx.putImageData(im,0,0);const crop=document.createElement('canvas');crop.width=Math.ceil(b.w);crop.height=Math.ceil(b.h);crop.getContext('2d').drawImage(c,b.x-t.x0*256,b.y-t.y0*256,b.w,b.h,0,0,crop.width,crop.height);relief.setAttribute('href',crop.toDataURL('image/png'));localReliefLoaded=true;apply();
}
if(!wideContext)terrain().catch(()=>{terrainStatus()});
