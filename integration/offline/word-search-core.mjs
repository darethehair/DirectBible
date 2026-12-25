// Shared word/phrase matcher. It never treats translations or different
// witness dictionary identifiers as equivalents. Accents are ignored for
// lookup, not removed from displayed Scripture.
const tokenPattern=/[\p{L}\p{M}\p{N}ʾʿ]+(?:[’'][\p{L}\p{M}\p{N}ʾʿ]+)*/gu;
export const normalize=s=>String(s??'').normalize('NFD').toLowerCase().replace(/\p{M}/gu,'').replace(/ς/g,'σ').trim();
const romanBase=s=>normalize(s).replace(/[ʾʿʼ‘’']/gu,'').replace(/ə/g,'e');
const roman=(s,w)=>{let t=romanBase(s);if(w==='lxx'||w==='nt')return t.replace(/ch/g,'kh');return t==='yahweh'||t==='yehwah'?'yahwah':t==='adonai'?'adonay':t};
export const fields={original:1,transliteration:2,literal:3,direct:4};
export const modes=['direct','literal','original','transliteration','identity'];
export const tokens=s=>[...String(s??'').matchAll(tokenPattern)].map(m=>({word:normalize(m[0]),start:m.index,end:m.index+m[0].length})).filter(x=>x.word);
export function spans(text,query,mode,w){
 const q=tokens(query).map(x=>x.word),seq=tokens(text),key=mode==='transliteration'?t=>roman(t,w):t=>t;
 if(!q.length)return [];
 const found=[];
 for(let i=0;i+q.length<=seq.length;i++){
  if(q.every((x,j)=>key(x)===key(seq[i+j].word)))found.push([seq[i].start,seq[i+q.length-1].end]);
 }
 return found;
}
export function parentRomanSpans(row,query,w){
 const q=tokens(query).map(x=>roman(x.word,w)),items=row[8]??[],found=[];
 if(!q.length)return found;
 for(let i=0;i+q.length<=items.length;i++)if(q.every((x,j)=>x===roman(items[i+j][0],w))) {
  // OT native token offsets are Unicode code-point positions.
  const chars=Array.from(row[2]);found.push([chars.slice(0,items[i][1]).join('').length,chars.slice(0,items[i+q.length-1][2]).join('').length]);
 }
 return found;
}
export function identityMatch(value,q,w){
 const needle=normalize(q);if(!needle||!value)return false;
 const form=normalize(value);
 // Full IDs and native headword labels are matched only within their own
 // witness. NT G-numbers may have optional leading zeros; MT/Hebrew IDs
 // are never interpreted as Greek Strong's numbers.
 if(w==='nt'){
  const numeric=s=>/^g0*(\d+)([a-z]*)$/.exec(s);
  const a=numeric(form),b=numeric(needle);
  return !!a&&!!b&&a[1]===b[1]&&(!b[2]||a[2]===b[2]);
 }
 if(w==='scroll')return false;
 if(w==='mt'){
  const hsv=/^(?:h|oshb:)?0*(\d+)(?: ?([a-z]+))?$/.exec(needle),actual=/^oshb:0*(\d+)(?: ?([a-z]+))?$/.exec(form);
  if(hsv&&actual)return hsv[1]===actual[1]&&(!hsv[2]||hsv[2]===actual[2]);
 }
 if(needle.includes(':'))return form===needle;
 return form===needle||form.replace(/^[^:]+:/,'')===needle;
}
export function match(row,query,mode,w,{identity=true}={}){
 if(!String(query??'').trim())return [];
 const queryTokens=tokens(query),phrase=queryTokens.length>1;
 let kinds=mode==='all'?modes:[mode];
 return kinds.filter(k=>{
  if(k==='identity')return identity&&(mode==='identity'||!phrase||String(query).includes(':'))&&row[5].some(x=>identityMatch(x,query,w));
  if(!fields[k])return false;
  const text=row[fields[k]];
  if(k==='transliteration'){
   const needle=roman(queryTokens[0]?.word??'',w);
   let hay=romanBase(text);if(w==='lxx'||w==='nt')hay=hay.replace(/ch/g,'kh');
   const aliases=(w==='mt'||w==='scroll')?(needle==='yahwah'?['yahwah','yahweh','yehwah']:needle==='adonay'?['adonay','adonai']:[needle]):[needle];
   if(aliases.some(n=>hay.includes(n))&&spans(text,query,k,w).length)return true;
   if(row[8]?.length&&aliases.some(n=>hay.replace(/[^\p{L}\p{N}]/gu,'').includes(n))&&parentRomanSpans(row,query,w).length)return true;
  }else if(normalize(text).includes(queryTokens[0]?.word??'')&&spans(text,query,k,w).length)return true;
  // Match exact original-language constituent words as native OT study does.
  return k==='original'&&queryTokens.length===1&&row[6].some(x=>normalize(x)===queryTokens[0].word);
 });
}
export function splitReference(id){
 const parts=id.split('/');if(parts[0]==='nt')return {w:'nt',book:parts[1],chapter:+parts[2],verse:+parts[3]};
 if(parts[0]==='1QIsa-a')return {w:'scroll',book:'Isa',chapter:+parts[2],verse:+parts[3]};
 return {w:parts[0],book:parts[2],chapter:+parts[3],verse:+parts[4]};
}
const hebrewRoman={'א':'ʾ','ב':'b','ג':'g','ד':'d','ה':'h','ו':'w','ז':'z','ח':'ḥ','ט':'ṭ','י':'y','כ':'k','ך':'k','ל':'l','מ':'m','ם':'m','נ':'n','ן':'n','ס':'s','ע':'ʿ','פ':'p','ף':'p','צ':'ṣ','ץ':'ṣ','ק':'q','ר':'r','ש':'š','ת':'t'};
function nativeParentRoman(v){
 const ts=new Map(v.layers.transliteration.tokens.map(t=>[t.id,t])),edges=new Map();
 for(const e of v.edges)if(e.target_layer==='transliteration')for(const sid of e.source_ids)edges.set(sid,[...(edges.get(sid)??[]),...e.target_ids]);
 return v.source_tokens.flatMap(parent=>{
  const ids=[parent.id,...(parent.components??[]).map(c=>c.id)],hits=[...new Set(ids.flatMap(id=>edges.get(id)??[]))].map(t=>ts.get(t)).filter(t=>t&&t.kind!=='punctuation').sort((a,b)=>a.start-b.start);
  return hits.length?[[hits.map(t=>t.surface).join(''),hits[0].start,hits.at(-1).end]]:[];
 });
}
export function nativeRows(data,w,path,ntIdentities){
 if(w==='nt'){
  const [,slug,ch]=/^nt\/data\/([^/]+)\/(\d+)\.json\.gz$/.exec(path)||[];
  if(!slug)throw Error('Invalid NT native path');
  return data.verses.map(v=>{const id=`nt/${slug}/${+ch}/${+v.v}`;return [id,v.greek,v.alignment.translit.map(t=>t.text+(t.after??'')).join(''),v.literal,v.dgt,ntIdentities?.get(id)||[],[],0,[]]});
 }
 if(w==='scroll')return Object.entries(data).sort((a,b)=>+a[0]-+b[0]).filter(([,r])=>r.witness).map(([,r])=>{
  const v=r.witness,original=v.tokens.map(t=>t.marked+(t.after??'')).join('');
  return [v.id,original,original.replace(/[א-ת]/gu,x=>hebrewRoman[x]??x),(r.literalSpans??[]).map(t=>t.text).join(''),v.directDraft,[],[],0,[]]
 });
 return data.filter(v=>v.id.startsWith(w+'/')).map(v=>{
  const components=v.source_tokens.flatMap(t=>t.components??[]).filter(t=>t.language);
  return [v.id,v.source_text,v.layers.transliteration.text,v.layers.literal.text,v.layers.direct.text,[...new Set(components.map(t=>t.lemma_id).filter(Boolean))],[...new Set([...v.source_tokens.filter(t=>t.language),...components].map(t=>t.surface))],0,w==='mt'?nativeParentRoman(v):[]];
 });
}
// A lossless negative test for simple ASCII queries. The bitset is generated
// from every exact text layer, original component and native-word Roman forms
// of the authenticated projection. False positives are allowed; uncertain or
// non-ASCII/identity queries always search the actual part.
export function maybeAsciiMatch(part,query,mode){
 const raw=String(query??'').trim().toLowerCase();
 if(mode==='identity'||!part.asciiPresence||!(/^[a-z]+(?: +[a-z]+)*$/.test(raw)))return true;
 const longest=raw.split(/ +/).sort((a,b)=>b.length-a.length)[0];
 if(longest.length<4||['yahwah','yahweh','yehwah','adonay','adonai'].includes(longest))return true;
 let bits;try{bits=Uint8Array.from(atob(part.asciiPresence),x=>x.charCodeAt(0))}catch{return true}
 if(bits.length!==Math.ceil(26**3/8))return true;
 const has=t=>{for(let i=0;i<=t.length-3;i++){const a=(t.charCodeAt(i)-97)*676+(t.charCodeAt(i+1)-97)*26+t.charCodeAt(i+2)-97;if(!(bits[a>>3]&(1<<(a&7))))return false}return true};
 return [...new Set([longest,longest.replace(/ch/g,'kh'),longest.replace(/kh/g,'ch')])].some(has);
}
