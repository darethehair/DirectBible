#!/usr/bin/env python3
"""Stage the official OT reader by exact SHA-256, never accepting changed content."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256, file_digest
import json
import os
from pathlib import Path
import sys
import time
import urllib.request
from urllib.parse import quote

BASE = 'https://darethehair.github.io/DGTBible-OT/'
PIN = 'edc45dcd9c9eaa1b73f3e35df63eae6a16837652'

def main():
    manifest, where = map(Path, sys.argv[1:])
    meta = json.loads(manifest.read_text())
    if meta['revision'] != PIN:
        raise ValueError('unexpected pinned OT release')
    rows = list(meta['files'].items())
    where.mkdir(parents=True, exist_ok=True)

    def fetch(entry):
        name, digest = entry
        rel = Path(name)
        if rel.is_absolute() or any(part in ('..', '.') for part in rel.parts):
            raise ValueError(f'invalid manifest path: {name}')
        target = where / rel
        if target.is_file():
            with target.open('rb') as f:
                if file_digest(f, 'sha256').hexdigest() == digest:
                    return
        target.parent.mkdir(parents=True, exist_ok=True)
        for attempt in range(3):
            try:
                req = urllib.request.Request(BASE + quote(name), headers={'Accept-Encoding': 'identity'})
                with urllib.request.urlopen(req, timeout=24) as f:
                    data = f.read()
                if sha256(data).hexdigest() != digest:
                    raise ValueError(f'OT checksum mismatch: {name}')
                temporary = target.with_name(target.name + '.download')
                temporary.write_bytes(data)
                os.replace(temporary, target)
                return
            except (OSError, ValueError):
                if attempt == 2:
                    raise
                time.sleep(1 + 2 * attempt)

    # Reject extraneous files so a stale cached file cannot silently join the package.
    with ThreadPoolExecutor(max_workers=12) as pool:
        for _ in pool.map(fetch, rows):
            pass
    actual = {path.relative_to(where).as_posix() for path in where.rglob('*') if path.is_file()}
    if actual != set(meta['files']):
        raise ValueError('unexpected files in staged OT distribution')
    if json.loads((where/'version.json').read_text())['commit'] != PIN:
        raise ValueError('OT distribution revision mismatch')
    print(f'Verified {len(rows)} exact OT reader files at {PIN}')

if __name__ == '__main__':
    main()
