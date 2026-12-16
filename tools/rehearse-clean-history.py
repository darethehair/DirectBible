#!/usr/bin/env python3
"""Rehearse current-input migration in an isolated checkout, never the live repository."""
import hashlib, importlib.util, json, shutil, subprocess, sys, tempfile
from pathlib import Path
root=Path(sys.argv[1]).resolve()
module=Path(sys.argv[2]).resolve()
assert root.name=="current" and root.parent.name.startswith("directbible-rehearsal-")
assert (root/".git").exists()
src=root/"preservation/reader-baseline/nt/streaming-lab"
spec=importlib.util.spec_from_file_location("patch",root/"tools/stage-espeak-replacement.py")
patcher=importlib.util.module_from_spec(spec);spec.loader.exec_module(patcher)
with tempfile.TemporaryDirectory(dir=root.parent) as td:
    new=Path(td)/"lab"
    patcher.patch(new,module,source=src)
    # The module is fetched with a fixed hash at release time; no generated
    # binary need be committed to the permanent authoring inputs.
    (new/"assets/phonemizer-source-pinned.mjs").unlink()
    (new/"licenses/espeak-replacement-source.txt").unlink()
    shutil.rmtree(src)
    shutil.move(new,src)
checks=root/"preservation/input-checksums.json"
old=json.loads(checks.read_text())
prefix="reader-baseline/nt/streaming-lab/"
new={k:v for k,v in old.items() if not k.startswith(prefix)}
for p in sorted(src.rglob("*")):
    if p.is_file():new[p.relative_to(root/"preservation").as_posix()]=hashlib.sha256(p.read_bytes()).hexdigest()
checks.write_text(json.dumps(new,indent=2,sort_keys=True)+"\n")
changed=sorted(k for k in old.keys()|new.keys() if old.get(k)!=new.get(k))
assert set(changed)=={prefix+"assets/espeak-ng-Dni-keDM.wasm",prefix+"assets/worker-CQgztgCF.js",prefix+"assets/index-DLKONtPI.js"},changed
# Continue to support old private inputs while transitioning, and accept
# only the already-patched worker in clean input trees.
p=root/"tools/stage-espeak-replacement.py"
s=p.read_text()
a='    assert digest(old)==OLD_WASM_HASH\n'
b='    worker=assets/"worker-CQgztgCF.js"\n'
assert s.count(a+b)==1
s=s.replace(a+b,b+'''    if not old.exists():
        text=worker.read_text(encoding="utf-8")
        assert OLD_GLUE not in text and OLD_WASM not in text and NEW_CODE in text
        assert "phonemizer-source-pinned.mjs" in (assets/"index-DLKONtPI.js").read_text(encoding="utf-8")
        shutil.copyfile(module,assets/"phonemizer-source-pinned.mjs")
        # Reuse the same notice generator below for both input formats.
        write_notice(destination)
        return
    assert digest(old)==OLD_WASM_HASH
''')
marker='    notices=destination/"licenses"\n'
assert s.count(marker)==1
s=s.replace(marker,'    write_notice(destination)\n\ndef write_notice(destination):\n'+marker)
p.write_text(s)
subprocess.run([sys.executable,str(root/"preservation/verify-inputs.py")],check=True,cwd=root)
# Verify the clean inputs can generate the same complete lab as before.
spec=importlib.util.spec_from_file_location("cleanpatch",p)
clean=importlib.util.module_from_spec(spec);spec.loader.exec_module(clean)
with tempfile.TemporaryDirectory(dir=root.parent) as td:
    dest=Path(td)/"release-lab"
    clean.patch(dest,module,source=src)
    assert (dest/"assets/phonemizer-source-pinned.mjs").is_file()
    assert not (dest/"assets/espeak-ng-Dni-keDM.wasm").exists()
    for n in ("worker-CQgztgCF.js","index-DLKONtPI.js"):
        subprocess.run(["node","--check",str(dest/"assets"/n)],check=True)
print("Rehearsed permanent input migration; only three preservation files changed:",changed)
