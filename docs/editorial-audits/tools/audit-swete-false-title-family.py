#!/usr/bin/env python3
"""Read-only replay of the original 120 Swete false-title family adjudications."""
from collections import Counter
from pathlib import Path
import argparse
import gzip
import hashlib
import json

def require(condition, label):
    if not condition:
        raise ValueError(label)

def replay(staged, evidence):
    corpus = staged / 'ot' / 'corpus'
    doc = json.loads(evidence.read_text(encoding='utf-8'))
    rows = doc['records']
    require(len(rows) == len({r['id'] for r in rows}) == 120, '120 unique source IDs')
    wanted = {r['native']: [] for r in rows}
    for r in rows:
        require(r['native'].startswith(('lxx/swete/', 'lxx/swete-old-greek/Dan/')) and r['id'].startswith(r['native'] + '/src/'), r['id'])
        wanted[r['native']].append(r)
    books = {v.split('/')[2] for v in wanted}
    seen = set()
    counts = Counter()
    index = json.loads((corpus / 'index.json').read_bytes())
    for item in index['parts']['verses']:
        if item['book'] not in books:
            continue
        filename = item['file']
        require(Path(filename).name == filename, filename)
        data = (corpus / filename).read_bytes()
        digest = hashlib.sha256(data).hexdigest()
        require(filename == f'verses-{digest}.json.gz', filename)
        verses = json.loads(gzip.decompress(data))
        require(len(verses) == item['count'], filename)
        for v in verses:
            if v['id'] not in wanted:
                continue
            require(v['id'] not in seen, v['id'])
            seen.add(v['id'])
            for expected in wanted[v['id']]:
                matching = [(tok, c) for tok in v['source_tokens'] for c in tok['components']
                            if c['id'] == expected['id']]
                require(len(matching) == 1, expected['id'])
                tok, comp = matching[0]
                require(comp['parent_id'] == tok['id'] and
                        v['source_text'][comp['start']:comp['end']] == comp['surface'] ==
                        expected['surface'], expected['id'] + ': pinned surface')
                require(comp['lemma_id'] == expected['lemma'] and
                        comp['morphology'] == expected['morphology'], expected['id'] + ': labels')
                actual = ('withheld' if comp['lemma_id'] is None else
                          'retained' if comp['lemma_id'] == expected['tag'] else 'replaced')
                require(actual == expected['category'], expected['id'] + ': category')
                counts[actual] += 1
    require(seen == set(wanted), 'Missing native record')
    require(dict(counts) == doc['counts'] == {'withheld': 13, 'retained': 59, 'replaced': 48}, counts)
    return dict(sorted(counts.items()))

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('staged', type=Path)
    p.add_argument('evidence', type=Path)
    args = p.parse_args()
    print(json.dumps(replay(args.staged, args.evidence), sort_keys=True))
