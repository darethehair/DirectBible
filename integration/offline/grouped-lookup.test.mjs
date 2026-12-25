import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash,webcrypto} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import vm from 'node:vm';

export function verifyLookupResolver(html,ntIndex,ntBooksMeta,otIndex,mappings){
 const begin='// BEGIN shared multi-passage lookup parser/resolver',end='// END shared multi-passage lookup parser/resolver';
 const start=html.indexOf(begin),stop=html.indexOf(end);
 assert.ok(start>=0&&stop>start,'exact staged parser markers');
 const canon=html.match(/const otBooks=.*?;\s*const ntBooks=.*?;/s)?.[0];
 const codeFn=html.match(/function dbOTBookCodes\(\)\{return dbOTCodes.*?\}\n/s)?.[0];
 assert.ok(canon&&codeFn,'actual root book catalogue');
 const context=vm.createContext({});vm.runInContext(canon+'\nlet dbOTCodes;\n'+codeFn+'\nconst bookSlug=name=>name.toLowerCase().replace(/\\s+/g,"-");\n'+html.slice(start,stop),context,{timeout:3000});
 const {dbParseGroupedRefs:parse,dbNTLookupRows:nt,dbGroupedOTIndex:build,dbOTLookupRows:ot,dbMapGroupedOT:map,dbOTBookCodes:codes}=context;
 const plain=x=>JSON.parse(JSON.stringify(x));let tests=0;
 const check=(name,fn)=>{fn();tests++;console.log('PASS grouped lookup:',name)};
 const slug=book=>ntBooksMeta.books.find(x=>x.name===book).slug;
 const nav=build(otIndex);
 check('all 46,171 actual native OT identities preserved, including suffixes',()=>assert.equal(nav.byId.size,otIndex.navigation.length));
 check('recognized mixed full names and case',()=>assert.deepEqual(plain(parse('isaiah 7:14, MATTHEW 1:23').entries.map(x=>[x.key,x.ref])),[['ot','Isaiah 7:14'],['nt','Matthew 1:23']]));
 check('native MT Isaiah 7:14 and mapped LXX counterpart',()=>{const p=parse('Isaiah 7:14').entries[0],r=map(ot(nav,p,'mt',codes().Isaiah),'mt',mappings);assert.deepEqual(plain(r.items.map(x=>x.id)),['mt/wlc/Isa/7/14','lxx/swete/Isa/7/14']);assert.equal(r.unmapped.length,0)});
 check('native LXX offset and mapping, not same-number substitution',()=>{const p=parse('Genesis 32:2').entries[0],r=map(ot(nav,p,'lxx',codes().Genesis),'lxx',mappings);assert.ok(r.items.some(x=>x.id==='lxx/swete/Gen/32/2'));assert.ok(r.items.some(x=>x.id==='mt/wlc/Gen/32/3'))});
 check('explicit LXX suffix remains exact',()=>{const p=parse('Joshua 15:59a').entries[0],r=ot(nav,p,'lxx',codes().Joshua);assert.deepEqual(plain(r.chosen.map(x=>x.id)),['lxx/swete/Josh/15/59a']);assert.equal(r.chosen[0].nativeLabel,'Joshua 15:59a')});
 check('numeric LXX range retains native additions/paragraphs',()=>{const p=parse('Joshua 15:59').entries[0],r=ot(nav,p,'lxx',codes().Joshua);assert.ok(r.chosen.some(x=>x.id==='lxx/swete/Josh/15/59a'));const g=ot(nav,parse('Genesis 3:1').entries[0],'lxx',codes().Genesis);assert.deepEqual(plain(g.chosen.map(x=>x.id)),['lxx/swete/Gen/3/1/p1','lxx/swete/Gen/3/1/p2'])});
 check('NT exact canonical chapter and verse',()=>{const p=parse('Matthew 1:23').entries[0];assert.equal(nt(ntIndex,p,slug('Matthew'))[0].id,'nt:Matthew 1:23')});
 check('cross-chapter range',()=>{const p=parse('John 7:53–8:2').entries[0];assert.deepEqual(plain(nt(ntIndex,p,slug('John')).map(x=>x.ref)),['John 7:53','John 8:1','John 8:2'])});
 check('duplicate gap-bearing NT range preserves native numbered records',()=>{const p=parse('Matthew 17:20-22').entries[0];assert.deepEqual(plain(nt(ntIndex,p,slug('Matthew')).map(x=>x.verse)),[20,22]);assert.throws(()=>nt(ntIndex,parse('Matthew 17:21').entries[0],slug('Matthew')),/not present/)});
 check('whole chapters and shorthand',()=>{const p=parse('John 1:1,3,2:1, Genesis 1').entries;assert.deepEqual(plain(p.map(x=>x.ref)),['John 1:1','John 1:3','John 2:1','Genesis 1']);assert.equal(ot(nav,p[3],'mt',codes().Genesis).chosen.length,31)});
 check('mixed bad entry identified, valid entry retained',()=>{const p=parse('Matthew 1:23, nonsense, Isaiah 7:14');assert.equal(p.entries.length,2);assert.equal(p.issues.length,1)});
 check('unknown chapter and absent witness verse fail closed',()=>{assert.throws(()=>ot(nav,parse('Genesis 999:1').entries[0],'mt',codes().Genesis),/not present/);assert.throws(()=>ot(nav,parse('Joshua 15:59a').entries[0],'mt',codes().Joshua),/not present/)});
 check('reverse and malformed ranges invalid',()=>{for(const v of ['John 8:3-1','Genesis 2-1','John 0:1','Matthew 1:0','Genesis 1-2q'])assert.equal(parse(v).entries.length,0,v)});
 check('no parallel map never invents same-number counterpart',()=>{const r=map(ot(nav,parse('Isaiah 7:14').entries[0],'mt',codes().Isaiah),'mt',[]);assert.deepEqual(plain(r.items.map(x=>x.id)),['mt/wlc/Isa/7/14']);assert.equal(r.unmapped.length,1)});
 check('bounded input and native cardinality',()=>assert.equal(parse(Array.from({length:41},()=> 'John 1:1').join(',')).entries.length,0));
 return tests;
}

