import {match,nativeRows,maybeAsciiMatch} from './word-search-core.mjs';
const base=new URL('./',import.meta.url),url=p=>new URL(p,base).href;
const hex=bytes=>[...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('');
const sha=async b=>hex(await crypto.subtle.digest('SHA-256',b));
async function decoded(bytes,gz=false){return gz?new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(bytes))}
async function verified(path,expected,{offline=false,signal,allowNetwork=true}={}){
 if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
 if(!/^[a-f0-9]{64}$/.test(expected))throw Error('Missing content identity');
 let b=null;
 // Cache entries may belong to a previous application release: verify the
 // exact expected bytes rather than relying on cache presence.
 try{
  for(const key of await caches.keys()){
   if(!/^(?:directbible-root-|dgt-ot-core-|dgtbible-v)/.test(key))continue;
   const hit=await (await caches.open(key)).match(url(path));
   if(hit?.ok){const raw=await hit.arrayBuffer();if(await sha(raw)===expected){b=raw;break}}
  }
 }catch{}
 if(b)return b;
 if(offline||!allowNetwork)throw Error('Not in verified offline cache');
 const r=await fetch(url(path),{signal});if(!r.ok)throw Error('HTTP '+r.status);
 b=await r.arrayBuffer();if(await sha(b)!==expected)throw Error('Content checksum mismatch');
 return b;
}
let manifestPromise,ntIdsPromise;
async function manifest(options){
 if(!manifestPromise)manifestPromise=(async()=>{
  const r=await fetch(url('offline-inventory.json'));
  if(!r.ok)throw Error('Offline inventory unavailable');
  const inv=await r.json(),entry=inv.files?.find(x=>x.path==='word-search/index.json');
  if(!entry)throw Error('Unified search index unavailable in this release');
  const m=await decoded(await verified(entry.path,entry.sha256,{offline:options.offline}));
  if(m.schema!==1||!m.witnesses)throw Error('Unsupported unified search index');
  return m;
 })().catch(e=>{manifestPromise=null;throw e});
 return manifestPromise;
}
async function ntIdentities(m,opts){
 if(!ntIdsPromise)ntIdsPromise=(async()=>{
  const d=await decoded(await verified(m.ntDictionaryIndex.path,m.ntDictionaryIndex.sha256,{...opts,allowNetwork:false}));
  if(d.schema!==4)throw Error('Unsupported NT concordance');
  return new Map(d.refs.map(([slug,c,v],i)=>[`nt/${slug}/${+c}/${+v}`,Object.keys(d.lexicalPositions[String(i)]||{})]));
 })().catch(()=>{ntIdsPromise=null;return null});
 return ntIdsPromise;
}
const projectionPath=p=>'word-search/'+p.file;
async function readPart(w,p,opts,m,{needIdentity=false}={}){
 try{
  const rows=await decoded(await verified(projectionPath(p),p.sha256,opts),true);
  if(!Array.isArray(rows)||rows.length!==p.count||rows.some(r=>r.length!==9||!Number.isInteger(r[7])||!p.native[r[7]]))throw Error('Search projection incomplete');
  return {rows,count:p.count,identity:w!=='scroll',missing:[]};
 }catch(e){
  if(opts.signal?.aborted)throw e;
  let rows=[],count=0,missing=[],identity=w!=='scroll';
  const fallbackIds=w==='nt'&&needIdentity?await ntIdentities(m,opts):null;
  if(w==='nt'&&needIdentity&&!fallbackIds)identity=false;
  // Do not download expanded native corpus as an automatic fallback:
  // only use authenticated cached data already prepared by the user.
  for(let i=0;i<p.native.length;i++){
   if(opts.signal?.aborted)throw new DOMException('Cancelled','AbortError');
   const dep=p.native[i];
   try{
    const raw=await decoded(await verified(dep.path,dep.sha256,{...opts,allowNetwork:false}),dep.path.endsWith('.gz'));
    const next=nativeRows(raw,w,dep.path,fallbackIds);if(next.length!==dep.count)throw Error('Native part count mismatch');
    for(const r of next)r[7]=i;
    rows.push(...next);count+=next.length;
   }catch(e){if(opts.signal?.aborted)throw e;missing.push(dep.path)}
  }
  return {rows,count,identity,missing};
 }
}
let current;
function emit(s,event,body={}){postMessage({id:s.id,event,...body})}
async function search(message){
 current?.controller.abort();const s={id:message.id,controller:new AbortController(),hits:[],parts:[],first:[],query:message.query,mode:message.mode,offline:message.offline};current=s;
 const opts={signal:s.controller.signal,offline:s.offline};
 const m=await manifest(opts);s.m=m;
 const selected=message.witnesses.filter(w=>m.witnesses[w]);
 const coverage={};
 for(const w of selected){const e=m.witnesses[w];coverage[w]={expected:e.count,searched:0,identityUnavailable:w==='scroll',missing:[],matches:0}}
 let cancelled=false;
 try{
  for(const w of selected){
   const e=m.witnesses[w],c=coverage[w];
   if(s.mode==='identity'&&e.identityUnavailable)continue;
   for(const p of e.parts){
    if(opts.signal.aborted)throw new DOMException('Cancelled','AbortError');
    const needIdentity=s.mode==='identity'||s.mode==='all';
    // Entire selected book is known to contain no exact ASCII candidate.
    // Offline never pretends an index-only negative establishes downloaded coverage.
    if(!s.offline&&!maybeAsciiMatch(p,s.query,s.mode)){c.searched+=p.count;emit(s,'progress',{coverage,total:s.hits.length});continue}
    const part=await readPart(w,p,opts,m,{needIdentity});
    if(opts.signal.aborted)throw new DOMException('Cancelled','AbortError');
    const pi=s.parts.length;s.parts.push({w,p});
    c.searched+=s.mode==='identity'&&!part.identity?0:part.count;
    c.identityUnavailable||=!part.identity;
    c.missing.push(...part.missing);
    for(const row of part.rows){
     const kinds=match(row,s.query,s.mode,w,{identity:part.identity});
     if(!kinds.length)continue;
     // Keep only compact references for the entire hit set. Rows are kept for
     // the first visible page; further pages re-read one verified book part.
     const hit={id:row[0],pi,di:row[7],kinds};s.hits.push(hit);c.matches++;
     if(s.first.length<40)s.first.push({...hit,row});
    }
    emit(s,'progress',{coverage,total:s.hits.length});
   }
  }
 }catch(e){if(!opts.signal.aborted)throw e;cancelled=true}
 if(current===s)emit(s,'done',{coverage,total:s.hits.length,first:s.first,cancelled});
}
async function page(s,offset){
 const results=[];let last=-1,rows;
 for(const hit of s.hits.slice(offset,offset+40)){
  const {w,p}=s.parts[hit.pi];
  try{
   if(last!==hit.pi){rows=(await readPart(w,p,{offline:s.offline},s.m,{needIdentity:s.mode==='identity'||s.mode==='all'})).rows;last=hit.pi}
   results.push({...hit,row:rows.find(r=>r[0]===hit.id)||null});
  }catch{results.push({...hit,row:null})}
 }
 if(current===s)emit(s,'page',{offset,results});
}
async function details(s,ref){
 const hit=s.hits.find(h=>h.id===ref);if(!hit)throw Error('Unknown result');
 const {w,p}=s.parts[hit.pi],dep=p.native[hit.di];
 if(!dep)throw Error('Native dependency missing');
 const raw=await decoded(await verified(dep.path,dep.sha256,{offline:s.offline}),dep.path.endsWith('.gz'));
 let row;
 if(w==='nt'){const parts=ref.split('/');row=raw.verses.find(v=>+v.v===+parts[3])}
 else if(w==='scroll'){row=Object.values(raw).find(r=>r.witness?.id===ref)}
 else row=raw.find(r=>r.id===ref);
 if(!row)throw Error('Exact native record not available');
 if(current===s)emit(s,'details',{ref,w,row});
}
self.onmessage=e=>{
 const m=e.data;
 if(m.event==='cancel'){if(current?.id===m.id)current.controller.abort();return}
 if(m.event==='search'){search(m).catch(err=>{if(current?.id===m.id)emit(current,'error',{message:err.message})});return}
 if(current?.id!==m.id)return;
 if(m.event==='page')page(current,m.offset).catch(err=>emit(current,'error',{message:err.message}));
 if(m.event==='details')details(current,m.ref).catch(err=>emit(current,'detailError',{ref:m.ref,message:err.message}));
};
