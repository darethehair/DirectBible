"""Apply DirectBible-only presentation adapters to staged native readers.
Preserved baseline files are never edited; replace files atomically to break hard links.
"""
from pathlib import Path
import sys
root=Path(sys.argv[1])
def replace(s,a,b):
    if s.count(a)!=1:
        raise ValueError("Expected exactly one presentation anchor: "+a[:100])
    return s.replace(a,b,1)
def edit(name,changes):
    p=root/name
    s=p.read_text(encoding='utf-8')
    for a,b in changes:s=replace(s,a,b)
    tmp=p.with_name(p.name+'.directbible-tmp')
    tmp.write_text(s,encoding='utf-8')
    tmp.replace(p)
    print('Patched presentation:',name)
# Swete's native Malachi 4 labels are not Masoretica's chapter 3 keys.
# Use contextual bands actually read on n628, not those labels as a crosswalk.
edit('ot/manuscript-engine/alexandrinus.mjs',[
    ("export function lookup(ref,independentIndex){", '''// n628 left column: visually reviewed full-line locations, not word boundaries.
const malachiN628={
 1:[.270,.373], 2:[.365,.444], 3:[.431,.476],
 4:[.469,.508], 5:[.504,.545], 6:[.540,.589],
};
function reviewedMalachi(ref){
 if(ref.dgtEligible!==true||norm(ref.book)!=='malachi'||ref.chapter!==4||
    !Number.isInteger(ref.verse)||!Object.hasOwn(malachiN628,ref.verse))return null;
 const [top,bottom]=malachiN628[ref.verse];
 return page('n628','https://archive.org/download/codex-alexandrinus/page/n628.jpg',
   4096,6144,[{x:.072,y:top,w:.394,h:bottom-top}],{
    coordinateMethod:'DirectBible visual review · contextual left-column crop',
    coordinateSource:'dgt-gap',approximate:true,unverifiedAssociation:false
   });
}
export function lookup(ref,independentIndex){'''),
    (" if(ref.oldGreek)return result([]);\n const key=norm", " if(ref.oldGreek)return result([]);\n const reviewed=reviewedMalachi(ref);\n if(reviewed)return result([reviewed]);\n const key=norm"),
])
edit('ot/reader.mjs',[
    ("view===\"range\"?rangeTitle:null,document.querySelector(\"#reading-mode\").value]","view===\"range\"?rangeTitle:null,document.querySelector(\"#reading-mode\").value,view===\"range\"?rangeTradition:null]"),
    ("if(saved[3]===\"range\"&&typeof saved[4]===\"string\"){document.querySelector(\"#passage-query\").value=saved[4];openPassage(false);}","if(saved[3]===\"range\"&&typeof saved[4]===\"string\"){const mode=reading.value;if(saved[6]===\"lxx\"||saved[6]===\"mt\")reading.value=saved[6];document.querySelector(\"#passage-query\").value=saved[4];openPassage(false);reading.value=mode;refresh();}"),
    ("let readerData, renderGeneration=0;","// DirectBible: mount existing manuscript viewers beside their native records.\nconst inlineOT=new Map();\nconst manuscriptLayoutOT=document.createElement('select');\nmanuscriptLayoutOT.id='db-ot-manuscript-layout';\nmanuscriptLayoutOT.setAttribute('aria-label','Manuscript layout');\nfor(const [value,label] of [['inline','Inline — each verse'],['combined','Combined — selected passage']])manuscriptLayoutOT.add(new Option(label,value));\nconst manuscriptLayoutOTLabel=document.createElement('label');\nmanuscriptLayoutOTLabel.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:.5rem;margin:.5rem 0';\nmanuscriptLayoutOTLabel.append('Manuscript layout ',manuscriptLayoutOT);\ndocument.querySelector('#show-alexandrinus').closest('label').after(manuscriptLayoutOTLabel);\nlet manuscriptLayoutOTMode='';\nconst manuscriptLayoutOTPrefs={};\nmanuscriptLayoutOT.onchange=()=>{manuscriptLayoutOTPrefs[view]=manuscriptLayoutOT.value;updateControls()};\nfunction chooseManuscriptLayoutOT(){\n const multi=['chapter','range'].includes(view);\n manuscriptLayoutOTLabel.hidden=!multi;\n manuscriptLayoutOTLabel.style.display=multi?'flex':'none';\n if(manuscriptLayoutOTMode!==view){manuscriptLayoutOTMode=view;manuscriptLayoutOT.value=manuscriptLayoutOTPrefs[view]||(view==='range'?'combined':'inline')}\n return multi?manuscriptLayoutOT.value:'none';\n}\nlet inlineOTObserver=null;\nfunction syncInlineOT(groups){\n const wanted=new Map(groups.flatMap(({nodes,enabled,refFor,draw})=>enabled?nodes.map(node=>[node,{refFor,draw}]):[]));\n for(const [node,item] of inlineOT)if(!wanted.has(node)){\n  inlineOTObserver?.unobserve(item.root);\n  if(item.loaded)item.draw(item.root,[],false);\n  item.root.remove();inlineOT.delete(node);\n }\n if(!inlineOTObserver&&typeof IntersectionObserver==='function'){\n  inlineOTObserver=new IntersectionObserver(entries=>{\n   for(const entry of entries)if(entry.isIntersecting){\n    const item=[...inlineOT.values()].find(x=>x.root===entry.target);\n    if(item){inlineOTObserver.unobserve(item.root);item.load()}\n   }\n  },{rootMargin:'300px 0px'});\n }\n for(const [node,{refFor,draw}] of wanted){\n  if(inlineOT.has(node))continue;\n  const ref=refFor(node),root=document.createElement('div');\n  root.className='db-inline-manuscript';root.dataset.nativeId=node.dataset.verseId;\n  root.textContent='Manuscript excerpt · loads when nearby';\n  root.style.cssText='margin:.7rem 0;min-height:2rem;overflow-wrap:anywhere';\n  const item={root,draw,loaded:false,load(){\n   if(item.loaded||inlineOT.get(node)!==item)return;\n   item.loaded=true;\n   if(ref?.oldGreek){root.textContent='Alexandrinus preserves Theodotion Daniel, not this Old Greek text.';return}\n   if(!ref||ref.unsupported){root.textContent='No exact indexed manuscript reference for this native verse.';return}\n   draw(root,[ref],true);\n  }};\n  node.append(root);inlineOT.set(node,item);\n  if(inlineOTObserver)inlineOTObserver.observe(root);else item.load();\n }\n}\n\nlet readerData, renderGeneration=0;"),
    ("const manuscriptMode=view==='study'||view==='range';","const manuscriptMode=['study','chapter','range'].includes(view);"),
    ("    const rangeGreek=view==='range'&&greekEnabled&&greekToggle.checked;\n    const rangeHebrew=view==='range'&&hebrewEnabled&&toggle.checked;","    const layout=chooseManuscriptLayoutOT();\n    const inlineMode=layout==='inline';\n    syncInlineOT([\n      {nodes:greekSections,enabled:inlineMode&&greekEnabled&&greekToggle.checked,refFor:n=>rangeRefs([n],'lxx',greekRef)[0],draw:syncAlexandrinusPassage},\n      {nodes:sections,enabled:inlineMode&&hebrewEnabled&&toggle.checked,refFor:n=>rangeRefs([n],'mt',hebrewRef)[0],draw:syncLeningradPassage}\n    ]);\n    const rangeGreek=layout==='combined'&&greekEnabled&&greekToggle.checked;\n    const rangeHebrew=layout==='combined'&&hebrewEnabled&&toggle.checked;"),
])
edit('nt/reader-lab.html',[
    ("  <div id=\"chapterReading\" class=\"chapter-reading\"></div>","  <label class=\"ms-toggle\"><input id=\"showChapterManuscript\" type=\"checkbox\" autocomplete=\"off\"> Show manuscript <small>· Codex Sinaiticus</small></label>\n  <label class=\"ms-toggle\">Manuscript layout <select id=\"db-nt-chapter-manuscript-layout\" aria-label=\"Manuscript layout\"><option value=\"inline\">Inline — each verse</option><option value=\"combined\">Combined — selected passage</option></select></label>\n  <section id=\"db-nt-chapter-combined\" class=\"ms-panel\" hidden aria-label=\"Codex Sinaiticus combined chapter\"></section>\n  <div id=\"chapterReading\" class=\"chapter-reading\"></div>"),
    ("<section class=\"verse-card ms-range-card\" aria-label=\"Manuscript passage\">","<section class=\"verse-card ms-range-card\" aria-label=\"Manuscript controls\"><label class=\"ms-toggle\">Manuscript layout <select id=\"db-nt-range-manuscript-layout\" aria-label=\"Manuscript layout\"><option value=\"combined\">Combined — selected passage</option><option value=\"inline\">Inline — each verse</option></select></label>"),
])
edit('nt/app.js',[
    ("function clearRangeManuscript(){","// DirectBible: retain the native Sinaiticus viewer and load excerpts near the viewport.\nconst inlineNT=new Map();\nlet inlineNTObserver=null;\nlet combinedChapterViewer=null,combinedChapterTicket=0,combinedChapterKey='';\nconst chapterCombinedRoot=$('db-nt-chapter-combined');\nconst chapterLayout=$('db-nt-chapter-manuscript-layout'),rangeLayout=$('db-nt-range-manuscript-layout');\nfunction clearCombinedChapter(){\n combinedChapterTicket++;combinedChapterKey='';combinedChapterViewer?.clear();\n chapterCombinedRoot.hidden=true;chapterCombinedRoot.replaceChildren();\n}\nasync function showCombinedChapter(){\n const refs=(state.data?.verses||[]).map(v=>({slug:state.slug,chapter:state.chapter,verse:v.v,label:state.book+' '+state.chapter+':'+v.v}));\n const key=JSON.stringify(refs);if(key===combinedChapterKey&&!chapterCombinedRoot.hidden)return;\n clearCombinedChapter();const ticket=combinedChapterTicket;combinedChapterKey=key;chapterCombinedRoot.hidden=false;\n if(refs.length>50){chapterCombinedRoot.textContent='Combined manuscript display supports at most 50 verses. Choose Inline to view the entire chapter.';return}\n chapterCombinedRoot.textContent='Locating passage manuscript regions…';\n try{\n  if(!manuscriptModule)manuscriptModule=import('./manuscript-engine/study.mjs').catch(e=>{manuscriptModule=null;throw e});\n  const mod=await manuscriptModule;if(ticket!==combinedChapterTicket)return;\n  combinedChapterViewer=mod.mountStudyManuscript(chapterCombinedRoot);await combinedChapterViewer.show({refs});\n }catch(e){if(ticket===combinedChapterTicket)chapterCombinedRoot.textContent='Manuscript passage unavailable. Bible text remains available.'}\n}\nchapterLayout.onchange=rangeLayout.onchange=()=>refreshRangeManuscript();\nconst chapterManuscriptToggle=$('showChapterManuscript');\nfunction clearInlineNT(){\n inlineNTObserver?.disconnect();\n for(const item of inlineNT.values()){item.viewer?.clear();item.root.remove()}\n inlineNT.clear();\n}\nfunction renderInlineNT(){\n clearInlineNT();\n if(!['chapter','range'].includes(state.mode)||!rangeManuscriptToggle?.checked)return;\n const rows=state.mode==='range'?rangeRows.map(({ref})=>[document.getElementById('range-'+ref.key),ref]):(state.data?.verses||[]).map(v=>[document.getElementById('v'+v.v),{slug:state.slug,book:state.book,chapter:state.chapter,verse:v.v}]);\n const load=async item=>{\n  if(item.loading||!inlineNT.has(item.root))return;\n  item.loading=true;\n  try{\n   if(!manuscriptModule)manuscriptModule=import('./manuscript-engine/study.mjs').catch(e=>{manuscriptModule=null;throw e});\n   const mod=await manuscriptModule;\n   if(inlineNT.get(item.root)!==item)return;\n   item.viewer=mod.mountStudyManuscript(item.root);\n   await item.viewer.show(item.ref);\n  }catch(e){if(inlineNT.get(item.root)===item)item.root.textContent='Manuscript unavailable. Bible text remains available.'}\n };\n inlineNTObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{\n  for(const entry of entries)if(entry.isIntersecting){inlineNTObserver.unobserve(entry.target);const item=inlineNT.get(entry.target);if(item)void load(item)}\n },{rootMargin:'300px 0px'}):null;\n for(const [article,ref] of rows){\n  if(!article)continue;\n  const root=document.createElement('div');root.className='ms-panel db-inline-manuscript';root.dataset.nativeId=ref.slug+'/'+ref.chapter+'/'+ref.verse;\n  root.style.minHeight='2rem';root.textContent='Codex Sinaiticus · loads when nearby';\n  article.append(root);const item={root,ref};inlineNT.set(root,item);\n  if(inlineNTObserver)inlineNTObserver.observe(root);else void load(item);\n }\n}\nchapterManuscriptToggle?.addEventListener('change',()=>{\n rangeManuscriptToggle.checked=chapterManuscriptToggle.checked;\n rangeManuscriptToggle.dispatchEvent(new Event('change',{bubbles:true}));\n});\n\nfunction clearRangeManuscript(){\n clearInlineNT();clearCombinedChapter();"),
    ("async function refreshRangeManuscript(){","async function refreshLegacyRangeManuscript(){"),
    ("manuscriptToggle?.addEventListener('change',()=>{if(rangeManuscriptToggle)rangeManuscriptToggle.checked=manuscriptToggle.checked;void refreshStudyManuscript()});","function refreshRangeManuscript(){\n if(state.mode==='range'&&rangeManuscriptToggle.checked&&rangeLayout.value==='combined'){\n  clearInlineNT();clearCombinedChapter();void refreshLegacyRangeManuscript();return;\n }\n if(rangeManuscriptPanel){rangeManuscriptTicket++;rangeManuscriptKey='';rangeManuscriptViewer?.clear();rangeManuscriptPanel.hidden=true;rangeManuscriptContent.replaceChildren()}\n if(state.mode==='chapter'&&rangeManuscriptToggle.checked&&chapterLayout.value==='combined'){clearInlineNT();void showCombinedChapter();return}\n clearCombinedChapter();renderInlineNT();\n}\nmanuscriptToggle?.addEventListener('change',()=>{if(rangeManuscriptToggle)rangeManuscriptToggle.checked=manuscriptToggle.checked;if(chapterManuscriptToggle)chapterManuscriptToggle.checked=manuscriptToggle.checked;void refreshStudyManuscript()});"),
    ("rangeManuscriptToggle?.addEventListener('change',()=>{if(manuscriptToggle)manuscriptToggle.checked=rangeManuscriptToggle.checked;void refreshRangeManuscript()});","rangeManuscriptToggle?.addEventListener('change',()=>{if(manuscriptToggle)manuscriptToggle.checked=rangeManuscriptToggle.checked;if(chapterManuscriptToggle)chapterManuscriptToggle.checked=rangeManuscriptToggle.checked;void refreshRangeManuscript()});"),
    ("function renderRange(){","function renderRange(){"),
    ("  article.onmouseleave=()=>article.querySelectorAll('.align-token.active').forEach(x=>x.classList.remove('active'));\n });\n}\n\nfunction renderRange(){","  article.onmouseleave=()=>article.querySelectorAll('.align-token.active').forEach(x=>x.classList.remove('active'));\n });\n if(state.mode==='chapter')refreshRangeManuscript();\n}\n\nfunction renderRange(){"),
])

