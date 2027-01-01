import {papyrusLayers,layerLabels} from './state.mjs';
const el=(d,t,text)=>{const n=d.createElement(t);if(text!==undefined)n.textContent=text;return n};
export function createPapyrusControls(doc,{onSelect=()=>{},onLayers=()=>{},sharedLayers=false}={}){
 const box=el(doc,'fieldset');box.className='db-papyrus-controls';box.id='db-nt-papyrus-controls';box.hidden=true;
 box.append(el(doc,'legend','Reading view · ancient witnesses'));
 const mode=el(doc,'select');mode.id='db-papyrus-mode';mode.setAttribute('aria-label','Reading witness view');
 for(const [v,l] of [['base','Greek NT only'],['parallel','Compare Greek NT and papyrus'],['only','Selected papyrus only']]){const o=el(doc,'option',l);o.value=v;mode.append(o);}
 const label=el(doc,'label','Reading view ');label.append(mode);box.append(label);
 const witness=el(doc,'select');witness.id='db-papyrus-witness';witness.setAttribute('aria-label','Independent papyrus witness');
 const wl=el(doc,'label','Manuscript ');wl.append(witness);box.append(wl);
 const levels=el(doc,'div');levels.setAttribute('role','group');levels.setAttribute('aria-label','Papyrus text layers');const picks={};
 for(const k of papyrusLayers){const l=el(doc,'label'),c=el(doc,'input');c.type='checkbox';c.value=k;picks[k]=c;l.append(c,' '+layerLabels[k]);levels.append(l);c.onchange=()=>onLayers(papyrusLayers.filter(x=>picks[x].checked));}
 if(!sharedLayers)box.append(levels);
 const status=el(doc,'p');status.className='db-papyrus-status';status.setAttribute('role','status');box.append(status);
 mode.onchange=()=>onSelect(witness.value,mode.value);witness.onchange=()=>onSelect(witness.value,mode.value==='base'?'parallel':mode.value);
 function update(state,choices,message=''){
  const all=[...new Set([...choices,...(state.name?[state.name]:[])])];
  if(!all.length&&state.mode==='base'&&!message){box.hidden=true;return;}
  box.hidden=false;mode.value=state.mode;witness.replaceChildren();
  if(!all.length){const o=el(doc,'option','No indexed witness');o.value='';witness.append(o);}
  for(const n of all){const o=el(doc,'option',n+(choices.includes(n)?'':' — no surviving evidence in selection'));o.value=n;witness.append(o);}
  if(state.name&&all.includes(state.name))witness.value=state.name;
  witness.disabled=!all.length;mode.options[1].disabled=mode.options[2].disabled=!all.length;
  wl.hidden=mode.value==='base';levels.hidden=mode.value==='base';for(const k of papyrusLayers)picks[k].checked=state.layers.includes(k);
  status.textContent=message||(!choices.length&&state.name?'No surviving identifiable letters from '+state.name+' in this selection.':'');
  status.hidden=!status.textContent;
 }
 return {box,update};
}
