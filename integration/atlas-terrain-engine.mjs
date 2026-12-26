// Shared atlas terrain engine, staged onto the existing geometry module.
 // Derived from the preserved NT atlas's reviewed Terrarium raster implementation.
 // Both readers retain the bundled offline regional elevation and existing cache limits.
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

export function atlasTileSpec(z,v,origin,style){
 const size=256*2**(Z-z),world=2**z;
 const x0=Math.max(0,Math.floor((v.x+origin.x)/size)),x1=Math.min(world-1,Math.floor((v.x+origin.x+v.w)/size));
 const y0=Math.max(0,Math.floor((v.y+origin.y)/size)),y1=Math.min(world-1,Math.floor((v.y+origin.y+v.h)/size));
 return {z,size,x0,x1,y0,y1,key:[style,z,x0,x1,y0,y1].join('/')};
}
export function createAtlasTileController({svg,origin,layer,waterOverlay,clipId,getView,getStyle,isVisible=()=>true,onStatus=()=>{},terrainTile=shadeTile,modernTile=async(z,x,y)=>{const url='https://tile.openstreetmap.org/'+z+'/'+x+'/'+y+'.png';await loadImage(url,false);return url;}}){
 let timer,generation=0,activeTileKey='',activeCoverage=null;
 const state={ready:false,renderedZoom:null,targetZoom:null};
 const notify=()=>onStatus({...state});
 function clearPaint(){
  layer.replaceChildren();activeTileKey='';activeCoverage=null;state.ready=false;state.renderedZoom=null;
  delete layer.dataset.zoom;waterOverlay.style.display='';notify();
 }
 function clear(){++generation;clearTimeout(timer);clearPaint()}
 function schedule(){++generation;clearTimeout(timer);if(!isVisible()||getStyle()==='none'){clearPaint();return}timer=setTimeout(update,180)}
 async function update(){
  const id=++generation,style=getStyle(),r=svg.getBoundingClientRect(),v={...getView()};
  if(!isVisible()||style==='none'||!r.width){clearPaint();return}
  const current=()=>id===generation&&style===getStyle()&&isVisible();
  const z=Math.max(3,Math.min(style==='terrain'?13:17,Math.ceil(Z+Math.log2(Math.max(256,r.width)/v.w))));
  state.targetZoom=z;layer.dataset.requestedZoom=String(z);
  if(style==='terrain'&&z<=7){clearPaint();return}
  if(atlasTileSpec(z,v,origin,style).key===activeTileKey&&state.ready){notify();return}
  const a=activeCoverage,covers=a&&a.style===style&&a.x<=v.x&&a.y<=v.y&&a.x+a.w>=v.x+v.w&&a.y+a.h>=v.y+v.h;
  if(!covers||style==='modern')clearPaint();
  for(const level of style==='terrain'?[z,...[z-1,z-2].filter(k=>k>=8)]:[z]){
   if(!current())return;
   const {size,x0,x1,y0,y1,key}=atlasTileSpec(level,v,origin,style);
   if(x0>x1||y0>y1||(x1-x0+1)*(y1-y0+1)>48)continue;
   if(state.ready&&(key===activeTileKey||(covers&&state.renderedZoom===level))){notify();return}
   const jobs=[];for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)jobs.push({x,y});
   try{
    const results=await Promise.all(jobs.map(async({x,y})=>({x,y,href:await (style==='terrain'?terrainTile:modernTile)(level,x,y)})));
    if(!current())return;
    // Paint the new level atomically, never a partial or stale view.
    const fragments=results.map(({x,y,href})=>{const image=layer.ownerDocument.createElementNS('http://www.w3.org/2000/svg','image');for(const [k,val] of Object.entries({x:x*size-origin.x,y:y*size-origin.y,width:size,height:size,href,preserveAspectRatio:'none'}))image.setAttribute(k,String(val));return image});
    layer.replaceChildren(...fragments);
    if(style==='terrain'&&clipId)layer.setAttribute('clip-path','url(#'+clipId+')');else layer.removeAttribute('clip-path');
    waterOverlay.style.display=style==='modern'?'none':'';
    activeTileKey=key;state.ready=true;state.renderedZoom=level;layer.dataset.zoom=String(level);
    activeCoverage={style,x:x0*size-origin.x,y:y0*size-origin.y,w:(x1-x0+1)*size,h:(y1-y0+1)*size};
    notify();return;
   }catch{if(!current())return}
  }
  if(current()){if(!covers||!state.ready)clearPaint();else notify()}
 }
 return {state,schedule,clear,update};
}
