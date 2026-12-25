#!/usr/bin/env python3
"""Install tested phonemizer and corresponding sources into disposable release."""
import hashlib, importlib.util, shutil, sys, tarfile, tempfile, time, urllib.error, urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
spec=importlib.util.spec_from_file_location("replacement",ROOT/"tools/stage-espeak-replacement.py")
replacement=importlib.util.module_from_spec(spec)
spec.loader.exec_module(replacement)
UPSTREAM="890071ff30231883d761e4d59edabd6d69faf159"
UPSTREAM_SHA="5da62c4d6af424cf8236dd4952326f28b328eb37c83f423a1c889435a97b5bc8"
BUILD_SOURCE_SHA="2db25df1eb8bfe39e515d9004da558d7932c4721dc4ede4216fecb0dcc784436"
BUILD_LICENSE_SHA="3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986"
def download(url,path,sha):
    # Brief, bounded retries for transient HTTP failures only, not checksum
    # mismatches or authorization failures. The outer gate still has its hard cap.
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url,timeout=90) as r, path.open("wb") as f:
                shutil.copyfileobj(r,f)
            break
        except urllib.error.HTTPError as exc:
            if exc.code not in (429,500,502,503,504) or attempt==2: raise
            print(f"Transient HTTP {exc.code} for {path.name}; retry {attempt+1}/2",flush=True)
            time.sleep((2,5)[attempt])
    actual=replacement.digest(path)
    if actual!=sha: raise ValueError(f"Checksum mismatch for {path.name}")
    print(path.name,actual,path.stat().st_size)
def copy_build_license(archive,path):
    # The previously verified build archive already contains this exact LICENSE.
    # Extract only the single regular file; never unpack arbitrary archive paths.
    if replacement.digest(archive)!=BUILD_SOURCE_SHA:
        raise ValueError("Build-source archive checksum mismatch")
    with tarfile.open(archive,"r:gz") as source:
        name="offline-speech-"+replacement.PIN+"/LICENSE"
        members=[m for m in source.getmembers() if m.name==name]
        if len(members)!=1 or not members[0].isfile():
            raise ValueError("Expected exactly one regular build-source LICENSE")
        with source.extractfile(members[0]) as f: data=f.read()
    if hashlib.sha256(data).hexdigest()!=BUILD_LICENSE_SHA:
        raise ValueError("Build-source LICENSE checksum mismatch")
    path.write_bytes(data)
    print(path.name,BUILD_LICENSE_SHA,path.stat().st_size)
def install(root):
    root=root.resolve()
    assert root!=ROOT and not root.is_relative_to(ROOT/"preservation")
    lab=root/"nt/streaming-lab"
    with tempfile.TemporaryDirectory(prefix="phonemizer-",dir=root.parent) as td:
        work=Path(td)
        module=work/"phonemizer.mjs"
        download("https://raw.githubusercontent.com/dimacurrentai/offline-speech/"+replacement.PIN+"/third_party/espeak-ng/phonemizer.js",module,replacement.HASH)
        new=work/"replacement"
        replacement.patch(new,module,source=lab)
        sources=new/"licenses/source"
        sources.mkdir()
        download("https://github.com/espeak-ng/espeak-ng/archive/"+UPSTREAM+".tar.gz",sources/"espeak-ng-source.tar.gz",UPSTREAM_SHA)
        archive=sources/"offline-speech-build-source.tar.gz"
        download("https://github.com/dimacurrentai/offline-speech/archive/"+replacement.PIN+".tar.gz",archive,BUILD_SOURCE_SHA)
        copy_build_license(archive,sources/"OFFLINE-SPEECH-LICENSE.txt")
        notice=new/"licenses/espeak-replacement-source.txt"
        with notice.open("a",encoding="utf-8") as f:
            f.write("\nDownload corresponding source and build materials from source/espeak-ng-source.tar.gz and source/offline-speech-build-source.tar.gz.\n")
            for p in sorted(sources.iterdir()):f.write(replacement.digest(p)+"  "+p.name+"\n")
        shutil.copyfile(ROOT/"tools/stage-espeak-replacement.py",sources/"directbible-integration.py")
        old=new/"licenses/espeak-ng"
        shutil.rmtree(old)
        html=new/"index.html"
        text=html.read_text(encoding="utf-8")
        text=text.replace('<a href="./licenses/">Runtime licenses</a>','<a href="../../credits.html">Sources and licenses</a> · <a href="./licenses/espeak-replacement-source.txt">eSpeak corresponding source</a>')
        html.write_text(text,encoding="utf-8")
        lab.rename(work/"old")
        try: new.rename(lab)
        except BaseException:
            (work/"old").rename(lab)
            raise
    print("Source-pinned streaming lab and corresponding-source archives installed.")
if __name__=="__main__":
    install(Path(sys.argv[1]))
