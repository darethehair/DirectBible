#!/usr/bin/env node
// Deterministically regenerate README progress from reviewed checkpoint headings.
// No builds, network requests, or external packages.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const file=p=>new URL(p,root);
const counts=[50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4];
// Reviewed early chapters predate the standardized checkpoint headings.
const seed={"Gen":50,"Exod":40,"Lev":27,"Num":36,"Deut":34,"Josh":18,"Dan":12};
function progress(books,checkpoint,counts,seed){
 if(books.length!==counts.length||counts.reduce((a,b)=>a+b,0)!==929)throw Error("Unexpected canonical book inventory");
 const result=books.map((book,i)=>({...book,total:counts[i],done:new Set(Array.from({length:seed[book.code]||0},(_,j)=>j+1))}));
 for(const line of checkpoint.split(/\r?\n/)){
  if(!line.startsWith("### "))continue;
  const heading=line.slice(4).trim();
  for(const b of result){
   if(!heading.startsWith(b.name+" "))continue;
   const tail=heading.slice(b.name.length+1);
   if(/^complete(?: as reviewed pilot drafts)?$/.test(tail)){for(let i=1;i<=b.total;i++)b.done.add(i);break}
   const m=tail.match(/^(\d+) (?:integrated|and book boundary)$/);
   if(m){const n=Number(m[1]);if(n<1||n>b.total)throw Error("Chapter outside canonical scope: "+heading);b.done.add(n);break}
  }
 }
 return result.map(b=>({...b,done:b.done.size,chapters:[...b.done].sort((a,b)=>a-b)}));
}
function render(rows){
 const done=rows.reduce((a,b)=>a+b.done,0),total=rows.reduce((a,b)=>a+b.total,0),complete=rows.filter(b=>b.done===b.total).length,started=rows.filter(b=>b.done),pending=rows.length-started.length,percent=(100*done/total).toFixed(1);
 const table=started.map(b=>`| ${b.name} | ${b.done} / ${b.total} | ${b.done===b.total?"Complete":"In progress"} |`).join("\n");
 const markdown=`<!-- BEGIN GENERATED PROGRESS -->\n\n![Translation progress: ${done} of ${total} chapters, ${complete} of ${rows.length} books] (docs/assets/translation-progress.svg)\n\n**${done} of ${total} chapters (${percent}%) · ${complete} of ${rows.length} books complete** as reviewed drafts.\n\n<details>\n<summary>Book-by-book progress</summary>\n\n| Book | Chapters reviewed | Status |\n|---|---:|---|\n${table}\n\n${pending} books not yet started. Progress uses the standard 929-chapter Protestant OT count, with native MT/LXX verse numbering retained within each passage. Daniel was translated out of sequence.\n\n</details>\n\n[Current translation checkpoint and detailed review history](CHECKPOINT.md)\n\n<!-- END GENERATED PROGRESS -->`.replace("] (docs","](docs");
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="145" viewBox="0 0 900 145" role="img" aria-labelledby="title desc">
<title id="title">DGTBible OT translation progress</title><desc id="desc">${done} of ${total} chapters; ${complete} of ${rows.length} books</desc>
<rect x="0.5" y="0.5" width="899" height="144" rx="12" fill="#172a2a" stroke="#39534f"/>
<g font-family="system-ui, sans-serif" fill="#f3f4ed">
<text x="28" y="28" font-size="13" font-weight="600" letter-spacing="1.5" fill="#bfd4c6">TRANSLATION PROGRESS · REVIEWED DRAFTS</text>
<text x="28" y="66" font-size="28" font-weight="700">${done} / ${total}</text><text x="220" y="65" font-size="15" fill="#bfd4c6">chapters</text>
<text x="565" y="66" font-size="28" font-weight="700">${complete} / ${rows.length}</text><text x="695" y="65" font-size="15" fill="#bfd4c6">books</text>
<rect x="28" y="83" width="844" height="13" rx="6.5" fill="#3c514e"/><rect x="28" y="83" width="${(844*done/total).toFixed(2)}" height="13" rx="6.5" fill="#b8d3a1"/>
<text x="28" y="123" font-size="15" fill="#bfd4c6">${percent}% of the standard Old Testament chapter count</text>
</g></svg>\n`;
 return {markdown,svg,done,complete};
}
const books=JSON.parse(readFileSync(file('sources/books.json'),'utf8'));
const checkpoint=readFileSync(file('CHECKPOINT.md'),'utf8');
const {markdown,svg,done,complete}=render(progress(books,checkpoint,counts,seed));
const path=file('README.md'),old=readFileSync(path,'utf8');
const re=/<!-- BEGIN GENERATED PROGRESS -->[\s\S]*?<!-- END GENERATED PROGRESS -->/g;
if([...old.matchAll(re)].length!==1)throw Error('Expected exactly one generated progress block');
const updated=old.replace(re,()=>markdown);
const asset=file('docs/assets/translation-progress.svg');
if(process.argv.includes('--check')){
 if(updated!==old||readFileSync(asset,'utf8')!==svg)throw Error('README progress is stale; run node tools/update_readme_progress.mjs');
}else{
 mkdirSync(file('docs/assets/'),{recursive:true});
 if(updated!==old)writeFileSync(path,updated);
 writeFileSync(asset,svg);
}
console.log('README progress: '+done+'/929 chapters, '+complete+'/39 books');
