import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {loadReaderCorpus} from './ot-startup-corpus.mjs';

const base='https://directbible.test/ot/corpus.mjs';
const native=(id,native_reference)=>({id,native_reference});
const nav=[
 native('mt/wlc/Joel/3/1','Joel 3:1'),native('lxx/swete/Joel/2/28','Joel 2:28'),
 native('mt/wlc/Joel/3/2','Joel 3:2'),native('lxx/swete/Joel/2/29','Joel 2:29'),
 native('mt/wlc/Gen/1/1','Gen 1:1'),
];
const full=x=>({...x,source_tokens:[],layers:{direct:{text:x.id}},edges:[]});
function fixture(options={}){
 const requests=[], archive=new Map();
 function file(field,rows,book){
  const raw=gzipSync(JSON.stringify(rows));
  const name=field+'-'+createHash('sha256').update(raw).digest('hex')+'.json.gz';
  archive.set(name,raw);
  return {file:name,count:rows.length,...(book?{book}:{})};
 }
 const p=[file('verses',nav.slice(0,1).map(full),'Joel'),file('verses',nav.slice(1,2).map(full),'Joel'),file('verses',nav.slice(2,4).map(full),'Joel'),file('verses',nav.slice(4).map(full),'Gen')];
 if(options.wrongOwnership)p[0]=file('verses',[full(nav[2])],'Joel');
 const index={format:1,metadata:{},navigation:nav,parts:{verses:p,correspondence:[file('correspondence',[{mt:[nav[0].id],lxx:[nav[1].id]}])]},passageParts:[0,1,2,2,3]};
 if(options.modifyIndex)options.modifyIndex(index);
 const fetcher=async url=>{
  const name=url.pathname.split('/').at(-1);requests.push(name);
  if(name==='index.json')return Response.json(index);
  if(name===p[0].file&&options.delay)await options.delay;
  if(name===p[0].file&&options.missing)return new Response(null,{status:404});
  if(name===p[0].file&&options.corrupt)return new Response(gzipSync(JSON.stringify([{...full(nav[0]),layers:{direct:{text:'corrupted'}}}])));
  return new Response(archive.get(name));
 };
 return {fetcher,requests,p,index};
}

test('hydrate only exact paired witnesses even when their native labels differ',async()=>{
 const f=fixture(),data=await loadReaderCorpus(base,f.fetcher);
 const same=data.verses[0];
 await data.loadVerses([nav[0].id,nav[1].id]);
 assert.equal(data.verses[0],same);
 assert.equal(data.verses[1].native_reference,'Joel 2:28');
 assert.equal(same.layers.direct.text,nav[0].id);
 assert.equal(data.verses[2].source_tokens,undefined);
 assert.deepEqual(f.requests.slice(2),f.p.slice(0,2).map(p=>p.file));
 await data.loadVerses([nav[1].id,nav[4].id]);
 assert.equal(f.requests.filter(x=>x===f.p[1].file).length,1);
 assert.equal(data.hasBook('Joel'),false);
 await data.loadAll();
 assert.equal(data.allLoaded(),true);
 assert.equal(data.hasBook('Joel'),true);
});
test('duplicate concurrent requests for a shard share a single hydration',async()=>{
 const f=fixture(),data=await loadReaderCorpus(base,f.fetcher);
 await Promise.all([data.loadVerses([nav[0].id]),data.loadVerses([nav[0].id])]);
 assert.equal(f.requests.filter(x=>x===f.p[0].file).length,1);
});
test('superseded selection does not enqueue remaining shards',async()=>{
 let resolve;const f=fixture({delay:new Promise(r=>resolve=r)}),data=await loadReaderCorpus(base,f.fetcher);
 let current=true;
 const run=data.loadVerses(nav.map(v=>v.id),()=>current);
 current=false;resolve();await run;
 assert.deepEqual(f.requests.slice(2),[f.p[0].file]);
});
test('older navigation index retains book hydration without inventing shard ownership',async()=>{
 const f=fixture({modifyIndex(i){delete i.passageParts}}),data=await loadReaderCorpus(base,f.fetcher);
 await data.loadVerses([nav[1].id]);
 assert.deepEqual(f.requests.slice(2),f.p.slice(0,3).map(p=>p.file));
 assert.equal(data.hasBook('Joel'),true);
});
for(const [title,options,error] of [
 ['missing shard',{missing:true},/HTTP 404/],
 ['valid gzip with altered passage content',{corrupt:true},/checksum/],
 ['correct hash but wrong exact native member',{wrongOwnership:true},/Invalid Scripture verse/],
]){
 test(title+' fails closed and does not hydrate the record',async()=>{
  const f=fixture(options), data=await loadReaderCorpus(base,f.fetcher);
  await assert.rejects(data.loadVerses([nav[0].id]),error);
  assert.equal(data.verses[0].layers,undefined);
 });
}
for(const [title,modifyIndex] of [
 ['missing ordinal', i=>i.passageParts.pop()],
 ['wrong-book ordinal',i=>i.passageParts[0]=3],
 ['same-book miscount',i=>i.passageParts[0]=2],
 ['prototype property',i=>i.passageParts[0]='__proto__'],
 ['duplicate native ID',i=>i.navigation=[i.navigation[0],i.navigation[0],...i.navigation.slice(2)]],
]){
 test('reject '+title+' before any shard fetch',async()=>{
  const f=fixture({modifyIndex});
  await assert.rejects(loadReaderCorpus(base,f.fetcher),/Scripture/);
  assert.deepEqual(f.requests,['index.json']);
 });
}
