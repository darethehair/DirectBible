"""Read-only dictionary evidence for unresolved MorphGNT occurrences."""
import importlib.util
import json
import unicodedata
from collections import defaultdict, Counter
from pathlib import Path
from urllib.request import urlopen
from hashlib import sha1

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("lexicon", ROOT/"scripts/build-nt-lexicon.py")
lex = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lex)
with urlopen(lex.URL, timeout=60) as response:
    raw = response.read()
assert sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()==lex.BLOB
def norm(s):
    return unicodedata.normalize("NFC",s.strip()).lower()
lemmas = defaultdict(list)
missing_ids = []
for line in raw.decode("utf-8-sig").splitlines():
    f = line.split("\t")
    if len(f)<8 or not lex.CODE.fullmatch(f[0]):
        continue
    es,ds,us,lemma,roman,morph,gloss,definition=f[:8]
    row={"extended":es,"disambiguated":ds,"unified":us,"lemma":lemma,"pos":morph,"gloss":lex.plain(gloss)}
    lemmas[norm(lemma)].append(row)
    if any("G3700" in field for field in (es,ds,us)):
        missing_ids.append(row)
evidence = json.loads((ROOT/"lexical-independent-evidence.json").read_text())
counts=Counter()
for row in evidence["rows"]:
    if row["status"]!="exact-verse":
        continue
    lemma=row["evidence"][3]
    options=lemmas.get(norm(lemma),[])
    row["dictionaryCandidates"]=options
    counts["unique-row" if len(options)==1 else "multiple-rows" if options else "no-exact-lemma"]+=1
    print("DICTIONARY EVIDENCE",row["ref"],row["position"],lemma,row.get("mappingStatus"),json.dumps(options,ensure_ascii=False))
print("DICTIONARY TOTALS",dict(counts))
print("G3700 SOURCE ROWS",json.dumps(missing_ids,ensure_ascii=False))
(ROOT/"lexical-dictionary-evidence.json").write_text(json.dumps({"revision":lex.REV,"blob":lex.BLOB,"counts":dict(counts),"G3700Rows":missing_ids,"rows":evidence["rows"]},ensure_ascii=False,indent=2),encoding="utf-8")
