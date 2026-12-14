#!/usr/bin/env python3
"""Data-only provenance bound to a successful exact GitHub workflow artifact."""
import argparse
import hashlib
import json
from pathlib import Path
import platform
import re
import subprocess
import sys
import zlib

def runtime():
    return {
        "python": platform.python_version(),
        "python_implementation": platform.python_implementation(),
        "node": subprocess.check_output(["node","--version"], text=True).strip(),
        "zlib_compile": zlib.ZLIB_VERSION,
        "zlib_runtime": zlib.ZLIB_RUNTIME_VERSION,
        "byteorder": sys.byteorder,
    }

def build(commit, index, mode):
    if not re.fullmatch("[0-9a-f]{40}",commit):
        raise ValueError("expected full Git commit identity")
    return {"protocol":1,"commit":commit,"mode":mode,
            "runtime":runtime(),"index_sha256":hashlib.sha256(index.read_bytes()).hexdigest()}

if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("action",choices=["seal","check"])
    ap.add_argument("commit")
    ap.add_argument("index",type=Path)
    ap.add_argument("certificate",type=Path)
    ap.add_argument("--mode",choices=["full","incremental"])
    args=ap.parse_args()
    if args.action=="seal":
        if not args.mode:
            ap.error("mode is required when writing a verified seal")
        result=build(args.commit,args.index,args.mode)
        args.certificate.write_text(json.dumps(result,indent=2,sort_keys=True)+"\n",encoding="utf-8")
    else:
        # Caller must independently associate this certificate's parent artifact
        # with a successful official workflow on the exact verified predecessor.
        result=json.loads(args.certificate.read_bytes())
        if result.get("mode") not in ("full","incremental") or result!=build(args.commit,args.index,result.get("mode")):
            ap.exit(2,"Release certificate mismatch; require full verification.\n")
        print(result["index_sha256"])
