import assert from 'node:assert/strict';
import {parsePage,loadBundledIndex,bundledCoverage,lookup} from './alexandrinus.mjs';
const data={page:'n22',_meta:{report:{manuscript:'alexandrinus',page:'n22',imageSize:[4096,6144]}},verses:{'Genesis|1|1':{c:.9,z:[[10,20,30,4]]}}};
const p=parsePage(data);assert.equal(p.id,'n22');assert.deepEqual(p.entries.get('genesis|1|1').regions,[{x:.1,y:.2,w:.3,h:.04}]);
assert.throws(()=>parsePage({...data,page:'wrong'}));
assert.throws(()=>parsePage({...data,verses:{'Genesis|1|1':{z:[[99,0,30,1]]}}}));
import bundledIndex from './alexandrinus-index.mjs';
const bundled=loadBundledIndex(bundledIndex);
assert.ok(bundledCoverage.pages>=1);
assert.ok(bundledCoverage.verses>=5);
const seed=bundled.get('n22');
assert.ok(seed);
assert.equal(seed.entries.get('genesis|1|1').url,'https://archive.org/download/codex-alexandrinus/page/n22.jpg');
assert.deepEqual(seed.entries.get('genesis|1|1').regions[0],{x:15.991/100,y:21.37/100,w:28.296/100,h:2.523/100});
assert.ok(seed.entries.get('genesis|1|2'));
assert.ok(seed.entries.get('genesis|1|7'));
assert.ok(seed.entries.get('genesis|1|9'));
assert.ok(seed.entries.get('genesis|1|13'));
assert.equal(seed.entries.has('genesis|1|3'),false);
assert.throws(()=>loadBundledIndex([bundledIndex[0],bundledIndex[0]]));
assert.equal(lookup({book:'Genesis',chapter:1,verse:1}).status,'ok');
assert.equal(lookup({book:'Genesis',chapter:1,verse:9999}).status,'unavailable');
assert.equal(lookup({book:'Daniel',chapter:1,verse:1,oldGreek:true}).status,'unavailable');
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const reader=readFileSync(new URL('../reader.mjs',import.meta.url),'utf8');
for(const id of ['alexandrinus-import','alexandrinus-files','alexandrinus-status']){
 assert.ok(!html.includes(id));
 assert.ok(!reader.includes(id));
}
assert.ok(!reader.includes('initAlexandrinusImport'));
assert.ok(html.includes('id="show-alexandrinus"'));
assert.ok(html.includes('id="show-leningrad"'));
console.log('Alexandrinus bundled-index, lookup and reader controls checks passed');

// Regression: a one-word fragment must not expand to full column width.
import {page,cropLayout} from './engine.mjs';
const fragmented=page('test','https://example.invalid/page.jpg',4000,6000,[{x:.7,y:.1,w:.06,h:.025},{x:.1,y:.2,w:.3,h:.025}]);
const layout=cropLayout(fragmented);
assert.equal(layout.length,2);
assert.ok(layout[0].ratio < .25);
assert.equal(layout[1].ratio,1);
assert.ok(Math.abs(layout[0].ratio/layout[0].box.w-layout[1].ratio/layout[1].box.w)<1e-10);
const single=cropLayout(page('test','https://example.invalid/page.jpg',4000,6000,[{x:.7,y:.1,w:.06,h:.025}]));
assert.ok(single[0].ratio < .35);
assert.ok(Math.abs(single[0].maxWidth-160)<1e-8);
const wide=cropLayout(page('test','https://example.invalid/page.jpg',4000,6000,[{x:.1,y:.1,w:.6,h:.025}]));
assert.equal(wide[0].ratio,1);
console.log('Manuscript proportional crop scaling checks passed');

// A narrow manuscript column (as in the Leningrad Leviticus example)
// should still use the entire reader width, with a common crop scale.
const narrowColumn=cropLayout(page('test','https://example.invalid/page.jpg',4000,6000,[{x:.7,y:.1,w:.04,h:.025},{x:.1,y:.2,w:.17,h:.10}]));
assert.equal(narrowColumn.length,2);
assert.equal(narrowColumn[1].ratio,1);
assert.equal(narrowColumn[1].maxWidth,null);
assert.ok(narrowColumn[0].ratio<.3);
assert.ok(Math.abs(narrowColumn[0].ratio/narrowColumn[0].box.w-narrowColumn[1].ratio/narrowColumn[1].box.w)<1e-10);
const substantial=cropLayout(page('test','https://example.invalid/page.jpg',4000,6000,[{x:.1,y:.2,w:.24,h:.08}]));
assert.equal(substantial[0].ratio,1);
assert.equal(substantial[0].maxWidth,null);
const viewer=readFileSync(new URL('./viewer.mjs',import.meta.url),'utf8');
assert.ok(!viewer.includes('420*ratio'));
assert.ok(!html.includes('width:min(100%,420px)'));
console.log('Full-column manuscript scaling checks passed');

