#!/usr/bin/env python3
"""Compare chapter gzip and bounded gzip bundles; never change input files."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import re
import statistics
import time
import tracemalloc

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("data", type=Path, help="NT data directory containing book/chapter JSON")
    p.add_argument("--limit", type=int, default=4*1024*1024)
    args = p.parse_args()
    paths = sorted(f for f in args.data.glob("*/*.json") if re.fullmatch(r"\d+", f.stem))
    if len(paths) != 260:
        p.error(f"Expected 260 chapters, found {len(paths)}")
    if args.limit <= 0:
        p.error("Bundle limit must be positive")
    raw = [f.read_bytes() for f in paths]
    names = [f.relative_to(args.data).as_posix() for f in paths]
    def pack(batches):
        start = time.perf_counter()
        result = []
        index = {}
        for batch in batches:
            offset = 0
            for i in batch:
                index[i] = (len(result), offset, len(raw[i]))
                offset += len(raw[i])
            result.append(gzip.compress(b"".join(raw[i] for i in batch), compresslevel=6, mtime=0))
        seconds = time.perf_counter()-start
        for i, (part, offset, size) in index.items():
            assert gzip.decompress(result[part])[offset:offset+size] == raw[i], names[i]
        index_bytes = len(json.dumps({names[i]: v for i,v in index.items()}, separators=(",",":")).encode())
        times = []
        tracemalloc.start()
        for i in range(len(raw)):
            part, offset, size = index[i]
            start = time.perf_counter()
            json.loads(gzip.decompress(result[part])[offset:offset+size])
            times.append((time.perf_counter()-start)*1000)
        _, peak = tracemalloc.get_traced_memory()
        tracemalloc.stop()
        return dict(files=len(result), compressed_bytes=sum(map(len,result)), index_bytes=index_bytes,
                    build_seconds=round(seconds,3), median_decode_parse_ms=round(statistics.median(times),3),
                    p95_decode_parse_ms=round(sorted(times)[int(.95*len(times))-1],3),
                    peak_python_alloc_bytes=peak, max_compressed_part_bytes=max(map(len,result)),
                    exact_chapters_verified=len(index))
    bundles = []
    batch = []
    size = 0
    for i, data in enumerate(raw):
        if batch and (size+len(data)>args.limit or paths[i].parent != paths[batch[-1]].parent):
            bundles.append(batch)
            batch, size = [], 0
        batch.append(i)
        size += len(data)
    if batch:
        bundles.append(batch)
    times = []
    tracemalloc.start()
    for data in raw:
        start=time.perf_counter()
        json.loads(data)
        times.append((time.perf_counter()-start)*1000)
    _, peak=tracemalloc.get_traced_memory()
    tracemalloc.stop()
    print(json.dumps(dict(chapters=len(raw), raw_bytes=sum(map(len,raw)),
        source_sha256=hashlib.sha256(b"".join(hashlib.sha256(x).digest() for x in raw)).hexdigest(),
        baseline=dict(median_parse_ms=statistics.median(times),p95_parse_ms=sorted(times)[int(.95*len(times))-1],peak_python_alloc_bytes=peak),
        chapter_gzip=pack([[i] for i in range(len(raw))]), bounded_gzip=pack(bundles),
        note="Python CPU-only microbenchmark; excludes network, browser, caches and rendering. No source changes."), indent=2))

if __name__ == "__main__":
    main()
