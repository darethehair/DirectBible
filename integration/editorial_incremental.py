"""Opt-in development-only OT editorial verification. Never a release receipt.

Compare two independently staged trees; require the predecessor's exact,
both-width local pass and an independently reviewed inventory of changed rows.
Unknown scope runs the original full browser suite instead.
"""
import argparse
import gzip
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager

HERE = Path(__file__).resolve().parent
REF = re.compile(r"(?:mt/wlc|lxx/swete(?:-[a-z-]+)?)/[A-Za-z0-9]+/[0-9]+/[0-9]+[A-Za-z]?(?:/p[1-9][0-9]*)?")
CHUNK = re.compile(r"verses-([0-9a-f]{64})\.json\.gz")
MAX_ROWS = 50
REVIEWED_PATH = "integration/incremental-editorial-reviewed.json"
BROWSER_SHA256 = "d77a5b9762cc763cdff02a18a62d0cff51064c07c9c3bd1ac1db6ceb5dfafa4b"
ALLOWED_EDITS = {"integration/prose-duplicate-corrections.json",
                 "integration/reviewed-prose-corrections.json"}
INDEX = "ot/corpus/index.json"
SW = "ot/sw.js"
PROVENANCE = "editorial-provenance.json"

class FullRequired(ValueError):
    pass

def require(ok, reason):
    if not ok:
        raise FullRequired(reason)

def digest(data):
    return hashlib.sha256(data).hexdigest()

def unique(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "duplicate JSON key")
        result[key] = value
    return result

def decode(data):
    return json.loads(data, object_pairs_hook=unique)

def row_digest(row):
    return digest(json.dumps(row, sort_keys=True, ensure_ascii=False,
                             separators=(",", ":"), allow_nan=False).encode())

def inventory(root):
    require(root.is_dir() and not root.is_symlink(), "missing or symlinked tree")
    files = {}
    for p in sorted(root.rglob("*")):
        require(not p.is_symlink(), "symlinked staged input")
        if p.is_file():
            with p.open("rb") as f:
                files[p.relative_to(root).as_posix()] = hashlib.file_digest(f, "sha256").hexdigest()
        else:
            require(p.is_dir(), "unknown staged input")
    return files

def index(root):
    data = decode((root / INDEX).read_bytes())
    parts = data["parts"]["verses"]
    require(isinstance(parts, list) and parts, "invalid verse index")
    names = [p["file"] for p in parts]
    require(len(set(names)) == len(names) and all(CHUNK.fullmatch(n) for n in names),
            "unknown content-addressed part")
    return data, parts

def rows(root, part):
    name = part["file"]
    raw = (root / "ot/corpus" / name).read_bytes()
    require(digest(raw) == CHUNK.fullmatch(name)[1], "chunk digest mismatch")
    values = decode(gzip.decompress(raw))
    require(isinstance(values, list) and len(values) == part["count"], "chunk count changed")
    require(all(isinstance(r, dict) and REF.fullmatch(r["id"]) for r in values),
            "unsupported native reference")
    return values

def normalize_sw(root, parts):
    body = (root / SW).read_text()
    for i, p in enumerate(parts):
        name = "corpus/" + p["file"]
        require(body.count(name) == 1, "unknown service worker dependency")
        body = body.replace(name, f"corpus/<verse-part-{i}>")
    # Only normalize the verified generated cache suffix, not arbitrary code.
    expected = digest((root / INDEX).read_bytes())[:16]
    old = "-aidbt-" + expected
    require(body.count(old) == 1, "unverified cache suffix")
    return body.replace(old, "-aidbt-<index>")

