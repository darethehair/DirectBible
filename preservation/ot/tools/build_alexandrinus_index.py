"""Derive the DGTBible-only compact Alexandrinus index from acquired Masoretica pages."""
import argparse
import json
import math
import re
from pathlib import Path

def finite(x):
    return type(x) in (int, float) and math.isfinite(x)

def build(source):
    pages = []
    seen = set()
    for path in sorted(source.glob("n*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        pid = data["page"]
        report = data["_meta"]["report"]
        size = report["imageSize"]
        if (not re.fullmatch(r"n\d+", pid) or pid != path.stem or pid in seen
                or report["manuscript"] != "alexandrinus" or report["page"] != pid
                or len(size) != 2 or not all(finite(n) and n > 0 for n in size)):
            raise ValueError(f"Invalid page: {path}")
        seen.add(pid)
        verses = {}
        for ref, entry in sorted(data["verses"].items()):
            if not re.fullmatch(r".+\|\d+\|\d+", ref) or not entry.get("z"):
                continue
            for box in entry["z"]:
                if len(box) != 4 or not all(finite(n) for n in box):
                    raise ValueError(f"Invalid rectangle: {pid} {ref}")
                x, y, w, h = box
                if x < 0 or y < 0 or w <= 0 or h <= 0 or x+w > 100.0001 or y+h > 100.0001:
                    raise ValueError(f"Out-of-bounds rectangle: {pid} {ref}")
            v = {"z": entry["z"]}
            if finite(entry.get("c")):
                v["c"] = entry["c"]
            verses[ref] = v
        if verses:
            pages.append({"page": pid, "imageSize": size, "verses": verses})
    if not pages:
        raise ValueError("No usable Alexandrinus pages")
    return sorted(pages, key=lambda p: int(p["page"][1:]))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    pages = build(args.source)
    args.output.write_text(
        "// Derived verse-location index from Masoretica HTR (Idan Dershowitz).\n"
        "// DGTBible-specific permission granted 2026-12-06; see docs/OT-MANUSCRIPTS.md.\n"
        "export default " + json.dumps(pages, ensure_ascii=True, separators=(",", ":")) + ";\n",
        encoding="utf-8")
    print(f"{len(pages)} pages, {len({ref for p in pages for ref in p['verses']})} distinct references")
