"""Read-only MorphGNT evidence for unresolved NT lexical occurrences.
MorphGNT SBLGNT v6.12, James Tauber et al., CC BY-SA 3.0 morphology.
No Strong IDs are inferred; no protected files are written.
"""
import json
import importlib.util
from collections import defaultdict, Counter
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("concordance", ROOT/"scripts/build-concordance.py")
c = importlib.util.module_from_spec(spec)
spec.loader.exec_module(c)
source = Path(sys.argv[1])
revision = subprocess.check_output(["git","-C",str(source),"rev-parse","HEAD"],text=True).strip()
books = c.read(ROOT/"data/books.json")["books"]
files = sorted(source.glob("*-morphgnt.txt"))
assert len(files) == len(books) == 27
verses = defaultdict(list)
for book, path in zip(books,files):
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        ref,pos,parse,text,word,norm,lemma = line.split()
        assert int(ref[:2]) == int(path.name[:2])-60
        verses[(book["slug"],int(ref[2:4]),int(ref[4:6]))].append((word,pos,parse,lemma))
audit = c.read(ROOT/"lexical-coverage-audit.json")
rows = []
counts = Counter()
for gap in audit["gaps"]:
    slug, ref = gap["ref"].split()
    ch,v = map(int,ref.split(":"))
    src = verses.get((slug,ch,v),[])
    a = [c.form(x) for x in gap["greek"]]
    b = [c.form(x[0]) for x in src]
    pairs = dict(c.forced_matches(a,b))
    for i,word,*_ in gap["missing"]:
        j = pairs.get(i)
        evidence = src[j] if j is not None else None
        status = "exact-verse" if evidence and a == b else "partial-candidate" if evidence else "unresolved"
        counts[status] += 1
        rows.append({"ref":gap["ref"],"position":i,"word":word,"status":status,"evidence":evidence,"sourcePosition":j})
print("INDEPENDENT EVIDENCE",dict(counts))
(ROOT/"lexical-independent-evidence.json").write_text(json.dumps({"source":"MorphGNT SBLGNT v6.12","revision":revision,"license":"CC BY-SA 3.0 (morphology)","counts":dict(counts),"rows":rows},ensure_ascii=False,indent=2),encoding="utf-8")

# Crosswalk from independently parsed occurrences with existing verified IDs.
# Require exact full verse agreement and exact lemma, POS and parse, plus
# exact surface form. Report conflicts instead of choosing the majority.
from functools import lru_cache
@lru_cache(maxsize=2)
def chapter_verses(slug,ch):
    return {int(v['v']):v for v in c.read(ROOT/'data'/slug/f'{ch:02}.json')['verses']}

index = c.build(apply_recovery=False)
support = defaultdict(lambda: defaultdict(list))
for ri,(slug,ch,v,_) in enumerate(index["refs"]):
    src = verses.get((slug,ch,v),[])
    if not src:
        continue
    verse = chapter_verses(slug,ch)[v]
    greek = verse["alignment"]["greek"]
    if [c.form(t["text"]) for t in greek] != [c.form(t[0]) for t in src]:
        continue
    for i,meta in index["morphology"].get(ri,{}).items():
        word,pos,parse,lemma = src[i]
        key = (c.form(word),lemma,pos,parse)
        if meta[1]:
            support[key][(meta[0],meta[1])].append(f"{slug} {ch}:{v}:{i}")
totals = Counter()
for row in rows:
    if row["status"] != "exact-verse":
        totals["unresolved"] += 1
        continue
    word,pos,parse,lemma = row["evidence"]
    options = support.get((c.form(word),lemma,pos,parse),{})
    row["mappingCandidates"] = [{"id":k[0],"morph":k[1],"supportCount":len(refs),"examples":refs[:5]} for k,refs in sorted(options.items())]
    status = "unique" if len(options)==1 else "conflict" if options else "no-support"
    row["mappingStatus"] = status
    totals[status] += 1
    print("MAPPING",row["ref"],row["position"],word,lemma,status,[(k,len(v)) for k,v in options.items()])
print("MAPPING TOTALS",dict(totals))
(ROOT/"lexical-independent-evidence.json").write_text(json.dumps({"source":"MorphGNT SBLGNT v6.12","revision":revision,"license":"CC BY-SA 3.0 (morphology)","counts":dict(counts),"mappingCounts":dict(totals),"rows":rows},ensure_ascii=False,indent=2),encoding="utf-8")