def plan(before, after, expected):
    a, b = inventory(before), inventory(after)
    ai, ap = index(before)
    bi, bp = index(after)
    require(len(ap) == len(bp), "verse partition changed")
    exempt = {INDEX, SW, PROVENANCE}
    exempt |= {"ot/corpus/" + p["file"] for p in ap + bp}
    # The staging pipeline retains original chunks. Do not ignore a changed
    # file at the same content-addressed name or removal of a shared part.
    require(all(a[k] == b[k] for k in (a.keys() & b.keys()) & exempt
                if k not in (INDEX, SW, PROVENANCE)), "shared chunk mutated")
    require({k:v for k,v in a.items() if k not in exempt} ==
            {k:v for k,v in b.items() if k not in exempt}, "shared or NT input changed")
    changes = {}
    all_ids = set()
    for x, y in zip(ap, bp, strict=True):
        require({k:v for k,v in x.items() if k != "file"} ==
                {k:v for k,v in y.items() if k != "file"}, "part layout changed")
        # Verify every indexed part and count, including unchanged parts.
        old, new = rows(before, x), rows(after, y)
        require([r["id"] for r in old] == [r["id"] for r in new], "native verse inventory changed")
        for r, s in zip(old, new, strict=True):
            ref = r["id"]
            require(ref not in all_ids, "duplicate native verse")
            all_ids.add(ref)
            if r == s:
                continue
            # Source identity, verse navigation and other record fields are
            # not eligible for this initial pilot. Metadata edits fall back.
            allowed = {"layers", "edges", "accounting"}
            require({k:v for k,v in r.items() if k not in allowed} ==
                    {k:v for k,v in s.items() if k not in allowed}, "source or metadata changed")
            require(set(r["layers"]) == set(s["layers"]) and
                    all(r["layers"][k] == s["layers"][k] for k in r["layers"]
                        if k not in ("direct", "literal")), "non-English layer changed")
            changes[ref] = {"before": row_digest(r), "after": row_digest(s)}
            require(len(changes) <= MAX_ROWS, "batch exceeds development limit")
        x["file"] = y["file"] = "<verified>"
    require(ai == bi, "navigation, correspondence or other index data changed")
    require(normalize_sw(before, index(before)[1]) == normalize_sw(after, index(after)[1]),
            "service worker code changed")
    require(changes and changes == expected, "missing or mismatched independent reviewed row inventory")
    return set(changes)

# All case tables actually iterated by editorial-browser.py. Unmapped inline,
# NT and extra control assertions stay in execution. Full mode never filters.
TABLES = {
    "SCOPED_ARTICLES_AND_DATIVE_CASES": "key",
    "DURATION_LINK_CASES": "key",
    "RECIPROCAL_LINK_CASES": "key",
    "COMPOUND_NUMBER_LINK_CASES": "key",
    "PARTIAL_FINITE_VERB_CASES": "key",
    "SWETE_VERB_PERSON_CASES": 1,
    "SWETE_EAR_CASES": "ref",
    "SWETE_FOOT_CASES": "ref",
    "OT_DIRECT_STACK_CASES": "key",
    "SWETE_GRAMMAR_METADATA_CASES": "ref",
    "SWETE_LOOKUP_CASES": 1,
    "OT_GROUP_CASES": 1,
    "CASES": 1,
}

def select_tables(namespace, refs):
    filtered, covered = {}, set()
    for name, key in TABLES.items():
        table = namespace[name]
        if key == "key":
            require(isinstance(table, dict), "unknown case table")
            filtered[name] = {k:v for k,v in table.items() if k in refs}
            covered.update(filtered[name])
        else:
            require(isinstance(table, list), "unknown case table")
            def ref(row):
                return row[key]
            require(all(isinstance(ref(row),str) and REF.fullmatch(ref(row)) for row in table),
                    "unknown case reference")
            filtered[name] = [row for row in table if ref(row) in refs]
            covered.update(ref(row) for row in filtered[name])
    require(refs <= covered, "changed native verse has no mapped regression")
    return filtered

def browser_parts():
    path = HERE / "editorial-browser.py"
    require(digest(path.read_bytes()) == BROWSER_SHA256, "browser dependency mapping requires review")
    source = path.read_text()
    boundary = "\nwith sync_playwright() as w:\n"
    require(source.count(boundary) == 1, "unknown browser suite structure")
    prefix, rest = source.split(boundary)
    # Require audited suite revision: a changed suite must get new baseline proof.
    ns = {"__file__": str(path), "__name__": "__incremental__"}
    exec(compile(prefix, str(path), "exec"), ns)
    return ns, boundary + rest

