"""Check one chapter's authoring against pinned source slots before the full build."""

import argparse
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

from build_first_verse import BOOK_SLUGS, EDITORIAL_TEXT, GREEK_PRIMARY, ROOT, append_book
from chapter_sources import chapter_options, chapter_refs, native_ref, package, ref_label, source_manifest, write_json
from fetch_pilot_sources import LOCK


def punctuation(value):
    return bool(value) and all(unicodedata.category(char).startswith("P") for char in value)


def validate_compact(row, source, error):
    count = len(source) if source is not None else None
    if count == 0:
        if any(row.get(layer) != "" for layer in ("transliteration", "literal", "direct")) or row.get("omit"):
            error("nonlexical record must leave all derived layers and omissions empty")
        return
    for layer in ("transliteration", "literal"):
        value = row.get(layer)
        if not isinstance(value, str):
            error(f"{layer}: expected pipe-delimited text")
            continue
        fields = value.split("|")
        if count is not None and len(fields) != count:
            error(f"{layer}: expected {count} slots, found {len(fields)}")
        previous = False
        for index, field in enumerate(fields, 1):
            if field.startswith("~"):
                if not field[1:].strip():
                    error(f"{layer} slot {index}: omission needs a reason")
                previous = False
            elif field == "+":
                if layer != "literal" or not previous:
                    error(f"{layer} slot {index}: shared gloss needs a preceding literal gloss")
            else:
                if not field.strip():
                    error(f"{layer} slot {index}: blank target")
                if EDITORIAL_TEXT.search(field):
                    error(f"{layer} slot {index}: editorial wording in running text")
                previous = bool(field.strip())

    value = row.get("direct")
    if not isinstance(value, str):
        error("direct: expected pipe-delimited text")
        value = ""
    linked = set()
    for index, field in enumerate(value.split("|"), 1):
        label, separator, surface = field.partition(":")
        if punctuation(field):
            continue
        if label == "+" and separator:
            surface, marker, reason = surface.partition("~")
            if not surface.strip() or not marker or not reason.strip():
                error(f"direct item {index}: supplied English needs text and a reason")
        elif separator and re.fullmatch(r"[1-9]\d*(?:,[1-9]\d*)*", label):
            numbers = list(map(int, label.split(",")))
            if len(numbers) != len(set(numbers)) or (count is not None and any(number > count for number in numbers)):
                error(f"direct item {index}: invalid source slots {label}")
            linked.update(number for number in numbers if count is None or number <= count)
            if not surface.strip():
                error(f"direct item {index}: blank target")
        else:
            error(f"direct item {index}: expected source slots, supplied English, or punctuation")
        if EDITORIAL_TEXT.search(surface):
            error(f"direct item {index}: editorial wording in running text")

    omissions = row.get("omit", {})
    if not isinstance(omissions, dict):
        error("direct: omissions must be an object")
        omissions = {}
    omitted = set()
    for label, reason in omissions.items():
        if not re.fullmatch(r"[1-9]\d*", label) or (count is not None and int(label) > count):
            error(f"direct omission: invalid slot {label!r}")
            continue
        omitted.add(int(label))
        if not isinstance(reason, str) or not reason.strip():
            error(f"direct omission {label}: missing reason")
    if overlap := sorted(linked & omitted):
        error(f"direct: both linked and omitted: {', '.join(map(str, overlap))}")
    if count is not None:
        missing = sorted(set(range(1, count + 1)) - (linked | omitted))
        if missing:
            error(f"direct: unaccounted slots: {', '.join(map(str, missing))}")


def validate_morphology(row, source, error):
    entries = row.get("morphology")
    if not isinstance(entries, list):
        error("morphology: expected one entry per original Greek word")
        return None
    if len(entries) != len(source):
        error(f"morphology: expected {len(source)} words, found {len(entries)}")
    expanded = []
    for index, (word, entry) in enumerate(zip(source, entries), 1):
        if isinstance(entry, list) and len(entry) == 2 and all(isinstance(part, str) and part.strip()
                                                                for part in entry):
            expanded.append(word)
            continue
        if (isinstance(entry, list) and entry
                and all(isinstance(part, list) and len(part) == 3
                        and all(isinstance(item, str) and item.strip() for item in part) for part in entry)):
            pieces = [part[0] for part in entry]
            if "".join(pieces) == word["surface"] and all(not unicodedata.category(piece[0]).startswith("M")
                                                         for piece in pieces):
                expanded.extend(pieces)
                continue
        error(f"morphology word {index}: invalid lemma/tag or component boundaries")
        expanded.append(word)
    return expanded if len(entries) == len(source) else None


