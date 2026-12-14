#!/usr/bin/env python3
"""Run a conservative, fully scoped additive release check or signal fallback."""
import argparse
import json
from pathlib import Path
import re
import subprocess
from build_delta_preview import build
from check_release_inputs import check as check_inputs
from prove_publication_delta import check as prove, decode, filehash
from release_certificate import build as certificate
from prove_book_slice import prove as prove_book, APPROVED as SCOPED_BOUNDARIES

ROOT=Path(__file__).resolve().parents[1]

def git(*args):
    return subprocess.check_output(["git","-C",str(ROOT),*args],text=True).strip()

def run(*args):
    subprocess.run(args,cwd=ROOT,check=True)

def execute(args):
    before=args.before
    after=args.after
    if any(not re.fullmatch(r"[0-9a-f]{40}",x) for x in (before,after)):
        raise ValueError("expect exact Git commit IDs")
    if git("rev-list","--parents","-n","1",after).split()!=[after,before]:
        raise ValueError("not a single direct successor release; run full gate")
    if git("write-tree")!=git("rev-parse",after+"^{tree}") or subprocess.run(
            ["git","-C",str(ROOT),"diff","--quiet"],check=False).returncode:
        raise ValueError("index/worktree differs from candidate; run full gate")
    if args.destination.exists() and any(args.destination.iterdir()):
        raise ValueError("use clean candidate directory")
    diff=git("diff","--name-status","--no-renames",before,after,"--").splitlines()
    scoped=[re.fullmatch(r"A\tpilot/release-scope/([a-z0-9-]+)-([1-9][0-9]*)\.json",x) for x in diff]
    matches=[x for x in scoped if x]
    if len(matches)!=1:raise ValueError("exactly one release scope addition is required")
    slug,n=matches[0].groups()
    auth=check_inputs(str(ROOT),before,after,slug,int(n),True)
    scope=decode((ROOT/"pilot/release-scope"/f"{slug}-{n}.json").read_bytes())
    if set(scope)!={"book","chapter","greek","boundary"} or scope["chapter"]!=int(n) or type(scope["boundary"]) is not bool:
        raise ValueError("invalid chapter scope")
    book=next(x for x in decode((ROOT/"sources/books.json").read_bytes()) if x["slug"]==slug)["code"]
    if book!=scope["book"] or not scope["greek"] or not all(
            isinstance(r,str) and re.fullmatch(r"[1-9][0-9]*:[1-9][0-9]*[a-z]?(?::p[1-9][0-9]*)?",r)
            for r in scope["greek"]):
        raise ValueError("invalid native-source scope")
    # Boundary fallback is also detected from native source rather than trusting
    # the reviewer's boundary marker by itself.
    from chapter_sources import chapter_refs, source_manifest
    from build_first_verse import GREEK_PRIMARY
    next_refs=chapter_refs(args.sources,source_manifest(args.sources,book,GREEK_PRIMARY.get(book,"swete")),
                          book,int(n)+1,"mt")
    boundary=not next_refs
    if scope["boundary"]!=boundary:
        raise ValueError("boundary declaration differs from the pinned Hebrew source")
    if boundary and (book not in SCOPED_BOUNDARIES or book=="Mal"):
        raise ValueError("boundary is not eligible for a scoped proof; require the full gate")
    sealed=args.predecessor/"release-verification.json"
    prior=args.predecessor/"corpus/index.json"
    cert=decode(sealed.read_bytes())
    if cert.get("mode") not in ("full","incremental") or cert!=certificate(before,prior,cert["mode"]):
        raise ValueError("prior certified dependency runtime or exact index changed")
    oldhash=cert["index_sha256"]
    index=decode(prior.read_bytes())
    verses=[row["id"].split("/") for row in index["navigation"]]
    previous_mt=[int(r[3]) for r in verses if r[:3]==["mt","wlc",book]]
    if not previous_mt or max(previous_mt)+1!=int(n):
        raise ValueError("not the immediate next Hebrew chapter; run full gate")
    out=args.work/"chapter.json"
    repeat=args.work/"chapter-repeat.json"
    delta=args.work/"published-chapter.json"
    args.work.mkdir(parents=True,exist_ok=True)
    run("python","tools/fetch_pilot_sources.py",str(args.sources),"--verify-only")
    cmd=["python","tools/preflight_chapter.py",str(args.sources),str(args.work),book,n,
         "--complete","--authoring",auth,"--greek",*scope["greek"],"--output"]
    run(*cmd,str(out))
    run(*cmd,str(repeat))
    if filehash(out)!=filehash(repeat):
        raise ValueError("focused build not reproducible")
    chapter=decode(out.read_bytes())
    build(prior,chapter,args.destination,oldhash,book)
    prove(prior,args.destination/"index.json",chapter,oldhash,book,delta)
    run("node","pilot/demo/check-published-chapter.mjs",str(delta))
    test=ROOT/"pilot/demo/chapter-regressions"/f"{slug}-{n}.mjs"
    if test.is_file():
        run("node","pilot/demo/check-published-chapter.mjs",str(delta),str(test))
    run("python","tools/audit_pilot.py","--chapter",str(delta))
    if boundary:
        whole=args.work/"published-book.json"
        index=args.destination/"index.json"
        prove_book(args.sources,book,index,filehash(index),whole)
        run("node","pilot/demo/check-published-chapter.mjs",str(whole))
        run("node","pilot/demo/run-published-chapter-regressions.mjs",str(index),book)
        run("python","tools/audit_pilot.py","--chapter",str(whole))
        print(f"Whole-book scope proved on certified predecessor and complete native {book} output.")
    run("node","pilot/demo/corpus.test.mjs")
    if git("write-tree")!=git("rev-parse",after+"^{tree}"):
        raise ValueError("staged tree moved while verifying")
    print(f"Incremental release gate passed for {book} {n}: {before} -> {after}")

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("before")
    p.add_argument("after")
    for name in ("sources","predecessor","destination","work"):
        p.add_argument(name,type=lambda arg:Path(arg).resolve())
    a=p.parse_args()
    try:execute(a)
    except (ValueError,KeyError,StopIteration,OSError,TypeError,EOFError,subprocess.CalledProcessError) as err:
        p.exit(2,f"Incremental gate refused: {err}\n")
