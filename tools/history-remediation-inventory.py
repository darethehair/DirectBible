#!/usr/bin/env python3
"""Inventory obsolete binary/glue blobs; never rewrite or push history."""
import hashlib,json,os,subprocess
from pathlib import Path
def git(*args):return subprocess.check_output(["git",*args])
WASM_SHA="10d24bb7e4124e983aa9cd8cd96c52c8ea4b607d81956ec70846684e2827d532"
GLUE=b"var kn=s(((e,t)=>{t.exports={}})),An=c({default:()=>jn}),jn,Mn=o((()=>{"
OLD_URL=b"https://cdn.jsdelivr.net/npm/espeak-ng@1.0.2/dist/espeak-ng.wasm"
objects={}
for line in git("rev-list","--objects","--all").decode(errors="surrogateescape").splitlines():
    oid,_,path=line.partition(" ")
    objects[oid]=path
rows=subprocess.check_output(["git","cat-file","--batch-check"],input=("\n".join(objects)+"\n").encode()).decode().splitlines()
matches=[]
proc=subprocess.Popen(["git","cat-file","--batch"],stdin=subprocess.PIPE,stdout=subprocess.PIPE)
for row in rows:
    oid,kind,size=row.split()
    if kind!="blob":continue
    size=int(size)
    proc.stdin.write((oid+"\n").encode());proc.stdin.flush()
    header=proc.stdout.readline()
    data=proc.stdout.read(size)
    assert len(data)==size and proc.stdout.read(1)==b"\n"
    reason=[]
    if data.startswith(b"\0asm") and hashlib.sha256(data).hexdigest()==WASM_SHA:reason.append("obsolete-WASM-exact")
    if GLUE in data and b"espeak-ng-Dni-keDM.wasm" in data:reason.append("obsolete-compiled-glue")
    elif data.startswith(b"\0asm") and "espeak" in objects[oid].lower():reason.append("other-espeak-WASM-review")
    if OLD_URL in data and "obsolete-compiled-glue" not in reason:reason.append("old-runtime-reference-review")
    if reason:matches.append({"oid":oid,"path":objects[oid],"bytes":size,"reason":reason})
proc.stdin.close()
assert proc.wait()==0
# A representative path is insufficient for rewrite planning: enumerate all
# historical paths carrying each flagged blob from the distinct commit trees.
wanted={m["oid"] for m in matches}
paths={oid:set() for oid in wanted}
trees=set(git("log","--all","--format=%T").decode().splitlines())
for tree in sorted(trees):
    for entry in git("ls-tree","-r","-z",tree).split(b"\0"):
        if not entry:continue
        meta,path=entry.split(b"\t",1)
        oid=meta.split()[-1].decode()
        if oid in wanted:paths[oid].add(path.decode(errors="surrogateescape"))
for m in matches:m["all_paths"]=sorted(paths[m["oid"]])
report={"scope":"all fetched branches/tags/pull heads; no ref writes or publication",
        "commit_count":int(git("rev-list","--all","--count")),"tree_count":len(trees),
        "matches":matches}
Path("espeak-history-remediation-report.json").write_text(json.dumps(report,indent=2,ensure_ascii=True)+"\n")
print("Historical binary and glue inventory:",json.dumps(report,ensure_ascii=True))