# DirectBible concordance: accept common transliterations without changing native identity.
edit("ot/reader.mjs",[
    ("const words=s=>norm(s).match","\nconst romanBase=s=>norm(s).replace(/[ʾʿʼ‘’']/gu,'').replace(/ə/g,'e');\nconst romanKey=s=>{const k=romanBase(s);return k==='yahweh'||k==='yehwah'?'yahwah':k==='adonai'?'adonay':k};\nconst greekRomanKey=s=>romanBase(s).replace(/ch/g,'kh');\nconst romanEqual=(a,b,v)=>{const key=tradition(v)==='lxx'?greekRomanKey:romanKey;return Boolean(key(a))&&key(a)===key(b)};\nconst words=s=>norm(s).match"),
    ("parts.every((w,j)=>w===sequence[i+j].word)","parts.every((w,j)=>k==='transliteration'?romanEqual(w,sequence[i+j].word,v):w===sequence[i+j].word)"),
    ("w.kind!=='punctuation'&&norm(w.surface)===q","w.kind!=='punctuation'&&(k==='transliteration'?romanEqual(w.surface,q,v):norm(w.surface)===q)"),
    ("(phrase?'Exact phrase · ':'')+hits.length","(phrase?(mode==='transliteration'?'Transliteration phrase · ':'Phrase · '):'')+hits.length"),
])
edit("nt/concordance.js",[
    (" async function search(){"," function romanAlternatives(d,key){\n  if(Object.hasOwn(d.indexes.roman,key))return [];\n  const simplify=s=>norm(s).replace(/ch/g,'kh');\n  return Object.keys(d.indexes.roman).filter(k=>simplify(k)===simplify(key));\n }\n function offerRomanAlternatives(d,key,raw){\n  const candidates=romanAlternatives(d,key);\n  for(const k of candidates){\n   const button=document.createElement('button');button.type='button';\n   button.textContent='Transliteration: '+k+' ('+d.indexes.roman[k].length+' verses)';\n   button.onclick=()=>showRows(d.indexes.roman[k],raw+' · '+k,'roman',k);choices.append(button);\n  }\n  return candidates;\n }\n async function search(){"),
    ("     if(options.length){const [k,label]=options[0];showRows(d.indexes[k][parts[0]],raw+\" · \"+label,k,parts[0]);return}","     const alternatives=offerRomanAlternatives(d,parts[0],raw);\n     if(options.length){const [k,label]=options[0];showRows(d.indexes[k][parts[0]],raw+\" · \"+label,k,parts[0]);return}\n     if(alternatives.length===1){const k=alternatives[0];showRows(d.indexes.roman[k],raw+\" · \"+k,\"roman\",k);return}\n     if(alternatives.length>1){status.textContent=\"Choose a matching transliteration spelling.\";return}"),
    ("    const found=Object.hasOwn(d.indexes[mode],parts[0])?d.indexes[mode][parts[0]]:[];showRows(found,raw,mode,parts[0]);","    const found=Object.hasOwn(d.indexes[mode],parts[0])?d.indexes[mode][parts[0]]:[];\n    if(mode==='roman'&&!found.length){\n     const alternatives=offerRomanAlternatives(d,parts[0],raw);\n     if(alternatives.length===1){const k=alternatives[0];showRows(d.indexes.roman[k],raw+' · '+k,'roman',k);return}\n     if(alternatives.length>1){status.textContent='Choose a matching transliteration spelling.';return}\n    }\n    showRows(found,raw,mode,parts[0]);"),
])

