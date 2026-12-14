// Recovered v9 physical-line parser, generalized to a source book ID.
// The production build indexes the pinned source offline using the same walk.
export const ntBookIds=Object.freeze(Object.fromEntries("matthew mark luke john romans 1corinthians 2corinthians galatians ephesians philippians colossians 1thessalonians 2thessalonians hebrews 1timothy 2timothy titus philemon acts james 1peter 2peter 1john 2john 3john jude revelation".split(" ").map((slug,i)=>[slug,i+33])));
export function locateVerse(xml,slug,c,v){
 let correctionOnly=false,lookupKind="missing";
 const book=ntBookIds[slug]; if(!book||!Number.isInteger(c)||!Number.isInteger(v)||c<1||v<1)return {groups:[],correctionOnly,lookupKind};
 const prefix='xml:id="V-B'+book+'K'+c+'V'+v+'-'+book+'-';
 const start=xml.indexOf(prefix);if(start<0)return {groups:[],correctionOnly,lookupKind};
 const open=xml.lastIndexOf('<ab',start),end=xml.indexOf('</ab>',start);if(open<0||end<0)throw Error('Invalid verse structure');
 lookupKind="encoded";const before=xml.slice(0,open);const last=[...before.matchAll(/<(lb|pb|cb)\b[^>]*xml:id="([^"]+)"[^>]*>/g)].pop();
 const doc=new DOMParser().parseFromString('<root>'+xml.slice(open,end+5)+'</root>','application/xml');
 if(doc.querySelector('parsererror'))throw Error('Verse XML could not be parsed');
 const initial=last?.[1]==='lb'?last[2]:null;
 let current=initial,found=new Set(),includeCorrections=false;
 function walk(n){if(n.nodeType===3){if(current&&/\p{L}/u.test(n.nodeValue)&&n.parentElement.closest('w,pc'))found.add(current);return}if(n.nodeType!==1)return;const tag=n.localName;if(tag==='rdg'&&n.getAttribute('type')==='corr'&&!includeCorrections)return;if(['note','seg','supplied'].includes(tag))return;if(tag==='lb'){current=n.getAttribute('xml:id')||current;return}if(tag==='pb'||tag==='cb'){current=null;return}for(const child of n.childNodes)walk(child)}
 walk(doc.documentElement);if(!found.size&&doc.querySelector('rdg[type="corr"]')){includeCorrections=true;current=initial;walk(doc.documentElement);correctionOnly=found.size>0}
 const map=new Map();for(const line of found){const m=line.match(/^(Q\d+-\d+[rv])-(\d+)-(\d+)$/);if(!m||+m[2]<1||+m[2]>4||+m[3]<1||+m[3]>48)continue;const key=m[1]+'-'+m[2];if(!map.has(key))map.set(key,{page:m[1],column:+m[2],lines:[]});map.get(key).lines.push(+m[3])}
 return {groups:[...map.values()],correctionOnly,lookupKind};
}
export function locateJohn(xml,c,v){return locateVerse(xml,'john',c,v)}
