#!/usr/bin/env python3
"""Install tested phonemizer and corresponding sources into disposable release."""
import hashlib, importlib.util, shutil, sys, tempfile, urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
spec=importlib.util.spec_from_file_location("replacement",ROOT/"tools/stage-espeak-replacement.py")
replacement=importlib.util.module_from_spec(spec)
spec.loader.exec_module(replacement)
UPSTREAM="890071ff30231883d761e4d59edabd6d69faf159"
UPSTREAM_SHA="5da62c4d6af424cf8236dd4952326f28b328eb37c83f423a1c889435a97b5bc8"
def download(url,path,sha=None):
    with urllib.request.urlopen(url,timeout=90) as r, path.open("wb") as f:
        shutil.copyfileobj(r,f)
    actual=replacement.digest(path)
    if sha and actual!=sha: raise ValueError(f"Checksum mismatch for {path.name}")
    print(path.name,actual,path.stat().st_size)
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
        download("https://github.com/dimacurrentai/offline-speech/archive/"+replacement.PIN+".tar.gz",sources/"offline-speech-build-source.tar.gz")
        base="https://raw.githubusercontent.com/dimacurrentai/offline-speech/"+replacement.PIN+"/"
        download(base+"LICENSE",sources/"OFFLINE-SPEECH-LICENSE.txt")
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
