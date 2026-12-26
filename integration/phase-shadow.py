#!/usr/bin/env python3
"""Capture trial inputs/outputs for future verification reuse, never admission.

This file has NO restore, comparison, skip or publish path. A successful capture
is merely advisory and must never be used alone as a trusted receipt.
The caller bounds each capture and continues normally on capture failure.
"""
import argparse, hashlib, json, os, platform, re, stat, subprocess, sys, time
from pathlib import Path

def sha(path):
    with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()

def manifest(root):
    root=root.resolve(strict=True)
    result={}
    for p in sorted(root.rglob('*')):
        mode=p.lstat().st_mode
        if stat.S_ISDIR(mode):continue
        if not stat.S_ISREG(mode):raise ValueError('non-regular phase input')
        result[p.relative_to(root).as_posix()]={'sha256':sha(p),'bytes':p.stat().st_size,'mode':stat.S_IMODE(mode)}
    if not result:raise ValueError('empty stage')
    return result

def command(*args):
    return subprocess.check_output(args,text=True,timeout=4).strip()

def capture(phase,boundary,stage,output,workspace):
    started=time.monotonic()
    source=command('git','rev-parse','HEAD')
    if not re.fullmatch('[0-9a-f]{40}',source):raise ValueError('no Git source')
    if source!=os.environ.get('GITHUB_SHA'):raise ValueError('source mismatch')
    run=os.environ.get('GITHUB_RUN_ID','')
    attempt=os.environ.get('GITHUB_RUN_ATTEMPT','')
    if not run.isdecimal() or attempt!='1':raise ValueError('not an exact first attempt')
    stage_files=manifest(stage)
    # Whole Git input tree, not a narrow list of test files. The eventual
    # reuse verifier must independently authenticate the GitHub job and exact
    # workflow and prove actual phase input/output/test/runtime closure.
    git_tree=command('git','rev-parse','HEAD^{tree}')
    workflow_tree=command('git','rev-parse','HEAD:.github')
    env={k:os.environ.get(k,'') for k in ('ImageOS','ImageVersion','RUNNER_OS','RUNNER_ARCH','DIRECTBIBLE_TEST_LEVEL')}
    env.update(python=sys.version,platform=platform.platform(),node=command('node','--version'),playwright=command('node','-p','require("playwright/package.json").version'))
    # Deliberately not a complete closure: external traffic, browser/runtime
    # dependency bytes and other environment details still need proof.
    result=dict(schema=1,purpose='advisory-shadow-only',eligible=False,phase=phase,boundary=boundary,source=source,tree=git_tree,workflow_tree=workflow_tree,run=int(run),attempt=int(attempt),environment=env,stage=stage_files,elapsed_seconds=round(time.monotonic()-started,3))
    output.parent.mkdir(parents=True,exist_ok=True)
    tmp=output.with_suffix('.tmp');tmp.write_text(json.dumps(result,sort_keys=True,separators=(',',':'))+'\n');tmp.replace(output)
    print('Shadow '+phase+'/'+boundary+': '+str(len(stage_files))+' files, '+str(result['elapsed_seconds'])+' seconds')

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--phase',required=True,choices=('native-browser','compressed-browser'))
    p.add_argument('--boundary',required=True,choices=('before','after'))
    p.add_argument('--stage',required=True,type=Path)
    p.add_argument('--output',required=True,type=Path)
    a=p.parse_args();capture(a.phase,a.boundary,a.stage,a.output,Path.cwd())
if __name__=='__main__':main()