export async function verifyGroupedOfflineIO(html,ntIndex,otIndex){
 const begin='// BEGIN grouped lookup resource policy',end='// END grouped lookup resource policy';
 const start=html.indexOf(begin),stop=html.indexOf(end);
 assert.ok(start>=0&&stop>start);
 const nt='nt/scripture-index.json',ot='ot/corpus/index.json',chapter='nt/data/jude/01.json',gz=chapter+'.gz';
 const bytes=new Map([[nt,Buffer.from(JSON.stringify(ntIndex))],[ot,Buffer.from(JSON.stringify(otIndex))],[gz,gzipSync(Buffer.from(JSON.stringify({test:'compressed chapter fixture'})))]]);
 const sha=b=>createHash('sha256').update(b).digest('hex');
 const manifest={files:[...bytes].map(([path,b])=>({path,bytes:b.length,sha256:sha(b)}))};
 const stored=new Map([[nt,bytes.get(nt)],[gz,bytes.get(gz)]]),legacy=new Map();
 const base='https://fixture.invalid/DirectBible/',prefix='directbible-root-test',fetches=[];
 const paths=u=>new URL(u).pathname.slice(new URL(base).pathname.length);
 const context=vm.createContext({URL,Response,DecompressionStream,crypto:webcrypto,location:{href:base},navigator:{onLine:false},
   caches:{keys:async()=>[prefix,'dgtbible-v0'],open:async key=>({match:async url=>{const b=(key===prefix?stored:legacy).get(paths(url));return b?new Response(b):undefined}})},
   fetch:async url=>{fetches.push(paths(url));if(paths(url)!=='offline-inventory.json')throw Error('Unexpected network fetch: '+url);return Response.json(manifest)},
   comparisonJSON:async path=>({online:path})});
 vm.runInContext(html.slice(start,stop),context,{timeout:3000});
 const io=context.dbGroupedLookupIO();
 assert.deepEqual(await io.json(nt),ntIndex);
 await assert.rejects(io.json(ot),/Not downloaded or not verified offline/);
 assert.deepEqual(await io.json(chapter),{test:'compressed chapter fixture'});
 stored.set(ot,Buffer.alloc(bytes.get(ot).length,7));
 await assert.rejects(io.json(ot),/Not downloaded or not verified offline/);
 legacy.set(ot,bytes.get(ot));
 assert.deepEqual(await io.json(ot),otIndex);
 const fresh=context.dbGroupedLookupIO();
 stored.delete(nt);
 await assert.rejects(fresh.json(nt),/Not downloaded or not verified offline/);
 assert.deepEqual(await context.dbGroupedLookupIO(false).json(chapter),{online:chapter});
 assert.deepEqual(fetches,['offline-inventory.json','offline-inventory.json']);
 console.log('PASS disconnected native resource policy: exact stored data, missing and corrupt cache refusal, verified legacy reuse, compressed NT data, fresh lookup and no corpus fetch');
 return true;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [html,nt,books,ot,correspondence]=process.argv.slice(2);
 if(!correspondence)throw Error('Usage: node grouped-lookup.test.mjs HTML NT-index NT-books OT-index correspondence.json.gz');
 const files=[nt,books,ot,correspondence];const expected=['59418df547b9e3623b9637260eb8d4e0843b39da62babc241dea4b62f67cc4fd','1fcf6f99ab9f680941f91be74b1c05a9efbdfaf501a009a117e6fd7f767aebd5','9f1132bc1823783864db1d2f4c56082f1cc2cee5a6df0c3556802ee704eb7c79','c92b535ab4b305085d0ab32e078339b3a197358e0e48811047fa1cb819cece75'];
 const bytes=files.map((f,i)=>{const b=readFileSync(f);assert.equal(createHash('sha256').update(b).digest('hex'),expected[i],'v70 exact fixture '+f);return b});
 const count=verifyLookupResolver(readFileSync(html,'utf8'),JSON.parse(bytes[0]),JSON.parse(bytes[1]),JSON.parse(bytes[2]),JSON.parse(gunzipSync(bytes[3])));
 console.log(count+' exact native lookup resolver cases passed');
 await verifyGroupedOfflineIO(readFileSync(html,'utf8'),JSON.parse(bytes[0]),JSON.parse(bytes[2]));
}