// Real pinned Leningrad IIIF source from the Leviticus 3:2 screenshot.
import {iiifCropUrl} from './engine.mjs';
const ia='https://iiif.archive.org/image/iiif/3/Leningrad_Codex_Color_Images%2FLeningrad_Codex_Color_jp2.zip%2FLeningrad_Codex_Color_jp2%2FLeningrad_Codex_Color_0113.jp2';
const lev=page('surf-057B',ia+'/full/max/0/default.jpg',4383,5247,[{x:.1,y:.2,w:.2,h:.1}]);
assert.equal(iiifCropUrl(lev,{x:.1,y:.2,w:.2,h:.1},500),ia+'/438,1049,877,526/500,/0/default.jpg');
assert.equal(iiifCropUrl(lev,{x:.1,y:.2,w:.2,h:.1},1100),ia+'/438,1049,877,526/877,/0/default.jpg');
assert.equal(iiifCropUrl(seed.entries.get('genesis|1|1'),{x:.1,y:.2,w:.2,h:.1},500),null);
assert.equal(iiifCropUrl({...lev,url:'https://example.invalid/full/max/0/default.jpg'},{x:.1,y:.2,w:.2,h:.1},500),null);
console.log('Manuscript IIIF crop URL checks passed');

// Actual pinned TEI geometry: Leviticus 3:5, surf-057B. Five line zones
// merge into one narrow-column crop, which must NOT be treated as one word.
const lev35=page('surf-057B',ia+'/full/max/0/default.jpg',4383,5247,
 [[1556,2233,1823,2357],[1523,2295,2257,2459],[1563,2423,2257,2561],[1541,2507,2261,2656],[1925,2605,2276,2733]].map(([x,y,r,b])=>({x:x/4383,y:y/5247,w:(r-x)/4383,h:(b-y)/5247})));
const lev35Layout=cropLayout(lev35);
assert.equal(lev35Layout.length,1);
assert.equal(lev35Layout[0].ratio,1);
assert.equal(lev35Layout[0].maxWidth,null);
const narrowTall=cropLayout(page('test','https://example.invalid/page.jpg',4383,5247,[{x:.1,y:.2,w:.10,h:.08}]));
assert.equal(narrowTall[0].ratio,1);
assert.equal(narrowTall[0].maxWidth,null);
console.log('Leviticus 3:5 narrow multi-line crop regression passed');

// Real Leviticus 3:6 coordinates, including the short final line. Give
// glyphs/diacritics breathing room without changing horizontal scale.
const lev36=page('surf-057B',ia+'/full/max/0/default.jpg',4383,5247,
 [[1541,2656,2272,2835],[1534,2781,2272,2923],[1706,2883,2283,3022]].map(([x,y,r,b])=>({x:x/4383,y:y/5247,w:(r-x)/4383,h:(b-y)/5247})));
const lev36Layout=cropLayout(lev36);
assert.equal(lev36Layout.length,1);
assert.equal(lev36Layout[0].ratio,1);
assert.equal(lev36Layout[0].maxWidth,null);
const box36=lev36Layout[0].box;
assert.ok(box36.y*5247<2656-55);
assert.ok((box36.y+box36.h)*5247>3022+85);
assert.ok(Math.abs(box36.w-(2283-1534)/4383-.008)<1e-10);
const edgePage=page('edge','https://example.invalid/page.jpg',1000,2000,[{x:0,y:0,w:.2,h:.03},{x:.7,y:.97,w:.2,h:.03}]);
const edgeBoxes=cropLayout(edgePage).map(v=>v.box);
assert.equal(edgeBoxes[0].y,0);
assert.ok(Math.abs(edgeBoxes[1].y+edgeBoxes[1].h-1)<1e-10);
const greekPage=seed.entries.get('genesis|1|1');
const greekBoxes=cropLayout(greekPage);
assert.ok(greekBoxes[0].box.y<Math.min(...greekPage.regions.map(r=>r.y))-.004);
console.log('Adaptive vertical manuscript margins and page-boundary checks passed');

