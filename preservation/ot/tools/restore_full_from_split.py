#!/usr/bin/env python3
"""Reconstruct canonical monolith only when a full gate needs its certified predecessor."""
import argparse
import gzip
import hashlib
from pathlib import Path
import re
from prove_publication_delta import FIELDS, MAX_PART, canonical, filehash, read_index, require

def restore(index_path, expected, write):
    index, sha=read_index(index_path)
    require(sha==expected,"certified index checksum differs")
    metadata=index["metadata"]
    require(not (set(metadata)&set(FIELDS)),"metadata overlaps canonical fields")
    write(b'{')
    for i,key in enumerate(sorted([*metadata,*FIELDS])):
        write((b',' if i else b'')+canonical(key)+b':')
        if key in metadata:
            write(canonical(metadata[key]))
            continue
        write(b'[')
        for n,part in enumerate(index["parts"][key]):
            name=part["file"]
            h=re.fullmatch(key+r"-([0-9a-f]{64})\.json\.gz",name)
            require(h is not None,"invalid content-addressed part")
            p=index_path.parent/name
            require(filehash(p)==h[1],"predecessor part checksum mismatch")
            with gzip.open(p,"rb") as f:
                raw=f.read(MAX_PART+1)
            require(len(raw)<=MAX_PART and raw.startswith(b'[') and raw.endswith(b']'),
                    "invalid certified array container")
            if n:write(b',')
            write(memoryview(raw)[1:-1])
        write(b']')
    write(b'}\n')

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("index",type=Path)
    p.add_argument("sha256")
    p.add_argument("--output",type=Path)
    a=p.parse_args()
    if a.output:
        with a.output.open("xb") as f:
            restore(a.index,a.sha256,f.write)
    else:
        h=hashlib.sha256()
        restore(a.index,a.sha256,h.update)
        print(h.hexdigest())
