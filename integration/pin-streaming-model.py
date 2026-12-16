#!/usr/bin/env python3
"""Pin the reviewed model URL in a disposable release, never authoring inputs."""
import argparse
from pathlib import Path
import re

REV = "110f5251188e9407b4f724acdd8b0dfd0b20692a"
OLD = "https://huggingface.co/thewh1teagle/pocket-tts-onnx/resolve/main/"
NEW = OLD.replace("/main/", "/" + REV + "/")

def pin(root):
    workers = sorted((root / "nt/streaming-lab/assets").glob("worker-*.js"))
    assert len(workers) == 1, "Unexpected streaming worker inventory"
    worker = workers[0]
    source = worker.read_text(encoding="utf-8")
    assert source.count(OLD) == 1, "Review streaming worker URL before pinning"
    # Keep the worker filename stable; the release is not yet publicly deployed.
    # Use atomic replacement to avoid modifying hardlinked staging inputs.
    temp = worker.with_suffix(".js.pin-tmp")
    temp.write_text(source.replace(OLD, NEW), encoding="utf-8")
    temp.replace(worker)
    # Update the parent reader's cache version when its release uses a precache.
    sw = root / "nt/sw.js"
    text = sw.read_text(encoding="utf-8")
    text, n = re.subn(r"(const CACHE='[^']+)';", r"\1-pin1';", text)
    assert n == 1, "Review NT cache version before applying model pin"
    # The cleanup pattern must recognize both pre-pin and pin caches.
    old = r"^dgtbible-v\d+(?:-aidbt-[0-9a-f]{16})?(?:-gzip1)?$"
    assert text.count(old) == 1, "Expected compressed release cache cleanup pattern"
    text = text.replace(old, old[:-1] + "(?:-pin1)?$")
    temp = sw.with_suffix(".js.pin-tmp")
    temp.write_text(text, encoding="utf-8")
    temp.replace(sw)
    print("Pinned streaming worker model revision:", REV)

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("release", type=Path)
    pin(p.parse_args().release)
