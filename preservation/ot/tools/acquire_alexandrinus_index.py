"""Acquire approved Alexandrinus HTR coordinates, bounded by the facsimile scan inventory."""
import argparse
import hashlib
import json
import math
import re
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from build_alexandrinus_index import build, finite

BASE = "https://www.masoretica.org/htr/alexandrinus/"
ARCHIVE = "https://archive.org"
ITEM = "codex-alexandrinus"
RELEASE = 682

def get(url, missing=False):
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "DGTBible-OT/1.0 (authorized manuscript index acquisition)", "Accept": "*/*"})
            with urllib.request.urlopen(req, timeout=40) as response:
                data = response.read(12_000_001)
                if len(data) > 12_000_000:
                    raise ValueError("Response too large: " + url)
                return data
        except urllib.error.HTTPError as exc:
            if missing and exc.code in (404, 410):
                return None
            if exc.code not in (429, 500, 502, 503, 504) or attempt == 3:
                raise
            delay = exc.headers.get("Retry-After", "")
            time.sleep(max(5 * 2**attempt, min(120, int(delay)) if delay.isdigit() else 0))
        except (TimeoutError, urllib.error.URLError):
            if attempt == 3:
                raise
            time.sleep(5 * 2**attempt)

def scan_inventory():
    meta = json.loads(get(f"{ARCHIVE}/metadata/{ITEM}"))
    files = meta.get("files", [])
    scan = [f["name"] for f in files if f.get("name", "").endswith("_scandata.xml")]
    if len(scan) == 1:
        xml = ET.fromstring(get(f"{ARCHIVE}/download/{ITEM}/" + urllib.parse.quote(scan[0], safe="")))
        leaves = sorted({int(p.attrib["leafNum"]) for p in xml.iter() if p.tag.split("}")[-1] == "page" and "leafNum" in p.attrib})
        if leaves and 22 in leaves and 88 in leaves and len(leaves) <= 2000:
            return leaves, scan[0]
    # Use the Archive's explicit image count only if the scan inventory is unavailable.
    m = meta.get("metadata", {})
    n = m.get("imagecount") or m.get("image_count")
    if n is None:
        candidates = [f.get("filecount") for f in files if f.get("name", "").endswith("_jp2.zip") and f.get("filecount")]
        if len(candidates) == 1:
            n = candidates[0]
    if n is not None and 89 <= int(n) <= 2000:
        return list(range(int(n))), "Internet Archive image count"
    raise RuntimeError("Could not establish a bounded facsimile scan inventory")

def clean_page(raw, page):
    d = json.loads(raw)
    report = d["_meta"]["report"]
    size = report["imageSize"]
    if d["page"] != page or report["page"] != page or report["manuscript"] != "alexandrinus" or len(size) != 2 or not all(finite(n) and n > 0 for n in size):
        raise ValueError("Unexpected page metadata: " + page)
    rejected = []
    good = {}
    for ref, entry in d["verses"].items():
        boxes = entry.get("z")
        if not re.fullmatch(r".+\|\d+\|\d+", ref) or not isinstance(boxes, list) or not boxes:
            rejected.append(ref)
            continue
        valid = True
        for box in boxes:
            if not isinstance(box, list) or len(box) != 4 or not all(finite(n) for n in box):
                valid = False
                break
            x, y, w, h = box
            if min(x,y) < 0 or min(w,h) <= 0 or x+w > 100.0001 or y+h > 100.0001:
                valid = False
                break
        if not valid:
            rejected.append(ref)
            continue
        good[ref] = {"z": boxes}
        if finite(entry.get("c")):
            good[ref]["c"] = entry["c"]
    d["verses"] = good
    return d, rejected

def main(output):
    output.mkdir(parents=True, exist_ok=True)
    leaves, inventory_source = scan_inventory()
    print(f"Scan inventory: {len(leaves)} leaves ({min(leaves)}–{max(leaves)}), from {inventory_source}", flush=True)
    missing, rejected, hashes, empty = [], {}, {}, []
    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp)
        for i, leaf in enumerate(leaves):
            page = f"n{leaf}"
            raw = get(f"{BASE}{page}.json?release={RELEASE}", missing=True)
            if raw is None:
                missing.append(page)
            else:
                data, invalid = clean_page(raw, page)
                hashes[page] = hashlib.sha256(raw).hexdigest()
                if invalid:
                    rejected[page] = invalid
                if not data["verses"]:
                    empty.append(page)
                (source / (page + ".json")).write_text(json.dumps(data), encoding="utf-8")
            if (i + 1) % 50 == 0:
                print(f"Scans checked: {i+1}/{len(leaves)}; JSON pages: {len(hashes)}; missing: {len(missing)}", flush=True)
            time.sleep(.5)
        pages = build(source)
    refs = {ref for p in pages for ref in p["verses"]}
    required = {"Genesis|1|1", "Genesis|2|1", "Exodus|1|1"}
    if not required <= refs or len(pages) < 3 or len(refs) < 32:
        raise RuntimeError("Acquired index did not preserve the confirmed discovery coverage")
    idx = output / "alexandrinus-index.mjs"
    idx.write_text(
        "// Derived verse-location index from Masoretica HTR (Idan Dershowitz).\n"
        "// DGTBible-specific permission granted 2026-12-06; see docs/OT-MANUSCRIPTS.md.\n"
        "export default " + json.dumps(pages, ensure_ascii=True, separators=(",", ":")) + ";\n",
        encoding="utf-8")
    report = {"source": BASE, "release_parameter": RELEASE, "inventory_source": inventory_source,
              "scans_checked": len(leaves), "json_pages": len(hashes), "indexed_pages": len(pages),
              "distinct_references": len(refs), "missing_pages": missing, "empty_pages": empty,
              "rejected_references_by_page": rejected, "source_sha256": hashes,
              "index_sha256": hashlib.sha256(idx.read_bytes()).hexdigest(),
              "coverage_note": "HTR coverage is incomplete; native verse references and crop accuracy remain experimental."}
    (output / "alexandrinus-coverage.json").write_text(json.dumps(report, indent=2, sort_keys=True)+"\n", encoding="utf-8")
    print(f"Validated {len(pages)} indexed pages, {len(refs)} distinct references; {len(missing)} missing pages, {sum(map(len,rejected.values()))} rejected entries.", flush=True)

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("output", type=Path)
    main(p.parse_args().output)
