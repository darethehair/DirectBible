// Original DGTBible itinerary annotations based on the SBLGNT narrative.
// No external route geometry. A stop refers to an existing reviewed atlas
// association, not a new coordinate or a claim about the precise path.
const stop=(ref,place,travel="unspecified",note="")=>({ref,place,travel,note});
const a=(c,v,place,travel,note)=>stop("acts."+c+"."+v,place,travel,note);
const m=(c,v,place,travel,note)=>stop("mark."+c+"."+v,place,travel,note);
export const JOURNEYS=[
 {id:"paul-1",title:"Paul · First missionary journey",person:"Paul",passage:"Acts 13–14",stops:[
 a(13,1,"Antioch 1"),a(13,4,"Seleucia","land"),a(13,5,"Salamis","sea"),a(13,6,"Paphos","land"),a(13,13,"Perga","sea","Voyage to Pamphylia; exact port and inland approach unspecified."),
 a(13,14,"Antioch 2","land"),a(13,51,"Iconium","land"),a(14,6,"Lystra","land"),a(14,20,"Derbe","land"),
 a(14,21,"Lystra","land"),a(14,21,"Iconium","land"),a(14,21,"Antioch 2","land"),a(14,25,"Perga","land"),a(14,25,"Attalia","land"),a(14,26,"Antioch 1","sea","Return to the sending assembly; intermediate port unspecified.")]},
 {id:"paul-2",title:"Paul · Second missionary journey",person:"Paul",passage:"Acts 15:36–18:22",stops:[
 a(15,35,"Antioch 1"),a(16,1,"Derbe","land","Through Syria and Cilicia; individual intermediate stops unnamed."),a(16,1,"Lystra","land"),
 a(16,8,"Troas","land","Through inland regions and past Mysia; Bithynia was not visited."),a(16,11,"Samothrace","sea"),a(16,11,"Neapolis","sea"),a(16,12,"Philippi","land"),
 a(17,1,"Amphipolis","land"),a(17,1,"Apollonia","land"),a(17,1,"Thessalonica","land"),a(17,10,"Berea","land"),a(17,15,"Athens","unspecified","Sent toward the sea; precise route to Athens unstated."),a(18,1,"Corinth","land"),a(18,18,"Cenchreae","land"),a(18,19,"Ephesus","sea"),a(18,22,"Caesarea","sea"),a(18,22,"Antioch 1","unspecified","The intermediate visit to the assembly is not explicitly named as Jerusalem in this verse.")]},
 {id:"paul-3",title:"Paul · Third missionary journey",person:"Paul",passage:"Acts 18:23–21:17",stops:[
 a(18,22,"Antioch 1","unspecified","Departure follows Acts 18:23."),a(19,1,"Ephesus","land","Through Galatia and Phrygia; individual stops unspecified."),
 a(20,2,"Greece","unspecified","Regional reference, not a specified city; through Macedonia."),a(20,6,"Philippi","land","Returned through Macedonia."),a(20,6,"Troas","sea"),a(20,13,"Assos","land","Paul went by land; companions sailed."),a(20,14,"Mitylene","sea"),a(20,15,"Chios","sea","Opposite Chios, not a claimed landing."),a(20,15,"Samos","sea"),a(20,15,"Miletus","sea"),a(21,1,"Cos","sea"),a(21,1,"Rhodes","sea"),a(21,1,"Patara","sea"),a(21,3,"Tyre","sea","Passed Cyprus offshore without landing."),a(21,7,"Ptolemais","sea"),a(21,8,"Caesarea","unspecified"),a(21,17,"Jerusalem","land")]},
 {id:"paul-rome",title:"Paul · Voyage to Rome",person:"Paul",passage:"Acts 27–28",stops:[
 a(25,13,"Caesarea","unspecified","Paul was held at Caesarea before the voyage (Acts 23:33–35; 27:1–2)."),a(27,3,"Sidon","sea"),a(27,5,"Myra","sea","Sailed under Cyprus and along Cilicia and Pamphylia."),a(27,7,"Cnidus","sea","Opposite Cnidus; no landing asserted."),a(27,7,"Salmone","sea","Near Salmone."),a(27,8,"Fair Havens","sea"),a(27,16,"Cauda","sea","Shelter under the island, not a landing."),a(28,1,"Malta","sea","Storm and shipwreck; actual course unknown. Phoenix was intended, not reached."),a(28,12,"Syracuse","sea"),a(28,13,"Rhegium","sea"),a(28,13,"Puteoli","sea"),a(28,15,"Forum of Appius","land"),a(28,15,"Three Taverns","land"),a(28,16,"Rome","land")]},
 {id:"jesus-mark",title:"Jesus · Selected movements in Mark",person:"Jesus",passage:"Mark 1–15 · selected named locations in narrative order",stops:[
 m(1,9,"Nazareth","unspecified","Place of departure; baptism in the Jordan is not assigned an exact site."),
 m(1,21,"Capernaum","unspecified","Selected named destinations only; intervening ministry and baptism not mapped precisely."),
 m(7,24,"Tyre","unspecified","The region of Tyre, not necessarily the city itself."),
 m(7,31,"Sidon","unspecified","Travel through Sidon toward the Sea of Galilee; the intervening Decapolis route is unspecified."),
 m(8,10,"Dalmanutha","unspecified","District reached by boat; exact identification uncertain."),
 m(8,22,"Bethsaida 2","unspecified","The reviewed Mark association retains an uncertain site identification."),
 m(8,27,"Caesarea Philippi","land","Villages of Caesarea Philippi."),
 m(9,33,"Capernaum","unspecified","The unnamed transfiguration mountain is not assigned a location."),
 m(10,46,"Jericho","unspecified","Journey through Judea and beyond the Jordan; intervening route unspecified."),
 m(11,11,"Jerusalem","land"),m(11,11,"Bethany 1","land"),m(11,15,"Jerusalem","land"),
 m(14,26,"Mount of Olives","land"),m(14,32,"Gethsemane","land"),
 m(15,22,"Golgotha","unspecified","Intermediate arrest and trial locations are omitted.")]}
];
// Match only a place associated with the cited verse. Exact numbered names
// disambiguate identical ancient names. Never select a substitute site.
export function resolveJourney(journey,index){
 return journey.stops.map((s,i)=>{
  const links=index.verseLinks[s.ref]||[];
  const normalized=n=>n.toLowerCase().replace(/\s+\d+$/,'');
  let matches=links.filter(l=>index.places[l.id]?.name.toLowerCase()===s.place.toLowerCase());
  if(!matches.length&&!/\\s+\\d+$/.test(s.place))matches=links.filter(l=>normalized(index.places[l.id]?.name||'')===normalized(s.place));
  const link=matches.length===1?matches[0]:null,p=link?index.places[link.id]:null;
  const candidate=p?.candidates?.find(c=>Array.isArray(c.coordinates)&&c.coordinates.length===2&&c.coordinates.every(Number.isFinite));
  return {...s,number:i+1,placeId:link?.id||null,coordinates:candidate?.coordinates||null,candidateLabel:candidate?.label||"",alternativeCount:p?.candidates?.length||0};
 });
}
