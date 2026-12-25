import {cropLayout,iiifCropUrl,cropVerseRegions,alexandrinusIIIFUrl} from './engine.mjs';
const ns='http://www.w3.org/2000/svg';
let nextMask=0;
function el(n,attrs){const e=document.createElementNS(ns,n);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e}
function button(label,action){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;return b}
// White mask areas dim neighboring ink; overlapping black holes preserve
// the union of verse zones without double shading or seams.
function inlineOverlay(p,b){
 const zones=cropVerseRegions(p,b);
 if(!zones.length)return null;
 const id='ms-verse-mask-'+(++nextMask);
 const svg=el('svg',{viewBox:'0 0 1000 1000',preserveAspectRatio:'none','aria-hidden':'true'});
 svg.classList.add('ms-overlay');
 const defs=el('defs',{}),mask=el('mask',{id,maskUnits:'userSpaceOnUse',maskContentUnits:'userSpaceOnUse',x:0,y:0,width:1000,height:1000,'mask-type':'luminance'});
 mask.append(el('rect',{x:0,y:0,width:1000,height:1000,fill:'white'}));
 for(const r of zones)mask.append(el('rect',{x:r.x*1000,y:r.y*1000,width:r.w*1000,height:r.h*1000,fill:'black'}));
 defs.append(mask);svg.append(defs,el('rect',{x:0,y:0,width:1000,height:1000,fill:'#19150e','fill-opacity':.30,mask:'url(#'+id+')'}));
 return svg;
}
function photo(p,b,highlight=false,name='Manuscript',previewWidth=null){
 const wrap=document.createElement('div');wrap.className='ms-picture';wrap.style.aspectRatio=String(p.width*b.w)+' / '+String(p.height*b.h);
 const contextOverlay=previewWidth===null||p.metadata.approximate?null:inlineOverlay(p,b);
 const cssCrop='position:absolute;max-width:none;width:'+(100/b.w)+'%;height:'+(100/b.h)+'%;left:'+(-100*b.x/b.w)+'%;top:'+(-100*b.y/b.h)+'%;';
 const directCrop='position:absolute;max-width:none;width:100%;height:100%;left:0;top:0;';
 const cropUrl=previewWidth===null?null:iiifCropUrl(p,b,previewWidth);
 const alex=alexandrinusIIIFUrl(p);
 const choices=[];
 if(cropUrl)choices.push([cropUrl,directCrop]);
 // The bounded crop is the first attempt; preserve the full-page photograph
 // and coordinate geometry if it fails. One smaller full image and the
 // original provider URL remain available without rehosting or proxying.
 if(alex)choices.push([previewWidth===null?alex:alex.replace('/full/max/','/full/1600,/'),cssCrop]);
 if(alex&&previewWidth===null)choices.push([alex.replace('/full/max/','/full/1600,/'),cssCrop]);
 if(!choices.some(c=>c[0]===p.url))choices.push([p.url,cssCrop]);
 let highlightOverlay=null;
 if(highlight&&!p.metadata.pageOnly){const svg=el('svg',{viewBox:'0 0 1000 1000',preserveAspectRatio:'none','aria-hidden':'true'});svg.classList.add('ms-overlay');for(const r of p.regions)svg.append(el('rect',{x:r.x*1000,y:r.y*1000,width:r.w*1000,height:r.h*1000,fill:'#ffc000','fill-opacity':p.metadata.approximate?.12:.25,stroke:'#ba8700','stroke-width':'1.5',...(p.metadata.approximate?{'stroke-dasharray':'7 5'}:{})}));highlightOverlay=svg}
 const overlays=[contextOverlay,highlightOverlay].filter(Boolean);
 let attempt=0;
 function next(){
  if(attempt>=choices.length){wrap.replaceChildren();wrap.textContent='Photograph unavailable. Try opening the full manuscript page or the source link.';return}
  const [url,style]=choices[attempt++],im=document.createElement('img'),status=document.createElement('span');
  im.alt=name+' '+p.id;im.draggable=false;im.style.cssText=style;im.style.visibility='hidden';im.decoding='async';
  status.textContent='Loading manuscript photograph…';
  wrap.replaceChildren(im,status);
  // Do not show masking/verse overlays over an empty or failed photograph.
  for(const overlay of overlays)overlay.style.visibility='hidden';
  im.onload=()=>{if(im.parentNode!==wrap)return;im.style.visibility='visible';status.remove();for(const overlay of overlays){overlay.style.visibility='visible';wrap.append(overlay)}};
  im.onerror=()=>{if(im.parentNode===wrap)next()};
  im.src=url;
 }
 next();return wrap
}
function link(label,url){const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
export function mountViewer(root,{name='Manuscript',credits:sourceCredits=[]}={}){
 let current=null,index=0,zoom=100,highlight=true,dialog=null,viewport=null,stage=null,previousFocus=null;
 function close(){if(dialog?.open)dialog.close();dialog?.remove();dialog=null;viewport=null;stage=null;previousFocus?.focus?.({preventScroll:true});previousFocus=null}
 function credits(){const n=document.createElement('small');n.className='ms-note';if(current?.metadata?.passage)n.append('Combined indexed passage regions, not a continuous transcription. Source associations and exact boundaries remain approximate; adjacent or unselected text can be visible. ');n.append(current?.pages?.some(p=>p.metadata.pageOnly)?'Full-page fallback: page and verse associations are unverified; the selected verse may not be on this page. No verse highlighting on full-page fallbacks. ':current?.pages?.some(p=>p.metadata.coordinateSource==='dgt-gap')?'DGTBible gap recovery: passage located by AI visual review; contextual region includes neighboring text and exact verse boundaries are not certified. No word-level highlighting. ':current?.pages?.some(p=>p.metadata.coordinateSource==='dgt')?'DGTBible alignment: experimental whole-line context; verse may be incomplete or incorrectly located. No word-level highlighting. ':current?.pages?.some(p=>p.metadata.unverifiedAssociation)?'Masoretica HTR verse associations are not independently verified and may identify the wrong text. Neighboring text is dimmed using the supplied zones. ':current?.pages?.some(p=>p.metadata.approximate)?'Estimated area only; the selected verse may be near the crop. No word-level highlighting. ':'Verse zones are approximate; neighboring text is dimmed. ');sourceCredits.forEach(([label,url],i)=>{if(i)n.append(' · ');n.append(link(label,url))});return n}
 function notes(){const missing=current?.metadata?.missing||[];const n=document.createElement('small');n.className='ms-note';const messages=[];if(current?.metadata?.correctionOnly)messages.push('Correction-only reading; not original-hand text.');if(missing.length)messages.push('Photograph unavailable for '+missing.join(', ')+'.');if(current?.metadata?.passage){const m=current.metadata;messages.push(m.located+' of '+m.selected+' selected native references have indexed regions.');if(m.missingReferences.length)messages.push('Missing or partial coordinates: '+m.missingReferences.join(', ')+'.');}n.textContent=messages.join(' ');return n}
 function draw(){
  close();root.replaceChildren();if(!current||current.status==='disabled'||current.status==='stale')return;
  if(current.status!=='ok'){const msg=document.createElement('p');msg.className='ms-note';msg.textContent=current.message||(current.metadata?.passage?'No indexed manuscript regions for this selection.':'Manuscript unavailable for this verse.');root.append(msg);const n=notes();if(n.textContent)root.append(n);if(current.metadata?.passage)root.append(credits());return}
  for(const [i,p] of current.pages.entries()){
   for(const {box,ratio,maxWidth} of cropLayout(p)){const b=button('',()=>open(i,b));b.className='ms-crop';b.style.width=(100*ratio)+'%';if(maxWidth!=null)b.style.maxWidth=maxWidth+'px';b.setAttribute('aria-label','Explore full manuscript page '+p.id);b.title='Open full manuscript page '+p.id;b.append(photo(p,box,false,name,Math.max(96,Math.round((maxWidth===null?1100:maxWidth*2)*ratio))));root.append(b)}
   const note=document.createElement('small');note.className='ms-note';note.dataset.manuscriptPage=p.id;note.textContent=p.id+' · '+p.metadata.coordinateMethod;root.append(note)
  }
  const n=notes();if(n.textContent)root.append(n);root.append(credits());
 }
 function open(i,focus){if(!current?.pages?.length)return;close();index=i;zoom=100;highlight=true;previousFocus=focus;
  dialog=document.createElement('dialog');dialog.className='ms-dialog';dialog.setAttribute('aria-label','Full manuscript page');
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
  dialog.addEventListener('click',e=>{if(e.target===dialog)close()});
  document.body.append(dialog);fullDraw();dialog.showModal()
 }
 function fullDraw(){
  if(!dialog)return;const p=current.pages[index];dialog.replaceChildren();
  const bar=document.createElement('div');bar.className='ms-toolbar';
  const prev=button('← Page',()=>{index--;zoom=100;fullDraw()});prev.disabled=index===0;
  const next=button('Page →',()=>{index++;zoom=100;fullDraw()});next.disabled=index===current.pages.length-1;
  const label=document.createElement('span');label.textContent=p.id+' · '+(index+1)+' / '+current.pages.length;
  const slider=document.createElement('input');slider.type='range';slider.min='100';slider.max='600';slider.step='25';slider.value=String(zoom);slider.setAttribute('aria-label','Manuscript zoom');
  const output=document.createElement('span');output.textContent=zoom+'%';
  function scale(value){zoom=Math.max(100,Math.min(600,Number(value)));slider.value=String(zoom);output.textContent=zoom+'%';if(stage)stage.style.width=zoom+'%'}
  slider.oninput=()=>scale(slider.value);
  const check=document.createElement('input');check.type='checkbox';check.checked=highlight;const hlabel=document.createElement('label');hlabel.append(check,p.metadata.approximate?' Estimated area':' Highlight');check.onchange=()=>{highlight=check.checked;const x=viewport.scrollLeft,y=viewport.scrollTop;fullDraw();viewport.scrollLeft=x;viewport.scrollTop=y};
  const focus=button(p.metadata.approximate?'Focus estimated area':'Focus verse',()=>{scale(250);const r=p.regions[0];if(r){viewport.scrollLeft=(r.x+r.w/2)*stage.offsetWidth-viewport.clientWidth/2;viewport.scrollTop=(r.y+r.h/2)*stage.offsetHeight-viewport.clientHeight/2}});
  bar.append(button('Close',close));if(current.pages.length>1)bar.append(prev,label,next);else bar.append(label);
  bar.append(button('−',()=>scale(zoom-25)),slider,output,button('+',()=>scale(zoom+25)),button('Fit',()=>{scale(100);viewport.scrollTo(0,0)}));if(!p.metadata.pageOnly)bar.append(focus,hlabel);
  viewport=document.createElement('div');viewport.className='ms-viewport';stage=document.createElement('div');stage.className='ms-stage';stage.style.width=zoom+'%';stage.append(photo(p,{x:0,y:0,w:1,h:1},highlight,name));viewport.append(stage);
  let drag=null;viewport.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;drag={x:e.clientX,y:e.clientY,l:viewport.scrollLeft,t:viewport.scrollTop};viewport.setPointerCapture(e.pointerId);e.preventDefault()});
  viewport.addEventListener('pointermove',e=>{if(drag){viewport.scrollLeft=drag.l+drag.x-e.clientX;viewport.scrollTop=drag.t+drag.y-e.clientY}});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(type,()=>{drag=null});
  const meta=document.createElement('small');meta.className='ms-note';meta.textContent=p.metadata.coordinateMethod+' · '+(p.metadata.photoMatch||'');meta.append(' · ',link('Original photograph',p.url));
  dialog.append(bar,viewport,meta,credits());
 }
 return {show(r){current=r;draw()},clear(){current=null;draw()}};
}

