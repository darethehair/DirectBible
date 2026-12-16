#!/usr/bin/env python3
"""Patch a disposable streaming-lab copy. Never mutate preservation inputs."""
import argparse, hashlib, shutil
from pathlib import Path

PIN="9fdb771e5bfeec518ed7e9f7afc0f27985623a97"
HASH="1c8622bd1568bb4bfc987121baae32141535a3d78798ca47051967fcf6a3bc5e"
OLD_WASM_HASH="10d24bb7e4124e983aa9cd8cd96c52c8ea4b607d81956ec70846684e2827d532"
SOURCE=Path("preservation/reader-baseline/nt/streaming-lab")
OLD_WASM="espeak-ng-Dni-keDM.wasm"
OLD_URL="function Sn(){return" + chr(96) + "https://cdn.jsdelivr.net/npm/espeak-ng@1.0.2/dist/espeak-ng.wasm" + chr(96) + "}"
OLD_GLUE="var kn=s(((e,t)=>{t.exports={}})),An=c({default:()=>jn}),jn,Mn=o((()=>{"
OLD_END="async function zn(e,t="
NEW_CODE='''let Nn=/\\u200d/g,Pn=/([,.!?;:—–-]+)/,In=null;
async function Ln(e,t){
 if(!In){
  const m=await import(new URL("phonemizer-source-pinned.mjs",self.location.href).href);
  await m.list_voices("en");
  In=m.phonemize;
 }
}
async function Rn(e,t){
 if(!In)throw Error("phonemizer has not been loaded");
 return (await In(e,t)).join(" ").replace(Nn,"").replace(/\\s+/g," ").trim();
}
'''
def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def patch(destination,module,source=SOURCE):
    assert digest(module)==HASH,"unexpected replacement module"
    assert destination.resolve()!=SOURCE.resolve()
    assert destination.resolve()!=source.resolve()
    shutil.copytree(source,destination)
    assets=destination/"assets"
    old=assets/OLD_WASM
    worker=assets/"worker-CQgztgCF.js"
    if not old.exists():
        text=worker.read_text(encoding="utf-8")
        assert OLD_GLUE not in text and OLD_WASM not in text and NEW_CODE in text
        assert "phonemizer-source-pinned.mjs" in (assets/"index-DLKONtPI.js").read_text(encoding="utf-8")
        shutil.copyfile(module,assets/"phonemizer-source-pinned.mjs")
        write_notice(destination)
        return
    assert digest(old)==OLD_WASM_HASH
    s=worker.read_text(encoding="utf-8")
    assert s.count(OLD_GLUE)==1 and s.count(OLD_URL)==1
    start=s.index(OLD_GLUE)
    end=s.index(OLD_END,start)
    assert "espeak-ng-Dni-keDM.wasm" in s[start:end] and "async function Rn(e,t)" in s[start:end]
    # Remove the entire old compiled wrapper, not merely its invocation.
    s=s[:start]+NEW_CODE+s[end:]
    s=s.replace(OLD_URL,"")
    assert "espeak-ng@1.0.2" not in s and OLD_WASM not in s and "Mn()" not in s
    worker.write_text(s,encoding="utf-8")
    index=assets/"index-DLKONtPI.js"
    s=index.read_text(encoding="utf-8")
    assert s.count(OLD_WASM)==1
    # Existing configuration property is harmless; point it at the replacement.
    index.write_text(s.replace(OLD_WASM,"phonemizer-source-pinned.mjs"),encoding="utf-8")
    shutil.copyfile(module,assets/"phonemizer-source-pinned.mjs")
    old.unlink()
    write_notice(destination)

def write_notice(destination):
    notices=destination/"licenses"
    (notices/"espeak-replacement-source.txt").write_text(
      "eSpeak NG phonemizer replacement, GPL-3.0-or-later.\n"
      "Unmodified module from dimacurrentai/offline-speech revision "+PIN+".\n"
      "SHA-256 "+HASH+"\n"
      "Upstream eSpeak source: https://github.com/espeak-ng/espeak-ng/tree/890071ff30231883d761e4d59edabd6d69faf159\n"
      "Source archive: https://github.com/espeak-ng/espeak-ng/archive/890071ff30231883d761e4d59edabd6d69faf159.tar.gz\n"
      "Build script, wrapper, three patches, license and notices: https://github.com/dimacurrentai/offline-speech/tree/"+PIN+"\n"
      "Emscripten 7.0.0; see upstream build script for instructions and modifications.\n"
      "DirectBible changes only the independent worker integration.\n",encoding="utf-8")
    print("Replacement staged: old WASM and compiled glue removed from disposable lab.")
if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("destination",type=Path)
    p.add_argument("module",type=Path)
    a=p.parse_args()
    patch(a.destination,a.module)
