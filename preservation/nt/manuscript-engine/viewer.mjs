import {crops,padded,passageCrops} from './engine.mjs';
const ns='http://www.w3.org/2000/svg';
function el(n,attrs){const e=document.createElementNS(ns,n);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e}
function button(label,action){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;return b}
function photo(p,b,highlight=false){
 const wrap=document.createElement('div');wrap.className='ms-picture';wrap.style.aspectRatio=String(p.width*b.w)+' / '+String(p.height*b.h);
 const im=document.createElement('img');im.alt='Codex Sinaiticus '+p.id;im.draggable=false;
 im.style.cssText='position:absolute;max-width:none;width:'+(100/b.w)+'%;height:'+(100/b.h)+'%;left:'+(-100*b.x/b.w)+'%;top:'+(-100*b.y/b.h)+'%;';
 im.onerror=()=>{wrap.replaceChildren();wrap.textContent='Photograph unavailable.'};im.src=p.url;wrap.append(im);
 if(highlight){const svg=el('svg',{viewBox:'0 0 1000 1000',preserveAspectRatio:'none','aria-hidden':'true'});svg.classList.add('ms-overlay');for(const r of p.regions)svg.append(el('rect',{x:r.x*1000,y:r.y*1000,width:r.w*1000,height:r.h*1000,fill:'#ffc000','fill-opacity':.25,stroke:'#ba8700','stroke-width':1.5}));wrap.append(svg)}
 return wrap
}
function link(label,url){const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
export function mountViewer(root){
 let current=null,index=0,zoom=100,highlight=true,dialog=null,viewport=null,stage=null,previousFocus=null;
 function close(){if(dialog?.open)dialog.close();dialog?.remove();dialog=null;viewport=null;stage=null;previousFocus?.focus?.({preventScroll:true});previousFocus=null}
 function credits(){const n=document.createElement('small');n.className='ms-note';n.append(current?.metadata?.passage?'Combined indexed physical lines; adjacent words may be included. Missing lines are not interpolated. ':'Whole-line crops may include adjacent words. ',link('Codex Sinaiticus Project','https://codexsinaiticus.org/'),' / ',link('Theosis Library','https://theosislibrary.com/collections/sinaiticus'),' · ',link('CC BY-NC-SA 3.0','https://creativecommons.org/licenses/by-nc-sa/3.0/'));return n}
 function notes(){const missing=current?.metadata?.missing||[];const n=document.createElement('small');n.className='ms-note';const messages=[];if(current?.metadata?.correctionOnly)messages.push('Correction-only reading; not original-hand text.');if(missing.length)messages.push('Photograph unavailable for '+missing.join(', ')+'.');if(current?.metadata?.passage){const m=current.metadata;messages.push(m.located+' of '+m.selected+' selected verses have indexed regions.');if(m.missingReferences.length)messages.push('Missing or partial manuscript locations: '+m.missingReferences.join(', ')+'.');if(m.correctionReferences.length)messages.push('Correction-only readings: '+m.correctionReferences.join(', ')+'.');}n.textContent=messages.join(' ');return n}
 function draw(){
  close();root.replaceChildren();if(!current||current.status==='disabled'||current.status==='stale')return;
  if(current.status!=='ok'){const msg=document.createElement('p');msg.className='ms-note';msg.textContent=current.message||(current.metadata?.passage?'No manuscript regions available for this selection.':'Manuscript unavailable for this verse.');root.append(msg);if(current.metadata?.passage){const n=notes();if(n.textContent)root.append(n);root.append(credits());}if(current.metadata?.groups?.length)root.append(link('Open manuscript viewer','https://manuscripts.csntm.org/manuscript/View/GA_01'));return}
  for(const [i,p] of current.pages.entries()){
   for(const r of (p.metadata.passage?passageCrops(p):crops(p))){const b=button('',()=>open(i,b));b.className='ms-crop';b.setAttribute('aria-label','Explore full manuscript page '+p.id);b.title='Open full manuscript page '+p.id;b.append(photo(p,padded(r)));root.append(b)}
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
  const check=document.createElement('input');check.type='checkbox';check.checked=highlight;const hlabel=document.createElement('label');hlabel.append(check,' Highlight');check.onchange=()=>{highlight=check.checked;const x=viewport.scrollLeft,y=viewport.scrollTop;fullDraw();viewport.scrollLeft=x;viewport.scrollTop=y};
  const focus=button(current?.metadata?.passage?'Focus passage':'Focus verse',()=>{scale(250);const r=p.regions[0];if(r){viewport.scrollLeft=(r.x+r.w/2)*stage.offsetWidth-viewport.clientWidth/2;viewport.scrollTop=(r.y+r.h/2)*stage.offsetHeight-viewport.clientHeight/2}});
  bar.append(button('Close',close));if(current.pages.length>1)bar.append(prev,label,next);else bar.append(label);
  bar.append(button('−',()=>scale(zoom-25)),slider,output,button('+',()=>scale(zoom+25)),button('Fit',()=>{scale(100);viewport.scrollTo(0,0)}),focus,hlabel);
  viewport=document.createElement('div');viewport.className='ms-viewport';stage=document.createElement('div');stage.className='ms-stage';stage.style.width=zoom+'%';stage.append(photo(p,{x:0,y:0,w:1,h:1},highlight));viewport.append(stage);
  let drag=null;viewport.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;drag={x:e.clientX,y:e.clientY,l:viewport.scrollLeft,t:viewport.scrollTop};viewport.setPointerCapture(e.pointerId);e.preventDefault()});
  viewport.addEventListener('pointermove',e=>{if(drag){viewport.scrollLeft=drag.l+drag.x-e.clientX;viewport.scrollTop=drag.t+drag.y-e.clientY}});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(type,()=>{drag=null});
  const meta=document.createElement('small');meta.className='ms-note';meta.textContent=p.metadata.coordinateMethod+' · '+(p.metadata.photoMatch||'');meta.append(' · ',link('Original photograph',p.url));
  dialog.append(bar,viewport,meta,credits());
 }
 return {show(r){current=r;draw()},clear(){current=null;draw()}};
}
