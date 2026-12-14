"""Build a derived, read-only NT concordance from protected chapter files.

Exact surface indexes do not depend on lexical metadata. Strong's identifiers
are admitted for exact verse matches or uniquely forced matches in every
optimal monotone alignment; synthetic tokens and missing IDs are excluded.
"""
import json
import re
import unicodedata
from collections import defaultdict, Counter
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
def read(path):
    return json.loads(path.read_text(encoding="utf-8"))
def normalize(s):
    return "".join(c for c in unicodedata.normalize("NFD", s.casefold())
                   if not unicodedata.category(c).startswith("M"))
def words(s):
    return re.findall(r"[^\W\d_]+(?:[’'][^\W\d_]+)*", normalize(s), re.UNICODE)
def form(s):
    # Greek elision marks are typographic variants, not lexical letters.
    # U+02BC is classified as a letter; U+1FBD is not.
    return "".join(words(s.translate(str.maketrans("", "", "\u02bc\u1fbd\u2019\u0027\u1fbf"))))

assert form("διʼ") == form("δι᾽") == form("δι’") == form("δι")
assert form("χωρὶς") == form("χωρίς")
assert form("δι") != form("δια")
def forced_matches(authored, source):
    """Only pairs present in every maximum-length common subsequence.

    A pair is eligible at a particular LCS rank if an optimal alignment can
    pass through it. If exactly one pair is eligible at that rank, every
    optimal alignment must contain it. Repeated/ambiguous occurrences are
    therefore never assigned by an arbitrary tie break.
    """
    n,m=len(authored),len(source)
    pre=[[0]*(m+1) for _ in range(n+1)]
    suf=[[0]*(m+1) for _ in range(n+1)]
    for i in range(n):
        for j in range(m):
            pre[i+1][j+1]=max(pre[i][j+1],pre[i+1][j],pre[i][j]+int(bool(authored[i]) and authored[i]==source[j]))
    for i in range(n-1,-1,-1):
        for j in range(m-1,-1,-1):
            suf[i][j]=max(suf[i+1][j],suf[i][j+1],suf[i+1][j+1]+int(bool(authored[i]) and authored[i]==source[j]))
    ranks=defaultdict(list)
    for i in range(n):
        for j in range(m):
            if authored[i] and authored[i]==source[j] and pre[i][j]+1+suf[i+1][j+1]==pre[n][m]:
                ranks[pre[i][j]].append((i,j))
    return [pairs[0] for _,pairs in sorted(ranks.items()) if len(pairs)==1]

assert forced_matches(["a","b"],["a","x","b"])==[(0,0),(1,2)]
assert forced_matches(["a","b"],["a","a","b"])==[(1,2)]
assert forced_matches(["a","b"],["b","a"])==[]
assert forced_matches(["a","x","b"],["a","y","b"])==[(0,0),(2,2)]
assert forced_matches(["a","a"],["a","a"])==[(0,0),(1,1)]

