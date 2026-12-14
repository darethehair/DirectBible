// Adapt the independent NT candidate index without altering the Galilee pilot data.
export const BOOKS="matthew mark luke john acts romans 1corinthians 2corinthians galatians ephesians philippians colossians 1thessalonians 2thessalonians 1timothy 2timothy titus philemon hebrews james 1peter 2peter 1john 2john 3john jude revelation".split(" ");
export function validRef(ref){const m=/^([a-z0-9]+)\.([1-9]\d*)\.([1-9]\d*)$/.exec(ref);return !!m&&BOOKS.includes(m[1])}
export function refLabel(ref){const [book,c,v]=ref.split(".");return book.replace(/^([123])?([a-z])/,(_,n,l)=>(n?n+" ":"")+l.toUpperCase())+" "+c+":"+v}
export function adaptIndex(index,pilot,ref){
 if(index?.schema!==1||!index.places||!index.verseLinks)return {places:pilot.places,focus:null,full:false};
 const refs=new Map();
 for(const [key,links] of Object.entries(index.verseLinks))for(const link of links){if(!refs.has(link.id))refs.set(link.id,[]);refs.get(link.id).push(key)}
 const places=Object.entries(index.places).map(([id,p])=>{
  const old=pilot.places.find(q=>q.id===id);
  return {id,name:old?.name||p.name,greek:old?.greek,refs:refs.get(id)||[],type:p.type,special:p.special||[],
   candidates:p.candidates.filter(c=>Array.isArray(c.coordinates)&&c.coordinates.length===2&&c.coordinates.every(Number.isFinite)&&Math.abs(c.coordinates[1])<85).map(c=>({...c,label:c.label||p.name,confidence:Number.isFinite(c.score)?"Source score "+c.score:"No numeric source score"}))};
 }).sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
 for(const p of pilot.places)if(!places.some(q=>q.id===p.id))places.push({...p,refs:p.refs.map(r=>{const m=/^(\w+) (\d+):(\d+)$/.exec(r);return m?m[1].toLowerCase()+"."+m[2]+"."+m[3]:r}).filter(validRef)});
 const focus=validRef(ref)?new Set((index.verseLinks[ref]||[]).map(l=>l.id)):null;
 return {places,focus,full:true};
}
export function within(point,box){return point[0]>=box.x&&point[0]<=box.x+box.w&&point[1]>=box.y&&point[1]<=box.y+box.h}

/* A requested place must never resolve to an unrelated default place. */
export function initialPlace(places,focus,requestedId,requestedRef){
 if(requestedId){
  const i=places.findIndex(p=>p.id===requestedId);
  if(i<0||focus&&!focus.has(requestedId))return -1;
  return i;
 }
 if(requestedRef&&focus){
  return places.findIndex(p=>focus.has(p.id));
 }
 if(requestedRef)return -1;
 const i=places.findIndex(p=>p.id==='af2161c');
 return i>=0?i:places.length?0:-1;
}
