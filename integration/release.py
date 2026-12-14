#!/usr/bin/env python3
"""Private DirectBible release manifest, installation and rollback tools."""
import argparse, hashlib, json, os, re, shutil, stat, subprocess, tempfile, zipfile
from pathlib import Path, PurePosixPath

REPO = "darethehair/DirectBible"
MANIFEST = "release-manifest.json"
SHA = re.compile(r"[0-9a-f]{40}")
REQUIRED = ("index.html", "nt/reader-lab.html", "ot/index.html",
            "nt/data/books.json", "ot/corpus/index.json",
            "editorial-provenance.json", "reader-provenance.json", "update.sh", "release.py")

def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def inventory(root):
    result = {}
    for p in sorted(root.rglob("*")):
        if p.is_symlink():
            raise ValueError("Symlink in release: " + str(p))
        if p.is_file() and p != root / MANIFEST:
            result[p.relative_to(root).as_posix()] = digest(p)
    return result

def manifest(root, revision):
    if not SHA.fullmatch(revision):
        raise ValueError("Expected full source commit SHA")
    files = inventory(root)
    if not all(p in files for p in REQUIRED):
        raise ValueError("Incomplete release")
    (root / MANIFEST).write_text(json.dumps(
        {"format": 1, "revision": revision, "files": files},
        sort_keys=True, indent=2) + "\n", encoding="utf-8")

def verify(root, revision=None):
    if (root / MANIFEST).is_symlink():
        raise ValueError("Symlinked manifest")
    m = json.loads((root / MANIFEST).read_text())
    if m.get("format") != 1 or not SHA.fullmatch(m.get("revision", "")):
        raise ValueError("Invalid release manifest")
    if revision is not None and m["revision"] != revision:
        raise ValueError("Unexpected source revision")
    if not all(p in m["files"] for p in REQUIRED) or inventory(root) != m["files"]:
        raise ValueError("Release inventory or checksum mismatch")
    return m

def unpack(archive, root):
    # GitHub archive contains one top-level directory; release ZIP may be flat.
    with zipfile.ZipFile(archive) as z:
        infos = z.infolist()
        if not infos or sum(i.file_size for i in infos) > 4 * 1024**3:
            raise ValueError("Invalid archive size")
        names = [PurePosixPath(i.filename) for i in infos]
        flat = any(p.as_posix() == MANIFEST for p in names)
        prefix = None if flat else names[0].parts[0]
        seen = set()
        for i, p in zip(infos, names):
            if p.is_absolute() or ".." in p.parts or "\\" in i.filename or not p.parts:
                raise ValueError("Unsafe archive path")
            if prefix is not None and p.parts[0] != prefix:
                raise ValueError("Unexpected archive prefix")
            mode = i.external_attr >> 16
            if stat.S_ISLNK(mode) or stat.S_IFMT(mode) not in (0, stat.S_IFREG, stat.S_IFDIR):
                raise ValueError("Unsupported archive entry")
            rel = Path(*p.parts[(1 if prefix else 0):])
            if rel == Path("."):
                if not i.is_dir():
                    raise ValueError("Unexpected archive entry")
                continue
            dest = root / rel
            if i.is_dir():
                dest.mkdir(parents=True, exist_ok=True)
                continue
            if rel in seen:
                raise ValueError("Duplicate archive path")
            seen.add(rel)
            dest.parent.mkdir(parents=True, exist_ok=True)
            with z.open(i) as src, dest.open("xb") as out:
                shutil.copyfileobj(src, out)
            if rel == Path("update.sh"):
                dest.chmod(0o755)

def gh(*args):
    return subprocess.check_output(["gh", "api", *args])

def download(archive, source=None):
    # Resolve the private publication branch once, then retrieve the immutable commit.
    branch = json.loads(gh("repos/" + REPO + "/branches/private-preview"))
    commit = branch["commit"]["sha"]
    if not SHA.fullmatch(commit):
        raise ValueError("Invalid publication commit")
    if source is not None and not SHA.fullmatch(source):
        raise ValueError("Expected exact source revision")
    with archive.open("wb") as f:
        subprocess.run(["gh", "api", "repos/" + REPO + "/zipball/" + commit],
                       stdout=f, check=True)

def swap(root, incoming):
    # Stop the local server first. Keep the original directory as a complete backup.
    backup = root.with_name(root.name + ".previous")
    if backup.exists() or backup.is_symlink():
        raise ValueError("Previous backup exists; move it aside before updating: " + str(backup))
    if root.is_symlink() or not root.is_dir():
        raise ValueError("Expected a real installation directory")
    root.rename(backup)
    try:
        incoming.rename(root)
    except BaseException:
        backup.rename(root)
        raise
    return backup

def rollback(root):
    backup = root.with_name(root.name + ".previous")
    if not backup.is_dir() or backup.is_symlink() or root.is_symlink():
        raise ValueError("No usable previous installation")
    displaced = root.with_name(root.name + ".rolled-back")
    if displaced.exists() or displaced.is_symlink():
        raise ValueError("Move existing rolled-back directory aside")
    root.rename(displaced)
    try:
        backup.rename(root)
    except BaseException:
        displaced.rename(root)
        raise

def install(root, archive=None, revision=None):
    root = root.absolute()
    if root.is_symlink() or not root.parent.is_dir():
        raise ValueError("Invalid installation destination")
    with tempfile.TemporaryDirectory(prefix=".directbible-", dir=root.parent) as tmp:
        tmp = Path(tmp)
        if archive is None:
            archive = tmp / "release.zip"
            download(archive, revision)
        incoming = tmp / "site"
        incoming.mkdir()
        unpack(archive, incoming)
        m = verify(incoming, revision)
        if root.exists():
            if not (root / "nt/reader-lab.html").is_file() or not (root / "ot/index.html").is_file():
                raise ValueError("Refusing to replace unrelated directory")
            if (root / MANIFEST).exists():
                try:
                    old = verify(root)
                except ValueError:
                    old = None
                if old == m:
                    print("Already up to date: " + m["revision"])
                    return
            backup = swap(root, incoming)
            print("Previous installation (including local files):", backup)
        else:
            incoming.rename(root)
        print("Installed verified application and corrected corpus:", m["revision"])
        print("Restart the local server on the same origin/port; browser settings remain there.")

def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="command", required=True)
    for cmd in ("manifest", "verify", "install", "rollback"):
        s = sub.add_parser(cmd)
        s.add_argument("root", type=Path)
        if cmd != "rollback":
            s.add_argument("--revision", required=cmd == "manifest")
        if cmd == "install":
            s.add_argument("--archive", type=Path)
    a = p.parse_args()
    if a.command == "manifest":
        manifest(a.root, a.revision)
    elif a.command == "verify":
        print(verify(a.root, a.revision)["revision"])
    elif a.command == "install":
        install(a.root, a.archive, a.revision)
    else:
        rollback(a.root.absolute())

if __name__ == "__main__":
    main()
