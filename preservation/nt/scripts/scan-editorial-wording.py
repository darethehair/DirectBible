"""Read-only scan for editorial descriptions in NT running text."""
import json
import re
from pathlib import Path

PATTERN = re.compile(
    r"\b(?:fragment|ending|first part|attached article|with article|object marker|"
    r"question marker|extra letter|the pinned (?:text|Greek|Hebrew)|see (?:the )?notes?|"
    r"editorial (?:note|description)|(?:incomplete|unclear|damaged|supplied|irregular|"
    r"omitted|repeated) (?:word|name|form|text|verb|noun|conjunction|article|pronoun))\b"
    r"|[,\[(]\s*(?:damaged|fused|apparent corruption)\b"
    r"|\(\s*(?:stem|prefix|suffix|article|copula|conjunction|literal|supplied)\s*\)"
    r"|\b(?:transcription|source token|word order|grammatical marker|joined token|split token|untranslated fragment)\b",
    re.IGNORECASE,
)
def main():
    index = json.loads(Path("scripture-index.json").read_text())
    chapters = verses = 0
    layers = dict(dgt=0, literal=0, translit=0)
    hits = []
    for book, counts in index.items():
        for chapter, expected in enumerate(counts, 1):
            path = Path("data") / book / f"{chapter:02}.json"
            data = json.loads(path.read_text())
            records = data["verses"]
            assert len(records) == (expected if isinstance(expected, int) else len(expected)), path
            chapters += 1
            for v in records:
                verses += 1
                tr = v["alignment"]["translit"]
                assert isinstance(tr, list) and tr, (path, v["v"], "missing transliteration")
                # The alignment representation places separators in 'after'.
                roman = "".join(x["text"] + (x.get("after") or "") for x in tr)
                for key, value in (("dgt", v["dgt"]), ("literal", v["literal"]), ("translit", roman)):
                    assert isinstance(value, str) and value.strip(), (path, v["v"], key)
                    layers[key] += 1
                    matches = [m.group() for m in PATTERN.finditer(value)]
                    if matches:
                        hits.append(dict(book=book, chapter=chapter, verse=v["v"], layer=key, matches=matches, text=value))
    assert chapters == 260 and len(index) == 27, (chapters, len(index))
    report = dict(books=len(index), chapters=chapters, verses=verses, layers=layers, candidate_count=len(hits), candidates=hits)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    Path("editorial-scan-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
if __name__ == "__main__":
    main()
