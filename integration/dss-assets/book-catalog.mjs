// App-native reference identities; actual release availability is read from catalog.json.
export const nativeBooks=Object.freeze(Object.fromEntries([["Gen","Genesis"],["Exod","Exodus"],["Lev","Leviticus"],["Num","Numbers"],["Deut","Deuteronomy"],["Josh","Joshua"],["Judg","Judges"],["Ruth","Ruth"],["1Sam","1 Samuel"],["2Sam","2 Samuel"],["1Kgs","1 Kings"],["2Kgs","2 Kings"],["1Chr","1 Chronicles"],["2Chr","2 Chronicles"],["Ezra","Ezra"],["Neh","Nehemiah"],["Esth","Esther"],["Job","Job"],["Ps","Psalms"],["Prov","Proverbs"],["Eccl","Ecclesiastes"],["Song","Song of Songs"],["Isa","Isaiah"],["Jer","Jeremiah"],["Lam","Lamentations"],["Ezek","Ezekiel"],["Dan","Daniel"],["Hos","Hosea"],["Joel","Joel"],["Amos","Amos"],["Obad","Obadiah"],["Jonah","Jonah"],["Mic","Micah"],["Nah","Nahum"],["Hab","Habakkuk"],["Zeph","Zephaniah"],["Hag","Haggai"],["Zech","Zechariah"],["Mal","Malachi"]].map(([code,name])=>[code,Object.freeze({name,slug:name.toLowerCase().replace(/\s+/g,'-')})])));
export const sourcePin='f051578775b77b36164cfa16c402563d7d211a55';
export function parseNativeId(id){
 const m=typeof id==='string'&&id.match(/^(mt\/wlc|lxx\/swete(?:-old-greek)?)\/([^/]+)\/([1-9]\d*)\/((?:0|[1-9]\d*)[a-z]?)(?:\/(p[1-9]\d*))?$/);
 if(!m||(m[1]==='mt/wlc'&&(!/^\d+$/.test(m[4])||m[5]))||!Object.hasOwn(nativeBooks,m[2])||(m[1]==='lxx/swete-old-greek'&&m[2]!=='Dan')||(m[1]==='lxx/swete'&&m[2]==='Dan'))return null;
 return {edition:m[1],code:m[2],chapter:m[3],verse:m[4],part:m[5]||null,...nativeBooks[m[2]]};
}
export function nativeName(id){const b=parseNativeId(id);return b?b.name+' '+b.chapter+':'+b.verse+(b.part?' (paragraph '+b.part.slice(1)+')':''):String(id??'')}
export function rootHref(id,witness){const b=parseNativeId(id);if(!b||b.part||!/^\d+$/.test(b.verse))return null;const mt=b.edition==='mt/wlc';return '#ot/'+b.slug+'/'+b.chapter+'/'+b.verse+'?'+new URLSearchParams({reading:mt?'mt':'lxx',...(mt?{}:{view:'range',tradition:'lxx'}),dss:witness})}
export function checkedCatalog(raw){
 if(raw?.schema!==1||raw.sourceCommit!==sourcePin||!raw.books||Array.isArray(raw.books))throw Error('Invalid DSS release catalog');
 for(const [code,book] of Object.entries(raw.books)){
  const known=nativeBooks[code];if(!known||book.name!==known.name||book.slug!==known.slug||!Number.isInteger(book.totalMtVerses)||book.totalMtVerses<1||typeof book.mapped!=='boolean'||!Array.isArray(book.witnesses)||book.witnesses.some(w=>typeof w!=='string'||!w))throw Error('Invalid DSS book catalog: '+code);
 }
 return raw;
}
export function catalogBookForReference(target,catalog){
 const value=String(target||'').trim().toLowerCase();
 for(const [code,b] of Object.entries(catalog?.books??{})){const name=b.name.toLowerCase();if(value===name||value.startsWith(name+' '))return {code,...b}}
 return null;
}
export const catalogNativeId=(id,catalog)=>{const p=parseNativeId(id);return !!p&&catalog?.books?.[p.code]?.mapped===true};