def build(apply_recovery=True):
    recovery_path = ROOT / 'scripts/lexical-recovery-candidates.json'
    recovery = {}
    if apply_recovery and recovery_path.exists():
        for row in read(recovery_path)['rows']:
            key = (row['ref'], row['position'])
            assert key not in recovery
            recovery[key] = row
    used = set()
    books = read(ROOT / "data/books.json")["books"]
    refs, indexes = [], {k: defaultdict(dict) for k in ("english","greek","roman","lexical")}
    lexical_names = defaultdict(Counter)
    lexical_glosses = defaultdict(Counter)
    coverage = Counter()
    lexical_positions = {}
    morphology = {}
    sequences = []
    morph_counts = Counter()
    forms_to_ids = defaultdict(set)
    roman_to_ids = defaultdict(set)
    def add(kind, key, ref, spelling):
        if key:
            bucket = indexes[kind][key]
            bucket.setdefault(ref, []).append(spelling)
    for book in books:
        slug = book["slug"]
        directory = ROOT / "data" / slug
        for chapter in read(directory / "manifest.json")["chapters"]:
            ch = int(chapter["chapter"])
            fn = chapter.get("file", f"{ch:02}.json")
            sources = {}
            for p in sorted((ROOT / "data/sources").glob(f"step-{slug}-{ch:02}*.json")):
                for v in read(p)["verses"]:
                    vn = int(v["verse"])
                    if vn in sources:
                        raise ValueError(f"Duplicate source verse {slug} {ch}:{vn}")
                    sources[vn] = v["words"]
            for v in read(directory / fn)["verses"]:
                vn = int(v["v"])
                ri = len(refs)
                refs.append([slug, ch, vn, v["dgt"]])
                for w in words(v["dgt"]):
                    add("english", w, ri, w)
                greek = v.get("alignment", {}).get("greek", [])
                roman = v.get("alignment", {}).get("translit", [])
                for w in words(v["greek"]):
                    add("greek", w, ri, w)
                sequences.append([words(v["greek"]), [w for item in roman for w in words(item["text"])]])
                for item in roman:
                    for w in words(item["text"]):
                        add("roman", w, ri, w)
                source = sources.get(vn, [])
                coverage["greek_tokens"] += len(greek)
                authored_forms=[form(t["text"]) for t in greek]
                source_forms=[form(t["original"]) for t in source]
                full=bool(source and greek and all(authored_forms) and authored_forms==source_forms)
                if full:
                    coverage["matched_verses"] += 1
                    pairs=list(enumerate(range(len(greek))))
                else:
                    coverage["unmatched_verses"] += 1
                    pairs=forced_matches(authored_forms,source_forms)
                # Recover only explicitly reviewed missing occurrences; never overwrite existing metadata.
                existing = set()
                for pos, source_pos in pairs:
                    a,b=source[source_pos],greek[pos]
                    # Partial matches additionally preserve any existing authored
                    # ID/morphology agreement. A conflicting tag needs review.
                    if not full and ((b.get("strongs") and b["strongs"]!=a.get("strongs")) or
                                     (b.get("morph") and b["morph"]!=a.get("morph"))):
                        coverage["partial_conflicts"] += 1
                        continue
                    code = a.get("strongs", "")
                    if a.get("synthetic") or not isinstance(code, str) or not re.fullmatch(r"G\d{4,5}[A-Za-z]?", code):
                        continue
                    existing.add(pos)
                    coverage["lexical_tokens"] += 1
                    if not full: coverage["partial_recovered_tokens"] += 1
                    lexical_positions.setdefault(ri, {}).setdefault(code, []).append(pos)
                    morph = a.get("morph", "")
                    morphology.setdefault(ri, {})[pos] = [code, morph, a.get("gloss", "")]
                    if morph:
                        morph_counts[morph] += 1
                    add("lexical", code, ri, b["text"])
                    lexical_names[code][b["text"]] += 1
                    if a.get("gloss"):
                        lexical_glosses[code][a["gloss"]] += 1
                    forms_to_ids[form(b["text"])].add(code)
                    for token in words(a.get("translit", "")):
                        roman_to_ids[token].add(code)
                for pos,b in enumerate(greek):
                    key = (f"{slug} {ch}:{vn}",pos)
                    row = recovery.get(key)
                    if row is None:
                        continue
                    assert pos not in existing and form(b["text"]) == form(row["word"]), key
                    code,morph = row["id"],row["morph"]
                    assert re.fullmatch(r"G\d{4,5}",code) and morph and (row["support"] >= 2 or (row["support"] >= 1 and row.get("dictionaryConfirmed") is True)), key
                    used.add(key)
                    if ((b.get("strongs") and b["strongs"] != code) or
                        (b.get("morph") and b["morph"] != morph)):
                        print("RECOVERY DEFERRED", key, "authored metadata conflict", b.get("strongs"), b.get("morph"), code, morph)
                        coverage["crosswalk_deferred_conflicts"] += 1
                        continue
                    coverage["lexical_tokens"] += 1
                    coverage["crosswalk_recovered_tokens"] += 1
                    lexical_positions.setdefault(ri,{}).setdefault(code,[]).append(pos)
                    morphology.setdefault(ri,{})[pos] = [code,morph,""]
                    morph_counts[morph] += 1
                    add("lexical",code,ri,b["text"])
                    lexical_names[code][b["text"]] += 1
                    forms_to_ids[form(b["text"])].add(code)
                    if pos < len(roman) and len(roman)==len(greek):
                        for token in words(roman[pos]["text"]):
                            roman_to_ids[token].add(code)
    assert used == set(recovery), "Unused lexical recovery records"
    if len(refs) < 7900:
        raise ValueError(f"Incomplete NT corpus: {len(refs)} verses")
    output = {
        "schema":4, "sequences":sequences, "morphology":morphology, "lexicalPositions":lexical_positions, "refs":refs, "coverage":dict(coverage),
        "indexes": {k:{w:[[i,len(xs)] for i,xs in rows.items()] for w,rows in idx.items()} for k,idx in indexes.items()},
        "lexical": {code:{"forms":[w for w,n in counts.most_common(8)],
                          "glosses":[w for w,n in lexical_glosses[code].most_common(4)]}
                    for code,counts in lexical_names.items()},
        "greekIds":{k:sorted(v) for k,v in forms_to_ids.items()},
        "romanIds":{k:sorted(v) for k,v in roman_to_ids.items()}
    }
    assert "love" in output["indexes"]["english"]
    assert "αγαπη" in output["indexes"]["greek"]
    assert "G0026" in output["indexes"]["lexical"]
    print(f"Morphology: {sum(morph_counts.values())} tagged tokens; {len(morph_counts)} distinct codes")
    print(f"Concordance: {len(refs)} verses; {dict(coverage)}")
    return output

if __name__ == "__main__":
    path = Path(sys.argv[1]) if len(sys.argv)>1 else ROOT / "concordance-index.json"
    path.write_text(json.dumps(build(), ensure_ascii=False, separators=(",",":"),sort_keys=True)+"\n",encoding="utf-8")
