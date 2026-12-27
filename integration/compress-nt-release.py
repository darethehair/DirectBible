#!/usr/bin/env python3
"""Transform a disposable staged release, never authoritative reader inputs."""
import gzip
import hashlib
import json
import re
import sys
import subprocess
from pathlib import Path
from stage_public_rights_fallback import (
    NT_PRECACHE_RAW, NT_PRECACHE_GZIP,
    NT_PRECACHE_FILTERED_RAW, NT_PRECACHE_FILTERED_GZIP,
)

def compress_nt_precache(worker):
    """Keep the rights-gated concordance path while rewriting chapter URLs."""
    matches=[(raw,gzip_variant) for raw,gzip_variant in (
        (NT_PRECACHE_RAW,NT_PRECACHE_GZIP),
        (NT_PRECACHE_FILTERED_RAW,NT_PRECACHE_FILTERED_GZIP),
    ) for _ in range(worker.count(raw))]
    if len(matches)!=1:
        raise ValueError("Expected exactly one known raw NT precache anchor before gzip")
    raw,gzip_variant=matches[0]
    return worker.replace(raw,gzip_variant,1)


def main():
    root = Path(sys.argv[1]).resolve()
    nt = root / "nt"
    assert (root / "index.html").is_file() and (nt / "data/books.json").is_file()
    chapters = sorted(p for p in (nt / "data").glob("*/*.json") if re.fullmatch(r"\d+", p.stem))
    assert len(chapters) == 260, f"Expected 260 chapters, got {len(chapters)}"
    app = nt / "app.js"
    lab = nt / "streaming-lab/assets/index-DLKONtPI.js"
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
    # Standalone speech lab must follow the same compressed passage format.
    # Raw source-stage lab keeps its unmodified JSON lookup.
    lab_text = replace_once(lab.read_text(),
        'let n=await fetch(`../data/`+e+`.json`);if(!n.ok)throw Error(`Passage unavailable: `+e);let r=await n.json();',
        'let n=await fetch(`../data/`+e+`.json.gz`);if(!n.ok||!n.body)throw Error(`Passage unavailable: `+e);let r=await new Response(n.body.pipeThrough(new DecompressionStream(`gzip`))).json();')
    h = shell.read_text()
    h = replace_once(h, "async function comparisonJSON(path){", decoder+"async function comparisonJSON(path){if(/^nt\\/data\\/[^/]+\\/\\d+\\.json$/.test(path))return dbCompressedChapter(path);")
    s = sw.read_text()
    s = compress_nt_precache(s)
    s, n = re.subn(r"const CACHE='(dgtbible-v\d+(?:-aidbt-[0-9a-f]{16})?)';", lambda m: "const CACHE='"+m[1]+"-gzip1';", s)
    s = replace_once(s, r'^dgtbible-v\d+(?:-aidbt-[0-9a-f]{16})?$', r'^dgtbible-v\d+(?:-aidbt-[0-9a-f]{16})?(?:-gzip1)?$')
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
    for p, value in [(app,a),(shell,h),(sw,s),(lab,lab_text)]:
        temp = p.with_suffix(p.suffix+".compression-tmp")
        temp.write_text(value)
        temp.replace(p)
    for p in chapters:
        p.unlink()
    (root / "nt-compression-provenance.json").write_text(json.dumps({"chapters":receipt,"rawBytes":total,"gzipBytes":packed},indent=2)+"\n")
    print(f"Verified {len(chapters)} exact chapters: {total} -> {packed} bytes")
    # Audio-only presentation adapter after the unchanged raw editorial
    # fingerprint. Existing native scripts and source chapters stay unchanged.
    subprocess.run([sys.executable,str(Path(__file__).with_name("stage-stream-adapter.py")),
                    str(root),str(Path(__file__).resolve().parent)],check=True)
    for rel in ("stream-service.mjs","nt/nt-stream-adapter.js","nt/index.html","nt/reader-lab.html"):
        print(f"Recorded stream adapter SHA-256 {rel} {hashlib.sha256((root / rel).read_bytes()).hexdigest()}")


if __name__ == "__main__":
    main()
