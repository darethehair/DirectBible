// Limited page associations from the previously authorized release-685 pilot.
 // No text-length estimates or verse positions. Page associations are unverified.
import {page} from './engine.mjs';
const ranges=[
 ['n150',10,14,11,20],['n151',11,20,11,43],
 ['n152',11,43,13,8],['n153',13,8,13,32],
 ['n154',13,32,13,54],['n155',13,54,14,16],
 ['n156',14,16,14,37]
];
const key=(c,v)=>c*10000+v;
export function fullPage(id,width=4096,height=6144,source='Masoretica page-range metadata'){
 return page(id,'https://archive.org/download/codex-alexandrinus/page/'+id+'.jpg',width,height,
 [{x:0,y:0,w:1,h:1}],{pageOnly:true,approximate:true,unverifiedAssociation:true,source,
 coordinateMethod:'Possible manuscript page — verse location unavailable'});
}
export function pageLookup(ref){
 if(ref.oldGreek||String(ref.book).toLowerCase().replace(/[^a-z0-9]/g,'')!=='leviticus'||
 !Number.isInteger(ref.chapter)||!Number.isInteger(ref.verse)||ref.chapter<1||ref.verse<1||ref.verse>999)return [];
 const k=key(ref.chapter,ref.verse);
 return ranges.filter(([,sc,sv,ec,ev])=>k>=key(sc,sv)&&k<=key(ec,ev)).map(([id])=>fullPage(id));
}
