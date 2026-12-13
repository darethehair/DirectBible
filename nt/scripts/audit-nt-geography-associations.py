#!/usr/bin/env python3
"""Build an independent review queue; exact English matches are NOT Greek certification."""
import argparse
from collections import Counter, defaultdict
import importlib.util
import json
from pathlib import Path
import re
import unicodedata

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("import_geography",ROOT/"scripts/build-nt-geography.py")
source=importlib.util.module_from_spec(spec)
spec.loader.exec_module(source)

def words(text):
    text=unicodedata.normalize("NFKD",text.casefold())
    return re.findall(r"[^\W_]+","".join(c for c in text if not unicodedata.combining(c)),re.UNICODE)

def names(record):
    base=re.sub(r"\s+\d+$","",record["friendly_id"])
    return sorted({tuple(words(n)) for n in [base,*record.get("translation_name_counts",{})] if words(n)},key=lambda x:(-len(x),x))

def aligned_matches(verse,layer,aliases):
    tokens=verse.get("alignment",{}).get(layer,[])
    flat=[]
    for i,t in enumerate(tokens):
        for w in words(t.get("text","")):
            flat.append((w,i))
    normalized=[w for w,_ in flat]
    greek=verse.get("alignment",{}).get("greek",[])
    hits=[]
    seen=set()
    for name in aliases:
        for start in range(len(flat)-len(name)+1):
            if tuple(normalized[start:start+len(name)])!=name:continue
            indices=sorted({i for _,i in flat[start:start+len(name)]})
            ids={x for i in indices for x in tokens[i].get("ids",[])}
            greek_indices=[i for i,t in enumerate(greek) if ids.intersection(t.get("ids",[]))]
            key=tuple(indices)
            if key in seen:continue
            seen.add(key)
            hits.append({"layer":layer,"matchedName":" ".join(name),"englishTokenIndices":indices,
                         "alignmentIds":sorted(ids),"greekTokenIndices":greek_indices})
    return hits

def build(index,records,root=ROOT):
    source_names={r["id"]:names(r) for r in records if r["id"] in index["places"]}
    queues=defaultdict(list)
    for ref,links in index["verseLinks"].items():
        book,chapter,v=ref.split(".")
        queues[(book,int(chapter))].append((int(v),ref,links))
    counts=Counter()
    rows=[]
    for (book,chapter),references in sorted(queues.items()):
        path=root/"data"/book/f"{chapter:02d}.json"
        verses={v["v"]:v for v in json.loads(path.read_text(encoding="utf-8"))["verses"]}
        for v,ref,links in references:
            for link in links:
                pid=link["id"]
                place=index["places"][pid]
                aliases=source_names[pid]
                hits=aligned_matches(verses[v],"dgt",aliases)+aligned_matches(verses[v],"literal",aliases)
                flags=[]
                if link.get("alternateRoots"):flags.append("source-alternate-identification")
                if link.get("alternateVerses"):flags.append("source-versification-difference")
                if not hits:flags.append("no-exact-name-match")
                elif not any(h["greekTokenIndices"] for h in hits):flags.append("no-linked-greek-token")
                if any(len({tuple(h["greekTokenIndices"]) for h in hits if h["layer"]==layer and h["greekTokenIndices"]})>1 for layer in ["dgt","literal"]):
                    flags.append("multiple-possible-occurrences")
                status="review-required" if flags else "name-match-candidate"
                counts[status]+=1
                for flag in flags:counts[flag]+=1
                rows.append({"ref":ref,"placeId":pid,"placeName":place["name"],"status":status,"flags":flags,"matches":hits})
    rows.sort(key=lambda r:(r["status"]!="review-required",r["ref"],r["placeId"]))
    assert len(rows)==index["stats"]["associations"]
    return {"schema":1,"sourceRevision":index["revision"],"status":"automated name/alignment triage only; no Greek certification","stats":dict(counts),"associations":rows}

def self_test():
    v={"alignment":{"dgt":[{"text":"Roman","ids":["w1"]},{"text":"Rome","ids":["w2"]},{"text":"Sea","ids":["w3"]},{"text":"of","ids":["w4"]},{"text":"Galilee","ids":["w5"]}],"greek":[{"ids":["w2"]},{"ids":["w3","w4","w5"]}]}}
    assert aligned_matches(v,"dgt",[("rome",)])[0]["englishTokenIndices"]==[1]
    assert aligned_matches(v,"dgt",[("rome",)])[0]["greekTokenIndices"]==[0]
    assert aligned_matches(v,"dgt",[("sea","of","galilee")])[0]["greekTokenIndices"]==[1]
    assert not aligned_matches(v,"dgt",[("rom",)])
    assert names({"friendly_id":"Bethsaida 1","translation_name_counts":{"Beth Saida":3}})==[("beth","saida"),("bethsaida",)]

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--self-test",action="store_true")
    p.add_argument("--source",type=Path,default=ROOT/".cache/geography"/source.PIN/"ancient.jsonl")
    p.add_argument("--index",type=Path,default=ROOT/"geography/generated/nt-index.json")
    p.add_argument("--output",type=Path,default=ROOT/"geography/generated/association-review.json")
    args=p.parse_args()
    self_test()
    if args.self_test:
        print("Association review fixtures passed")
        return
    report=build(json.loads(args.index.read_text()),source.source_records(args.source))
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(report,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    print(json.dumps(report["stats"],indent=2))
if __name__=="__main__":main()