from masoretica_fallback import exclude_masoretica
exclude_masoretica(root)
from stage_public_rights_fallback import stage as stage_public_rights
stage_public_rights(root)

# Refresh cached OT reader code when a staged reader adapter changes. Activate
# only after the new complete core cache has installed successfully.
from hashlib import sha256
reader_digest=sha256((root/'ot/reader.mjs').read_bytes())
reader_digest.update(sha256((root/'ot/manuscript-engine/alexandrinus.mjs').read_bytes()).digest())
reader_digest.update(sha256((root/'ot/manuscript-engine/leningrad.mjs').read_bytes()).digest())
reader_revision=reader_digest.hexdigest()[:16]
edit('ot/sw.js',[
    ("const CACHE=PREFIX+VERSION+'-aidbt-","const CACHE=PREFIX+VERSION+'-reader-"+reader_revision+"-aidbt-"),
    ("await cache.addAll(CORE.map(url=>new Request(url,{cache:'reload'})))","await cache.addAll(CORE.map(url=>new Request(url,{cache:'reload'})));await self.skipWaiting()"),
])

# Stage the OT startup changes only after all native presentation anchors.
# runpy keeps this usable by the existing staging entry point (no CI change).
import runpy
runpy.run_path(str(Path(__file__).with_name('stage-ot-startup.py')),run_name='__main__')

# Stage the optional unified-shell companion, without modifying any native path.
from importlib.util import spec_from_file_location, module_from_spec
spec=spec_from_file_location('stage_isaiah_scroll',Path(__file__).with_name('stage-isaiah-scroll.py'))
isaiah=module_from_spec(spec)
spec.loader.exec_module(isaiah)
isaiah.stage(root,Path(__file__).resolve().parent)

# Stage the separately approved shell-only prerecorded MT companion.
from stage_recorded_mt_pilot import stage as stage_recorded_mt_pilot
stage_recorded_mt_pilot(root,Path(__file__).resolve().parent)
