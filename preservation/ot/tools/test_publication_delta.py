#!/usr/bin/env python3
"""Bounded fault injection into disposable release copies."""
import copy
import gzip
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from prove_publication_delta import check, canonical, filehash
from check_release_inputs import check as check_inputs

old, candidate, preflight=(Path(n).resolve() for n in sys.argv[1:4])
before=sys.argv[4]
expected=json.loads(preflight.read_bytes())
book=expected["verses"][0]["id"].split("/")[2]
prior=json.loads(old.read_bytes())
index=json.loads(candidate.read_bytes())

def repackage(directory, data, field, edit, target, book_only=True):
    for part in data["parts"][field]:
        if book_only and part.get("book")!=book:continue
        fname=part["file"]
        with gzip.open(directory/fname,"rb") as f:
            rows=json.load(f)
        for row in rows:
            if target(row):
                edit(row)
                packed=gzip.compress(canonical(rows),compresslevel=6,mtime=0)
                name=f"{field}-{hashlib.sha256(packed).hexdigest()}.json.gz"
                (directory/name).write_bytes(packed)
                part["file"]=name
                return
    raise AssertionError("fault injection target unavailable")

def corrosion(directory, data):
    fname=next(p["file"] for p in data["parts"]["verses"] if p["book"]!=book)
    path=directory/fname
    damaged=bytearray(path.read_bytes())
    damaged[-1]^=1
    path.unlink()
    path.write_bytes(damaged)

def previous_span(directory,data):
    old_id=next(v["id"] for v in prior["navigation"] if v["id"].split("/")[2]==book)
    repackage(directory,data,"verses",lambda row:row["source_tokens"][0].update(end=0),lambda row:row["id"]==old_id)

def new_edge(directory,data):
    new_id=expected["verses"][0]["id"]
    repackage(directory,data,"verses",lambda row:row["edges"][0].update(target_ids=["fault"]),
              lambda row:row["id"]==new_id)

def stale_map(directory,data):
    mapping_id=prior_mapping_id
    repackage(directory,data,"correspondence",lambda row:row["mt"].clear(),
              lambda row:row["mapping_id"]==mapping_id,False)

def reordered(directory,data):
    data["navigation"][0],data["navigation"][1]=data["navigation"][1],data["navigation"][0]

def metadata(directory,data):
    data["metadata"]["canonicalization_version"]+=1

with gzip.open(old.parent/prior["parts"]["correspondence"][0]["file"],"rb") as f:
    prior_mapping_id=json.load(f)[0]["mapping_id"]
cases=[
    (corrosion,"part file digest mismatch"),
    (previous_span,"previous verses record changed"),
    (new_edge,"verses delta differs"),
    (stale_map,"previous correspondence record changed"),
    (reordered,"non-target chapter book part or navigation changed"),
    (metadata,"shared corpus metadata changed"),
]
for fn,reason in cases:
    with tempfile.TemporaryDirectory(prefix="release-fault-",dir=candidate.parent.parent) as work:
        p=Path(work)/"data"
        shutil.copytree(candidate.parent,p,copy_function=os.link)
        mutated=copy.deepcopy(index)
        fn(p,mutated)
        current=p/"index.json"
        current.unlink()
        current.write_bytes(canonical(mutated)+b"\n")
        try: check(old,current,expected,before,book,Path(work)/"delta.json")
        except ValueError as error:
            assert reason in str(error),(fn.__name__,error,reason)
            print(f"Rejected {fn.__name__}: {error}")
        else: raise AssertionError(f"missed {fn.__name__}")

with tempfile.TemporaryDirectory(prefix="release-input-fault-",dir=candidate.parent.parent) as work:
    def git(*args):
        return subprocess.check_output(["git","-C",work,*args],text=True).strip()
    git("init","-q")
    git("config","user.name","Fixture")
    git("config","user.email","fixture@example.invalid")
    p=Path(work)
    (p/"pilot/demo").mkdir(parents=True)
    (p/"pilot/demo/highlight.mjs").write_text("before\n")
    (p/"README.md").write_text("before\n")
    git("add",".")
    git("commit","-qm","baseline")
    sha=git("rev-parse","HEAD")
    (p/"README.md").write_text("after\n")
    (p/"pilot/hosea-11-authoring-1-11.json").write_text("{}")
    git("add",".")
    good=git("write-tree")
    assert check_inputs(work,sha,good,"hosea",11).endswith("hosea-11-authoring-1-11.json")
    (p/"pilot/demo/highlight.mjs").write_text("changed highlighter\n")
    git("add",".")
    try: check_inputs(work,sha,git("write-tree"),"hosea",11)
    except ValueError as error:
        assert "relevant or unclassified input changed" in str(error)
        print("Shared highlighter mutation correctly requires the full gate.")
    else: raise AssertionError("shared logic alteration did not force full checks")
