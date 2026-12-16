#!/usr/bin/env python3
"""Check upstream streaming assets before adopting the candidate revision."""
import json
import re
from urllib.request import urlopen, Request
from urllib.parse import quote

REV = "110f5251188e9407b4f724acdd8b0dfd0b20692a"
BASE = "https://huggingface.co/thewh1teagle/pocket-tts-onnx/resolve/"
def get_json(url):
    with urlopen(url, timeout=30) as f:
        return json.load(f)

def main():
    for lang in ("en", "he"):
        path = BASE + REV + "/" + lang + "/"
        manifest = get_json(path + "manifest.json")
        current = get_json(BASE + "main/" + lang + "/manifest.json")
        assert manifest == current, f"{lang}: pinned and current manifests differ"
        assert isinstance(manifest["sampleRate"], int) and manifest["sampleRate"] > 0
        assert manifest["voices"] and all(isinstance(v, str) for v in manifest["voices"])
        for key in ("model", "assets"):
            filename = manifest[key]["file"]
            assert filename and not filename.startswith("/") and ".." not in filename.split("/")
            if key == "model":
                print(lang, key, "manifest digest:", repr(manifest[key]["sha256"]), flush=True)
                assert re.fullmatch(r"(?:sha256:)?(?:[a-fA-F0-9]{16}|[a-fA-F0-9]{64})", manifest[key]["sha256"]), "Unexpected cache identifier format"
            with urlopen(Request(path + quote(filename, safe="/"), method="HEAD"), timeout=30) as f:
                assert f.status == 200
        print(lang, manifest["sampleRate"], manifest["model"]["sha256"], manifest["voices"])
    print("Pinned and current manifests identical; required model/assets reachable. Manifest identifiers may be truncated; full integrity and inference testing still required.")
if __name__ == "__main__":
    main()