def load_rows(paths, error):
    rows = {}
    for path in paths:
        try:
            batch = json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_keys)
            if not isinstance(batch, dict):
                raise ValueError("expected an object of MT verse rows")
            for number, row in batch.items():
                if not re.fullmatch(r"[1-9]\d*", number) or not isinstance(row, dict):
                    error(path.name, f"invalid authoring entry {number!r}")
                elif int(number) in rows:
                    error(path.name, f"duplicate authoring row {number}")
                else:
                    rows[int(number)] = row
        except (OSError, ValueError) as exc:
            error(path.name, str(exc))
    if not rows:
        error("chapter", "no authoring rows")
    return rows


def unique_keys(pairs):
    counts = Counter(key for key, _ in pairs)
    duplicates = [key for key, count in counts.items() if count > 1]
    if duplicates:
        raise ValueError(f"duplicate JSON keys: {', '.join(duplicates)}")
    return dict(pairs)


def collect_rows(rows, chapter, max_verse, edition, error):
    greek_rows = {}
    claimed = set()
    groups = []
    for number, entry in sorted(rows.items()):
        location = f"MT {chapter}:{number}"
        if not isinstance(entry.get("mt"), dict):
            error(location, "missing MT translation object")
        if number in claimed:
            if set(entry) != {"mt"}:
                error(location, "MT continuation also declares a passage mapping")
            if set(entry) == {"mt"}:
                continue
        through = entry.get("mt_through", number)
        if type(through) is not int or not number <= through <= max_verse:
            error(location, "invalid MT continuation endpoint")
            through = number
        group = list(range(number, through + 1))
        for following in group[1:]:
            if following not in rows:
                error(location, f"missing MT continuation {chapter}:{following}")
            elif following in claimed:
                error(location, f"overlapping MT continuation {chapter}:{following}")
        claimed.update(group)
        groups.append(group)
        if "lxx" not in entry and entry.get("mapping_relation") == "unmatched":
            if "lxx_continuations" in entry or not entry.get("mapping_provenance"):
                error(location, "MT-only mapping needs provenance and must declare no Greek records")
            continue
        if not isinstance(entry.get("lxx"), dict):
            error(location, "missing Greek translation object")
        continuations = entry.get("lxx_continuations", [])
        if not isinstance(continuations, list):
            error(location, "Greek continuations must be a list")
            continuations = []
        for index, draft in enumerate([entry.get("lxx"), *continuations], 1):
            if not isinstance(draft, dict):
                if index != 1:
                    error(location, f"invalid Greek continuation {index - 1}")
                continue
            try:
                ref = draft.get("source_ref", [chapter, number, None])
                if not isinstance(ref, list) or len(ref) != 3:
                    raise ValueError("expected source_ref [chapter, verse, paragraph]")
                parsed = native_ref(ref_label(ref))
                if any(type(a) is not type(b) or a != b for a, b in zip(ref, parsed, strict=True)):
                    raise ValueError("source_ref must use integers for chapter, number, and paragraph, except lettered verse numbers")
                ref = parsed
            except (TypeError, ValueError) as exc:
                error(location, f"Greek item {index}: {exc}")
                continue
            if draft.get("edition", edition) != edition:
                error(location, f"Greek item {index}: edition does not match {edition}")
            if ref in greek_rows:
                error(location, f"duplicate Greek reference {ref_label(ref)}")
            greek_rows.setdefault(ref, []).append(draft)
    return greek_rows, groups


