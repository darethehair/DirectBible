import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import './statistics.js';
const root=new URL('../data/',import.meta.url);
const read=p=>JSON.parse(readFileSync(new URL(p,root),'utf8'));
const catalog=read('books.json').books;
const index={schema:1,chapters:{},books:{}};
const all=[];
for(const {slug,name} of catalog){
 const rows=[];
 const files=readdirSync(new URL(slug+'/',root)).filter(f=>/^\d+\.json$/.test(f)).sort();
 for(const file of files){
  const chapter=Number(file.split('.')[0]);
  const part=read(slug+'/'+file).verses.map(v=>({ref:{slug,chapter,key:slug+'/'+chapter+'/'+v.v,label:name+' '+chapter+':'+v.v},v}));
  assert(part.length>0);
  index.chapters[slug+'/'+chapter]=DgtStatistics.summarize(part);
  rows.push(...part);
 }
 index.books[slug]=DgtStatistics.summarize(rows);
 all.push(...rows);
}
index.nt=DgtStatistics.summarize(all);
assert.equal(catalog.length,27);
assert.equal(Object.keys(index.chapters).length,260);
assert.equal(index.nt.verses,all.length);
for(const k of ['greek','translit','literal','dgt']){
 assert.equal(index.nt.counts[k],Object.values(index.chapters).reduce((n,s)=>n+s.counts[k],0));
 assert.equal(index.nt.counts[k],Object.values(index.books).reduce((n,s)=>n+s.counts[k],0));
}
writeFileSync(new URL('statistics-index.json',import.meta.url),JSON.stringify(index));
console.log('Statistics generated:',index.nt.verses,'verses;',index.nt.counts);
