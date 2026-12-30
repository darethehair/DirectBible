// Minimal EPUB 3 ZIP writer. No network dependencies or compression libraries.
const encoder=new TextEncoder();
const bytes=s=>encoder.encode(s);
const xml=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
export function crc32(data){let c=0xffffffff;for(const v of data)c=table[(c^v)&255]^(c>>>8);return (c^0xffffffff)>>>0}
export function zipStore(entries){
 const chunks=[],central=[];let offset=0,cdSize=0;
 const header=n=>{const a=new Uint8Array(n);return [a,new DataView(a.buffer)]};
 for(const [name,value] of entries){
  const n=bytes(name),d=typeof value==='string'?bytes(value):value,c=crc32(d);
  const [l,v]=header(30);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(12,33,true);v.setUint32(14,c,true);v.setUint32(18,d.length,true);v.setUint32(22,d.length,true);v.setUint16(26,n.length,true);
  const [h,w]=header(46);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x800,true);w.setUint16(14,33,true);w.setUint32(16,c,true);w.setUint32(20,d.length,true);w.setUint32(24,d.length,true);w.setUint16(28,n.length,true);w.setUint32(42,offset,true);
  chunks.push(l,n,d);central.push(h,n);offset+=l.length+n.length+d.length;cdSize+=h.length+n.length;
 }
 if(entries.length>65535||offset+cdSize>0xffffffff)throw Error('EPUB exceeds ZIP32 limits');
 const [end,e]=header(22);e.setUint32(0,0x06054b50,true);e.setUint16(8,entries.length,true);e.setUint16(10,entries.length,true);e.setUint32(12,cdSize,true);e.setUint32(16,offset,true);
 return new Blob([...chunks,...central,end],{type:'application/epub+zip'});
}
const xhtml=(title,body)=>'<?xml version="1.0" encoding="UTF-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en"><head><title>'+xml(title)+'</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body>'+body+'</body></html>';
const css='body{font-family:serif;line-height:1.5}h1,h2,h3,h4{break-after:avoid}p{margin:.4em 0}section{margin:.8em 0}small{display:block;font-size:.8em}sup{font-size:.65em}.original-mt{text-align:right}.original-scroll{text-align:left}.scroll-reading-paragraph{orphans:2;widows:2}.scroll-transcription-gap{font-size:.85em;border-inline-start:2px solid #888;padding-inline-start:.6em}.scroll-verse-block{break-inside:avoid}.editorial-overview{border-inline-start:2px solid #888;padding-inline-start:.6em;font-size:.9em}.source-attribution{font-size:.85em}a{color:inherit}';
export function makeEpub(title,sections,{identifier='urn:uuid:'+globalThis.crypto.randomUUID(),modified=new Date().toISOString().replace(/\.\d+Z$/,'Z'),paleo=null,greekMajuscule=null,englishFont=null,scrollText=false,dssText=false,papyrusText=null}={}){
 if(!sections.length)throw Error('No publication sections');
 const items=sections.map((s,i)=>({id:'s'+i,file:'section-'+(i+1)+'.xhtml',...s}));
 const fontName='NotoSansPhoenician-Regular.ttf',licenseName='phoenician-license.xhtml';
 const hasPaleo=sections.some(s=>/class="paleo-export"/.test(s.body));
 if(hasPaleo&&(!(paleo?.font instanceof Uint8Array)||!/SIL OPEN FONT LICENSE/.test(paleo.license||'')))throw Error('Missing Paleo-Hebrew font or license');
 const greekFontName="DirectBible-ManuscriptGreek.ttf",greekLicenseName="greek-majuscule-license.xhtml";
 const hasGreek=sections.some(s=>/class="greek-majuscule-export"/.test(s.body));
 if(hasGreek&&(!(greekMajuscule?.font instanceof Uint8Array)||!/SIL OPEN FONT LICENSE/.test(greekMajuscule.license||"")))throw Error("Missing Greek majuscule font or license");
 let extraCss=hasPaleo?'@font-face{font-family:DirectBiblePaleo;src:url("'+fontName+'") format("truetype")} .paleo-export{font-family:DirectBiblePaleo,serif;font-size:1.18em}.font-license{overflow-wrap:anywhere;white-space:pre-wrap}':'';
 let extraManifest=hasPaleo?'<item id="paleo-font" href="'+fontName+'" media-type="font/ttf"/><item id="paleo-license" href="'+licenseName+'" media-type="application/xhtml+xml"/>':'';
 const extraFiles=hasPaleo?[['EPUB/'+fontName,paleo.font],['EPUB/'+licenseName,xhtml('Paleo-Hebrew font license','<h1>Paleo-Hebrew font license</h1><pre class="font-license">'+xml(paleo.license)+'</pre>')]]:[];

 if(hasGreek){
   extraCss+='@font-face{font-family:DBManuscriptGreek;src:url("'+greekFontName+'") format("truetype")} .greek-majuscule-export{font-family:DBManuscriptGreek,serif;font-size:1.12em}.font-license{overflow-wrap:anywhere;white-space:pre-wrap}';
   extraManifest+='<item id="greek-majuscule-font" href="'+greekFontName+'" media-type="font/ttf"/><item id="greek-majuscule-license" href="'+greekLicenseName+'" media-type="application/xhtml+xml"/>';
   extraFiles.push(['EPUB/'+greekFontName,greekMajuscule.font],['EPUB/'+greekLicenseName,xhtml('Greek majuscule font license','<h1>Greek majuscule font license</h1><p>DirectBible Manuscript Greek derives from POxy2162 Theoroi (Greek Majuscule Fonts authors). Greek character mapping and font name modified for visual presentation.</p><pre class="font-license">'+xml(greekMajuscule.license)+'</pre>')]);
 }

 const hasEnglish=englishFont!==null,englishFontName='reading-english.ttf',englishLicenseName='reading-english-license.xhtml';
 if(hasEnglish){
   if(!(englishFont.font instanceof Uint8Array)||!/SIL OPEN FONT LICENSE/.test(englishFont.license||''))throw Error('Missing English export font or license');
   extraCss+='@font-face{font-family:DBReadingEnglish;src:url("'+englishFontName+'") format("truetype")} body{font-family:DBReadingEnglish,serif} [lang=grc]:not(.greek-majuscule-export){font-family:serif}.original-mt,.original-scroll{font-family:serif}.font-license{overflow-wrap:anywhere;white-space:pre-wrap}';
   extraManifest+='<item id="reading-english-font" href="'+englishFontName+'" media-type="font/ttf"/><item id="reading-english-license" href="'+englishLicenseName+'" media-type="application/xhtml+xml"/>';
   extraFiles.push(['EPUB/'+englishFontName,englishFont.font],['EPUB/'+englishLicenseName,xhtml('English font license','<h1>English font license</h1><p>'+xml(englishFont.label)+' — separately named DirectBible OFL 1.1 regular Latin font derivative.</p><pre class="font-license">'+xml(englishFont.license)+'</pre>')]);
 }
 const nav=xhtml('Contents','<nav epub:type="toc" id="toc"><h1>Contents</h1><ol>'+items.map(s=>'<li><a href="'+s.file+'">'+xml(s.title)+'</a></li>').join('')+(hasPaleo?'<li><a href="'+licenseName+'">Paleo-Hebrew font license</a></li>':'')+(hasGreek?'<li><a href="'+greekLicenseName+'">Greek majuscule font license</a></li>':'')+(hasEnglish?'<li><a href="'+englishLicenseName+'">English font license</a></li>':'')+'</ol></nav>');
 const opf='<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pubid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="pubid">'+xml(identifier)+'</dc:identifier><dc:title>'+xml(title)+'</dc:title><dc:language>en</dc:language><dc:creator>AI Direct Bible Translation (AIDBT)</dc:creator>'+(papyrusText?'<dc:rights>Contains Greek papyrus source-derived text, transliteration and adapted translation under '+xml(papyrusText)+'.</dc:rights>':'')+(scrollText||dssText?'<dc:rights>Contains '+(dssText?'Dead Sea Scrolls':'Great Isaiah Scroll')+' source-derived text under CC BY-NC 4.0; noncommercial use only for that material. See Source acknowledgments for attribution and other material terms.</dc:rights>':'')+'<meta property="dcterms:modified">'+xml(modified)+'</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="css" href="style.css" media-type="text/css"/>'+items.map(s=>'<item id="'+s.id+'" href="'+s.file+'" media-type="application/xhtml+xml"/>').join('')+extraManifest+'</manifest><spine>'+items.map(s=>'<itemref idref="'+s.id+'"/>').join('')+(hasPaleo?'<itemref idref="paleo-license" linear="no"/>':'')+(hasGreek?'<itemref idref="greek-majuscule-license" linear="no"/>':'')+(hasEnglish?'<itemref idref="reading-english-license" linear="no"/>':'')+'</spine></package>';
 return zipStore([['mimetype','application/epub+zip'],['META-INF/container.xml','<?xml version="1.0" encoding="UTF-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="EPUB/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],['EPUB/package.opf',opf],['EPUB/nav.xhtml',nav],['EPUB/style.css',css+extraCss],...extraFiles,...items.map(s=>['EPUB/'+s.file,xhtml(s.title,s.body)])]);
}
// Flatten only layout containers; preserve Scripture paragraphs, notes and inline anchors.
export function publicationSections(doc,title){
 const groups=[];let group={title, nodes:[]};groups.push(group);
 const visit=node=>{
  if(node.nodeType!==1){if(node.textContent.trim())group.nodes.push(node.cloneNode(true));return}
  if(node.matches('button,nav,footer,script,style,figure,img,svg'))return;
  if(node.matches('h1,h2.chapter-heading,.publication-notes,.source-attribution')&&group.nodes.length){group={title:node.matches('h1,h2')?node.textContent:node.querySelector('h2')?.textContent||'Study material',nodes:[]};groups.push(group)}
  if(node.matches('div')&&!node.classList.contains('source-attribution')&&!node.classList.contains('publication-notes')&&node.querySelector('h1,h2.chapter-heading')){for(const child of node.childNodes)visit(child);return}
  if(node.matches('div')&&node.querySelector(':scope > h2.chapter-heading')){for(const child of node.childNodes)visit(child);return}
  group.nodes.push(node.cloneNode(true));
 };
 for(const node of doc.body.childNodes)visit(node);
 const anchors=new Map();
 for(const [i,g] of groups.entries()){
  const wrapper=doc.createElement('div');wrapper.append(...g.nodes);g.wrapper=wrapper;
  for(const e of wrapper.querySelectorAll('[id]')){
   const original=e.id;if(anchors.has(original)){e.removeAttribute('id');continue}
   const id='a'+i+'-'+anchors.size;anchors.set(original,{file:'section-'+(i+1)+'.xhtml',id});e.id=id;
  }
 }
 for(const g of groups){
  for(const e of g.wrapper.querySelectorAll('*')){
   for(const a of [...e.attributes])if(!['id','class','dir','lang','href'].includes(a.name))e.removeAttribute(a.name);
   if(e.matches('[lang=grc]'))e.setAttribute('xml:lang','grc');
   if(e.matches('.original-scroll[lang],.original-scroll [lang],.scroll-reading-paragraph [lang],.scroll-verse-block [lang]'))e.setAttribute('xml:lang',e.getAttribute('lang'));
   if(e.matches('.original-mt span')){e.setAttribute('dir','rtl');if(e.classList.contains('paleo-export'))e.setAttribute('xml:lang',e.getAttribute('lang'));else e.removeAttribute('lang')}
   if(e.tagName==='A'){
    const h=e.getAttribute('href')||'';
    if(h.startsWith('#')){let key=h.slice(1);try{key=decodeURIComponent(key)}catch{}const a=anchors.get(key);if(a)e.setAttribute('href',a.file+'#'+a.id);else e.removeAttribute('href')}
    else if(!/^https?:\/\//i.test(h))e.removeAttribute('href');
   }
  }
 }
 const serialize=node=>{if(node.nodeType===3)return xml(node.textContent);if(node.nodeType!==1)return '';const tag=node.localName;if(['script','style','img','svg','figure','button','nav','footer'].includes(tag))return '';const attrs=[...node.attributes].map(a=>' '+a.name+'="'+xml(a.value)+'"').join('');if(['br','hr'].includes(tag))return '<'+tag+attrs+'/>';return '<'+tag+attrs+'>'+[...node.childNodes].map(serialize).join('')+'</'+tag+'>'};
 return groups.filter(g=>g.nodes.length).map(g=>({title:g.title,body:serialize(g.wrapper)}));
}
export function downloadPublication(doc,title,options){
 const blob=makeEpub('DirectBible — '+title,publicationSections(doc,title),options);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='DirectBible-'+title.replace(/[^\p{L}\p{N}.-]+/gu,'-')+'.epub';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
