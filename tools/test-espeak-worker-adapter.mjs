import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const assets='/tmp/directbible-espeak-probe/staged/assets';
const worker=await readFile(assets+'/worker-CQgztgCF.js','utf8');
const a=worker.indexOf('let Nn=/\\u200d/g'),b=worker.indexOf('var Bn=class',a);
assert(a>=0&&b>a);
const harness=assets+'/adapter-test.mjs';
await writeFile(harness,'const self={location:{href:import.meta.url}};\n'+worker.slice(a,b)+'\nexport {Ln,zn};\n');
const {Ln,zn}=await import(pathToFileURL(harness));
await Ln();
const {default:old}=await import(pathToFileURL('/tmp/directbible-espeak-probe/old.mjs'));
const wasm=await readFile('preservation/reader-baseline/nt/streaming-lab/assets/espeak-ng-Dni-keDM.wasm');
async function oldChunk(text,lang){
 const m=await old({arguments:['--phonout','out.txt','--sep=','-q','-b=1','--ipa=3','-v',lang,text.startsWith('-')?' '+text:text],wasmBinary:wasm,print:()=>{},printErr:()=>{}});
 return m.FS.readFile('out.txt',{encoding:'utf8'}).replace(/\u200d/g,'').replace(/\s+/g,' ').trim();
}
async function expected(text,lang){
 let parts=text.split(/([,.!?;:—–-]+)/),out=[];
 for(let i=0;i<parts.length;i++){
  let p=parts[i];if(!p)continue;
  if(i%2===1||!/\p{L}/u.test(p)){out.push(p);continue}
  out.push(p.slice(0,p.length-p.trimStart().length)+await oldChunk(p.trim(),lang)+p.slice(p.trimEnd().length));
 }
 return out.join('');
}
const texts=['In the beginning, God created the heavens and the earth.','Jesus said, “I am the way.”','Yahweh — God of Abraham, Isaac, and Jacob!','The Holy Spirit; the kingdom of the heavens.','  Jerusalem,  Judea, and Samaria.  ','42','-hello','For God so loved the world.'];
let exact=0,quoteFixes=0;const failures=[];
for(const lang of ['en-us','en'])for(const t of texts){
 const actual=await zn(t,lang),prior=await expected(t,lang);
 const target=t.includes('“')?await expected(t.replace('“',''),lang):prior;
 if(actual!==target){failures.push({lang,text:t,actual,target,prior});continue;}
 if(actual===prior)exact++;else{
  assert(t.includes('“'),'Only the known opening-quote defect may differ');
  quoteFixes++;console.log(JSON.stringify({lang,text:t,prior,actual,reason:'opening curly quote no longer pronounced'}));
 }
}
console.log(JSON.stringify({exact,quoteFixes,failures}));
assert.equal(failures.length,0,'Unexpected worker phoneme changes');
assert.equal(exact+quoteFixes,16);
assert(quoteFixes>0,'Expected to catch the original opening-quote defect');
