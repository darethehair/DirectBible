"""Build a deterministic plain-text TBESG derivative for verified NT IDs."""
from pathlib import Path
from hashlib import sha1, sha256
from urllib.request import urlopen
from urllib.parse import quote
import html
import json
import re

ROOT = Path(__file__).resolve().parents[1]
REV = "5de0a47f35f0fc13dfe1430d104e5db8a4285f9c"
BLOB = "d61029c1f7aaaa629d272aa4bc2ba14678ede0de"
FILE = "Lexicons/TBESG - Translators Brief lexicon of Extended Strongs for Greek - STEPBible.org CC BY.txt"
URL = "https://raw.githubusercontent.com/STEPBible/STEPBible-Data/" + REV + "/" + quote(FILE)
CODE = re.compile(r"G\d{4,5}[A-Za-z]?")

def plain(s):
    # Retain all definition text and reference labels, not executable markup.
    s = re.sub(r"<br\s*/?>", "\n", s, flags=re.I)
    s = re.sub(r"<[^>]*>", "", s)
    return "\n".join(line.strip() for line in html.unescape(s).splitlines() if line.strip())

def build(raw, ids):
    if sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest() != BLOB:
        raise ValueError("Pinned TBESG Git blob mismatch")
    groups = {}
    specific = {}
    for line in raw.decode("utf-8-sig").splitlines():
        fields = line.split("\t")
        if len(fields) < 8 or not CODE.fullmatch(fields[0]):
            continue
        es, ds, us, lemma, roman, morph, gloss, definition = fields[:8]
        ds = ds.split()[0] if ds.split() else ""
        # Keep eStrong and dStrong separately. Never substitute a unified ID
        # or silently pick one person/sense from a shared Strong number.
        if not CODE.fullmatch(ds):
            ds = es
        if not lemma.strip() or not gloss.strip():
            continue
        row = [ds, lemma.strip(), roman.strip(), plain(gloss), plain(definition)]
        for table, key in ((groups, es), (specific, ds)):
            bucket = table.setdefault(key, [])
            if row not in bucket:
                bucket.append(row)
    entries = {}
    for code in sorted(ids):
        # Unsuffixed source IDs identify the traditional group, not one
        # disambiguated sense. Suffixed IDs require an exact match.
        rows = (groups.get(code) if code[-1].isdigit() else specific.get(code)) or []
        if not rows and code[-1].isalpha():
            rows = groups.get(code, [])
        if rows:
            entries[code] = rows
    missing = sorted(set(ids) - entries.keys())
    assert len(entries) > 4000, "Unexpectedly low coverage"
    assert any("λόγος" in __import__("unicodedata").normalize("NFC", r[1]) for r in entries["G3056"])
    assert entries["G0025"] and entries["G4516"]
    return {"schema": 1, "source": "STEP Bible / Tyndale House, Cambridge — TBESG",
            "revision": REV, "blob": BLOB, "sha256": sha256(raw).hexdigest(),
            "license": "CC BY 4.0", "entries": entries, "missing": missing}

if __name__ == "__main__":
    index = json.loads((ROOT / "concordance-index.json").read_text())
    ids = set(index["lexical"])
    with urlopen(URL, timeout=60) as response:
        raw = response.read()
    result = build(raw, ids)
    output = ROOT / "nt-lexicon.json"
    output.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"TBESG: {len(result['entries'])}/{len(ids)} verified lexical IDs; {output.stat().st_size:,} bytes; unmatched: {result['missing']}")
