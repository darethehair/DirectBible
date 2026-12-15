// Exercise an independent EPUB reading engine with the actual exported files.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {readFileSync,mkdirSync} from "node:fs";
import {join} from "node:path";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const level=process.env.DIRECTBIBLE_TEST_LEVEL||"full";
assert.ok(["integration","full"].includes(level),"Invalid EPUB rendering tier");
const root=process.env.DIRECTBIBLE_EPUB_DIR;
assert.ok(root,"Missing EPUB test directory");
mkdirSync("epub-render-audit",{recursive:true});
const browser=await chromium.launch({headless:true});
try {
 for(const [name,needle,chapter,rtl] of [
  ["John-1-2","In the beginning was the Word","John 1",false],
  ["Hebrews-2-9","Hebrews","Hebrews",false],
  ["Genesis-1-1-3","Genesis","Genesis",true],
  ["Bible-mt","Genesis","Genesis 1",false],
  ["Bible-lxx","Genesis","Genesis 1",false]
 ].filter(([name])=>level==="full"||!name.startsWith("Bible-"))){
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
    let navigated=false;
    if(name==="John-1-2"||name.startsWith("Bible-")){
     const next=toc.find(x=>x.label.trim()===(name==="John-1-2"?"John 2":"Revelation 22"));
     if(!next)throw Error("Missing navigation destination");
     await rendition.display(next.href);
     if(!contents().some(x=>x.text.includes(name==="John-1-2"?"John 2":"Revelation 22")))throw Error("Destination did not render");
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
