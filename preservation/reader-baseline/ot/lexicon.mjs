const promises=new Map();
const key=s=>String(s||'').trim().toLowerCase().normalize('NFC').replace(/ς/g,'σ');
const stripped=s=>key(s).normalize('NFD').replace(/\p{M}/gu,'');
export function hebrewId(id){const m=String(id||'').match(/^oshb:(\d+)([a-z]?)$/i);return m?'H'+m[1].padStart(4,'0')+m[2].toUpperCase():null}
export function lookup(w,data){
 if(!data||data.schema!==1)return {rows:[],kind:'unavailable'};
 if(w.language==='hbo'||w.language==='heb'||w.language==='arc'||hebrewId(w.lemma_id)){
  const id=hebrewId(w.lemma_id);
  return {rows:id?data.entries[id]||[]:[],kind:'hebrew'};
 }
 if(w.language!=='grc'||!w.lemma_id?.startsWith('pilot-grc:'))return {rows:[],kind:'unmatched'};
 const lemma=w.lemma_id.slice('pilot-grc:'.length),exact=data.entries[key(lemma)];
 if(exact?.length)return {rows:exact,kind:'exact'};
 const candidates=data.accentless[stripped(lemma)]||[];
 return {rows:candidates.flatMap(k=>data.entries[k]||[]),kind:'candidate'};
}
export function externalLink(label,url){const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
export function stepLink(code,version,label='STEP Bible word study'){
 const m=String(code||'').match(/^([HG])(\d{1,5})([A-Z]?)$/i);
 if(!m||Number(m[2])<1)return document.createTextNode('');
 const id=m[1].toUpperCase()+m[2].padStart(4,'0')+m[3];
 return externalLink(label,'https://www.stepbible.org/?q='+encodeURIComponent('version='+version+'|strong='+id)+'&skipwelcome');
}
export function strongLink(code,label){
 const m=String(code||'').match(/^([HG])(\d+)([A-Z]?)$/i);
 if(!m||Number(m[2])<1||Number(m[2])>(m[1].toUpperCase()==='H'?8674:5624))return document.createTextNode(label);
 return externalLink(label,'https://biblehub.com/'+(m[1].toUpperCase()==='H'?'hebrew':'greek')+'/'+Number(m[2])+'.htm');
}
function load(kind){
 if(!promises.has(kind))promises.set(kind,fetch(new URL('./ot-lexicon-'+kind+'.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Dictionary unavailable');return r.json()}).then(d=>{if(d.schema!==1||!d.entries)throw Error('Invalid dictionary');return d}).catch(()=>{promises.delete(kind);return null}));
 return promises.get(kind);
}
export async function renderDictionary(w,box){
 const heb=!!hebrewId(w.lemma_id),data=await load(w.language==='grc'?'g':'h');
 if(!box.isConnected)return;
 const {rows,kind}=lookup(w,data);box.replaceChildren();
 if(!rows.length){box.textContent=kind==='unavailable'?'Dictionary unavailable; reading and word search remain available.':'No matching dictionary headword for this identifier.';return}
 box.dataset.match=kind;
 const credit=document.createElement('small');credit.className='lexicon-source';credit.append('Dictionary: STEP Bible',heb?' · TBESH glosses · ':' · TBESG · ',externalLink('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/'));box.append(credit);
 if(!heb||rows.length>1){const note=document.createElement('p');note.className='lexicon-note';note.textContent=heb?'Multiple senses share this identifier.':kind==='candidate'?'Possible headword matches ignoring accents; not verified occurrence identities.':'Dictionary headword match, not a verified Strong’s assignment to this occurrence.';box.append(note)}
 for(const [es,sense,lemma,roman,gloss,definition] of rows){
  const p=document.createElement('p');p.className='lexicon-meaning';const head=document.createElement('bdi');head.lang=heb?w.language:'grc';head.textContent=lemma;
  p.append(head,roman?' ('+roman+')':'',' — '+gloss);box.append(p);
  if(!heb){const id=document.createElement('small');id.append(strongLink(es,'Dictionary entry '+es.replace(/^G0*/,'G')+(sense!==es?' · '+sense:'')),' · ',stepLink(es,'LXX','STEP Bible LXX word study (dictionary match)'));box.append(id)}
  if(definition){const details=document.createElement('details');details.className='lexicon-definition';const summary=document.createElement('summary');summary.textContent='Full dictionary entry';const body=document.createElement('div');body.textContent=definition;details.append(summary,body);box.append(details)}
 }
}
