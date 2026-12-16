#!/usr/bin/env python3
"""Read-only pre-publication history/rights evidence. No secret values in output."""
import hashlib
import io
import json
import os
import re
import subprocess
import tarfile
import urllib.request
from pathlib import Path

def git(*args):
    return subprocess.check_output(["git", *args])
def get(url, limit=32*1024*1024):
    with urllib.request.urlopen(url, timeout=30) as r:
        data=r.read(limit+1)
    if len(data)>limit:
        raise ValueError("Response exceeds audit size limit")
    return data

rules={
    "private-key": rb"-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----",
    "github-token": rb"\b(?:gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{70,255})\b",
    "aws-access-key": rb"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b",
    "google-api-key": rb"\bAIza[A-Za-z0-9_-]{35}\b",
    "slack-token": rb"\bxox[baprs]-[0-9A-Za-z-]{10,}\b",
    "openai-api-key": rb"\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,}\b",
    "credential-in-url": rb"https?://[^/\s:@]{1,100}:[^/\s@]{8,200}@[^/\s]+",
    "literal-secret-assignment": rb"(?i)(?:api[_-]?key|access[_-]?token|client[_-]?secret|password|passwd|secret[_-]?key)\s*[:=]\s*[\"'][A-Za-z0-9+/=_-]{16,200}[\"']"
}
patterns={k:re.compile(v) for k,v in rules.items()}
sensitive_path=re.compile(r"(?i)(?:^|/)(?:\.env(?:\.(?!example$|sample$|template$)[^/]+)?|id_(?:rsa|ed25519|ecdsa|dsa)|credentials(?:\.json|\.txt)?|secrets?\.(?:json|ya?ml|txt)|[^/]+\.(?:pem|p12|pfx|key))$")
source_path=re.compile(r"(?i)(?:rahlfs|ccat|catss|lxxm|tbesh|masoretica|sblgnt|tagnt|swete|htr|leningrad|alexandrinus)")
data_ext=re.compile(r"(?i)\.(?:json|jsonl|xml|tei|tsv|csv|txt|zip|gz|tar|mjs|sqlite|db)$")
restricted_marker=re.compile(rb"(?i)(?:CCAT|CATSS|Rahlfs|LXXM|Masoretica|TBESH)")
refs=git("for-each-ref","--format=%(refname) %(objectname)").decode().splitlines()
remote_refs=git("ls-remote","--refs","origin").decode().splitlines()
remote_heads=[line for line in remote_refs if "\trefs/heads/" in line or "\trefs/tags/" in line or ( "\trefs/pull/" in line and line.endswith("/head"))]
local_oids={line.split()[-1] for line in refs}
missing=[line.split("\t",1)[1] for line in remote_heads if line.split("\t",1)[0] not in local_oids]
objects={}
for line in git("rev-list","--objects","--all").decode("utf-8","surrogateescape").splitlines():
    oid, _, path=line.partition(" ")
    objects[oid]=path
rows=subprocess.check_output(["git","cat-file","--batch-check"],input=("\n".join(objects)+"\n").encode()).decode().splitlines()
hits=[]; source_candidates=[]; wasm=[]; suspicious_paths=[]; count=0; total=0
proc=subprocess.Popen(["git","cat-file","--batch"],stdin=subprocess.PIPE,stdout=subprocess.PIPE)
for row in rows:
    oid,typ,size=row.split()
    if typ!="blob":
        continue
    path=objects[oid]
    size=int(size); count+=1;total+=size
    if sensitive_path.search(path):
        suspicious_paths.append({"path":path,"blob":oid})
    if path.lower().endswith(".wasm") and "espeak" in path.lower():
        wasm.append({"path":path,"blob":oid,"bytes":size})
    proc.stdin.write((oid+"\n").encode());proc.stdin.flush()
    header=proc.stdout.readline()
    data=proc.stdout.read(size)
    assert len(data)==size and proc.stdout.read(1)==b"\n", "Git object read failed"
    found=[name for name,p in patterns.items() if p.search(data)]
    if found:
        hits.append({"path":path,"blob":oid,"rules":found})
    if data_ext.search(path) and (source_path.search(path) or ("/sources/" in path and restricted_marker.search(data))):
        if "/docs/" not in path and not path.endswith((".md","NOTICE.txt")):
            source_candidates.append({"path":path,"blob":oid,"bytes":size})