// Inline masks preserve the union of the individual line zones, not the
// entire bounding rectangle; cropping and clipping are page-independent.
import {cropVerseRegions} from './engine.mjs';
const actualZones=cropVerseRegions(lev36,box36);
assert.equal(actualZones.length,3);
assert.ok(actualZones[0].y>0);
assert.ok(actualZones[2].y+actualZones[2].h<1);
assert.ok(actualZones[2].x>actualZones[1].x);
const clippedZones=cropVerseRegions(page('mask','https://example.invalid/page.jpg',1000,1000,[
 {x:.1,y:.2,w:.3,h:.2},{x:.3,y:.3,w:.2,h:.2},{x:.8,y:.8,w:.1,h:.1}
]),{x:.2,y:.25,w:.2,h:.2});
assert.equal(clippedZones.length,2);
assert.ok(Math.abs(clippedZones[0].x)<1e-10);
assert.ok(Math.abs(clippedZones[0].w-1)<1e-10);
assert.ok(Math.abs(clippedZones[1].x-.5)<1e-10);
assert.ok(Math.abs(clippedZones[1].y-.25)<1e-10);
assert.ok(cropVerseRegions(greekPage,greekBoxes[0].box).length>0);
assert.ok(viewer.includes("mask-type"));
assert.ok(viewer.includes("contextOverlay"));
console.log('Inline manuscript verse-mask geometry checks passed');


import {pageLookup} from './alexandrinus-pages.mjs';
const whole={x:0,y:0,w:1,h:1};
const fallback=lookup({book:'Leviticus',chapter:12,verse:8});
assert.equal(fallback.status,'ok');
assert.equal(fallback.pages[0].id,'n152');
assert.equal(fallback.pages[0].metadata.pageOnly,true);
assert.deepEqual(fallback.pages[0].regions,[whole]);
assert.deepEqual(cropLayout(fallback.pages[0])[0].box,whole);
assert.equal(fallback.pages[0].metadata.unverifiedAssociation,true);
assert.deepEqual(pageLookup({book:'Leviticus',chapter:11,verse:43}).map(p=>p.id),['n151','n152']);
assert.equal(pageLookup({book:'Genesis',chapter:1,verse:1}).length,0);
assert.equal(pageLookup({book:'Leviticus',chapter:12,verse:0}).length,0);
for(const [chapter,verse] of [[11,44],[13,3],[13,4],[13,6]]){
 const p=lookup({book:'Leviticus',chapter,verse}).pages.find(p=>p.id==='n152');
 assert.ok(p?.metadata.pageOnly);
 assert.deepEqual(p.regions,[whole]);
}
const indexed=lookup({book:'Genesis',chapter:1,verse:1});
assert.equal(indexed.pages[0].metadata.unverifiedAssociation,true);
assert.ok(!indexed.pages[0].metadata.pageOnly);
assert.equal(lookup({book:'Daniel',chapter:1,verse:1,oldGreek:true}).status,'unavailable');
assert.ok(!reader.includes('alexandrinus-estimates'));
assert.ok(!readFileSync(new URL('../sw.js',import.meta.url),'utf8').includes('alexandrinus-estimates'));
assert.ok(viewer.includes('if(highlight&&!p.metadata.pageOnly)'));
assert.ok(viewer.includes('if(!p.metadata.pageOnly)bar.append(focus,hlabel)'));
console.log('Alexandrinus whole-page fallback, suspect-zone quarantine, unverified HTR attribution and offline cache checks passed');

 // Independent v3 index is lazy-loaded by Study mode and preserves HTR preference.
