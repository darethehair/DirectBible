import assert from 'node:assert/strict';import {rect,page,crops,createEngine,result} from './engine.mjs';import {alexandrinus,sinaiticus} from './providers.mjs';import {fitRows} from './ink.mjs';
const p=page('p','https://example.org/p.jpg',1000,1000,[rect(.6,.1,.2,.03),rect(.6,.13,.2,.03),rect(.2,.1,.2,.03)]);assert.equal(crops(p).length,2);assert.throws(()=>rect(.9,0,.2,.1));let n=0;const e=createEngine({a:{lookup:async()=>{n++;return result([p])}}});assert.equal((await e.lookup('a',{},{})).status,'disabled');assert.equal(n,0);await e.lookup('a',{}, {enabled:true});await e.lookup('a',{}, {enabled:true});assert.equal(n,1);const s=sinaiticus([{page:'p',column:1,lines:[1,2]},{page:'q',column:2,lines:[3]}],Object.fromEntries(['p','q'].map(x=>[x,{url:'https://example.org/'+x,width:1000,height:1000,geometry:{xs:[100,300,500,700],width:150,top:100,bottom:900}}])));assert.equal(s.length,2);assert.equal(crops(s[0]).length,1);const a=alexandrinus({_meta:{report:{imageSize:[4096,6144]}},page:'n22',verses:{'Genesis|1|1':{c:.959,z:[[15,21,28,2],[14,23,29,2]]}}},{book:'Genesis',chapter:1,verse:1},'https://example.org/a');assert.equal(crops(a[0]).length,1);assert.equal(alexandrinus({verses:{}},{book:'Genesis',chapter:1,verse:1},'').length,0);console.log('PASS: disabled network gate, cache, normalized bounds, grouping, multi-page, missing HTR');
let release;const pending=createEngine({a:{lookup:()=>new Promise(r=>release=r)}});const old=pending.lookup('a',{verse:1},{enabled:true});assert.equal((await pending.lookup('a',{verse:2})).status,'disabled');release(result([p]));assert.equal((await old).status,'stale');console.log('PASS: stale request suppression');

// Regression: fallback geometry must allow for horizontal page variation,
// and folio 248v's actual second column extends beyond the old estimate.
import {fallbackGeometry,calibratedQ802v,estimate} from './ink.mjs';
for(const id of ['Q80-2v','Q80-2r']){
 const base=estimate(id),g=fallbackGeometry(id);
 assert.equal(g.columns.length,4);
 for(const [i,c] of g.columns.entries()){
  assert.ok(c.x<=base.xs[i]&&c.x+c.width>=base.xs[i]+base.width);
  assert.ok(c.x>=0&&c.x+c.width<=1000);
 }
}
const col=calibratedQ802v.columns[1];
assert.ok(col.x>estimate('Q80-2v').xs[1]);
assert.ok(col.x+col.width>estimate('Q80-2v').xs[1]+estimate('Q80-2v').width);
const john=sinaiticus([{page:'Q80-2v',column:2,lines:[42,43,44]}],{'Q80-2v':{url:'https://example.org/john.jpg',width:995,height:1000,geometry:calibratedQ802v}});
assert.equal(john[0].regions[0].x,.442);
assert.equal(john[0].regions[0].w,.151);
console.log('PASS: conservative fallback column bounds and folio 248v calibration');

import {matchGeometry,SOURCE_BLOB,columnForLine} from './precomputed.mjs';
const short={x:600,width:55,top:181,bottom:194,rows:[181,194],quality:'visual-calibration'};
const sampleIndex={schema:1,source_blob:SOURCE_BLOB,pages:{'Q76-2r':{url:'https://example.org/matt.jpg',image_size:[1414,1465],columns:[null,null,null,short]}}};
const base=fallbackGeometry('Q76-2r');
const matched=matchGeometry(sampleIndex,'Q76-2r','https://example.org/matt.jpg',1414,1465,base);
assert.equal(matched.columns[3].quality,'visual-calibration');
assert.equal(columnForLine(matched.columns[3],2).quality,'estimated');
assert.equal(matchGeometry(sampleIndex,'Q76-2r','https://example.org/other.jpg',1414,1465,base),null);
assert.equal(matchGeometry(sampleIndex,'Q76-2r','https://example.org/matt.jpg',1400,1465,base),null);
const shortPage=sinaiticus([{page:'Q76-2r',column:4,lines:[1]}],{'Q76-2r':{url:'https://example.org/matt.jpg',width:1414,height:1465,geometry:matched}});
assert.equal(shortPage[0].regions[0].y,.181);
assert.ok(Math.abs(shortPage[0].regions[0].h-.013)<1e-9);
assert.match(shortPage[0].metadata.coordinateMethod,/visually calibrated/);
console.log('PASS: photo-identity guard, sparse-column geometry, fallback and line labels');


import {combineSinaiticusPassage,passageCrops} from './engine.mjs';
const photos=Object.fromEntries(['p','q'].map(id=>[id,{url:'https://example.org/'+id,width:1000,height:1000,geometry:{xs:[100,300,500,700],width:150,top:100,bottom:900}}]));
const verseResult=groups=>result(sinaiticus(groups,photos));
const combined=combineSinaiticusPassage([
 {ref:{label:'a'},result:verseResult([{page:'p',column:1,lines:[1,2,3]}])},
 {ref:{label:'b'},result:verseResult([{page:'p',column:1,lines:[3,4]},{page:'p',column:2,lines:[1,2]},{page:'q',column:1,lines:[1]}])},
 {ref:{label:'c'},result:result([])},
 {ref:{label:'d'},result:{...verseResult([{page:'p',column:1,lines:[8]}]),metadata:{correctionOnly:true,missing:['r']}}}
]);
assert.deepEqual(combined.pages.map(p=>p.id),['p','q']);
assert.deepEqual(combined.pages[0].regions.map(z=>[z.column,z.line]),[[1,1],[1,2],[1,3],[1,4],[1,8],[2,1],[2,2]]);
assert.equal(passageCrops(combined.pages[0]).length,3);
assert.deepEqual(combined.metadata.missingReferences,['c','d']);
assert.deepEqual(combined.metadata.correctionReferences,['d']);
assert.deepEqual(combined.metadata.missing,['r']);
assert.equal(combined.metadata.located,3);
assert.equal(combined.metadata.selected,4);
assert.equal(combineSinaiticusPassage([{ref:{label:'absent'},result:result([])}]).status,'unavailable');
console.log('PASS: passage line union, split page, gap preservation, correction and missing references');
