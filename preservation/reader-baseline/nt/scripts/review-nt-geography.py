#!/usr/bin/env python3
"""Apply documented Greek reviews and reverse-check TAGNT location tokens."""
import argparse
from collections import Counter, defaultdict
import importlib.util
import json
from pathlib import Path
import re

ROOT=Path(__file__).resolve().parents[1]
def module(name,path):
    spec=importlib.util.spec_from_file_location(name,ROOT/path)
    m=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m
audit=module("geography_audit","scripts/audit-nt-geography-associations.py")
source=audit.source

def read(p):return json.loads(p.read_text(encoding="utf-8"))
def norm(s):return "".join(audit.words(s))

def corpus():
    for book in source.BOOKS:
        for path in sorted((ROOT/"data"/book).glob("[0-9][0-9].json")):
            chapter=read(path)
            ch=int(chapter["chapter"])
            tags={}
            for p in sorted((ROOT/"data/sources").glob(f"step-{book}-{ch:02d}*.json")):
                for v in read(p)["verses"]:
                    vn=int(v["verse"])
                    if vn in tags:raise ValueError(f"Duplicate TAGNT source {book}.{ch}.{vn}")
                    tags[vn]=v["words"]
            for v in chapter["verses"]:
                yield f"{book}.{ch}.{v['v']}",v,tags.get(v["v"],[])

