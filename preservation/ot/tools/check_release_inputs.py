#!/usr/bin/env python3
"""Whitelist exact additive data files; any other change requires the full gate."""
import argparse
import re
import subprocess

def check(repo, before, after, slug, chapter, require_scope=False):
    def git(*args):
        return subprocess.check_output(["git","-C",repo,*args])
    for rev in (before,after):
        if not re.fullmatch("[0-9a-f]{40}",rev):
            raise ValueError("expected exact Git identity")
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*",slug) or chapter<1:
        raise ValueError("invalid chapter scope")
    raw=git("diff","--name-status","-z","--no-renames",before,after,"--").decode().split("\0")
    if raw[-1]:raise ValueError("invalid Git diff output")
    data_pattern=rf"pilot/{re.escape(slug)}-{chapter}-authoring-[1-9][0-9]*-[1-9][0-9]*\.json"
    test_path=f"pilot/demo/chapter-regressions/{slug}-{chapter}.mjs"
    scope_path=f"pilot/release-scope/{slug}-{chapter}.json"
    saw_scope=False
    docs={"CHECKPOINT.md","README.md","docs/assets/translation-progress.svg"}
    authored=[]
    if (len(raw)-1)%2:raise ValueError("invalid Git diff fields")
    for status,path in zip(raw[:-1:2],raw[1:-1:2]):
        if status=="A" and (path==test_path or path==scope_path or re.fullmatch(data_pattern,path)):
            require_regular=git("ls-tree",after,"--",path).decode().split()
            if not require_regular or require_regular[0]!="100644":
                raise ValueError(f"unexpected file type for {path}")
        if status=="M" and path in docs:continue
        if status=="A" and path==test_path:continue
        if status=="A" and path==scope_path:
            saw_scope=True
            continue
        if status=="A" and re.fullmatch(data_pattern,path):
            authored.append(path); continue
        raise ValueError(f"relevant or unclassified input changed: {status} {path}; run full gate")
    if len(authored)!=1:
        raise ValueError("not one independent additive chapter file")
    if require_scope and not saw_scope:
        raise ValueError("an independently checked native-reference scope is required")
    return authored[0]

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("repo")
    p.add_argument("before")
    p.add_argument("after")
    p.add_argument("slug")
    p.add_argument("chapter",type=int)
    p.add_argument("--require-scope",action="store_true")
    a=p.parse_args()
    try:
        print(check(a.repo,a.before,a.after,a.slug,a.chapter,a.require_scope))
    except (ValueError,subprocess.CalledProcessError) as err:
        p.exit(2,f"Incremental release inputs refused: {err}\n")
