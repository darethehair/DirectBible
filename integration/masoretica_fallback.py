"""Remove only the approved-to-exclude Masoretica payload from public staging.

Preserved inputs keep their original exact bytes. Hash the resulting staged
reader and worker after this step; do not use old editorial proof.
"""
from pathlib import Path

REMOVED = (
    "alexandrinus-index.mjs",
    "alexandrinus-pages.mjs",
    "alexandrinus-coverage.json",
)

def exclude_masoretica(root):
    engine = root / "ot/manuscript-engine"
    module = engine / "alexandrinus.mjs"
    a = module.read_text(encoding="utf-8")
    for line in ("import bundledIndex from './alexandrinus-index.mjs';\n",
                 "import {pageLookup,fullPage} from './alexandrinus-pages.mjs';\n"):
        if a.count(line) != 1:
            raise ValueError("Unexpected Alexandrinus input: " + line)
        a = a.replace(line, "")
    first = a.index("const bundled=loadBundledIndex(bundledIndex);")
    lookup = a.index("export function lookup(", first)
    n628 = a[a.index("// n628 left column", first):lookup]
    last = a.index("async function draw(state)", lookup)
    link=next(l for l in a[first:lookup].splitlines() if l.startswith('function makeLink('))
    a=a[:first]+link+'\n'+n628+'\n'+'''export const bundledCoverage={pages:0,verses:0};
    export function lookup(ref,independentIndex){
     if(ref.oldGreek)return result([]);
     const reviewed=reviewedMalachi(ref);
     if(reviewed)return result([reviewed]);
     const independent=independentLookup(ref,independentIndex);
     const selected=independent.length?independent:gapLookup(ref);
     const unique=[...new Map(selected.map(p=>[p.id,p])).values()];
     return result(unique.sort((a,b)=>Number(a.id.slice(1))-Number(b.id.slice(1))));
    }
    '''+a[last:]
    a=a.replace('Independent DGTBible coordinates could not be loaded; existing Masoretica results retained.','Independent DGTBible coordinates could not be loaded. Use the external source lookup below.').replace('No indexed verse coordinates or candidate manuscript page available for this passage. ','No independently indexed crop is available here. The external source lookup is still available. ')
    end="  return collectPassage(rs,ref=>lookup(ref,index));\n });\n}"
    assert a.count(end)==1
    a=a.replace(end,end[:-1]+'''
     if(enabled&&refs.length&&!root.querySelector('.ms-external-source')){
      const r=refs.find(ref=>!ref.oldGreek);
      const p=document.createElement('p');p.className='ms-note ms-external-source';
      const q=r?new URLSearchParams({book:r.book,chapter:String(r.chapter),verse:String(r.verse),manuscript:'alexandrinus'}):null;
      p.append(makeLink(r?'Look up the first eligible passage reference at Masoretica':'Browse Codex Alexandrinus at Masoretica',q?'https://www.masoretica.org/?'+q:'https://www.masoretica.org/?manuscript=alexandrinus'),' (external reference numbering may differ).');
      root.append(p);
     }
    }''')

    if any(name in a for name in REMOVED):
        raise ValueError("Excluded data still referenced in Alexandrinus viewer")
    worker = root / "ot/sw.js"
    sw = worker.read_text(encoding="utf-8")
    for name in REMOVED:
        anchor = ",'manuscript-engine/" + name + "'"
        count = sw.count(anchor)
        if count not in (0, 1) or (name != "alexandrinus-coverage.json" and count != 1):
            raise ValueError("Unexpected service worker dependency: " + name)
        sw = sw.replace(anchor, "")
        if name in sw:
            raise ValueError("Excluded data still cached: " + name)
        (engine / name).unlink()
    for path, text in ((module, a), (worker, sw)):
        temp = path.with_suffix(path.suffix + ".fallback.tmp")
        temp.write_text(text, encoding="utf-8")
        temp.replace(path)
