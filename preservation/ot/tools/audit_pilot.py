"""Independent read-only audit of generated pilot data (not linguistic certification)."""
import argparse
import json
import sys
from collections import Counter
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("data", type=Path)
parser.add_argument("--chapter", action="store_true",
                    help="Audit a chapter extract without requiring all Genesis verses")
args = parser.parse_args()
data = json.loads(args.data.read_text(encoding="utf-8"))
errors = []
warnings = []
def check(condition, message):
    if not condition:
        errors.append(message)

verses = data["verses"]
ids = [v["id"] for v in verses]
check(len(ids) == len(set(ids)), "Duplicate verse IDs")
by_id = {v["id"]: v for v in verses}
used = Counter()
for mapping in data["correspondence"]:
    for corpus in ("mt", "lxx"):
        for ref in mapping[corpus]:
            check(ref in by_id and ref.startswith(corpus + "/"), "Invalid correspondence: " + ref)
            used[ref] += 1
check(set(used) == set(ids), "Correspondence does not cover exactly the generated records")
check(all(n == 1 for n in used.values()), "Repeated verse in correspondence (requires explicit review)")
expected = [31,25,24,26,32,22,24,22,29,32,32,20,18,24,21,16,27,33,38,18,34,24,20,67,34,35,46,22,35,43,54,33,20,31,29,43,36,30,23,23,57,38,34,34,28,34,31,22,33,26]
if not args.chapter:
    for chapter, count in enumerate(expected, 1):
        for number in range(1, count + 1):
            check(f"mt/wlc/Gen/{chapter}/{number}" in by_id, f"Missing MT Genesis {chapter}:{number}")
for v in verses + ([data["language_fixture"]] if "language_fixture" in data else []):
    vid = v["id"]
    source = {}
    for word in v["source_tokens"]:
        check(v["source_text"][word["start"]:word["end"]] == word["surface"], vid + " source span")
        for c in word["components"]:
            check(c["id"] not in source, vid + " duplicate component")
            check(v["source_text"][c["start"]:c["end"]] == c["surface"], vid + " component span")
            check(c["parent_id"] == word["id"], vid + " wrong parent")
            source[c["id"]] = c
    for layer in ("transliteration", "literal", "direct"):
        obj = v["layers"][layer]
        tokens = {t["id"]: t for t in obj["tokens"]}
        check(len(tokens) == len(obj["tokens"]), vid + " duplicate target")
        hits = Counter()
        linked = set()
        for t in tokens.values():
            check(obj["text"][t["start"]:t["end"]] == t["surface"], vid + " target span")
        for e in v["edges"]:
            if e["target_layer"] != layer:
                continue
            check(set(e["source_ids"]) <= set(source), vid + " unknown source")
            check(set(e["target_ids"]) <= set(tokens), vid + " unknown target")
            check(bool(e["source_ids"]) or (e["relation"] == "supplied" and bool(e["reason"])), vid + " unexplained supplied text")
            check(e["relation"] != "supplied" or not e["source_ids"], vid + " linked supplied text")
            hits.update(e["target_ids"])
            linked.update(e["source_ids"])
            if layer == "direct" and (len(e["source_ids"]) >= 5 or len(e["target_ids"]) >= 6):
                warnings.append(vid + " wide direct alignment: " + " ".join(tokens[t]["surface"] for t in e["target_ids"] if t in tokens))
        for tid,t in tokens.items():
            if t["kind"] == "word":
                check(hits[tid] == 1, vid + " missing or overlapping target " + tid)
        rows = [a for a in v["accounting"] if a["layer"] == layer]
        check(len(rows) == len(source) and {a["id"] for a in rows} == set(source), vid + " incomplete accounting")
        for a in rows:
            check((a["status"] == "linked" and a["id"] in linked) or (a["status"] == "omitted" and a["id"] not in linked and bool(a["reason"])), vid + " invalid accounting")
print(f"Audited {len(verses)} verse records; {len(data['correspondence'])} mappings")
for w in warnings:
    print("REVIEW:", w)
for e in errors:
    print("ERROR:", e)
print(f"{len(errors)} errors; {len(warnings)} wide alignment review candidates")
sys.exit(bool(errors))