// Composition classifications do not assert archaeological authentication.
// Exact pinned TF witness IDs are never changed. Links are reference-only:
// neither this module nor the reader requests or bundles external images.
const iaaArchive='https://www.deadseascrolls.org.il/explore-the-archive/';
const iaaContent='https://www.deadseascrolls.org.il/learn-about-the-scrolls/scrolls-content?locale=en_US';
const iaaDiscovery='https://www.deadseascrolls.org.il/learn-about-the-scrolls/discovery-sites?locale=en_US';
const iaaRecord=id=>iaaArchive+'manuscript/'+id+'-1?locale=en_US';
const source=(title,url)=>Object.freeze({title,url});
const contentSource=source('IAA: biblical and ritual manuscript types',iaaContent);
const archiveSource=source('IAA catalogue (search exact witness label)',iaaArchive);
const seiyal=source('IAA: Seiyal collection and discovery sites',iaaDiscovery);
const orion2000=source('Orion Center bibliography: DJD XXXVIII (2000)', 'https://orion.huji.ac.il/resources/bib/year/2000.shtml');
const yadin=source('NLI: Yadin, Tefillin from Qumran (1969)', 'https://www.nli.org.il/en/books/NNL_ALEPH990022985400205171/NLI');
const feldman=source('Feldman & Feldman, Revue de Qumran (2024)', 'https://doi.org/10.2143/RQ.36.2.3293842');
const disputed=source('Justnes & Rasmussen: More Dubious Dead Sea Scrolls (2021)', 'https://uia.brage.unit.no/uia-xmlui/bitstream/handle/11250/2727314/Justnes.pdf?sequence=2');
const selected='Contains selected biblical passages, not a continuous biblical scroll. Physical sequence need not follow chapter order.';
const p=(type,short,description,sources=[])=>Object.freeze({type,short,description,sources:Object.freeze(sources)});
const biblical=p('biblical','Biblical text','Biblical text as indexed by the pinned edition. Witness labels alone do not establish authenticity, findspot, completeness or the identity of every fragment.',[archiveSource]);
const tefillinIds=new Set(['1Q13','8Q3','Mur4',...Array.from({length:19},(_,n)=>'4Q'+(128+n))]);
const mezuzotIds=new Set(['8Q4',...Array.from({length:7},(_,n)=>'4Q'+(149+n))]);
// Exact catalogue links above were checked; 4Q133, 4Q137 and 4Q153
// were not accessible from the catalogue lookup and receive a general link.
const unverifiedCatalogue=new Set(['4Q133','4Q137','4Q153']);
const exactRitualSource=id=>unverifiedCatalogue.has(id)?archiveSource:source('IAA catalogue: '+id,iaaRecord(id==='Mur4'?'MUR4':id));
const specific=Object.freeze({
 '34Se1':p('tefillin','Tefillin','Tefillin (phylactery), excavated in Cave 34 at Nahal Se’elim in the 1960 expedition. '+selected,[source('Adler & Yardeni, Dead Sea Discoveries (2017)', 'https://doi.org/10.1163/15685179-12341413'),contentSource]),
 '34Se2':p('biblical','Biblical text · Nahal Se’elim','Numbers scroll fragment from Cave 34 at Nahal Se’elim; not part of the unprovenanced XHev/Se collection.',[source('Morgenstern: scholarly bibliography, DJD XXXVIII p. 209','https://english.tau.ac.il/profile/mmorgen'),archiveSource]),
 '5/6hev1a':p('biblical','Biblical text · Nahal Hever','Numbers scroll from Nahal Hever, Cave of Letters (5/6).',[source('IAA catalogue: 5/6Hev 1a 534','https://www.deadseascrolls.org.il/explore-the-archive/manuscript/5_6Hev%201a%20534-1?locale=de_DE')]),
 'Xhev/se2':p('biblical','Biblical text · findspot unknown','Numbers fragment, Seiyal collection; acquired in the 1950s. Exact archaeological findspot unknown. Collection identity is not authentication of a particular cave.',[seiyal,orion2000]),
 'Xhev/se3':p('biblical','Biblical text · findspot unknown','Deuteronomy fragment, Seiyal collection; acquired in the 1950s. Exact archaeological findspot unknown. Collection identity is not authentication of a particular cave.',[seiyal,orion2000]),
 'Xhev/se5':p('tefillin','Tefillin · findspot unknown','Tefillin (phylactery), Seiyal collection; exact archaeological findspot unknown. '+selected,[source('IAA catalogue: XHev/Se5','https://www.deadseascrolls.org.il/explore-the-archive/manuscript/XHev_Se5-1?locale=en_US'),seiyal,source('Orion Center bibliography: XHev/SePhyl','https://orion-bibliography.huji.ac.il/node/55785')]),
 'Xq1':p('tefillin','Tefillin · cave unknown','Tefillin slip acquired by Yigael Yadin in 1968; exact excavated cave unknown. '+selected,[yadin,feldman]),
 'Xq2':p('tefillin','Tefillin · cave unknown','Tefillin slip acquired by Yigael Yadin in 1968; exact excavated cave unknown. '+selected,[yadin,feldman]),
 'Xq3':p('tefillin','Tefillin · cave unknown','Tefillin slip acquired by Yigael Yadin in 1968; exact excavated cave unknown. '+selected,[yadin,feldman]),
 'Arugleviticus':p('biblical','Biblical text · reported findspot','Leviticus fragment; reported Nahal Arugot, acquired from Bedouin in 2005, not recovered in controlled excavation. Exact findspot is not independently established.',[source('Eshel, Baruchi & Porat, original 2006 report','https://brill.com/previewpdf/view/journals/dsd/13/1/article-p55_6.xml#page=2'),source('Bar-Ilan institutional bibliography','https://cris.biu.ac.il/en/publications/fragments-of-a-leviticus-scroll-aruglev-found-in-the-judean-deser/')]),
 '4Q249j':p('related','Leviticus-related · disputed classification','Cryptic A composition related to Leviticus; whether this is a biblical manuscript rather than an excerpt or related work is disputed. Native TF labels are preserved.',[source('Choi, Leviticus and Its Reception in the Dead Sea Scrolls, p. 48','https://research.manchester.ac.uk/files/110266108/FULL_TEXT.PDF#page=48')]),
 '4Q6':p('biblical','Biblical text · provenance exclusion','Historical Genesis witness; suspect post-2002 fragment f1a is withheld, while the distinct earlier physical groups remain available.',[source('Source-fragment contamination audit','https://lyingpen.com/2016/11/29/the-post-2002-dead-sea-scrolls-like-fragments-pollutions-in-accordance/'),archiveSource]),
 '8Q1':p('biblical','Biblical text · provenance exclusion','Historical Genesis witness; suspect post-2002 fragment f1a is withheld. Other physical groups remain distinct.',[source('Source-fragment contamination audit','https://lyingpen.com/2016/11/29/the-post-2002-dead-sea-scrolls-like-fragments-pollutions-in-accordance/'),archiveSource]),
 '11Q7':p('biblical','Biblical text · provenance exclusion','Historical Psalms witness; merged f3a+3b documented/probable modern fragments withheld. Other physical material remains available.',[source('Source-fragment contamination audit','https://lyingpen.com/2016/11/29/the-post-2002-dead-sea-scrolls-like-fragments-pollutions-in-accordance/'),archiveSource]),
 '4Q14':p('biblical','Biblical text · provenance exclusion','Historical Exodus witness; documented modern fragments f1a and f1b withheld. Other physical groups remain distinct.',[source('Source-fragment contamination audit','https://lyingpen.com/2016/11/29/the-post-2002-dead-sea-scrolls-like-fragments-pollutions-in-accordance/'),archiveSource]),
 '4Q33':p('biblical','Biblical text · provenance exclusion','Historical Deuteronomy witness; probable modern fragment f12a withheld. Other physical groups remain distinct.',[source('Source-fragment contamination audit','https://lyingpen.com/2016/11/29/the-post-2002-dead-sea-scrolls-like-fragments-pollutions-in-accordance/'),archiveSource]),
 '4Q72':p('biblical','Biblical text · provenance exclusion','Historical Jeremiah witness; probable modern fragment f21a (DSS F.156) withheld following palaeographic research. Other physical groups remain distinct.',[source('Langlois, Jeremiah palaeographic study (2019)','https://michaellanglois.fr/medias/langlois-2019-the-book-of-jeremiahs-redaction-history-in-light-of-its-oldest-manuscripts.pdf'),archiveSource]),
 '4Q56':p('biblical','Biblical text · provenance exclusion','Historical Isaiah witness; suspect f16a and merged f16ii+17_20+20a withheld pending separation. Some merged material may be genuine. Other physical groups remain distinct.',[source('Source-fragment contamination audit','https://lyingpen.com/2016/11/29/the-post-2002-dead-sea-scrolls-like-fragments-pollutions-in-accordance/'),archiveSource]),
 '11Q5':p('biblical','Psalms and other compositions','Psalms manuscript containing biblical psalms and additional compositions, in its own physical order rather than the standard Psalms numbering.',[source('IAA: featured manuscripts','https://www.deadseascrolls.org.il/featured-scrolls?locale=en_US')]),
 'Xjoshua':p('held','Disputed provenance · held','Privately acquired Joshua fragment(s), archaeological origin disputed. Retained for private research only; not admitted for public release.',[disputed]),
 'Xjudges':p('held','Disputed provenance · held','Privately acquired Judges fragments, archaeological origin disputed. Retained for private research only; not admitted for public release.',[disputed]),
 '4Q26c':p('held','Disputed provenance · held','Privately acquired Leviticus fragment(s), cave 4 attribution contested. Retained for private research only; not admitted for public release.',[disputed]),
 '4Q103a':p('held','Disputed identification · held','Proverbs-related fragment identification and reassignment remain disputed. Retained for private research only; not admitted for public release.',[source('Puech: original study','https://www.jstor.org/stable/24662985')])
});
export function witnessProfile(id){
 if(Object.hasOwn(specific,id))return specific[id];
 if(tefillinIds.has(id))return p('tefillin','Tefillin','Tefillin (phylactery). '+selected,[exactRitualSource(id),contentSource]);
 if(mezuzotIds.has(id))return p('mezuzah','Mezuzah','Mezuzah, a ritual text intended for a doorway. '+selected,[exactRitualSource(id),contentSource]);
 return biblical;
}
export const witnessOptionLabel=id=>id+' · '+witnessProfile(id).short;
export function witnessTypeCounts(ids){
 const counts=new Map();
 for(const id of new Set(ids)){const key=witnessProfile(id).type;counts.set(key,(counts.get(key)||0)+1)}
 const labels={biblical:'biblical text',tefillin:'tefillin',mezuzah:'mezuzot',related:'related/disputed composition',held:'held research'};
 return Object.keys(labels).filter(k=>counts.has(k)).map(k=>counts.get(k)+' '+labels[k]).join(' · ');
}
