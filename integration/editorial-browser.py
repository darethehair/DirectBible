"""One-time exact A/B driver for the isolated editorial benchmark branch.

Never merge this driver to main or use it in a publication run.
"""
from hashlib import sha1, sha256, file_digest
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from time import perf_counter

REF = "refs/heads/dot/editorial-browser-comparison"
BASELINE_BLOB = "1ed93480c2d2d781d5ee0b9a1a85cf30832bc0dc"
COUNTS = {"1280": 779, "390": 779}
HERE = Path(__file__).resolve().parent
TREE = HERE.parent / "integrated"

if os.getenv("GITHUB_ACTIONS") != "true" or os.getenv("GITHUB_REF") != REF:
    raise SystemExit("This benchmark may only run on its isolated comparison branch")
if not os.getenv("DIRECTBIBLE_URL"):
    raise SystemExit("The workflow must supply the isolated loopback test server")

def fingerprint():
    digest=sha256()
    for file in sorted(TREE.rglob("*")):
        if file.is_symlink():
            raise ValueError(f"Unexpected link in staged tree: {file.relative_to(TREE)}")
        if file.is_file():
            path=file.relative_to(TREE).as_posix().encode()
            digest.update(len(path).to_bytes(8,"big"))
            digest.update(path)
            with file.open("rb") as stream:
                digest.update(file_digest(stream,"sha256").digest())
    return digest.hexdigest()

def run(path, mode):
    print(f"EDITORIAL-BENCHMARK START {mode}",flush=True)
    start=perf_counter()
    lines=[]
    with subprocess.Popen([sys.executable,"-u",str(path)],stdout=subprocess.PIPE,
                          stderr=subprocess.STDOUT,text=True,encoding="utf-8") as proc:
        for line in proc.stdout:
            print(line,end="",flush=True)
            if line.startswith(("1280 ","390 ")):
                lines.append(line.rstrip("\n"))
        status=proc.wait()
    seconds=perf_counter()-start
    actual={w:sum(line.startswith(w+" ") for line in lines) for w in COUNTS}
    print("EDITORIAL-BENCHMARK RESULT "+json.dumps(dict(mode=mode,seconds=round(seconds,3),
              exit=status,counts=actual),sort_keys=True),flush=True)
    if status or actual!=COUNTS:
        raise SystemExit(f"Incomplete {mode} benchmark: exit {status}, observations {actual}")
    return lines,seconds

original=HERE/"editorial-browser-baseline.py"
pinned=original.read_bytes()
if sha1(f"blob {len(pinned)}\0".encode()+pinned).hexdigest()!=BASELINE_BLOB:
    raise SystemExit("Cold baseline differs from the released test")
if not (TREE/"editorial-provenance.json").is_file():
    raise SystemExit("No verified editorial stage")
before=fingerprint()
text=pinned.decode()
entry='  p.set_default_timeout(30000)'
if text.count(entry)!=1 or text.count("p.goto(")!=15:
    raise SystemExit("Unexpected released test layout")
# Newly edited content and dedicated lookup/deep links retain direct startup.
changed = (
    "34/23 34/28 38/13 39/9 39/11 42/3 43/4 43/25 44/2 "
    "56/2 56/4 56/5 56/6 56/7 56/8 56/9 56/11 56/12 "
    "58/1 58/2 58/4 58/8 58/10 58/11 58/12 58/13 58/17 58/18"
).split()
cold_refs=tuple(f"lxx/swete/Ps/{r}" for r in changed)
assert len(set(cold_refs))==28
warm=(
    'import runpy as _bench_runpy\n'
    'from pathlib import Path as _BenchPath\n'
    '_BenchmarkNavigator=_bench_runpy.run_path(str(_BenchPath(__file__).with_name("editorial-navigation.py")))["EditorialNavigator"]\n'
    +text.replace(entry,f'  nav=_BenchmarkNavigator(reuse=True,cold_refs={cold_refs!r})\n'+entry,1)
        .replace("p.goto(","nav.goto(p,")
        .replace("nav.goto(p,lookup_url,wait_until='domcontentloaded')",
                 "nav.goto(p,lookup_url,wait_until='domcontentloaded',force_cold=True)")
)
with tempfile.NamedTemporaryFile(mode="w",encoding="utf-8",suffix=".py",prefix=".editorial-warm-",dir=HERE) as temp:
    temp.write(warm)
    temp.flush()
    original_rows,cold_seconds=run(original,"cold")
    warm_rows,warm_seconds=run(Path(temp.name),"warm")
after=fingerprint()
if before!=after or original_rows!=warm_rows:
    raise SystemExit("Staged bytes or ordered fixture results differed")
print("EDITORIAL-BENCHMARK MATCH " + json.dumps(dict(
      commit=os.environ["GITHUB_SHA"],stage_sha256=before,observations=len(original_rows),
      cold_seconds=round(cold_seconds,3),warm_seconds=round(warm_seconds,3),
      reduction_percent=round(100*(cold_seconds-warm_seconds)/cold_seconds,2)),sort_keys=True),
      flush=True)
