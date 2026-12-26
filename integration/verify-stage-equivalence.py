#!/usr/bin/env python3
"""Fail closed unless the independently tested and final compressed stages match."""
import hashlib
import os
from pathlib import Path
import stat
import sys

def inventory(root):
    root=Path(root)
    if not root.is_dir() or root.is_symlink():
        raise ValueError(f"Invalid stage directory: {root}")
    result={}
    for p in sorted(root.rglob('*')):
        rel=p.relative_to(root).as_posix()
        info=p.lstat()
        mode=stat.S_IMODE(info.st_mode)
        if stat.S_ISDIR(info.st_mode):
            result[rel]=('dir',mode)
        elif stat.S_ISREG(info.st_mode):
            with p.open('rb') as f:
                result[rel]=('file',mode,info.st_size,hashlib.file_digest(f,'sha256').hexdigest())
        else:
            raise ValueError(f"Invalid stage entry {rel}: unexpected file kind")
    if not any(v[0]=='file' for v in result.values()):
        raise ValueError('Empty stage')
    return result

def check(a,b):
    x=inventory(a);y=inventory(b)
    different=sorted(k for k in x.keys()|y.keys() if x.get(k)!=y.get(k))
    if different:
        raise ValueError(f"Compressed stage mismatch: {len(different)} entries, first five: {different[:5]}")
    return len([v for v in x.values() if v[0]=='file'])

if __name__=='__main__':
    if len(sys.argv)!=3:raise SystemExit('Usage: verify-stage-equivalence.py TESTED FINAL')
    print(f"Exact independently tested compressed stage agrees with final compressed tree: {check(*sys.argv[1:])} files.")
