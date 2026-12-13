import json,re,gzip,collections,unicodedata,hashlib
from pathlib import Path
from difflib import SequenceMatcher

root=Path("integrated")
html=(root/"index.html").read_text()
rows=json.loads(re.search(r"const scriptureConnections=(\[[^\n]+\]);",html)[1])
books=json.loads((root/"nt/data/books.json").read_text())["books"]
nt={b["name"]:b["slug"] for b in books}
codes={b["name"]:b["code"] for b in json.loads(re.search(r"const otCatalog=(\[[^\n]+\]);",html)[1])}
idx=json.loads((root/"ot/corpus/index.json").read_text())
nav=collections.defaultdict(list)
for v in idx["navigation"]:
    tr,edition,code,*_=v["id"].split("/")
    suffix=v["native_reference"].split(" ")[-1]
    nav[tr,code,suffix].append(v["id"])
mapping=collections.defaultdict(set)
for part in idx["parts"]["correspondence"]:
    with gzip.open(root/"ot/corpus"/part["file"],"rt") as f:
        for entry in json.load(f):
            for mid in entry["mt"]: mapping[mid].update(entry["lxx"])
def parse(ref):
    m=re.fullmatch(r"(.+) (\d+):(\d+)",ref)
    if not m: raise ValueError(ref)
    return m[1],int(m[2]),int(m[3])
def native(ref,tr):
    if "," in ref: return [i for part in ref.split(",") for i in native(part.strip(),tr)]
    b,c,v=parse(ref)
    exact=nav[tr,codes[b],f"{c}:{v}"]
    return exact or [x["id"] for x in idx["navigation"] if x["id"].split("/")[0]==tr and x["id"].split("/")[2:5]==[codes[b],str(c),str(v)]]
def normalize(s):
    return re.findall(r"[α-ω]+", "".join(c for c in unicodedata.normalize("NFD",s.lower().replace("ς","σ")) if not unicodedata.combining(c)))
def common(a,b):
    # Longest contiguous normalized token run; evidence, not certification.
    best=0
    prev=[0]*(len(b)+1)
    for x in a:
        curr=[0]+[prev[j]+1 if x==y else 0 for j,y in enumerate(b)]
        best=max(best,max(curr))
        prev=curr
    return best
def evidence(a,b):
    # Exact normalized forms only; inflection, paraphrase and translation are not resolved.
    blocks=SequenceMatcher(None,a,b,autojunk=False).get_matching_blocks()
    aligned=sum(x.size for x in blocks)
    run=max((x.size for x in blocks),default=0)
    shorter=min(len(a),len(b))
    coverage=aligned/shorter if shorter else 0
    if run>=5: tier="extended-exact-sequence"
    elif run>=3 and coverage>=0.5: tier="substantial-exact-overlap"
    elif run>=3: tier="partial-exact-sequence"
    else: tier="manual-review-needed"
    return {"tier":tier,"nt_tokens":len(a),"lxx_tokens":len(b),
            "ordered_exact_tokens":aligned,"shorter_verse_coverage":round(coverage,3),
            "longest_contiguous_run":run,
            "exact_sequences":[{"nt_offset":x.a,"lxx_offset":x.b,"tokens":a[x.a:x.a+x.size]} for x in blocks if x.size>=2]}
assert evidence(["α","β","γ","δ","ε"],["ζ","α","β","γ","δ","ε"])["tier"]=="extended-exact-sequence"
assert evidence(["α","β"],["γ","δ"])["tier"]=="manual-review-needed"
chapters={}
parts_by_book=collections.defaultdict(list)
for p in idx["parts"]["verses"]: parts_by_book[p["book"]].append(p)
# Load each needed OT book once; retain only verse text, not alignment graphs.
texts={}
needed={codes[parse(ref)[0]] for row in rows for value in row[1:3] for ref in value.split(", ")}
for code in needed:
    for p in parts_by_book[code]:
        with gzip.open(root/"ot/corpus"/p["file"],"rt") as f:
            for verse in json.load(f): texts[verse["id"]]=verse["source_text"]
result=[]
seen=set()
for row in rows:
    n,m,g,note=row[:4]
    key=tuple(row[:3])
    if key in seen: raise ValueError("duplicate "+str(key))
    seen.add(key)
    b,c,v=parse(n)
    path=root/"nt/data"/nt[b]/f"{c:02}.json"
    if path not in chapters: chapters[path]={str(x["v"]):x for x in json.loads(path.read_text())["verses"]}
    verse=chapters[path].get(str(v))
    mt=native(m,"mt"); lxx=native(g,"lxx")
    if not verse: status="missing-nt"
    elif not mt or not lxx:
        status="ot-not-in-snapshot" if any(not parts_by_book[codes[parse(ref)[0]]] for value in (m,g) for ref in value.split(", ")) else "native-reference-missing"
    elif not set(lxx).issubset({i for mid in mt for i in mapping[mid]}): status="correspondence-review"
    else: status="references-and-project-mapping-match"
    expected=sorted({i for mid in mt for i in mapping[mid]})
    item={"nt":n,"mt":m,"lxx":g,"editorial_summary":note,"editorial_category":row[4] if len(row)>4 else None,"status":status,"mt_ids":mt,"lxx_ids":lxx,"mapped_lxx_ids":expected}
    if mt and all(i in texts for i in mt): item["mt_original"]=" ".join(texts[i] for i in mt)
    if verse and lxx and all(i in texts for i in lxx):
        greek=" ".join(texts[i] for i in lxx)
        a=normalize(verse["greek"]); b=normalize(greek)
        item.update(nt_greek=verse["greek"],lxx_greek=greek,longest_exact_token_run=common(a,b),wording_evidence=evidence(a,b))
    result.append(item)
counts=collections.Counter(x["status"] for x in result)
wording_counts=collections.Counter(x.get("wording_evidence",{}).get("tier","text-unavailable") for x in result)
report={"scope":"Pinned snapshot reference, correspondence and exact Greek token evidence; no quotation certification or MT/LXX preference inference","wording_counts":dict(wording_counts),"inventory_sha256":hashlib.sha256(json.dumps(rows,ensure_ascii=False,separators=(",",":")).encode()).hexdigest(),"counts":dict(counts),"records":result}
Path("connection-audit.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
print(json.dumps({"total":len(result),"counts":dict(counts),"wording_counts":dict(wording_counts)},indent=2))
for x in result:
    if x["status"] not in ("references-and-project-mapping-match","ot-not-in-snapshot"): print(x["nt"],x["mt"],x["lxx"],x["status"],x["mapped_lxx_ids"])
for x in result:
    if x.get("wording_evidence",{}).get("tier")=="manual-review-needed":
        print("WORDING REVIEW",x["nt"],x["lxx"],x["nt_greek"],"||",x["lxx_greek"])
if counts["missing-nt"]: raise SystemExit("Invalid NT references")