def review(index,records):
    report=audit.build(index,records)
    rows={(r["ref"],r["placeId"]):r for r in report["associations"]}
    all_verses={ref:(v,tags) for ref,v,tags in corpus()}
    decisions=read(ROOT/"geography/review-decisions.json")["decisions"]
    # Supplement the pinned source with explicitly named historical regions
    # absent from its NT verse links. Coordinates are rounded illustrative
    # regional reference points, never ancient boundaries or exact sites.
    # Joshua 15; 19:10-16,32-39; Isaiah 9:1; Matthew 2:6,20-21; 4:13-15.
    # Geographical context: NABRE Joshua 19:10-16 annotation (southern
    # Galilee around Nazareth); Naphtali includes Hazor and Kedesh.
    historical_regions={
        "region-judah":("Land of Judah",[35.15,31.65], "Judah hill country; representative point, not a boundary"),
        "region-israel":("Land of Israel",[35.2,32.05], "Historical land of Israel; broad representative point, not modern borders"),
        "region-zebulun":("Zebulun territory",[35.3,32.7], "Southern Galilee; approximate tribal territory reference"),
        "region-naphtali":("Naphtali territory",[35.5,32.95], "Upper Galilee; approximate tribal territory reference"),
    }
    for pid,(name,xy,label) in historical_regions.items():
        if pid in index["places"]:raise ValueError(f"Duplicate supplemental region {pid}")
        index["places"][pid]={"name":name,"type":"region","urlSlug":None,
            "candidates":[{"id":"0.0","coordinates":xy,"label":label,
                "coordinateType":"approximate regional reference point","score":None,"type":"region"}],
            "special":[],"source":"DGTBible historical region supplement; Joshua 15,19 and Matthew"}
    for ref,place,greek in [
        ("matthew.2.6","Land of Judah","γῆ Ἰούδα"),
        ("matthew.2.20","Land of Israel","γῆν Ἰσραήλ"),
        ("matthew.2.21","Land of Israel","γῆν Ἰσραήλ"),
        ("matthew.10.23","Land of Israel","πόλεις τοῦ Ἰσραὴλ"),
        ("matthew.4.13","Zebulun territory","Ζαβουλὼν"),
        ("matthew.4.13","Naphtali territory","Νεφθαλίμ"),
        ("matthew.4.15","Zebulun territory","Γῆ Ζαβουλὼν"),
        ("matthew.4.15","Naphtali territory","γῆ Νεφθαλίμ"),
    ]:
        decisions.append({"ref":ref,"place":place,"greek":greek,"decision":"add",
            "reason":"Explicit historical territorial reference; approximate regional marker, not modern political boundaries."})
    excluded=[]
    for d in decisions:
        ref=d["ref"]; place=d["place"]
        def matches_place(name):
            return name.casefold()==place.casefold() or re.sub(r"\s+\d+$","",name).casefold()==place.casefold()
        matches=[l for l in index["verseLinks"].get(ref,[]) if matches_place(index["places"][l["id"]]["name"])]
        if d["decision"]=="add":
            if matches:raise ValueError(f"Addition already exists: {ref} {place}")
            ids=[pid for pid,p in index["places"].items() if matches_place(p["name"])]
            if len(ids)!=1:raise ValueError(f"Addition cannot resolve place: {place}")
            pid=ids[0]
            link={"id":pid,"reviewAdded":True}
            index["verseLinks"].setdefault(ref,[]).append(link)
            row={"ref":ref,"placeId":pid,"placeName":index["places"][pid]["name"],"matches":[],"flags":[]}
            rows[(ref,pid)]=row
            report["associations"].append(row)
            matches=[link]
        if len(matches)!=1:raise ValueError(f"Review decision cannot resolve {ref}: {place} ({len(matches)})")
        link=matches[0]; row=rows[(ref,link["id"])]
        row["decision"]=d
        if d["decision"]=="exclude":
            row["status"]="reviewed-excluded"
            excluded.append((ref,link["id"]))
        elif d["decision"] in ("accept","add"):
            v=all_verses[ref][0]
            greek=v["alignment"]["greek"]
            # Compound names must match a complete contiguous Greek phrase,
            # not a single common constituent such as "city" or "sea".
            phrase=audit.words(d["greek"])
            tokens=[audit.words(t["text"]) for t in greek]
            positions=[]; occurrence_count=0
            for i in range(len(tokens)):
                joined=[]
                for j in range(i,len(tokens)):
                    joined.extend(tokens[j])
                    if joined==phrase:
                        positions.extend(range(i,j+1))
                        occurrence_count+=1
                        break
                    if len(joined)>=len(phrase) or joined!=phrase[:len(joined)]:break
            full=audit.words(v["greek"])
            source_count=sum(full[i:i+len(phrase)]==phrase for i in range(len(full)-len(phrase)+1))
            if not phrase or occurrence_count!=d.get("occurrences",1) or source_count!=d.get("occurrences",1):
                raise ValueError(f"Greek review evidence mismatch: {ref} {place}")
            row["status"]="greek-reviewed"
            row["reviewedGreekTokenIndices"]=positions
        else:raise ValueError(d)
    # Consolidate the evidence for the unresolved review queue.
    # Keep automatic evidence distinct from explicit linguistic decisions.
    by_ref=defaultdict(list)
    for row in rows.values():
        by_ref[row["ref"]].append(row)
        if row["status"] in ("review-required","name-match-candidate"):
            verse,tags=all_verses[row["ref"]]
            greek=verse.get("alignment",{}).get("greek",[])
            aligned=bool(tags) and len(tags)==len(greek) and all(norm(a["original"]) and norm(a["original"])==norm(b["text"]) for a,b in zip(tags,greek))
            indices=sorted({i for h in row["matches"] for i in h["greekTokenIndices"]})
            row["evidence"]={"greek":verse["greek"],"dgt":verse["dgt"],"sourceAligned":aligned,
                "tokens":[{"index":i,"greek":greek[i]["text"],"strong":tags[i].get("strongs"),"morph":tags[i].get("morph"),"gloss":tags[i].get("gloss")} for i in indices if aligned and i<len(tags)]}
    # Stronger automated evidence requires agreement of the two translation
    # layers, a single aligned location-tagged Greek token, and a lexical
    # identity independently established by an explicit reviewed occurrence.
    reviewed_codes=defaultdict(set)
    for row in rows.values():
        if row["status"]!="greek-reviewed":continue
        verse,tags=all_verses[row["ref"]]
        greek=verse.get("alignment",{}).get("greek",[])
        if len(tags)!=len(greek) or not all(norm(a["original"]) and norm(a["original"])==norm(b["text"]) for a,b in zip(tags,greek)):continue
        for i in row["reviewedGreekTokenIndices"]:
            t=tags[i]
            if len(audit.words(row["decision"]["greek"]))==1 and not t.get("synthetic") and str(t.get("morph","")).endswith("-L") and t.get("strongs"):
                reviewed_codes[t["strongs"]].add(row["placeId"])
    for row in rows.values():
        if row["status"]!="name-match-candidate":continue
        ev=row["evidence"]
        if not ev["sourceAligned"] or len(ev["tokens"])!=1:continue
        t=ev["tokens"][0]
        if not str(t["morph"]).endswith("-L") or reviewed_codes[t["strong"]]!={row["placeId"]}:continue
        if t["strong"] in {"G2474","G2448","G2194","G3508","G3735","G0086"}:continue
        layers={h["layer"] for h in row["matches"] if h["greekTokenIndices"]==[t["index"]]}
        if layers!={"dgt","literal"}:continue
        row["status"]="greek-cross-checked"
        row["crossCheckedGreekTokenIndices"]=[t["index"]]
    # Explicit lexical classes: these are people, ethnic adjectives,
    # official titles or languages, not directly named terrestrial places.
    # A geographical expression ("land of ...", "region of ...", etc.)
    # requires a separate contextual decision and is deliberately omitted.
    nonplace_lexemes={
        ("Thessalonica","G2331"),("Macedonia","G3110"),
        ("Galilee 1","G1057"),("Cyprus","G2953"),("Cyrene","G2956"),
        ("Tyre","G5183"),("Lycaonia","G3072"),("Athens","G0117"),
        ("Alexandria","G0221"),("Corinth","G2881"),("Asia","G0775"),
        ("Ephesus","G2180"),("Rome","G4514"),("Nazareth","G3480"),
        ("Asia","G0774"),("Berea","G0961"),("Derbe","G1190"),
        ("Jerusalem","G2453"),("Tarsus","G5018"),("Adramyttium","G0098"),
        ("Alexandria","G0222"),("Antioch 1","G0491"),
        ("Jerusalem","G2415"),("Nineveh","G3536"),("Nazareth","G3479"),
        ("Phoenicia","G4949"),("Canaan","G5478"),("Crete","G2912"),
        ("East","G0395"),("South 2","G3558H"),
    }
    # These titles name symbolic or unspecified referents, not a
    # geographically identified site. Preserve the textual name in the Bible.
    nonmap_classes={
        ("Babylon 2","G0897"),("Babylon 3","G0897"),
        ("Gog","G1136"),("Magog","G3098"),
    }
    # A reviewed exclusion is still distinct from verified positive links.
    for row in rows.values():
        if row["status"]!="name-match-candidate":continue
        ev=row["evidence"]
        if not ev["sourceAligned"] or len(ev["tokens"])!=1:continue
        t=ev["tokens"][0]
        key=(row["placeName"],t["strong"])
        if key not in nonplace_lexemes and key not in nonmap_classes:continue
        row["status"]="reviewed-excluded"
        row["decision"]={"decision":"exclude","greek":t["greek"],
            "reason":"Reviewed lexical class: person, people, origin adjective, language, title or direction; not a direct named place."
                if key in nonplace_lexemes else "Symbolic or geographically unresolved referent; no terrestrial marker justified."}
        excluded.append((row["ref"],row["placeId"]))
    # Consolidate remaining candidates by place and Greek lexical evidence.
    # A human can certify an unambiguous lexical identity once, then the
    # existing positional and two-layer checks apply to every occurrence.
    lexical_queue=defaultdict(list)
    for row in rows.values():
        if row["status"]!="name-match-candidate":continue
        ev=row["evidence"]
        key=(row["placeId"],tuple((t["strong"],t["morph"]) for t in ev["tokens"]))
        lexical_queue[key].append(row)
    report["lexicalQueue"]=[{"placeId":pid,"placeName":group[0]["placeName"],
        "codes":codes,"count":len(group),"examples":[{"ref":r["ref"],"evidence":r["evidence"]} for r in group[:2]],
        "references":[r["ref"] for r in group]} for (pid,codes),group in lexical_queue.items()]
    # Use TAGNT's explicit location morphology independently of English names.
    # Only positional matches against the SBLGNT alignment qualify.
    forward=defaultdict(set)
    for row in rows.values():
        if row["status"]=="reviewed-excluded":continue
        for h in row["matches"]:forward[row["ref"]].update(h["greekTokenIndices"])
        forward[row["ref"]].update(row.get("reviewedGreekTokenIndices",[]))
    reverse=[]; tags_count=Counter(); codes=defaultdict(Counter); coverage=Counter()
    for ref,(verse,tags) in all_verses.items():
        greek=verse.get("alignment",{}).get("greek",[])
        locations=[(i,t) for i,t in enumerate(tags) if not t.get("synthetic") and str(t.get("morph","")).endswith("-L")]
        coverage["sourceLocationTokens"]+=len(locations)
        if not tags or len(tags)!=len(greek) or any(not norm(a["original"]) or norm(a["original"])!=norm(b["text"]) for a,b in zip(tags,greek)):
            coverage["unmatchedSourceVerses"]+=1
            for i,t in locations:
                reverse.append({"ref":ref,"sourceIndex":i,"strong":t.get("strongs"),"greek":t["original"],"gloss":t.get("gloss"),"status":"source-alignment-mismatch"})
            continue
        coverage["matchedSourceVerses"]+=1
        for i,t in locations:
            code=t.get("strongs","")
            tags_count[code]+=1
            if i in forward[ref]:
                coverage["coveredLocationTokens"]+=1
                for row in by_ref[ref]:
                    if row["status"]!="reviewed-excluded" and (i in row.get("reviewedGreekTokenIndices",[]) or any(i in h["greekTokenIndices"] for h in row["matches"])):
                        codes[code][row["placeId"]]+=1
                continue
            reverse.append({"ref":ref,"greekTokenIndex":i,"strong":code,"greek":t["original"],"gloss":t.get("gloss"),"status":"unmatched-location-token"})
    for item in reverse:
        item["suggestedPlaces"]=[{"id":pid,"name":index["places"][pid]["name"],"alignedExamples":n} for pid,n in codes[item["strong"]].most_common(4)]
    # Preserve unresolved candidates, but classify unambiguously non-map
    # references without pretending that all ethnonyms are non-geographical.
    nonmap_refs={
        "matthew.2.6","matthew.8.10","matthew.9.33","matthew.10.6","matthew.15.24","matthew.15.31","matthew.19.28","matthew.27.9","matthew.27.42",
        "mark.12.29","mark.15.32","luke.1.16","luke.1.54","luke.1.68","luke.1.80","luke.2.25","luke.2.32","luke.2.34","luke.4.25","luke.4.27","luke.7.9","luke.22.30","luke.24.21",
        "john.1.31","john.1.49","john.3.10","john.12.13","acts.4.10","acts.4.27","acts.5.21","acts.5.31","acts.7.23","acts.7.37","acts.7.42","acts.9.15","acts.10.36","acts.13.17","acts.13.23","acts.13.24","acts.28.20",
        "romans.9.6","romans.9.27","romans.9.31","romans.10.19","romans.10.21","romans.11.2","romans.11.7","romans.11.25","1corinthians.10.18","2corinthians.3.7","2corinthians.3.13","galatians.6.16","ephesians.2.12","philippians.3.5","hebrews.8.8","hebrews.8.10","hebrews.11.22","revelation.2.14","revelation.7.4","revelation.21.12"
    }
    # Independently resolve TAGNT tokens excluded by reviewed lexical classes.
    # A source alignment mismatch may still be resolved by a unique exact
    # Greek token and a positive association explicitly reviewed at that token.
    for item in reverse:
        ref,code=item["ref"],item["strong"]
        if item["status"]=="source-alignment-mismatch":
            verse,_=all_verses[ref]
            positions=[i for i,t in enumerate(verse["alignment"]["greek"]) if norm(t["text"])==norm(item["greek"])]
            if len(positions)==1 and any(r["status"]=="greek-reviewed" and positions[0] in r.get("reviewedGreekTokenIndices",[]) for r in by_ref[ref]):
                item["resolution"]="explicit-greek-review"
                item["reason"]="Unique normalized Greek token independently verified despite positional TAGNT difference."
                continue
        reason=None
        if code in {"G2415","G5018","G1190","G1153"}:
            reason="Demonym denotes residents or origin, not a direct named place."
        elif code=="G0897" and (ref=="1peter.5.13" or ref.startswith("revelation.")):
            reason="Symbolic or geographically uncertain Babylon; no terrestrial identification is asserted."
        elif ref=="revelation.20.8" and code in {"G1136","G3098"}:
            reason="Gog and Magog designate nations in this passage, not named terrestrial locations."
        elif ref=="matthew.2.6" and code=="G2448":
            reason="Second Judah occurrence denotes its rulers, not an additional territorial occurrence."
        elif code=="G4622" and ref in {"matthew.21.5","john.12.15"}:
            reason="Daughter of Zion is a poetic address to its inhabitants, not a separate terrestrial location."
        elif ref=="acts.3.2" and code=="G5611":
            reason="Beautiful Gate is a temple structure, not a separate regional atlas site."
        elif ref in {"hebrews.9.2","hebrews.9.3"} and code in {"G0039G","G0039H"}:
            reason="Tabernacle interiors, not terrestrial place names."
        elif code=="G2474" and ref in {"acts.1.6","acts.2.36"}:
            reason="Israel denotes the people or kingdom, not an explicit territorial place name in this context."
        if reason:
            item["resolution"]="not-terrestrial-place"
            item["reason"]=reason
            continue
        reason=None
        if code=="G0086":reason="Hades is not a terrestrial mapped location."
        elif code=="G2474" and ref in nonmap_refs:reason="Israel denotes a people, not a named territory in this context."
        elif ref=="romans.9.13" and code=="G2269H":reason="Esau is a person."
        elif ref=="revelation.7.8" and code=="G2194":reason="Zebulun denotes a tribe."
        elif ref=="hebrews.12.22":reason="Heavenly gathering; not a terrestrial map reference."
        if reason:
            item["resolution"]="not-terrestrial-place"
            item["reason"]=reason
    report["reverse"]=reverse
    report["reverseStats"]={**coverage,"distinctLocationCodes":len(tags_count),"reverseCandidates":sum("resolution" not in item for item in reverse),"classifiedNonmap":sum(item.get("resolution")=="not-terrestrial-place" for item in reverse),"resolvedByExplicitGreekReview":sum(item.get("resolution")=="explicit-greek-review" for item in reverse)}
    report["stats"]=dict(Counter(row["status"] for row in rows.values()))
    index["sourceStats"]=dict(index["stats"])
    for ref,pid in excluded:
        index["verseLinks"][ref]=[l for l in index["verseLinks"][ref] if l["id"]!=pid]
        if not index["verseLinks"][ref]:del index["verseLinks"][ref]
    for ref,links in index["verseLinks"].items():
        for link in links:
            row=rows[(ref,link["id"])]
            link["reviewStatus"]=row["status"]
            if row["status"]=="greek-reviewed":
                link["greekTokenIndices"]=row["reviewedGreekTokenIndices"]
            elif row["status"]=="greek-cross-checked":
                link["greekTokenIndices"]=row["crossCheckedGreekTokenIndices"]
    index["stats"]["places"]=len(index["places"])
    index["stats"]["mappedPlaces"]=sum(bool(p["candidates"]) for p in index["places"].values())
    index["stats"]["unmappedPlaces"]=index["stats"]["places"]-index["stats"]["mappedPlaces"]
    index["stats"]["verses"]=len(index["verseLinks"])
    index["stats"]["associations"]=sum(map(len,index["verseLinks"].values()))
    unresolved=sum(row["status"] in ("name-match-candidate","review-required") for row in rows.values())
    index["status"]="Forward and TAGNT reverse review queues resolved; geographical identifications remain approximate where indicated" if not unresolved and not report["reverseStats"]["reverseCandidates"] else "Greek-reviewed links distinguished from provisional source candidates; review ongoing"
    assert not any(index["places"][l["id"]]["name"]=="Rome" for l in index["verseLinks"].get("acts.19.40",[]))
    return report

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--source",type=Path,default=ROOT/".cache/geography"/source.PIN/"ancient.jsonl")
    p.add_argument("--index",type=Path,default=ROOT/"geography/generated/nt-index.json")
    p.add_argument("--output",type=Path,default=ROOT/"geography/generated/association-review.json")
    p.add_argument("--publish",action="store_true")
    p.add_argument("--print-queue",action="store_true")
    args=p.parse_args()
    audit.self_test()
    index=read(args.index)
    report=review(index,list(source.source_records(args.source)))
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(report,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    if args.publish:
        args.index.write_text(json.dumps(index,ensure_ascii=False,sort_keys=True,separators=(",",":"))+"\n",encoding="utf-8")
    print("GEOGRAPHY REVIEW:",json.dumps(report["stats"],sort_keys=True))
    print("REVERSE LOCATION CHECK:",json.dumps(report["reverseStats"],sort_keys=True))
    if args.print_queue:
        pending=defaultdict(list)
        for row in report["associations"]:
            if row["status"]=="review-required":
                pending[row["ref"]].append(row)
        for ref,group in sorted(pending.items()):
            ev=group[0]["evidence"]
            print("FWD",ref,"; ".join(r["placeName"] for r in group),ev["greek"],ev["dgt"],sep="|")
        for item in report["lexicalQueue"]:
            examples=item["examples"]
            print("LEXREFS",item["placeName"],",".join(item["references"]),sep="|")
            print("LEX",item["placeName"],item["count"],json.dumps(item["codes"],ensure_ascii=False),json.dumps([{"ref":x["ref"],"greek":x["evidence"]["greek"],"tokens":x["evidence"]["tokens"],"dgt":x["evidence"]["dgt"]} for x in examples[:1]],ensure_ascii=False,separators=(",",":")),sep="|")
        for row in report["reverse"]:
            if row.get("resolution"):continue
            print("REV",row["ref"],row["strong"],row["greek"],row["gloss"],",".join(p["name"] for p in row["suggestedPlaces"]),row["status"],sep="|")
if __name__=="__main__":main()
