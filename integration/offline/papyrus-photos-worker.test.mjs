/* Exact production worker pure membership and preference regression on a synthetic inventory. */
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const s=fs.readFileSync(new URL('./root-sw-core-template.js',import.meta.url),'utf8');
const c={self:{registration:{scope:'http://localhost/DirectBible/'},addEventListener(){}},URL};
vm.createContext(c);vm.runInContext(s+'\nthis.test={members,selectedMembers,union};',c);
const {members,selectedMembers,union}=c.test;
const body={files:[{path:'index.html',packages:['app','papyri','papyrus-photos','nt','ot']},{path:'papyri-text',packages:['papyri','nt']},{path:'ot-text',packages:['ot']},{path:'photo.jpg',optional:true,category:'Cleared NT papyri photographs',packages:['papyrus-photos']},{path:'other.jpg',optional:true,category:'Cleared Scroll photographs'},{path:'fake.jpg',optional:true,category:'unadmitted',packages:['papyrus-photos']}]};
const paths=xs=>Array.from(xs,x=>x.path);const yes=(a,b)=>assert.deepEqual(Array.from(a),b);
for(const key of ['app','papyri','nt','ot','all'])assert.ok(!paths(members(body,key)).some(x=>x.endsWith('.jpg')),key);
yes(paths(members(body,'papyrus-photos')),['index.html','photo.jpg']);
yes(union(['all'],['papyrus-photos']),['all','papyrus-photos']);
yes(union(['papyrus-photos'],['all']),['all','papyrus-photos']);
yes(union(['all'],['nt']),['all']);yes(union(['nt'],['papyrus-photos']),['nt','papyrus-photos']);
yes(paths(selectedMembers(body,['all','papyrus-photos'])),['index.html','papyri-text','ot-text','photo.jpg']);
console.log('PASS normal all/app/NT/OT/papyri exclusion, explicit photo-only media selection, explicit selection preserved during all union/update.');