proc.stdin.close()
assert proc.wait()==0
# Commit-message scan, retaining only commit IDs and rule names.
log=git("log","--all","--format=%H%x00%B%x00").split(b"\0")
for i in range(0,len(log)-1,2):
    oid=log[i].strip().decode(errors="replace")
    found=[name for name,p in patterns.items() if p.search(log[i+1])]
    if found: hits.append({"commit":oid,"rules":found})
report={"audited_head":git("rev-parse","HEAD").decode().strip(),"refs":len(refs),
        "remote_refs_missing_from_local_tips":missing,"commits":int(git("rev-list","--all","--count")),
        "blobs":count,"uncompressed_blob_bytes":total,"potential_secret_matches":hits,
        "sensitive_paths":suspicious_paths,"rights_review_candidates":source_candidates,
        "historical_espeak_wasm":wasm,"scope":"reachable Git objects and commit messages, heuristic scan; not GitHub issue text, external artifacts, or proof of absence"}
# Compare the actual bundled eSpeak WASM to the exact published npm release.
try:
    npm=json.loads(get("https://registry.npmjs.org/espeak-ng/1.0.2"))
    tarbytes=get(npm["dist"]["tarball"])
    import base64
    assert npm["dist"]["integrity"]=="sha512-"+base64.b64encode(hashlib.sha512(tarbytes).digest()).decode()
    with tarfile.open(fileobj=io.BytesIO(tarbytes),mode="r:gz") as t:
        binaries={m.name:hashlib.sha256(t.extractfile(m).read()).hexdigest()
                  for m in t.getmembers() if m.isfile() and m.name.endswith(".wasm")}
    shipped={str(p):hashlib.sha256(p.read_bytes()).hexdigest()
             for p in Path("preservation/reader-baseline/nt/streaming-lab/assets").glob("espeak*.wasm")}
    npmhead=npm.get("gitHead")
    evidence={"npm_version":npm["version"],"license":npm.get("license"),"gitHead":npmhead,
              "npm_tarball_sha512_verified":True,"npm_wasm":binaries,"shipped_wasm":shipped,
              "matches_published_npm":bool(shipped) and all(h in binaries.values() for h in shipped.values()),
              "source_status":"exact underlying C source revision still requires identification"}
    if npmhead and re.fullmatch(r"[0-9a-f]{40}",npmhead):
        url="https://raw.githubusercontent.com/ianmarmour/espeak-ng.js/"+npmhead+"/README.md"
        readme=get(url).decode()
        evidence["pinned_wrapper_build_instructions"]=url
        evidence["build_instruction_lines"]=[l for l in readme.splitlines()
             if re.search(r"git clone|git checkout|emcc |emconfigure|emmake",l)]
    report["espeak"]=evidence
except Exception as e:
    report["espeak"]={"error":type(e).__name__,"detail":str(e)[:500]}
Path("publication-clearance-report.json").write_text(json.dumps(report,indent=2,ensure_ascii=True)+"\n")
print("History audit:",report["refs"],"refs,",report["commits"],"commits,",count,"unique blobs")
print("Review:",len(hits),"potential secret matches,",len(suspicious_paths),"sensitive filenames,",len(source_candidates),"source candidates,",len(missing),"missing remote ref tips")
print("eSpeak evidence:",json.dumps(report["espeak"],ensure_ascii=True))
print("Audit report produced. No publication approval or repository mutation performed.")
