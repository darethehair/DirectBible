#!/usr/bin/env python3
"""Verify and stage existing corpus assets; never edit either source checkout."""
import argparse, gzip, hashlib, json, re, shutil, subprocess, tempfile
from pathlib import Path

def digest(p):
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def read(p):
    return json.loads(p.read_bytes())

def git(root, *args):
    return subprocess.check_output(["git", "-C", str(root), *args], text=True).strip()

def verify_nt_identity(root, revision, preserved=False):
    if preserved:
        # A vendored source tree has the original tree identity, not its own HEAD.
        # Bind the approved original commit to its exact tree and hash the actual
        # working files, including modes and untracked additions, in a temp index.
        if revision != "6c388d2280b9b4bb6b65ea8704588d548cedbdea":
            raise ValueError("Unknown preserved NT revision")
        import os
        with tempfile.TemporaryDirectory() as tmp:
            env = dict(os.environ, GIT_INDEX_FILE=str(Path(tmp)/"index"))
            def run(*args):
                return subprocess.check_output(["git", "-C", str(root), *args], env=env, text=True).strip()
            top = Path(run("rev-parse", "--show-toplevel"))
            rel = root.resolve().relative_to(top).as_posix()
            if rel != "preservation/nt":
                raise ValueError("Unexpected preserved NT path")
            run("read-tree", "HEAD")
            run("add", "-f", "-A", "--", ".")
            if run("write-tree", "--prefix=" + rel + "/") != "f126244e97a62b800a361e3cde5a78137ba235ac":
                raise ValueError("Preserved NT source tree identity mismatch")
    elif git(root, "rev-parse", "HEAD") != revision or git(root, "status", "--porcelain"):
        raise ValueError("NT checkout must be clean and pinned")

def nt_files(root, revision, preserved=False):
    verify_nt_identity(root, revision, preserved)
    if not re.fullmatch(r"[0-9a-f]{40}", revision):
        raise ValueError("Use full NT commit SHA")
    paths = ["data/books.json"]
    books = read(root / paths[0])["books"]
    if len(books) != 27 or len({b["slug"] for b in books}) != 27:
        raise ValueError("Incomplete NT catalog")
    count = 0
    for b in books:
        slug = b["slug"]
        if not re.fullmatch(r"[a-z0-9]+", slug):
            raise ValueError("Invalid book slug")
        base = "data/" + slug + "/"
        paths.append(base + "manifest.json")
        manifest = read(root / paths[-1])
        chapters = manifest["chapters"]
        if [c["chapter"] for c in chapters] != list(range(1,len(chapters)+1)):
            raise ValueError("Invalid chapter sequence")
        for c in chapters:
            name = c["file"]
            if not re.fullmatch(r"[0-9]+\.json", name):
                raise ValueError("Invalid chapter filename")
            rel = base + name
            paths.append(rel)
            verses = read(root / rel)["verses"]
            if len(verses) != c["verses"] or len({v["v"] for v in verses}) != len(verses):
                raise ValueError("NT verse inventory mismatch: " + rel)
            if any(not all(k in v for k in ("greek","dgt","literal","alignment")) for v in verses):
                raise ValueError("Missing NT verse layer")
            count += len(verses)
        for name in ("paragraphs.json","editorial-notes.json"):
            if (root / (base+name)).is_file():
                paths.append(base+name)
    if count != 7939:
        raise ValueError(f"NT verse baseline mismatch: {count}")
    return paths, count

def ot_files(root, expected_index_hash):
    index_path = root / "index.json"
    if digest(index_path) != expected_index_hash:
        raise ValueError("OT index does not match explicitly approved SHA256")
    index = read(index_path)
    if index["format"] != 1 or not index["navigation"]:
        raise ValueError("Unsupported OT corpus index")
    paths = ["index.json"]
    nav = {v["id"]:v["native_reference"] for v in index["navigation"]}
    if len(nav) != len(index["navigation"]):
        raise ValueError("Duplicate OT navigation ID")
    found = set()
    count = 0
    for field in ("verses","correspondence"):
        for part in index["parts"][field]:
            name = part["file"]
            if not re.fullmatch(field+r"-[0-9a-f]{64}\.json\.gz",name) or name in paths:
                raise ValueError("Invalid OT part name")
            p = root / name
            if digest(p) != name[len(field)+1:-8]:
                raise ValueError("OT part checksum mismatch")
            with gzip.open(p,"rb") as f:
                raw = f.read(8*1024*1024+1)
            if len(raw) > 8*1024*1024:
                raise ValueError("Oversized OT part")
            rows = json.loads(raw)
            if not isinstance(rows,list) or len(rows)!=part["count"]:
                raise ValueError("OT part row count mismatch")
            if field == "verses":
                for v in rows:
                    key = v["id"]
                    if key in found or nav.get(key) != v["native_reference"] or key.split("/")[2] != part["book"]:
                        raise ValueError("OT navigation mismatch: "+key)
                    if not all(k in v for k in ("source_tokens","layers","edges")):
                        raise ValueError("OT verse missing layers")
                    found.add(key)
                    count += 1
            paths.append(name)
    if found != set(nav):
        raise ValueError("Incomplete OT corpus")
    return paths, count

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--nt",type=Path,required=True)
    p.add_argument("--nt-revision",required=True)
    p.add_argument("--preserved-nt",action="store_true",help="Verify exact vendored NT source tree")
    p.add_argument("--ot",type=Path,required=True,help="Verified compiled OT corpus directory")
    p.add_argument("--ot-index-sha256",required=True)
    p.add_argument("--out",type=Path,required=True)
    a=p.parse_args()
    if a.out.exists():
        raise ValueError("Output must not exist")
    roots=[a.nt.resolve(),a.ot.resolve()]
    out=a.out.resolve()
    if any(out==r or r in out.parents for r in roots):
        raise ValueError("Output must be outside both inputs")
    nt,n=nt_files(roots[0],a.nt_revision,a.preserved_nt)
    ot,o=ot_files(roots[1],a.ot_index_sha256)
    out.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        stage=Path(tmp)/"snapshot"
        manifest={"format":1,"ntRevision":a.nt_revision,"otIndexSha256":a.ot_index_sha256,"ntVerses":n,"otNativeRecords":o,"files":{}}
        for label,root,paths in (("nt",roots[0],nt),("ot",roots[1],ot)):
            for rel in paths:
                src=root/rel
                if not src.resolve().is_relative_to(root) or src.is_symlink():
                    raise ValueError("Unsafe input path")
                dest=stage/label/rel
                dest.parent.mkdir(parents=True,exist_ok=True)
                sha=digest(src)
                shutil.copyfile(src,dest)
                if digest(dest)!=sha or digest(src)!=sha:
                    raise ValueError("Copy verification failed")
                manifest["files"][label+"/"+rel]=sha
        (stage/"snapshot.json").write_text(json.dumps(manifest,sort_keys=True,indent=2)+"\n",encoding="utf-8")
        stage.rename(out)
    print(f"Verified snapshot: {n} NT verses, {o} OT native records")

if __name__=="__main__":
    main()
