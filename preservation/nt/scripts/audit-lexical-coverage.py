"""Read-only inventory of every missing occurrence and dictionary ID."""
import importlib.util
import json
from collections import Counter
from pathlib import Path
from difflib import SequenceMatcher
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("concordance",ROOT/"scripts/build-concordance.py")
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
index=module.build()
counts=Counter()
gaps=[]
for ri,(slug,ch,vn,_) in enumerate(index["refs"]):
    verse=next(v for v in module.read(ROOT/"data"/slug/f"{ch:02}.json")["verses"] if v["v"]==vn)
    greek=verse["alignment"]["greek"]
    metadata=index["morphology"].get(ri,{})
    if len(metadata)==len(greek) and all(x[1] for x in metadata.values()):
        continue
    source=next((v["words"] for p in sorted((ROOT/"data/sources").glob(f"step-{slug}-{ch:02}*.json")) for v in module.read(p)["verses"] if int(v["verse"])==vn),[])
    a=[module.form(t["text"]) for t in greek]
    b=[module.form(t["original"]) for t in source]
    edits=[(op,i,j,k,l) for op,i,j,k,l in SequenceMatcher(None,a,b,autojunk=False).get_opcodes() if op!="equal"]
    missing=[(i,t["text"],t.get("strongs",""),t.get("morph","")) for i,t in enumerate(greek) if i not in metadata or not metadata[i][1]]
    reason="missing-source" if not source else "verse-mismatch" if edits else "missing-id-or-morphology"
    counts[reason]+=len(missing)
    gaps.append({"ref":f"{slug} {ch}:{vn}","reason":reason,"missing":missing,"greek":[t["text"] for t in greek],"source":[[t["original"],t.get("strongs",""),t.get("morph",""),bool(t.get("synthetic"))] for t in source],"edits":edits})
    print(f"GAP {slug} {ch}:{vn} {reason} missing={len(missing)} edits={[(op,a[i:j],b[k:l]) for op,i,j,k,l in edits]} absent={[(i,t) for i,t,*_ in missing] if not edits else ''}")
print("AUDIT TOTALS",dict(counts),"verses",len(gaps))
lexicon=module.read(ROOT/"nt-lexicon.json")
missing_ids=sorted(set(index["lexical"])-set(lexicon["entries"]))
print("DICTIONARY GAPS",missing_ids)
(ROOT/"lexical-coverage-audit.json").write_text(json.dumps({"counts":dict(counts),"dictionaryMissing":missing_ids,"gaps":gaps},ensure_ascii=False,indent=2))

# Prevent regression without blocking future improvements.
baseline=module.read(ROOT/"scripts/lexical-coverage-baseline.json")
assert len(index["refs"])==baseline["verses"], "NT verse count changed"
assert index["coverage"]["greek_tokens"]==baseline["greekTokens"], "Greek token count changed"
assert index["coverage"]["lexical_tokens"]>=baseline["minimumLexicalTokens"], "Lexical coverage regression"
assert sum(counts.values())<=baseline["maximumMissingMorphologyOccurrences"], "Morphology coverage regression"
assert set(missing_ids)<=set(baseline["maximumDictionaryMissing"]), "New dictionary gap"
print("LEXICAL COVERAGE BASELINE PASSED")