def verify_module():
    spec = importlib.util.spec_from_file_location("editorial_verification", HERE / "editorial-verification.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

@contextmanager
def serve(root):
    with tempfile.TemporaryDirectory() as tmp:
        url = Path(tmp) / "url"
        with open(Path(tmp) / "http.log", "w") as log:
            proc = subprocess.Popen([sys.executable, str(HERE / "ci-http.py"),
                                     str(root.resolve()), str(url)], stdout=log, stderr=log)
            prior = os.environ.get("DIRECTBIBLE_URL")
            try:
                for _ in range(100):
                    if proc.poll() is not None:
                        raise RuntimeError("candidate HTTP server exited")
                    if url.is_file() and url.stat().st_size:
                        os.environ["DIRECTBIBLE_URL"] = url.read_text()
                        yield
                        return
                    time.sleep(.1)
                raise RuntimeError("candidate HTTP server not ready")
            finally:
                proc.terminate()
                proc.wait()
                if prior is None:
                    os.environ.pop("DIRECTBIBLE_URL", None)
                else:
                    os.environ["DIRECTBIBLE_URL"] = prior

def repository_scope(base, candidate):
    """An independently checked, committed, data-only delta; no untracked code."""
    require(all(re.fullmatch(r"[0-9a-f]{40}", sha) for sha in (base, candidate)),
            "exact predecessor and candidate commit required")
    def git(*args):
        return subprocess.check_output(["git", "-C", str(HERE.parent), *args])
    require(git("rev-parse", "HEAD").decode().strip() == candidate, "candidate is not checked out")
    require(not git("status", "--porcelain", "--untracked-files=no"), "tracked checkout is dirty")
    subprocess.run(["git", "-C", str(HERE.parent), "merge-base", "--is-ancestor", base, candidate],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    delta = git("diff", "--name-status", "-z", "--no-renames", base, candidate).decode().split("\0")
    require(delta[-1] == "" and len(delta) > 1 and len(delta) % 2 == 1, "invalid committed delta")
    pairs = list(zip(delta[::2], delta[1::2]))
    require(any(status == "M" and path in ALLOWED_EDITS for status,path in pairs),
            "no eligible editorial data changes")
    require(all((status == "M" and path in ALLOWED_EDITS) or
                (status in ("A","M") and path == REVIEWED_PATH)
                for status,path in pairs), "shared, new or unsupported repository input changed")

def run(args):
    with serve(args.after):
        run_checks(args)

def prepare(args):
    mod = verify_module()
    require(not args.full, "explicit book boundary / release / forced full")
    repository_scope(args.base_revision, args.candidate_revision)
    require(args.before.resolve() != args.after.resolve(), "same staged tree")
    fingerprint = mod.fingerprint(args.before)
    require(mod.check(args.baseline_marker, fingerprint),
            "no exact both-width predecessor evidence in this environment")
    marker = decode(args.baseline_marker.read_bytes())
    require(marker == {"schema":1,"digest":fingerprint,"passed_widths":[1280,390]} and
            type(marker["schema"]) is int and all(type(w) is int for w in marker["passed_widths"]),
            "malformed predecessor marker")
    require(args.reviewed.resolve() == (HERE.parent / REVIEWED_PATH).resolve(), "review inventory must be committed")
    candidate_snapshot = inventory(args.after)
    expected = decode(args.reviewed.read_bytes())
    refs = plan(args.before, args.after, expected)
    ns, body = browser_parts()
    require(candidate_snapshot == inventory(args.after), "candidate changed during preflight")
    return refs, ns, body, select_tables(ns, refs)

SCOPE_ERRORS = (FullRequired, OSError, ValueError, KeyError, TypeError, ImportError,
                RuntimeError, SyntaxError, IndexError, AttributeError, subprocess.CalledProcessError)

def run_checks(args):
    os.environ.pop("DIRECTBIBLE_EDITORIAL_WIDTH", None)
    try:
        refs, ns, body, filtered = prepare(args)
    except SCOPE_ERRORS as exc:
        if getattr(args, "require_targeted", False):
            raise FullRequired("targeted preflight changed; full workflow required") from exc
        print("FULL editorial fallback:", exc, flush=True)
        # Deliberately write no reusable pass marker; this is a development run.
        subprocess.run([sys.executable, "-u", str(HERE / "editorial-browser.py")], check=True)
        return
    print("TARGETED development only:", sorted(refs), flush=True)
    ns.update(filtered)
    snapshot = inventory(args.after)
    exec(compile(body, str(HERE / "editorial-browser.py"), "exec"), ns)
    require(snapshot == inventory(args.after), "candidate changed during browser checks")
    print("Targeted desktop and mobile checks passed; full release gate pending.", flush=True)

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("before", type=Path)
    p.add_argument("after", type=Path)
    p.add_argument("baseline_marker", type=Path)
    p.add_argument("reviewed", type=Path)
    p.add_argument("--base-revision", required=True)
    p.add_argument("--candidate-revision", required=True)
    p.add_argument("--full", action="store_true")
    p.add_argument("--preflight", action="store_true")
    p.add_argument("--require-targeted", action="store_true")
    args = p.parse_args()
    if args.preflight:
        try:
            refs, *_ = prepare(args)
            print("Eligible targeted development:", sorted(refs), flush=True)
        except SCOPE_ERRORS as exc:
            print("FULL required:", exc, flush=True)
            sys.exit(1)
    else:
        run(args)

if __name__ == "__main__":
    main()
