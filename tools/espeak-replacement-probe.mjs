import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const pin = '9fdb771e5bfeec518ed7e9f7afc0f27985623a97';
const candidate = await readFile('/tmp/directbible-espeak-probe/phonemizer.mjs');
assert.equal(createHash('sha256').update(candidate).digest('hex'), '1c8622bd1568bb4bfc987121baae32141535a3d78798ca47051967fcf6a3bc5e');
const wasm = await readFile('preservation/reader-baseline/nt/streaming-lab/assets/espeak-ng-Dni-keDM.wasm');
assert.equal(createHash('sha256').update(wasm).digest('hex'), '10d24bb7e4124e983aa9cd8cd96c52c8ea4b607d81956ec70846684e2827d532');
const { phonemize, list_voices } = await import(pathToFileURL('/tmp/directbible-espeak-probe/phonemizer.mjs'));
const { default: old } = await import(pathToFileURL('/tmp/directbible-espeak-probe/old.mjs'));
const normalize = x => x.replace(/\u200d/g, '').replace(/\s+/g,' ').trim();
async function original(text, language) {
  const m = await old({arguments:['--phonout','out.txt','--sep=','-q','-b=1','--ipa=3','-v',language,text.startsWith('-')?' '+text:text],wasmBinary:wasm,print:()=>{},printErr:()=>{}});
  return normalize(m.FS.readFile('out.txt',{encoding:'utf8'}));
}
async function replacement(text, language) {
  return normalize((await phonemize(text,language)).join(' '));
}
const cases = ['hello','God','Yahweh','Jesus Christ','Jerusalem','Abraham Isaac and Jacob','Melchizedek','Nebuchadnezzar','In the beginning God created the heavens and the earth','For God so loved the world','The Word became flesh and dwelt among us','He raised Lazarus from the dead','Lord of hosts','I read 42 books in 2024','The quick brown fox jumps over the lazy dog','Our horse was hoarse at the door','the kingdom of the heavens','the Holy Spirit','saw the light','the righteous shall live by faith'];
const voices=await list_voices('en');assert(voices.length>0);
let exact=0,total=0;
for (const lang of ['en-us','en']) for (const text of cases) {
  const before=await original(text,lang),after=await replacement(text,lang);
  assert(after.length>0);
  total++; if(before===after)exact++;
  else console.log(JSON.stringify({lang,text,before,after}));
}
console.log(JSON.stringify({pin,voices:voices.length,exact,total,changed:total-exact,scope:'phonemes only, no neural inference or deployment'}));
