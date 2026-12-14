#!/usr/bin/env python3
"""Check chronological ranges against the protected verse inventory."""
from collections import Counter
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
REFERENCE = re.compile(r'([a-z0-9]+)(?::([1-9]\d*):([1-9]\d*)-([1-9]\d*):([1-9]\d*))?')


def validate(document, books):
    if document['version'] != 1 or not document['events']:
        raise ValueError('Unsupported or empty chronology')
    seen = Counter()
    ids = set()
    for event in document['events']:
        key = event['id']
        if not re.fullmatch(r'[a-z0-9-]+', key) or key in ids:
            raise ValueError(f'Duplicate or invalid event ID: {key}')
        ids.add(key)
        if not event['title'].strip() or not event['ranges']:
            raise ValueError(f'Missing heading or ranges: {key}')
        for ref in event['ranges']:
            match = REFERENCE.fullmatch(ref)
            if not match or match[1] not in books:
                raise ValueError(f'Unknown reference: {key}: {ref}')
            book = match[1]
            verses = books[book]
            first, last = 0, len(verses) - 1
            if match[2]:
                try:
                    first = verses.index((book, int(match[2]), int(match[3])))
                    last = verses.index((book, int(match[4]), int(match[5])))
                except ValueError as error:
                    raise ValueError(f'Nonexistent endpoint: {key}: {ref}') from error
            if first > last:
                raise ValueError(f'Reversed range: {key}: {ref}')
            seen.update(verses[first:last+1])
    missing = sorted(set(v for verses in books.values() for v in verses) - seen.keys())
    duplicates = sorted(verse for verse, count in seen.items() if count > 1)
    if missing or duplicates:
        raise ValueError(f'Missing verses: {missing}\nDuplicate verses: {duplicates}')
    return len(seen)


def main():
    books = {}
    index = json.loads((ROOT / 'scripture-index.json').read_text())
    for book, chapters in index.items():
        verses = []
        for chapter, span in enumerate(chapters, 1):
            data = json.loads((ROOT / f'data/{book}/{chapter:02}.json').read_text())
            actual = [verse['v'] for verse in data['verses']]
            expected = list(range(1, span + 1)) if isinstance(span, int) else span
            if actual != expected:
                raise ValueError(f'Scripture index drift: {book} {chapter}')
            verses.extend((book, chapter, verse) for verse in actual)
        books[book] = verses
    document = json.loads((ROOT / 'chronology/nt-v1.json').read_text())
    total = validate(document, books)
    print(f'Chronology verified: {total:,} verses, {len(books)} books, {len(document["events"])} units')


if __name__ == '__main__':
    try:
        main()
    except (ValueError, KeyError, TypeError) as error:
        sys.exit(str(error))