// Passage viewer lifecycle: keep unchanged selections mounted, discard stale
// asynchronous lookups, and close dialogs before changing range or mode.
const passageActive=new WeakMap();
export function syncPassageViewer(root,refs,enabled,options,load){
 const key=enabled?JSON.stringify(refs):null;
 const old=passageActive.get(root);
 if(old&&old.key===key)return;
 if(old){old.viewer?.clear();passageActive.delete(root);}
 root.replaceChildren();root.hidden=!enabled;
 if(!enabled)return;
 const title=document.createElement('h3');title.textContent=options.name+' — selected passage';
 const body=document.createElement('div');body.className='ms-panel';body.dir='ltr';
 root.append(title,body);
 if(!refs.length){body.textContent='No matching native verses.';return;}
 if(refs.length>50){body.textContent='For manuscript viewing, select at most 50 native verses per tradition.';return;}
 const viewer=mountViewer(body,options),state={key,viewer};
 passageActive.set(root,state);body.textContent='Locating passage manuscript regions…';
 Promise.resolve().then(()=>load(refs)).then(r=>{
  if(passageActive.get(root)===state)viewer.show(r);
 }).catch(e=>{
  if(passageActive.get(root)===state)body.textContent='Manuscript passage unavailable: '+String(e.message||e);
 });
}
