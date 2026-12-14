"""Derive word counts from reviewed DGT English without writing Scripture files."""
import json
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
index = json.loads((root / 'scripture-index.json').read_text())
words = re.compile(r"[^\W\d_]+(?:['’\-][^\W\d_]+)*", re.UNICODE)
counts = {}
for slug, chapters in index.items():
    counts[slug] = []
    for chapter in range(1, len(chapters) + 1):
        path = root / f'data/{slug}/{chapter:02}.json'
        verses = json.loads(path.read_text())['verses']
        counts[slug].append([len(words.findall(verse['dgt'])) for verse in verses])
payload = '\n'.join(['{', ',\n'.join(f'  {json.dumps(slug)}:{json.dumps(value, separators=(",", ":"))}' for slug, value in counts.items()), '}'])
(root / 'chronology/nt-word-counts.json').write_text(payload + '\n')
