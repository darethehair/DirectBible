// URL state only; discoverable witnesses are never selected implicitly.
export const papyrusLayers=Object.freeze(['original','transliteration','literal','direct']);
export const layerLabels=Object.freeze({original:'Original Greek (marked transcription)',transliteration:'Transliteration',literal:'Literal English',direct:'Direct English'});
const books=Object.freeze(['matthew','mark','luke','john','acts','romans','1corinthians','2corinthians','galatians','ephesians','philippians','colossians','1thessalonians','2thessalonians','1timothy','2timothy','titus','philemon','hebrews','james','1peter','2peter','1john','2john','3john','jude','revelation']);
const slug=s=>String(s??'').toLowerCase().replace(/[\s_-]+/g,'');
export const isPapyrusWitness=s=>typeof s==='string'&&/^P[1-9]\d{0,3}[a-z]?$/i.test(s);
export function normalizeNativeId(value){
  let m=/^nt\/(?:sblgnt\/)?([^/]+)\/(\d+)\/(\d+)$/.exec(String(value??''));
  if(!m)m=/^(?:nt:)?(.+?)\s+(\d+):(\d+)$/i.exec(String(value??''));
  if(!m)m=/^([^/]+)\/(\d+)\/(\d+)$/.exec(String(value??''));
  if(!m||!books.includes(slug(m[1]))||+m[2]<1||+m[3]<1)return null;
  return 'nt/'+slug(m[1])+'/'+Number(m[2])+'/'+Number(m[3]);
}
export function papyrusState(raw=''){
 const q=raw instanceof URLSearchParams?raw:new URLSearchParams(raw);
 const name=q.get('papyrus');const ls=q.get('papyruslayers');
 const valid=ls==='none'?[]:ls?.split(',').every(k=>papyrusLayers.includes(k))?[...new Set(ls.split(','))]:[...papyrusLayers];
 return {name:isPapyrusWitness(name)?name:'',mode:isPapyrusWitness(name)?q.get('papyrusmode')==='only'?'only':'parallel':'base',layers:valid};
}
export function appendPapyrusRoute(q,state){
 for(const k of ['papyrus','papyrusmode','papyruslayers'])q.delete(k);
 if(state?.name&&state.mode!=='base'){
  q.set('papyrus',state.name);q.set('papyrusmode',state.mode==='only'?'only':'parallel');
  q.set('papyruslayers',state.layers?.join(',')||'none');
 }
 return q;
}
export function papyrusHref(id,state){
 const native=normalizeNativeId(id);if(!native)return null;
 const q=appendPapyrusRoute(new URLSearchParams(),state);
 return '#'+native.replace(/^nt\/([123])(?=[a-z])/,'nt/$1-')+(q.size?'?'+q:'');
}
export function nativeLabel(id){let m=normalizeNativeId(id)?.split('/');if(!m)return '';const b=m[1].replace(/^(\d)([a-z])/,(_,n,c)=>n+' '+c.toUpperCase());return b[0].toUpperCase()+b.slice(1)+' '+m[2]+':'+m[3]}
