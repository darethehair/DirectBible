import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isaiahPublicationScope,isaiahPublicationRecord,loadIsaiahPublication,transliterateIsaiah} from '../integration/isaiah-scroll.mjs';
import {makeEpub} from '../integration/epub.mjs';
const row=(ch,v)=>({witness:{id:'1QIsa-a/Isa/'+ch+'/'+v,canonicalLabel:'Isa.'+ch+'.'+v,tokens:[{id:'t1',marked:'אור',after:' ',column:44,line:19}],alignment:{source:{t1:{status:'extant'}},spans:[{text:'light'}]},directDraft:'light',reviewNote:'Test note'},literalSpans:[{text:'light'}],literalNotes:['Literal note']});
const chapter2=()=>Object.fromEntries(Array.from({length:22},(_,i)=>i+1).filter(v=>v!==10).map(v=>[String(v),row(2,v)]));
test('Scroll uses independent native IDs and exact four layers including transcription location',()=>{
 const record=isaiahPublicationRecord(row(53,11),53,11);
 assert.equal(record.id,'1QIsa-a/Isa/53/11');
 assert.deepEqual(record.values,['אור ','ʾwr ','light','light']);
 assert.equal(record.location,'Column 44, line 19');
 assert.deepEqual(record.notes,['Test note','Literal note']);
 assert.throws(()=>isaiahPublicationRecord(row(53,10),53,11),/Missing or invalid/);
 const broken=row(53,11);broken.witness.directDraft='wrong';assert.throws(()=>isaiahPublicationRecord(broken,53,11),/Incomplete independent/);
});
test('Scroll consonantal rendering preserves source letters and uncertainty, with compact insertion marks',()=>{
 const r=row(1,1);r.witness.tokens[0].marked='יש(^ ע ^)יהו';
 assert.deepEqual(isaiahPublicationRecord(r,1,1).values.slice(0,2),['יש(^ ע ^)יהו ','yš⟨ʿ⟩yhw ']);
 assert.equal(transliterateIsaiah('(^ ל'),'⟨l');
 assert.equal(transliterateIsaiah('שק ^)'),'šq⟩');
 assert.equal(transliterateIsaiah('רו(^ מ ^)מת[ י ]'),'rw⟨m⟩mt[ y ]');
 assert.equal(transliterateIsaiah('יהו?ה'),'yhw?h');
});
test('Scroll passage scope and documented gap fail closed without witness substitution',async()=>{
 assert.deepEqual(isaiahPublicationScope('Isaiah'),{first:1,last:66,from:1,to:24});
 assert.deepEqual(isaiahPublicationScope('Isaiah 2:9–11'),{first:2,last:2,from:9,to:11});
 assert.deepEqual(isaiahPublicationScope('Isaiah 2:22-3:1'),{first:2,last:3,from:22,to:1});
 const result=await loadIsaiahPublication('Isaiah 2:9-11',async()=>chapter2());
 assert.deepEqual(result.map(r=>[r.verse,r.missing]),[[9,false],[10,true],[11,false]]);
 const missing=chapter2();delete missing['11'];
 await assert.rejects(loadIsaiahPublication('Isaiah 2:9-11',async()=>missing),/Incomplete or unexpected/);
 const extra=chapter2();extra['10']=row(2,10);
 await assert.rejects(loadIsaiahPublication('Isaiah 2:9-11',async()=>extra),/Incomplete or unexpected/);
 for(const ref of ['Genesis 1:1','Isaiah 0','Isaiah 67','Isaiah 2:23','Isaiah 2:11-9'])assert.throws(()=>isaiahPublicationScope(ref));
});
test('EPUB Scroll license metadata is explicit and does not alter other witness exports',async()=>{
 const sections=[{title:'Isaiah',body:'<p dir="rtl" lang="hbo" xml:lang="hbo">אור</p>'}];
 const read=async scrollText=>new TextDecoder().decode(await makeEpub('Isaiah',sections,{identifier:'urn:test:scroll',modified:'2026-12-26T00:00:00Z',scrollText}).arrayBuffer());
 const scroll=await read(true);assert.match(scroll,/<dc:rights>[^<]*CC BY-NC 4\.0/);
 assert.match(scroll,/<p dir="rtl" lang="hbo" xml:lang="hbo">/);
 assert.doesNotMatch(scroll,/direction\s*:/,'EPUB 3 forbids direction in CSS; use HTML dir');
 assert.doesNotMatch(await read(false),/<dc:rights>/);
});
