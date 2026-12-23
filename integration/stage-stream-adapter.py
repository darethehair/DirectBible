#!/usr/bin/env python3
"""Deterministic post-editorial/compression staging adapter (never runs hosted jobs)."""
from pathlib import Path
import argparse, os, tempfile
p=argparse.ArgumentParser()
p.add_argument("public_root",type=Path)
p.add_argument("source_dir",type=Path)
a=p.parse_args()
root=a.public_root
for dst,src in [(root/"stream-service.mjs",a.source_dir/"stream-service.mjs"),(root/"nt/nt-stream-adapter.js",a.source_dir/"nt-stream-adapter.js")]:
    if dst.exists(): raise SystemExit(f"Unexpected existing staged path: {dst}")
    dst.write_bytes(src.read_bytes())
anchor=b'<script src="app.js" defer></script>'
for f in (root/"nt/index.html",root/"nt/reader-lab.html"):
    data=f.read_bytes()
    if data.count(anchor)!=1:raise SystemExit(f"Unexpected native reader assembly: {f}")
    # Atomic replacement: staged previews may be hardlinked to prior releases.
    with tempfile.NamedTemporaryFile(dir=f.parent,prefix=".stream-stage-",delete=False) as t:
        name=Path(t.name)
        t.write(data.replace(anchor,b'<script src="nt-stream-adapter.js" defer></script>\n'+anchor,1))
    try:
        os.chmod(name,f.stat().st_mode & 0o777)
        os.replace(name,f)
    finally:
        name.unlink(missing_ok=True)
