"""Retrieve and verify the immutable XML inputs for the experimental pilot."""

import argparse
import hashlib
import json
import sys
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.request import urlopen

LOCK = Path(__file__).resolve().parents[1] / "sources" / "pilot-lock.json"


def verify(data, expected):
    actual = hashlib.sha256(data).hexdigest()
    if actual != expected:
        raise ValueError(f"SHA-256 mismatch (expected {expected}, found {actual})")


def fetch(directory, verify_only):
    manifest = json.loads(LOCK.read_text(encoding="utf-8"))
    if manifest["version"] != 1:
        raise ValueError("Unsupported source lock version")

    if not verify_only:
        directory.mkdir(parents=True, exist_ok=True)
    for name, artifact in manifest["artifacts"].items():
        target = directory / name
        try:
            local_data = None
            if "local_path" in artifact:
                # Reproducible derived inputs can be distributed with the repo.
                # Require the same pinned bytes in the repo and in the cache.
                local_root = LOCK.parent.resolve()
                local = (local_root / artifact["local_path"]).resolve()
                local.relative_to(local_root)
                local_data = local.read_bytes()
                verify(local_data, artifact["sha256"])
            if target.exists() or verify_only:
                verify(target.read_bytes(), artifact["sha256"])
            else:
                if local_data is None:
                    with urlopen(artifact["url"], timeout=30) as response:
                        data = response.read()
                    verify(data, artifact["sha256"])
                else:
                    data = local_data
                with NamedTemporaryFile(dir=directory, delete=False) as temporary:
                    temporary_path = Path(temporary.name)
                    try:
                        temporary.write(data)
                        temporary.close()
                        temporary_path.replace(target)
                    finally:
                        temporary_path.unlink(missing_ok=True)
        except (OSError, ValueError) as error:
            raise ValueError(f"{name}: {error}") from error
        print(f"{name}  {artifact['sha256']}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="Source cache outside the repository")
    parser.add_argument("--verify-only", action="store_true")
    arguments = parser.parse_args()
    try:
        fetch(arguments.directory, arguments.verify_only)
    except ValueError as error:
        sys.exit(str(error))


if __name__ == "__main__":
    main()
