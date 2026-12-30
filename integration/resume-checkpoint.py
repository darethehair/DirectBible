#!/usr/bin/env python3
"""Fail-closed same-run reader checkpoint; metadata only, no staged assets uploaded."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess

def require(ok, reason):
    if not ok:
        raise ValueError("Release checkpoint: " + reason)

def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def files(root):
    require(root.is_dir() and not root.is_symlink(), "missing or linked stage")
    result = {}
    for path in sorted(root.rglob("*")):
        st = path.lstat()
        require(not stat.S_ISLNK(st.st_mode), "symlink in stage: " + str(path))
        if stat.S_ISDIR(st.st_mode):
            continue
        require(stat.S_ISREG(st.st_mode), "nonregular stage file: " + str(path))
        result[path.relative_to(root).as_posix()] = {
            "sha256": digest(path), "bytes": st.st_size,
            "mode": stat.S_IMODE(st.st_mode)
        }
    require(bool(result), "empty stage")
    return result

def binding(source, run, attempt, repository, mode, visual, workflow):
    require(re.fullmatch("[0-9a-f]{40}", source), "invalid source")
    require(run.isdecimal() and int(run) > 0, "invalid run")
    require(attempt.isdecimal() and int(attempt) == 1, "producer must be first owner-authorized attempt")
    require(re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repository), "invalid repository")
    require(mode in {"full", "cold"} and visual in {"true", "false"}, "invalid authorized scope")
    require(workflow == ".github/workflows/reuse-readers.yml", "wrong workflow")
    return {"schema":1, "phase":"reader-editorial-epub-streaming-complete", "source":source,
            "run":run,"producerAttempt":attempt,"repository":repository,"mode":mode,"visual":visual,
            "workflow":workflow}

def snapshot(bind, stage, provenance, workflow_path):
    require(provenance.is_file() and not provenance.is_symlink(), "missing reader provenance")
    require(workflow_path.is_file() and not workflow_path.is_symlink(), "missing workflow")
    return {**bind, "workflowSHA256":digest(workflow_path), "stage":files(stage),
            "readerProvenanceSHA256":digest(provenance)}

def write_checkpoint(path, bind, stage, provenance, workflow):
    require(not path.exists(), "checkpoint already exists")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(snapshot(bind, stage, provenance, workflow), sort_keys=True,
                               separators=(",",":"))+"\n", encoding="utf-8")
    return digest(path)

def verify_checkpoint(path, expected, bind, stage, provenance, workflow):
    require(re.fullmatch("[0-9a-f]{64}", expected), "missing authenticated receipt hash")
    require(path.is_file() and not path.is_symlink(), "receipt missing or linked")
    require(digest(path) == expected, "receipt digest mismatch")
    saved = json.loads(path.read_text(encoding="utf-8"))
    actual = snapshot(bind,stage,provenance,workflow)
    require(saved.keys()==actual.keys(), "receipt schema mismatch")
    for key, value in actual.items():
        if key == "stage": continue
        require(saved[key] == value, "binding mismatch: "+key)
    old, new = saved["stage"], actual["stage"]
    missing = sorted(set(old)-set(new)); extra=sorted(set(new)-set(old))
    differing = sorted(k for k in old.keys()&new.keys() if old[k]!=new[k])
    require(not(missing or extra or differing),
            f"stage mismatch missing={missing[:8]} extra={extra[:8]} differing={differing[:8]}")
    return len(new)

def main():
    p=argparse.ArgumentParser()
    p.add_argument("action",choices=("write","verify"))
    p.add_argument("--receipt",required=True,type=Path)
    p.add_argument("--stage",default=Path("integrated"),type=Path)
    p.add_argument("--provenance",default=Path("reader-provenance.json"),type=Path)
    p.add_argument("--expected-sha256")
    p.add_argument("--producer-attempt",required=True)
    p.add_argument("--mode",required=True)
    p.add_argument("--visual",required=True)
    args=p.parse_args()
    source=os.environ["GITHUB_SHA"]
    require(subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip()==source,"checkout source mismatch")
    workflow=Path(".github/workflows/reuse-readers.yml")
    bind=binding(source,os.environ["GITHUB_RUN_ID"],args.producer_attempt,
                 os.environ["GITHUB_REPOSITORY"],args.mode,args.visual,workflow.as_posix())
    if args.action=="write":
        require(os.environ["GITHUB_RUN_ATTEMPT"]==args.producer_attempt,"wrong producing attempt")
        print(write_checkpoint(args.receipt,bind,args.stage,args.provenance,workflow))
    else:
        require(int(os.environ["GITHUB_RUN_ATTEMPT"])>=int(args.producer_attempt),"invalid consuming attempt")
        count=verify_checkpoint(args.receipt,args.expected_sha256 or "",bind,args.stage,args.provenance,workflow)
        print(f"Exact authenticated reader checkpoint matches all {count} staged files; continue only offline and packaging.")
if __name__=="__main__":
    main()