import independent from './alexandrinus-dgt-index.mjs';
import {independentLookup} from './alexandrinus.mjs';
assert.equal(independent.schema,1);
assert.equal(independent.referencePin,'eb81494731fd632f582c4b94634127bdbd596b43');
assert.equal(Object.keys(independent.verses).length,14154);
const ids=new Set();
for(const [key,items] of Object.entries(independent.verses)){
 const [book,chapter,verse]=key.split('|');
 assert.ok(Object.hasOwn(independent.referenceIds,book));
 assert.ok(Number(chapter)>0&&Number(verse)>0);
 const ps=independentLookup({book,chapter:+chapter,verse:+verse,dgtEligible:true},independent);
 assert.equal(ps.length,items.length);
 for(const p of ps){assert.ok(/^n\d+$/.test(p.id));assert.ok(p.metadata.approximate);assert.equal(p.metadata.coordinateSource,'dgt');ids.add(p.id);}
}
assert.equal(ids.size,800);
const recovered=lookup({book:'Leviticus',chapter:12,verse:8,dgtEligible:true},independent);
assert.equal(recovered.pages[0].id,'n152');
assert.equal(recovered.pages[0].metadata.coordinateSource,'dgt');
assert.equal(recovered.pages[0].metadata.approximate,true);
assert.equal(lookup({book:'Genesis',chapter:1,verse:1,dgtEligible:true},independent).pages[0].metadata.coordinateSource,undefined);
assert.equal(lookup({book:'Daniel',chapter:1,verse:1,oldGreek:true,dgtEligible:true},independent).status,'unavailable');
assert.equal(independentLookup({book:'Leviticus',chapter:12,verse:8,dgtEligible:false},independent).length,0);
assert.ok(readFileSync(new URL('../sw.js',import.meta.url),'utf8').includes('alexandrinus-dgt-index.mjs'));
const lock=JSON.parse(readFileSync(new URL('../../../sources/pilot-lock.json',import.meta.url),'utf8'));
for(const book of ['Genesis','Exodus','Leviticus','Numbers','Deuteronomy','Joshua','Judges','Ruth','1 Samuel','2 Samuel','1 Kings','2 Kings','1 Chronicles','2 Chronicles']){
 const pin=lock.artifacts['swete-'+book.toLowerCase().replaceAll(' ','-')+'.xml'];
 assert.ok(pin?.url.includes(independent.referencePin)&&pin.url.endsWith(independent.referenceIds[book]+'.xml'),'Independent source pin mismatch: '+book);
}
console.log('Independent Alexandrinus index, provenance, contextual crop and fallback checks passed');

import gap from './alexandrinus-gap-index.mjs';
import {gapLookup} from './alexandrinus.mjs';
assert.equal(gap.referencePin,independent.referencePin);
assert.equal(Object.keys(gap.verses).length,657);
const existingMas=new Set(bundledIndex.flatMap(p=>Object.keys(p.verses)));
for(const [key,entries] of Object.entries(gap.verses)){
 assert.ok(!existingMas.has(key)&&!Object.hasOwn(independent.verses,key));
 const [book,c,v]=key.split('|');const ref={book,chapter:+c,verse:+v,dgtEligible:true};
 const result=lookup(ref,independent);
 assert.equal(result.status,'ok');
 assert.equal(result.pages[0].metadata.coordinateSource,'dgt-gap');
 assert.ok(result.pages[0].metadata.approximate);
 assert.equal(result.pages[0].id,'n'+entries[0][0]);
 assert.equal(gapLookup({...ref,dgtEligible:false}).length,0);
 for(const [, ...zones] of entries)for(const [x,y,w,h] of zones)assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=10000&&y+h<=10000);
}
assert.equal(lookup({book:'Psalms',chapter:8,verse:1,dgtEligible:true},independent).pages[0].id,'n1080');
assert.equal(lookup({book:'Psalms',chapter:8,verse:9,dgtEligible:true},independent).pages[0].id,'n1081');
assert.equal(gapLookup({book:'2 Chronicles',chapter:17,verse:111,dgtEligible:true}).length,0);
assert.equal(gapLookup({book:'Psalms',chapter:8,verse:1,dgtEligible:true,oldGreek:true}).length,0);
assert.ok(readFileSync(new URL('../sw.js',import.meta.url),'utf8').includes('alexandrinus-gap-index.mjs'));
assert.equal(gap.gpu.pilot.keys.length,12);
assert.equal(gap.gpu.expansion.keys.length,51);
assert.equal(gap.gpu.expansion2.keys.length,111);
assert.equal(gap.gpu.final.keys.length,189);
assert.equal(new Set([...gap.gpu.pilot.keys,...gap.gpu.expansion.keys,...gap.gpu.expansion2.keys,...gap.gpu.final.keys]).size,363);
for(const key of [...gap.gpu.pilot.keys,...gap.gpu.expansion.keys,...gap.gpu.expansion2.keys,...gap.gpu.final.keys]){
 assert.ok(Object.hasOwn(gap.verses,key));
 assert.ok(gap.gpu.characterAgreement[key]>=0&&gap.gpu.characterAgreement[key]<=1);
}
console.log('657 supplemental visually reviewed gap locations; no existing keys replaced');

