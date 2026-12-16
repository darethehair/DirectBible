#!/usr/bin/env python3
"""Derive a minimal public website from the already verified private release."""
import hashlib, json, re, shutil, sys
from html.parser import HTMLParser
from pathlib import Path
site=Path(sys.argv[1]).resolve()
assert site.name=="DirectBible" and site.parent.name=="www"
assert (site/"release-manifest.json").is_file()
assert not (site/".git").exists()
source=json.loads((site/"release-manifest.json").read_text())
assert source["revision"]=="282620fa0473a3d2802d70d5a5d135510f5ee633"
def sha(p):
    with p.open("rb") as f:return hashlib.file_digest(f,"sha256").hexdigest()
def files():return {p.relative_to(site).as_posix():p for p in site.rglob("*") if p.is_file()}
before=files()
removed=set()
for path in ("nt/baseline","nt/data/authoring","nt/data/sources","nt/scripts","nt/streaming-lab-src"):
    folder=site/path
    assert folder.is_dir(),path
    removed.update(k for k in before if k.startswith(path+"/"))
    shutil.rmtree(folder)
assert len(removed)==766,len(removed)
for name in ("release-manifest.json","release.py","update.sh","nt/AGENTS.md","nt/ROADMAP.md"):
    (site/name).unlink()
    removed.add(name)
# Preserve the approved geometry and clarify its separate source/license.
ctx=site/"nt/geography/generated/context.json"
data=json.loads(ctx.read_text())
assert data["source"].startswith("Natural Earth")
data["source"] += "; Sea of Galilee geometry © OpenStreetMap contributors, ODbL 1.0"
data["geometryLicenses"]={"Natural Earth":"public domain","Sea of Galilee":"https://opendatacommons.org/licenses/odbl/1-0/"}
ctx.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n")
credits=site/"credits.html"
s=credits.read_text()
old="<p><strong>Draft notice:</strong> These credits describe the current release candidate. Repository-history clearance is separate.</p>"
assert s.count(old)==1
s=s.replace(old,"<p>This free study application is provided for personal, noncommercial use. Third-party material retains its individual license and attribution requirements. The development repository is private; the website does not distribute its Git history.</p>")
credits.write_text(s)
# Credits must resolve from the actual public tree.
class Links(HTMLParser):
    def handle_starttag(self,tag,attrs):
        if tag!="a":return
        href=dict(attrs).get("href","")
        if href and not href.startswith(("https://","http://","#")):
            assert (site/href.split("#")[0]).is_file(),href
Links().feed(s)
after=files()
assert set(after)==set(before)-removed
allowed={"credits.html","nt/geography/generated/context.json"}
for name,p in after.items():
    if name not in allowed:
        assert sha(p)==source["files"][name],name
    assert not p.is_symlink(),name
    assert not re.search(r"(?:^|/)(?:\.git|\.env|id_rsa|id_ed25519)(?:/|$)",name),name
    assert not name.endswith(("espeak-ng-Dni-keDM.wasm",".pyc")),name
assert sha(site/"nt/streaming-lab/assets/phonemizer-source-pinned.mjs")=="1c8622bd1568bb4bfc987121baae32141535a3d78798ca47051967fcf6a3bc5e"
assert sha(site/"nt/streaming-lab/licenses/source/espeak-ng-source.tar.gz")=="5da62c4d6af424cf8236dd4952326f28b328eb37c83f423a1c889435a97b5bc8"
assert sha(site/"nt/streaming-lab/licenses/source/offline-speech-build-source.tar.gz")=="2db25df1eb8bfe39e515d9004da558d7932c4721dc4ede4216fecb0dcc784436"
assert (site/".nojekyll").is_file()
assert len(list((site/"nt/data").glob("*/*.json.gz")))==260
size=sum(p.stat().st_size for p in after.values())
assert size<1024**3
print(json.dumps({"verified_release":source["revision"],"files":len(after),"bytes":size,"excluded":len(removed),"unchanged":len(after)-len(allowed),"credits_links":"pass"}))
