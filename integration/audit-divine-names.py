"""Read-only divine-name audit of staged native MT and LXX corpus."""
import collections, gzip, json, re, unicodedata
from pathlib import Path
root=Path("integrated/ot/corpus")
idx=json.loads((root/"index.json").read_text())
def normalize(s):
    return "".join(c for c in unicodedata.normalize("NFD",s) if not unicodedata.combining(c))
def hebrew_count(s):
    # Include attached conjunctions/prepositions; exclude longer personal names.
    return sum(bool(re.fullmatch(r"[וכלמשבה]*יהוה",w)) for w in re.findall(r"[א-ת]+",normalize(s)))
def english_count(s):
    return len(re.findall(r"\b(?:Yahweh|YHWH)\b",s,re.I))
def layer(v,k):
    return v.get("layers",{}).get(k,{}).get("text","")
assert hebrew_count("וַיהוָה לַיהוָה יְהוָה־אֱלֹהִים יְהוֹיָקִים")==3
assert english_count("Yahweh, YHWH, LORD")==2
counts=collections.Counter()
by_book=collections.defaultdict(collections.Counter)
issues=[]
seen=set()
for p in idx["parts"]["verses"]:
    with gzip.open(root/p["file"],"rt") as f:
        for v in json.load(f):
            ident=v["id"]
            if ident in seen: raise ValueError("Duplicate verse "+ident)
            seen.add(ident)
            tr,edition,book,*_=ident.split("/")
            original=v["source_text"]
            literal,direct=layer(v,"literal"),layer(v,"direct")
            if tr=="mt":
                expected=hebrew_count(original)
                l,d=english_count(literal),english_count(direct)
                stats={"mt_verses":1,"yhwh_source_occurrences":expected,"literal_name_occurrences":l,"direct_name_occurrences":d}
                for k,n in stats.items(): counts[k]+=n;by_book[book][k]+=n
                if expected!=l or expected!=d:
                    counts["mt_count_mismatch_verses"]+=1
                    by_book[book]["mt_count_mismatch_verses"]+=1
                    issues.append({"id":ident,"reason":"MT divine-name count mismatch","expected":expected,"literal_count":l,"direct_count":d,"original":original,"literal":literal,"direct":direct})
            elif tr=="lxx":
                counts["lxx_verses"]+=1
                by_book[book]["lxx_verses"]+=1
                if english_count(literal) or english_count(direct):
                    counts["lxx_explicit_name_review"]+=1
                    issues.append({"id":ident,"reason":"LXX English explicit divine name; check against actual Greek source, not MT","original":original,"literal":literal,"direct":direct})
report={"scope":"Staged OT native verse text; count-based screening, not token alignment certification. Incomplete snapshot is not whole-OT certification. Hebrew short name Yah and theophoric personal names are distinct. No text modified.","counts":dict(counts),"by_book":{k:dict(v) for k,v in sorted(by_book.items())},"review_queue":issues}
Path("divine-name-audit.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
print(json.dumps({"counts":dict(counts),"books":len(by_book),"review_queue_size":len(issues)},indent=2))
for x in issues[:20]: print(x["id"],x["reason"],x.get("expected"),x.get("literal_count"),x.get("direct_count"))
