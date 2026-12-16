#!/usr/bin/env python3
"""Check or bump the DirectBible application version; no network or build required."""
import argparse
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SHELL = ROOT / "integration/index.html"
CHANGELOG = ROOT / "CHANGELOG.md"
HISTORY = ROOT / "HISTORY.md"
PATTERN = re.compile(r'(<meta name="directbible-version" content=")([0-9]+\.[0-9]+\.[0-9]+)(">)')
HEADING = re.compile(r"^## \[([0-9]+\.[0-9]+\.[0-9]+)\]", re.M)

def version(text):
    matches = list(PATTERN.finditer(text))
    if len(matches) != 1:
        raise ValueError("Expected exactly one authoritative version meta tag")
    return matches[0].group(2)

def check():
    current = version(SHELL.read_text())
    headings = HEADING.findall(CHANGELOG.read_text())
    if not headings or headings[0] != current:
        raise ValueError("Changelog must start with application version " + current)
    if len(headings) != len(set(headings)):
        raise ValueError("Duplicate changelog versions")
    return current

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["check", "patch", "minor", "major"])
    parser.add_argument("--note", help="Release note (required for bumps)")
    parser.add_argument("--date", help="Release date YYYY-MM-DD (required for bumps)")
    parser.add_argument("--history-note", help="Optional significant improvement (not a bug fix)")
    args = parser.parse_args()
    current = check()
    if args.action == "check":
        print("v" + current)
        return
    if not args.note or not args.note.strip() or not args.date:
        parser.error("Version bumps require --note and --date")
    from datetime import date
    date.fromisoformat(args.date)
    parts = [int(n) for n in current.split(".")]
    i = {"major": 0, "minor": 1, "patch": 2}[args.action]
    parts[i] += 1
    parts[i+1:] = [0] * (2-i)
    new = ".".join(map(str, parts))
    text = SHELL.read_text()
    log = CHANGELOG.read_text()
    first = HEADING.search(log)
    if not first:
        raise ValueError("Missing changelog release")
    newlog = log[:first.start()] + f"## [{new}] — {args.date}\n\n- {args.note.strip()}\n\n" + log[first.start():]
    history = None
    if args.history_note:
        note = " ".join(args.history_note.split())
        if not note:
            parser.error("History note must not be blank")
        history = HISTORY.read_text()
        marker = "<!-- HISTORY-RELEASES -->"
        if history.count(marker) != 1 or f"### v{new} —" in history:
            raise ValueError("Missing or duplicate history release marker/version")
        history = history.replace(marker, marker + f"\n\n### v{new} — {args.date}\n\n- {note} ([release notes](CHANGELOG.md))", 1)
    SHELL.write_text(PATTERN.sub(lambda m: m.group(1)+new+m.group(3), text))
    CHANGELOG.write_text(newlog)
    if history is not None:
        HISTORY.write_text(history)
    print("v" + check())

if __name__ == "__main__":
    main()
