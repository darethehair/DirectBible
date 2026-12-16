#!/usr/bin/env python3
"""Transform a disposable staged release, never authoritative reader inputs."""
import gzip
import hashlib
import json
import re
import sys
from pathlib import Path

def main():
    root = Path(sys.argv[1]).resolve()
    nt = root / "nt"
    assert (root / "index.html").is_file() and (nt / "data/books.json").is_file()
    chapters = sorted(p for p in (nt / "data").glob("*/*.json") if re.fullmatch(r"\d+", p.stem))
    assert len(chapters) == 260, f"Expected 260 chapters, got {len(chapters)}"
    app = nt / "app.js"
    shell = root / "index.html"
    sw = nt / "sw.js"
    def replace_once(text, old, new):
        assert text.count(old) == 1, f"Adapter anchor missing or ambiguous: {old}"
        return text.replace(old, new, 1)
    decoder = """async function dbCompressedChapter(path){
 const response=await fetch(path+'.gz');
 if(!response.ok||!response.body)throw Error('Chapter unavailable: '+path);
 return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
}
"""
    a = app.read_text()
    a = replace_once(a, "async function loadChapter(", decoder+"async function loadChapter(")
    a = replace_once(a, """ const r=await fetch(`data/${slug}/${String(ch).padStart(2,'0')}.json`);if(!r.ok)throw new Error(`${books.find(book=>book.slug===slug)?.name||slug} ${ch} is not loaded yet.`);
 const data=await r.json();""", """ const data=await dbCompressedChapter(`data/${slug}/${String(ch).padStart(2,'0')}.json`);""")
    h = shell.read_text()
    h = replace_once(h, "async function comparisonJSON(path){", decoder+"async function comparisonJSON(path){if(/^nt\\/data\\/[^/]+\\/\\d+\\.json$/.test(path))return dbCompressedChapter(path);")
    s = sw.read_text()
    s = replace_once(s, "await cache.addAll(ASSETS);", "await cache.addAll(ASSETS.map(path=>/^data\\/[^/]+\\/\\d+\\.json$/.test(path)?path+'.gz':path));")
    s, n = re.subn(r"const CACHE='(dgtbible-v\d+(?:-aidbt-[0-9a-f]{16})?)';", lambda m: "const CACHE='"+m[1]+"-gzip1';", s)
    s = replace_once(s, r'^dgtbible-v\d+(?:-aidbt-[0-9a-f]{16})?
    assert n == 1
    receipt = {}
    total = packed = 0
    for p in chapters:
        raw = p.read_bytes()
        data = gzip.compress(raw, compresslevel=6, mtime=0)
        assert gzip.decompress(data) == raw
        target = p.with_suffix(".json.gz")
        assert not target.exists()
        target.write_bytes(data)
        total += len(raw)
        packed += len(data)
        receipt[p.relative_to(root).as_posix()] = hashlib.sha256(raw).hexdigest()
    # Replace files atomically so hardlinked verification snapshots stay intact.
    for p, value in [(app,a),(shell,h),(sw,s)]:
        temp = p.with_suffix(p.suffix+".compression-tmp")
        temp.write_text(value)
        temp.replace(p)
    for p in chapters:
        p.unlink()
    (root / "nt-compression-provenance.json").write_text(json.dumps({"chapters":receipt,"rawBytes":total,"gzipBytes":packed},indent=2)+"\n")
    print(f"Verified {len(chapters)} exact chapters: {total} -> {packed} bytes")

if __name__ == "__main__":
    main()
, r'^dgtbible-v\d+(?:-aidbt-[0-9a-f]{16})?(?:-gzip1)?
    assert n == 1
    receipt = {}
    total = packed = 0
    for p in chapters:
        raw = p.read_bytes()
        data = gzip.compress(raw, compresslevel=6, mtime=0)
        assert gzip.decompress(data) == raw
        target = p.with_suffix(".json.gz")
        assert not target.exists()
        target.write_bytes(data)
        total += len(raw)
        packed += len(data)
        receipt[p.relative_to(root).as_posix()] = hashlib.sha256(raw).hexdigest()
    # Replace files atomically so hardlinked verification snapshots stay intact.
    for p, value in [(app,a),(shell,h),(sw,s)]:
        temp = p.with_suffix(p.suffix+".compression-tmp")
        temp.write_text(value)
        temp.replace(p)
    for p in chapters:
        p.unlink()
    (root / "nt-compression-provenance.json").write_text(json.dumps({"chapters":receipt,"rawBytes":total,"gzipBytes":packed},indent=2)+"\n")
    print(f"Verified {len(chapters)} exact chapters: {total} -> {packed} bytes")

if __name__ == "__main__":
    main()
)
    assert n == 1
    receipt = {}
    total = packed = 0
    for p in chapters:
        raw = p.read_bytes()
        data = gzip.compress(raw, compresslevel=6, mtime=0)
        assert gzip.decompress(data) == raw
        target = p.with_suffix(".json.gz")
        assert not target.exists()
        target.write_bytes(data)
        total += len(raw)
        packed += len(data)
        receipt[p.relative_to(root).as_posix()] = hashlib.sha256(raw).hexdigest()
    # Replace files atomically so hardlinked verification snapshots stay intact.
    for p, value in [(app,a),(shell,h),(sw,s)]:
        temp = p.with_suffix(p.suffix+".compression-tmp")
        temp.write_text(value)
        temp.replace(p)
    for p in chapters:
        p.unlink()
    (root / "nt-compression-provenance.json").write_text(json.dumps({"chapters":receipt,"rawBytes":total,"gzipBytes":packed},indent=2)+"\n")
    print(f"Verified {len(chapters)} exact chapters: {total} -> {packed} bytes")

if __name__ == "__main__":
    main()
