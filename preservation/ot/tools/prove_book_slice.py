#!/usr/bin/env python3
"""Read a hash-bound completed book and prove whole native inventory/coverage."""
import argparse
from collections import Counter
from pathlib import Path
import re
import sys

from build_first_verse import GREEK_PRIMARY
from chapter_sources import chapter_refs, parse_source, source_manifest
from prove_publication_delta import canonical,describe,require,rows

APPROVED={"Hos","Joel","Amos","Obad","Jonah","Mic","Nah","Hab","Zeph","Hag","Zech","Mal"}

def expected(cache,book,edition):
    pin=source_manifest(cache,book,edition)
    ids={}
    for corpus,code in (("mt","wlc"),("lxx",edition)):
        path=cache/pin[corpus]["file"]
        root=parse_source(path,path.stat().st_mtime_ns)
        if corpus=="mt":
            chapter_set=set()
            expected_mt=set()
            for v in root.findall(".//{*}verse"):
                id=v.get("osisID","")
                if not id.startswith(book+"."):continue
                a=re.fullmatch(re.escape(book)+r"\.([1-9]\d*)\.([1-9]\d*)",id)
                require(a is not None,"unrecognized Hebrew native reference")
                chapter_set.add(int(a[1]))
                require((int(a[1]),int(a[2]),None) not in expected_mt,"duplicate Hebrew source record")
                expected_mt.add((int(a[1]),int(a[2]),None))
        else:
            chapters=[v for v in root.findall(".//{*}div") if v.get("subtype")=="chapter"]
            numbers=[v.get("n","") for v in chapters]
            require(all(re.fullmatch(r"[1-9]\d*",n) for n in numbers),"unnumbered or noncanonical Greek chapter")
            chapter_set=set(map(int,numbers))
            require(len(chapter_set)==len(numbers),"duplicate Greek source chapter")
        require(bool(chapter_set) and chapter_set==set(range(1,max(chapter_set)+1)),"missing native chapter")
        found=[r for ch in sorted(chapter_set) for r in chapter_refs(cache,pin,book,ch,corpus)]
        if corpus=="mt": require(set(found)==expected_mt,"Hebrew slot reader changed a native identity")
        start=f"{corpus}/{code}/{book}/"
        result=[start+f"{c}/{v}"+(f"/p{p}" if p is not None else "") for c,v,p in found]
        require(len(result)==len(set(result)) and result,"empty or duplicated native records")
        ids[corpus]=(Counter(result),len(chapter_set))
    return ids

def prove(cache,book,path,sha,out):
    require(book in APPROVED,"book is not covered by this audited inventory")
    index,current,native_ids,layout,unneeded,book_parts=describe(path,book,False)
    require(current==sha,"candidate index differs from the release proof")
    require(bool(book_parts),"book not present in release")
    book_verses=list(rows(path,book_parts,"verses"))
    all_mappings=rows(path,[(x,None) for x in index["parts"]["correspondence"]],"correspondence")
    edition=GREEK_PRIMARY.get(book,"swete")
    prefixes={t:f"{t}/{ed}/{book}/" for t,ed in (("mt","wlc"),("lxx",edition))}
    all_book=Counter()
    begin={t:Counter() for t in prefixes}
    for v in book_verses:
        corpus=v["id"].split("/")[0]
        require(v["id"].startswith(prefixes[corpus]),"mixed book or unexpected source edition")
        begin[corpus][v["id"]]+=1
        all_book[v["id"]]+=1
    require(set(all_book)=={i for i in native_ids if i.split("/")[2]==book},
            "book navigation differs from actual native corpus")
    uses={t:Counter() for t in prefixes}
    mset=set()
    ms=[]
    for m in all_mappings:
        any_book=any(x in all_book for x in [*m["mt"],*m["lxx"]])
        if not any_book:continue
        require(m["mapping_id"] not in mset,"duplicate in-book mapping ID")
        mset.add(m["mapping_id"]);ms.append(m)
        for t in prefixes:
            require(all(x.startswith(prefixes[t]) and x in all_book for x in m[t]),"cross-book or invalid mapping")
            uses[t].update(m[t])
    target=expected(cache,book,edition)
    for t,(refs,chapter_count) in target.items():
        require(refs==begin[t]==uses[t],
                f"{t} native book mismatch, missing {sorted(refs-begin[t])[:4]}, extra {sorted(begin[t]-refs)[:4]}")
        print(f"{t} {len(refs)} unique source records complete and mapped once ({chapter_count} native chapters).")
    out.write_bytes(canonical({"verses":book_verses,"correspondence":ms})+b"\n")

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("source_cache",type=Path);p.add_argument("book")
    p.add_argument("index",type=Path);p.add_argument("sha")
    p.add_argument("output",type=Path)
    a=p.parse_args()
    try: prove(a.source_cache,a.book,a.index,a.sha,a.output)
    except (ValueError,OSError,KeyError,TypeError) as e:p.exit(2,f"Whole-book proof refused: {e}\n")