def run(args, errors):
    def error(location, diagnostic):
        errors.append(f"{location}: {diagnostic}")

    edition = args.edition or GREEK_PRIMARY.get(args.book, "swete")
    pins = source_manifest(args.source_cache, args.book, edition)
    slug = BOOK_SLUGS[args.book]
    paths = args.authoring or sorted((ROOT / "pilot").glob(f"{slug}-{args.chapter}-authoring-*.json"))
    if args.output.resolve() in {path.resolve() for path in paths}:
        raise ValueError("The chapter output must be separate from authoring files")
    rows = load_rows(paths, error)
    expected = set(chapter_refs(args.source_cache, pins, args.book, args.chapter, "mt"))
    greek_rows, groups = collect_rows(rows, args.chapter, max((ref[1] for ref in expected), default=0),
                                     edition, error)
    mt_refs = [(args.chapter, number, None) for number in sorted(rows)]
    if args.complete:
        for ref in sorted(expected - set(mt_refs)):
            error("chapter", f"missing MT record {ref_label(ref)}")
    if args.greek:
        for ref in sorted(set(args.greek) - set(greek_rows), key=ref_label):
            error("chapter", f"missing Greek record {ref_label(ref)}")
        for ref in sorted(set(greek_rows) - set(args.greek), key=ref_label):
            error("chapter", f"unexpected Greek record {ref_label(ref)}")
        if list(greek_rows) != args.greek and set(greek_rows) == set(args.greek):
            error("chapter", "Greek correspondence order differs from the intended native sequence")
    path, slots = package(args.source_cache, args.work, args.book, args.chapter, edition, pins,
                          mt_refs, list(greek_rows))
    for location, diagnostic in slots["source_errors"].items():
        error(location, diagnostic)
    for number, entry in rows.items():
        label = f"{args.chapter}:{number}"
        source = slots["mt"].get(label)
        mt = entry.get("mt")
        if isinstance(mt, dict) and "edition" not in mt:
            validate_compact(mt, source, lambda issue: error(f"MT {label}", issue))
    for ref, drafts in greek_rows.items():
        label = ref_label(ref)
        source = slots["lxx"].get(label)
        for draft in drafts:
            def verse_error(issue):
                error(f"Greek {label}", issue)

            expanded = validate_morphology(draft, source, verse_error) if source is not None else None
            if "edition" not in draft:
                validate_compact(draft, expanded, verse_error)

    # The actual builder still checks decoded spans and cross-fragment editorial wording.
    # Check every passage when fields are usable, rather than stopping at the first failure.
    verses, correspondence = [], []
    manifest = json.loads(LOCK.read_text(encoding="utf-8"))["artifacts"]
    for group in groups:
        try:
            drafts = {(args.chapter, number): rows[number] for number in group}
            append_book(args.source_cache, manifest, args.book, drafts, verses, correspondence)
        except (AttributeError, IndexError, KeyError, StopIteration, TypeError, ValueError) as exc:
            error(f"passage {args.chapter}:{group[0]}", str(exc) or type(exc).__name__)
    if not errors:
        write_json(args.output, {"verses": verses, "correspondence": correspondence})
    return paths, path, len(verses), len(correspondence)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    chapter_options(parser)
    parser.add_argument("--authoring", type=Path, nargs="+", help="Defaults to this chapter's files in pilot/")
    parser.add_argument("--complete", action="store_true", help="Require all native MT verses in the chapter")
    parser.add_argument("--output", type=Path, required=True, help="Write the chapter build here on success")
    args = parser.parse_args()
    errors = []
    try:
        paths, slots, verses, mappings = run(args, errors)
    except (OSError, ValueError) as exc:
        errors.append(str(exc))
        paths, slots, verses, mappings = [], None, 0, 0
    report = {"authoring": list(map(str, paths)), "slots": str(slots) if slots else None,
              "verses": verses, "mappings": mappings, "errors": errors}
    report_path = args.work / f"{BOOK_SLUGS[args.book]}-{args.chapter}-preflight.json"
    write_json(report_path, report)
    if errors:
        print(f"{len(errors)} preflight errors. Full report: {report_path}")
        for message in errors[:12]:
            print(message)
    else:
        print(f"Chapter preflight passed: {verses} records, {mappings} mappings. {args.output}")
    return bool(errors)


if __name__ == "__main__":
    raise SystemExit(main())
