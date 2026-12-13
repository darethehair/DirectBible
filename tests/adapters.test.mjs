import {test} from "node:test";
import assert from "node:assert/strict";
import {webcrypto,createHash} from "node:crypto";
import {gzipSync} from "node:zlib";
import {catalog,nativeIdentity,nativeReferences} from "../src/catalog.mjs";
import {openSnapshot} from "../src/adapters.mjs";
globalThis.crypto ||= webcrypto;
const id="lxx/swete-old-greek/Dan/4/14a";
const mt="mt/wlc/Dan/4/14";
const nav=[{id,native_reference:"Daniel 4:14a"},{id:mt,native_reference:"Daniel 4:14"}];
const books=[{name:"John",slug:"john",aliases:["Jn"]}];
test("canonical order, unfinished books and independent native references",()=>{
 const c=catalog(books,nav);
 assert.equal(c.books.length,40);
 assert.equal(c.books[0].slug,"genesis");
 assert.deepEqual(c.books[0].available,[]);
 assert.deepEqual(c.books.find(b=>b.slug==="daniel").available,["lxx","mt"]);
 assert.equal(c.books.at(-1).slug,"john");
 assert.equal(nativeIdentity(id).verse,"14a");
 assert.equal(nativeReferences(nav,"Dan","mt")[0].id,mt);
 assert.throws(()=>nativeIdentity("mt/../Dan/4/14"));
});
function fixture(){
 const files=new Map(), hashes={}, calls=[];
 function put(path,data){
  const raw=Buffer.isBuffer(data)?data:Buffer.from(JSON.stringify(data));
  files.set(path,raw);hashes[path]=createHash("sha256").update(raw).digest("hex");
 }
 function part(field,rows,book){
  const raw=gzipSync(JSON.stringify(rows));
  const file=field+"-"+createHash("sha256").update(raw).digest("hex")+".json.gz";
  put("ot/"+file,raw);return {file,count:rows.length,...(book?{book}:{})};
 }
 const vpart=part("verses",nav.map(v=>({...v,layers:{},edges:[],source_tokens:[]})),"Dan");
 const cpart=part("correspondence",[{mapping_id:"fixture",mt:[mt],lxx:[id]}]);
 put("nt/data/books.json",{books});
 put("nt/data/john/manifest.json",{chapters:[{chapter:1,file:"01.json",verses:1}]});
 put("nt/data/john/01.json",{verses:[{v:1,greek:"fixture",dgt:"fixture"}]});
 put("ot/index.json",{format:1,navigation:nav,parts:{verses:[vpart],correspondence:[cpart]}});
 files.set("snapshot.json",Buffer.from(JSON.stringify({format:1,files:hashes})));
 const fetcher=async url=>{const p=new URL(url).pathname.slice(1);calls.push(p);return files.has(p)?new Response(files.get(p)):new Response(null,{status:404})};
 return {files,calls,fetcher,vpart,cpart};
}
test("lazy verified data loading, native suffixes and missing references",async()=>{
 const f=fixture(), db=await openSnapshot("https://fixture.invalid/",f.fetcher);
 assert.equal(f.calls.length,3);
 assert.equal(await db.otVerse("unknown"),null);
 assert.equal((await db.ntChapter("john",1)).verses[0].v,1);
 assert.equal(await db.ntChapter("john",2),null);
 assert.equal((await db.otVerse(id)).id,id);
 assert.equal((await db.otVerse(mt)).id,mt);
 assert.equal(f.calls.filter(p=>p==="ot/"+f.vpart.file).length,1);
 assert.equal((await db.correspondence()).length,1);
 assert.equal((await db.correspondence()).length,1);
 assert.equal(f.calls.filter(p=>p==="ot/"+f.cpart.file).length,1);
});
test("changed chapter and corrupt gzip rejected before reading",async()=>{
 const f=fixture(),db=await openSnapshot("https://fixture.invalid/",f.fetcher);
 f.files.set("nt/data/john/01.json",Buffer.from("{}"));
 await assert.rejects(db.ntChapter("john",1),/checksum mismatch/);
 f.files.set("ot/"+f.vpart.file,Buffer.from("bad"));
 await assert.rejects(db.otVerse(id),/checksum mismatch/);
});

test("native paragraph segments retain distinct identities",()=>{
 const a="lxx/swete/Gen/3/1/p1",b="lxx/swete/Gen/3/1/p2";
 assert.equal(nativeIdentity(a).verse,"1/p1");
 assert.deepEqual(nativeIdentity(b).segments,["p2"]);
 assert.notEqual(nativeIdentity(a).id,nativeIdentity(b).id);
 assert.equal(nativeReferences([{id:a,native_reference:"Genesis 3:1 paragraph 1"}],"Gen","lxx")[0].id,a);
});
