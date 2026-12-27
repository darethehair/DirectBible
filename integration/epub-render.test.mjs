// Exercise an independent EPUB reading engine with the actual exported files.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {readFileSync,mkdirSync,readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {join} from "node:path";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const level=process.env.DIRECTBIBLE_TEST_LEVEL||"full";
assert.ok(["integration","full"].includes(level),"Invalid EPUB rendering tier");
const root=process.env.DIRECTBIBLE_EPUB_DIR;
assert.ok(root,"Missing EPUB test directory");
mkdirSync("epub-render-audit",{recursive:true});
if(level==="full"){
 // The workflow already downloads and verifies the pinned validator.
 const jars=d=>readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?jars(join(d,e.name)):e.name==="epubcheck.jar"?[join(d,e.name)]:[]);
 const installed=jars(join(root,"validator"));assert.equal(installed.length,1,"Pinned EPUBCheck jar not found");
 for(const sample of ["Isaiah-Scroll","Isaiah-Scroll-2-9-11","Greek-majuscule-nt","Greek-majuscule-lxx"])execFileSync("java",["-Xmx2g","-jar",installed[0],"--failonwarnings","--quiet","--json",join("epub-render-audit",sample+"-epubcheck.json"),join(root,sample+".epub")],{stdio:"inherit"});
}
const browser=await chromium.launch({headless:true});
try {
 for(const [name,needle,chapter,rtl] of [
  ["John-1-2","In the beginning was the Word","John 1",false],
  ["Hebrews-2-9","Hebrews","Hebrews",false],
  ["Genesis-1-1-3","Genesis","Genesis",true],
  ["Bible-mt","Genesis","Genesis 1",false],
  ["Bible-lxx","Genesis","Genesis 1",false],
  ["Isaiah-Scroll-2-9-11","Isaiah 2:9","Isaiah 2 · Great Isaiah Scroll",true],
  ["Isaiah-Scroll","Isaiah 1","Isaiah 1 · Great Isaiah Scroll",false],
  ["Greek-majuscule-nt","John 1","John 1",false],
  ["Greek-majuscule-lxx","Genesis 1","Genesis 1",false]
 ].filter(([name])=>level==="full"||(!name.startsWith("Bible-")&&!name.startsWith("Isaiah-Scroll")&&!name.startsWith("Greek-majuscule")))){
  const page=await browser.newPage({viewport:{width:800,height:1000}});
  try {
   await page.setContent('<html><body><div id="reader"></div></body></html>');
   await page.addScriptTag({path:require.resolve("jszip/dist/jszip.min.js")});
   await page.addScriptTag({path:require.resolve("epubjs/dist/epub.min.js")});
   const input=readFileSync(join(root,name+".epub")).toString("base64");
   const result=await page.evaluate(async ({input,needle,chapter,rtl,name})=>{
    const bytes=Uint8Array.from(atob(input),x=>x.charCodeAt(0));
    const book=window.ePub(bytes.buffer);
    await book.ready;
    const toc=book.navigation.toc;
    const rendition=book.renderTo("reader",{width:760,height:940,spread:"none"});
    let target=toc.find(x=>x.label.trim()===chapter)||toc.find(x=>x.label.includes(chapter));
    if(!target)throw Error("Missing TOC entry "+chapter);
    await rendition.display(target.href);
    const contents=()=>rendition.getContents().map(c=>({text:c.document.body.innerText,rtl:[...c.document.querySelectorAll('[dir="rtl"]')].some(e=>c.window.getComputedStyle(e).direction==="rtl")}));
    let rendered=contents();
    if(!rendered.some(x=>x.text.includes(needle)))throw Error("Missing rendered text "+needle);
    if(rtl&&!rendered.some(x=>x.rtl))throw Error("RTL not rendered");
    if(name.startsWith("Greek-majuscule")){
     const c=rendition.getContents().find(x=>x.document.querySelector('.greek-majuscule-export'));
     if(!c)throw Error("Missing rendered Greek majuscule");
     const span=c.document.querySelector('.greek-majuscule-export');
     const fonts=await c.document.fonts.load('20px DBManuscriptGreek','Ἐν ἀρχῇ');
     if(!fonts.some(x=>x.status==='loaded')||!c.window.getComputedStyle(span).fontFamily.startsWith('DBManuscriptGreek'))throw Error("Embedded Greek font did not render");
    }
    let navigated=false;
    if(name==="John-1-2"||name.startsWith("Bible-")||name==="Isaiah-Scroll"){
     const destination=name==="John-1-2"?"John 2":name==="Isaiah-Scroll"?"Isaiah 66 · Great Isaiah Scroll":"Revelation 22";
     const next=toc.find(x=>x.label.trim()===(destination));
     if(!next)throw Error("Missing navigation destination");
     await rendition.display(next.href);
     if(!contents().some(x=>x.text.includes(destination)))throw Error("Destination did not render");
     navigated=true;
     await rendition.display(target.href);
    }
    return {toc:toc.length,navigated,rtl:rendered.some(x=>x.rtl)};
   },{input,needle,chapter,rtl,name});
   assert.ok(result.toc>0);
   await page.screenshot({path:"epub-render-audit/"+name+".png"});
   console.log("EPUB.js rendering verified",name,JSON.stringify(result));
  }finally{await page.close()}
 }
}finally{await browser.close()}
