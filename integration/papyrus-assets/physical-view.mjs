import {mountPapyrusPhoto} from './photos.mjs';
// Browse reviewed individual source witnesses in their actual source order.
import {createPapyrusReader,renderPapyrusGroup,resolveWitnessSource,sourceNotice,hasSurvivingLetters} from './reader.mjs';
import {papyrusHref,papyrusLayers,nativeLabel} from './state.mjs';
import {installPapyrusStyle} from './presentation.mjs';
const el=(d,t,text)=>{const n=d.createElement(t);if(text!==undefined)n.textContent=text;return n;};
export async function mountPhysicalPapyrus(host,{query='',onRoute=()=>{},corpus=createPapyrusReader()}={}){
 const doc=host.ownerDocument,q=new URLSearchParams(query);installPapyrusStyle(doc);host.replaceChildren();
 const section=el(doc,'section');section.className='db-papyrus-physical';host.append(section);
 section.append(el(doc,'h2','Ancient papyrus text'),el(doc,'p','Browse one individual witness in source order. Verse labels are navigation aids; missing text is not taken from another edition.'));
 const status=el(doc,'p');status.setAttribute('role','status');section.append(status);
 const choice=el(doc,'select'),label=el(doc,'label','Manuscript ');label.append(choice);section.append(label);
 const nav=el(doc,'div'),prev=el(doc,'button','Previous source group'),next=el(doc,'button','Next source group'),jump=el(doc,'select');prev.type=next.type='button';jump.setAttribute('aria-label','Source group');nav.append(prev,jump,next);section.append(nav);
 const body=el(doc,'article');section.append(body);let serial=0,data=null,index=null,at=0;
 function show(n,notify=true){
  if(!data||n<0||n>=data.groups.length)return;at=n;jump.selectedIndex=n;prev.disabled=n===0;next.disabled=n===data.groups.length-1;
  const g=data.groups[n],source=resolveWitnessSource(index,data);body.replaceChildren();
  const view=el(doc,'article');body.append(view);renderPapyrusGroup(view,g,{source,layers:papyrusLayers});void mountPapyrusPhoto(view,g,{autoOpen:true});
  if(g.nativeId&&hasSurvivingLetters(g)){const a=el(doc,'a','Compare '+nativeLabel(g.nativeId)+' in the Bible reader');a.href=papyrusHref(g.nativeId,{name:data.witness,mode:'parallel',layers:papyrusLayers});body.append(a);}
  body.append(sourceNotice(doc,source,data.witness));status.textContent='Source group '+(n+1)+' of '+data.groups.length;
  if(notify)onRoute({witness:data.witness,group:g.id});
 }
 async function select(name,group='',notify=true){const token=++serial;body.replaceChildren();status.textContent='Loading reviewed witness…';prev.disabled=next.disabled=jump.disabled=true;
  try{const d=await corpus.witness(name);if(token!==serial)return;data=d;jump.replaceChildren();
   for(const [i,g] of data.groups.entries()){const o=el(doc,'option',(i+1)+'. '+(g.reference||nativeLabel(g.nativeId)||'Unassigned physical text'));o.value=g.id;jump.append(o);}
   jump.disabled=false;show(Math.max(0,data.groups.findIndex(g=>g.id===group)),notify);
  }catch(e){if(token!==serial)return;data=null;status.textContent='Witness unavailable. '+e.message;}
 }
 prev.onclick=()=>show(at-1);next.onclick=()=>show(at+1);jump.onchange=()=>show(jump.selectedIndex);choice.onchange=()=>select(choice.value);
 try{index=await corpus.index();for(const k of Object.keys(index.witnesses)){const o=el(doc,'option',k);o.value=k;choice.append(o);}if(!choice.options.length)throw Error('No independently reviewed witness is indexed.');if(Object.hasOwn(index.witnesses,q.get('witness')))choice.value=q.get('witness');await select(choice.value,q.get('group')??'',false);}
 catch(e){status.textContent=e.message;choice.disabled=prev.disabled=next.disabled=jump.disabled=true;}
 return {state:()=>({witness:data?.witness,group:data?.groups[at]?.id}),select,show};
}
