#!/usr/bin/env python3
"""Convert independently reviewed rights and package inputs into the unchanged gate format."""
import argparse
import hashlib
import json
import re
from pathlib import Path, PurePosixPath
from fnmatch import fnmatchcase

MODES = {"bundle", "link", "embed", "export"}
SHA256 = re.compile(r"[0-9a-f]{64}")
GIT_SHA = re.compile(r"[0-9a-f]{40}")


def unique_pairs(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate JSON key: {key}")
        result[key] = value
    return result


def load(path):
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_pairs)


def filled(value):
    return isinstance(value, str) and bool(value.strip())


def path_name(name):
    p = PurePosixPath(name)
    if not name or name != p.as_posix() or p.is_absolute() or "\\" in name or any(x in {".", "..", ".git"} for x in p.parts):
        raise ValueError(f"Invalid release path: {name}")
    return name


def generate(root, rights, plan):
    if rights.get("schema") != 1 or plan.get("schema") != 1:
        raise ValueError("Unsupported rights register or plan schema")
    if not root.is_dir() or root.is_symlink():
        raise ValueError("Package root must be a real directory")
    if not GIT_SHA.fullmatch(plan.get("source_revision", "")) or not filled(plan.get("assembly_evidence")):
        raise ValueError("Missing exact source revision or independent assembly evidence")
    components = rights["components"]
    files = plan["files"]
    runtime = plan["remote_uses"]
    if not isinstance(files, dict) or not files or not isinstance(runtime, dict):
        raise ValueError("Exact file map and explicit remote-use inventory required")

    def cleared(component, mode, item):
        if mode not in MODES:
            raise ValueError(f"{item}: unknown mode {mode}")
        rule = components.get(component)
        if not rule:
            raise ValueError(f"{item}: unknown component {component}")
        for field in ("source", "license", "scope", "attribution", "evidence", "exclusions"):
            if not filled(rule.get(field)):
                raise ValueError(f"{item}: {component} lacks {field}")
        domain = rule.get("paths" if mode == "bundle" else "remote_ids", [])
        if not any(fnmatchcase(item, pattern) for pattern in domain):
            raise ValueError(f"{item}: outside {component} {mode} scope")
        if rule.get("uses", {}).get(mode) != "approved":
            raise ValueError(f"{item}: {component} is not approved for {mode}")
        return rule["license"]

    actual = {}
    for p in root.rglob("*"):
        name = path_name(p.relative_to(root).as_posix())
        if p.is_symlink():
            raise ValueError(f"Symlink not allowed: {name}")
        if p.is_file():
            actual[name] = p
        elif not p.is_dir():
            raise ValueError(f"Unsupported filesystem object: {name}")
    if set(actual) != set(files):
        raise ValueError(f"Unknown files: {sorted(set(actual)-set(files))}; missing files: {sorted(set(files)-set(actual))}")

    for name, rule in sorted(runtime.items()):
        if not filled(rule.get("evidence")) or not isinstance(rule.get("modes"), list) or not rule["modes"] or len(set(rule["modes"])) != len(rule["modes"]):
            raise ValueError(f"{name}: runtime dependency evidence/modes required")
        if any(mode == "bundle" for mode in rule["modes"]):
            raise ValueError(f"{name}: shipped bytes belong in the file inventory")
        for mode in rule["modes"]:
            cleared(rule["component"], mode, name)

    result = {}
    for name, path in sorted(actual.items()):
        item = files[name]
        if not filled(item.get("source")) or not SHA256.fullmatch(item.get("sha256", "")):
            raise ValueError(f"{name}: exact expected byte hash and source required")
        ids = item.get("components")
        if not isinstance(ids, list) or not ids or len(set(ids)) != len(ids):
            raise ValueError(f"{name}: list each component represented in this file exactly once")
        licenses = [cleared(cid, "bundle", name) for cid in sorted(ids)]
        for cid in ids:
            for remote_id, modes in components[cid].get("required_remote_uses", {}).items():
                if not set(modes).issubset(runtime.get(remote_id, {}).get("modes", [])):
                    raise ValueError(f"{name}: missing required remote use {remote_id}")
        if type(item.get("size")) is not int or item["size"] < 0:
            raise ValueError(f"{name}: invalid expected byte size")
        with path.open("rb") as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        if digest != item["sha256"] or path.stat().st_size != item["size"]:
            raise ValueError(f"{name}: differs from the verified assembly plan")
        result[name] = dict(component=" + ".join(sorted(ids)), source=item["source"],
                            rights="; ".join(dict.fromkeys(licenses)), status="approved",
                            size=item["size"], sha256=digest)
    return dict(schema=1, approved=True, files=result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("package", type=Path)
    parser.add_argument("rights", type=Path)
    parser.add_argument("plan", type=Path)
    args = parser.parse_args()
    try:
        manifest = generate(args.package, load(args.rights), load(args.plan))
    except (ValueError, KeyError, AttributeError, TypeError, OSError) as e:
        parser.exit(1, f"No approved manifest: {e}\n")
    print(json.dumps(manifest, sort_keys=True, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