assert.equal(gap.multiGap.cpu.keys.length,29);
assert.equal(gap.multiGap.gpu.keys.length,14);
assert.equal(new Set([...gap.multiGap.cpu.keys,...gap.multiGap.gpu.keys]).size,43);
for(const key of [...gap.multiGap.cpu.keys,...gap.multiGap.gpu.keys]){assert.ok(Object.hasOwn(gap.verses,key));assert.ok(gap.multiGap.characterAgreement[key]>=0&&gap.multiGap.characterAgreement[key]<=1);}

assert.equal(gap.multiGap.expansion.keys.length,103);
assert.equal(new Set([...gap.multiGap.cpu.keys,...gap.multiGap.gpu.keys,...gap.multiGap.expansion.keys]).size,146);
for(const key of gap.multiGap.expansion.keys){assert.ok(Object.hasOwn(gap.verses,key));assert.ok(gap.multiGap.characterAgreement[key]>=0&&gap.multiGap.characterAgreement[key]<=1);}

// Adjacent-page recovery: preserve every page in reading order, contextual crop geometry and eligibility.
assert.equal(gap.crossPage.keys.length,103);
assert.equal(new Set(gap.crossPage.keys).size,103);
let splitPageCount=0;
for(const key of gap.crossPage.keys){
 const [book,c,v]=key.split('|'),ref={book,chapter:+c,verse:+v,dgtEligible:true};
 const entries=gap.verses[key],r=lookup(ref,independent);
 assert.deepEqual(r.pages.map(p=>p.id),entries.map(e=>'n'+e[0]),key);
 assert.equal(r.pages.length,entries.length,key);
 if(entries.length===2){splitPageCount++;assert.equal(entries[1][0],entries[0][0]+1,key);}
 for(const p of r.pages){assert.equal(p.metadata.coordinateSource,'dgt-gap');assert.ok(p.metadata.approximate);assert.ok(cropLayout(p).length>0,key);}
}
assert.equal(splitPageCount,80);
assert.deepEqual(lookup({book:'Genesis',chapter:18,verse:16,dgtEligible:true},independent).pages.map(p=>p.id),['n39','n40']);
assert.deepEqual(lookup({book:'1 Samuel',chapter:20,verse:1,dgtEligible:true},independent).pages.map(p=>p.id),['n366','n367']);
assert.equal(gapLookup({book:'Job',chapter:33,verse:30,dgtEligible:true}).length,0);
console.log('103 clean adjacent-page recoveries, including 80 split-page lookups');

// Passage union: repeated verses or overlapping line rectangles must not
// repeat photographs, fill a large missing interval, or cross columns.
import {combinePassageResults,result as pageResult} from './engine.mjs';
const pr=(id,regions,metadata={})=>page(id,'https://example.invalid/'+id,4096,6144,regions,metadata);
const rA={x:.1,y:.1,w:.30,h:.035},rB={x:.1,y:.125,w:.30,h:.035},rC={x:.6,y:.1,w:.30,h:.035};
const mixed=combinePassageResults([
 {label:'a',result:pageResult([pr('n1',[rC,rA])])},
 {label:'b',result:pageResult([pr('n1',[rA,rB],{approximate:true}),pr('n2',[rA])])},
 {label:'c',result:pageResult([pr('n3',[{x:0,y:0,w:1,h:1}],{pageOnly:true})])}
]);
assert.deepEqual(mixed.pages.map(p=>p.id),['n1','n2']);
assert.equal(mixed.pages[0].regions.length,3);
assert.equal(mixed.pages[0].metadata.approximate,true);
assert.equal(cropLayout(mixed.pages[0]).length,2);
assert.ok(cropLayout(mixed.pages[0])[0].box.x>.5,'Preserve first-occurrence column order');
assert.deepEqual(mixed.metadata.missingReferences,['c']);
assert.equal(mixed.metadata.located,2);
const separated=combinePassageResults([{label:'a',result:pageResult([pr('n1',[rA,{...rA,y:.6}])])}]);
assert.equal(cropLayout(separated.pages[0]).length,2);
const actualRefs=[16,17].map(verse=>({book:'Genesis',chapter:18,verse,dgtEligible:true}));
const actual=combinePassageResults(actualRefs.map(ref=>({label:'Genesis 18:'+ref.verse,result:lookup(ref,independent)})));
assert.ok(actual.pages.some(p=>p.id==='n39')&&actual.pages.some(p=>p.id==='n40'));
assert.equal(new Set(actual.pages.map(p=>p.id)).size,actual.pages.length);
assert.ok(actual.pages.every(p=>cropLayout(p).length));
assert.ok(html.includes('id="manuscript-range"'));
console.log('Manuscript passage union, split-page ordering, gap handling and crop deduplication passed');
