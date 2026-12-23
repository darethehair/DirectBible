"""Keep only the approved compact Masoretica index; remove other public-staging payloads.

Preserved inputs keep their original exact bytes. Hash the resulting staged
reader and worker after this step; do not use old editorial proof.
"""
from hashlib import sha256
from pathlib import Path

REMOVED = (
    "alexandrinus-pages.mjs",
    "alexandrinus-coverage.json",
)

def exclude_masoretica(root):
    engine = root / "ot/manuscript-engine"
    compact = engine / "alexandrinus-index.mjs"
    expected = "314ea142010afdf937402f4a57c8d3c241b795b31bd4bf3785a2977c8b0af8bf"
    if sha256(compact.read_bytes()).hexdigest() != expected:
        raise ValueError("Alexandrinus compact index differs from the authorized DGTBible index")
    module = engine / "alexandrinus.mjs"
    a = module.read_text(encoding="utf-8")
    for line in ("import {pageLookup,fullPage} from './alexandrinus-pages.mjs';\n",):
        if a.count(line) != 1:
            raise ValueError("Unexpected Alexandrinus input: " + line)
        a = a.replace(line, "")
    first = a.index("const bundled=loadBundledIndex(bundledIndex);")
    lookup = a.index("export function lookup(", first)
    n628 = a[a.index("// n628 left column", first):lookup]
    last = a.index("async function draw(state)", lookup)
    link=next(l for l in a[first:lookup].splitlines() if l.startswith('function makeLink('))
    retained=a[first:a.index("function makeLink(",first)]
    a=a[:first]+retained+link+'\n'+n628+'\n'+'''export function lookup(ref,independentIndex,{compact=true}={}){
     if(ref.oldGreek)return result([]);
     const reviewed=reviewedMalachi(ref);
     if(reviewed)return result([reviewed]);
     const key=norm(ref.book)+'|'+ref.chapter+'|'+ref.verse;
     // Export lookups retain the independent-only policy. Compact permissions are reader-only.
     const indexed=compact?[...bundled.values()].filter(p=>p.id!=='n152').map(p=>p.entries.get(key)).filter(Boolean):[];
     const independent=independentLookup(ref,independentIndex);
     const selected=indexed.length?indexed.map(p=>{
      if(!independent.length)return p;
      const same=independent.some(q=>q.id===p.id),overlap=independent.some(q=>overlaps(p,q));
      return {...p,metadata:{...p.metadata,coordinateMethod:p.metadata.coordinateMethod+
       (overlap?' · DGTBible candidate overlaps':same?' · DGTBible region differs':' · DGTBible page differs'),
       comparison:overlap?'overlap':same?'disjoint':'different-page'}};
     }):independent.length?independent:gapLookup(ref);
     const unique=[...new Map(selected.map(p=>[p.id,p])).values()];
     return result(unique.sort((a,b)=>Number(a.id.slice(1))-Number(b.id.slice(1))));
    }
    '''+a[last:]
    a=a.replace('Independent DGTBible coordinates could not be loaded; existing Masoretica results retained.','Independent DGTBible coordinates could not be loaded. Use the external source lookup below.').replace('No indexed verse coordinates or candidate manuscript page available for this passage. ','No indexed crop is available here. The external source lookup is still available. ')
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
