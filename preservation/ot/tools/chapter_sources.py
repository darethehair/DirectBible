"""Cache source-order chapter slots and contextual lookup candidates for authoring."""

import argparse
import hashlib
import json
import re
import unicodedata
from pathlib import Path
from tempfile import NamedTemporaryFile

from build_first_verse import (
    BOOK_SLUGS, GREEK_PRIMARY, artifact_name, import_lxx, import_mt, parse_source,
)
from fetch_pilot_sources import LOCK, verify

REF = re.compile(r"([1-9]\d*):([1-9]\d*[a-zA-Z]?)(?::p([1-9]\d*))?")


def native_ref(value):
    match = REF.fullmatch(value)
    if match is None:
        raise ValueError(f"Expected chapter:verse[:pN], found {value!r}")
    chapter, verse, paragraph = match.groups()
    return int(chapter), int(verse) if verse.isdecimal() else verse, int(paragraph) if paragraph else None


def ref_label(ref):
    chapter, verse, paragraph = ref
    return f"{chapter}:{verse}" + (f":p{paragraph}" if paragraph else "")


def source_manifest(source_cache, book, edition):
    lock = json.loads(LOCK.read_text(encoding="utf-8"))["artifacts"]
    artifacts = {}
    errors = []
    for corpus in ("mt", "lxx"):
        name = artifact_name(book, corpus, edition)
        try:
            pin = lock[name]
            verify((source_cache / name).read_bytes(), pin["sha256"])
            artifacts[corpus] = {"file": name, "sha256": pin["sha256"]}
        except (KeyError, OSError, ValueError) as error:
            errors.append(f"{name}: {error}")
    if errors:
        raise ValueError("\n".join(errors))
    return artifacts


def chapter_refs(source_cache, artifacts, book, chapter, corpus):
    path = source_cache / artifacts[corpus]["file"]
    root = parse_source(path, path.stat().st_mtime_ns)
    if corpus == "mt":
        prefix = f"{book}.{chapter}."
        return [(chapter, int(verse.get("osisID").removeprefix(prefix)), None)
                for verse in root.findall(".//{*}verse")
                if verse.get("osisID", "").startswith(prefix)]
    node = root.find(f".//{{*}}div[@subtype='chapter'][@n='{chapter}']")
    if node is None:
        return []
    refs = []
    nodes = node.findall("./{*}div[@subtype='verse']")
    if (book, chapter) == ("Ps", 129):
        nested = node.findall("./{*}div[@subtype='verse'][@n='3']/{*}div[@subtype='verse']")
        if [v.get("n") for v in nodes] != ["1", "2", "3"] or [v.get("n") for v in nested] != ["4", "5", "6", "7", "8"]:
            raise ValueError("Unexpected Swete Psalm 129:1–8 inventory")
        nodes += nested
    for verse in nodes:
        label = f"{chapter}:{verse.get('n')}"
        if book == "Esth":
            # Scope follows the numbered text through 9 and the native lettered conclusion at 10.
            native = verse.get("n", "")
            if (chapter < 10 and not native.isdecimal()) or (chapter == 10 and native not in {"1a", "2a", "3a"}):
                continue
        if (book, corpus, label) == ("Isa", "lxx", "32:head"):
            paragraphs = verse.findall("./{*}p")
            expected = "Τάδε λέγει Κύριος Μακάριος ὃς ἔχει ἐν Σειὼν σπέρμα καὶ οἰκείους ἐν 1Ἰερουσαλήμ."
            if len(paragraphs) != 1 or " ".join("".join(paragraphs[0].itertext()).split()) != expected:
                raise ValueError("Unexpected unnumbered Swete Isaiah 32 heading")
            # The exact heading is preserved in the study note, not promoted to a numbered record.
            continue
        count = len(verse.findall("./{*}p"))
        if (book, label) == ("Deut", "25:19") and not count and not "".join(verse.itertext()).strip():
            # This numbered Swete container is empty: its running text is inside native 25:18.
            continue
        if (book, label) == ("1Kgs", "3:1") and not "".join(verse.itertext()).strip():
            # Swete 3:1 has no running text; the marriage account is carried at 2:35c.
            continue
        if (book, label) == ("1Kgs", "14:1") and "".join(verse.itertext()).strip() == "XIV":
            # The numbered Swete wrapper contains only the chapter heading, also visible at 13:34.
            continue
        if (book, label) == ("1Kgs", "16:1") and "".join(verse.itertext()).strip() == "XVI":
            # No running text; Jehu's opening formula and the heading are at native 15:34.
            continue
        if book == "1Kgs" and label in {"2:46j", "4:30"} and count == 2:
            paragraphs = verse.findall("./{*}p")
            if not "".join(paragraphs[1].itertext()).strip():
                # The trailing TEI paragraph has no running text (empty or milestones only).
                refs.append(native_ref(f"{label}:p1"))
                continue
        if count <= 1 or (book, label) == ("Exod", "15:19"):
            refs.append(native_ref(label))
        else:
            refs.extend(native_ref(f"{label}:p{index}") for index in range(1, count + 1))
    return refs


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, mode="w", encoding="utf-8", delete=False) as handle:
        temporary = Path(handle.name)
        try:
            json.dump(value, handle, ensure_ascii=False, separators=(",", ":"))
            handle.write("\n")
            handle.close()
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)


def canonical_hash(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def normalized_form(language, surface):
    surface = unicodedata.normalize("NFD", surface.casefold())
    if language in {"hbo", "arc"}:
        return "".join(char for char in surface if not ("\u0591" <= char <= "\u05af" or char in "ֽֿׅׄ"))
    return surface


def cached_lookup(work, reviewed_build):
    """Reuse forms from a verified build. Candidates keep their edition and ambiguity."""
    raw = reviewed_build.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    safety_key = canonical_hash([digest, hashlib.sha256(Path(__file__).read_bytes()).hexdigest()])
    path = work / f"lookup-{safety_key}.json"
    if not path.exists():
        forms = {}
        for verse in json.loads(raw)["verses"]:
            edition = verse["id"].split("/")[1]
            tokens = {item["id"]: item["surface"] for item in verse["layers"]["transliteration"]["tokens"]}
            transliterations = {
                edge["source_ids"][0]: " ".join(tokens[target] for target in edge["target_ids"])
                for edge in verse["edges"]
                if edge["target_layer"] == "transliteration" and len(edge["source_ids"]) == 1
            }
            for word in verse["source_tokens"]:
                for component in word["components"]:
                    language = component["language"]
                    surface = normalized_form(language, component["surface"])
                    candidates = forms.setdefault(language, {}).setdefault(surface, set())
                    candidates.add((edition, component["lemma_id"], component["morphology"],
                                    transliterations.get(component["id"])))
        index = {
            language: {form: sorted(candidates, key=repr) for form, candidates in sorted(forms.items())}
            for language, forms in sorted(forms.items())
        }
        write_json(path, index)
    return path


def source_slots(words):
    slots = []
    for upstream, language, components, _ in words:
        if language is None:
            continue
        parent = "".join(component[0] for component in components)
        for index, (surface, lemma, morph) in enumerate(components, 1):
            slots.append({"slot": len(slots) + 1, "occurrence": f"{upstream}:{index}",
                          "surface": surface, "parent": parent, "language": language,
                          "lemma": lemma, "morphology": morph})
    return slots


def package(source_cache, work, book, chapter, edition, artifacts, mt_refs, greek_refs):
    identity = {"book": book, "chapter": chapter, "greek_edition": edition, "pins": artifacts,
                "mt": list(map(ref_label, mt_refs)), "lxx": list(map(ref_label, greek_refs)),
                "importer": hashlib.sha256(Path(__file__).with_name("build_first_verse.py").read_bytes()).hexdigest(),
                "format": hashlib.sha256(Path(__file__).read_bytes()).hexdigest()}
    path = work / f"{BOOK_SLUGS[book]}-{chapter}-slots-{canonical_hash(identity)[:16]}.json"
    if path.exists():
        cached = json.loads(path.read_text(encoding="utf-8"))
        if cached.get("identity") == identity:
            return path, cached
    records = {"mt": {}, "lxx": {}}
    errors = {}
    for corpus, refs in (("mt", mt_refs), ("lxx", greek_refs)):
        for ref in refs:
            label = ref_label(ref)
            native_chapter, verse, paragraph = ref
            try:
                if corpus == "mt":
                    words = import_mt(source_cache, verse, native_chapter, book)
                else:
                    words = import_lxx(source_cache, None, verse, native_chapter, paragraph, book, edition)
                records[corpus][label] = source_slots(words)
            except (AttributeError, IndexError, KeyError, TypeError, ValueError) as error:
                errors[f"{corpus} {label}"] = str(error)
    result = {"identity": identity, **records, "source_errors": errors}
    write_json(path, result)
    return path, result


def chapter_options(parser):
    parser.add_argument("source_cache", type=Path, help="Directory containing verified pinned XML")
    parser.add_argument("work", type=Path, help="Persistent working directory outside the tracked sources")
    parser.add_argument("book", choices=BOOK_SLUGS, help="OSIS book code")
    parser.add_argument("chapter", type=int, help="MT chapter used to identify the draft")
    parser.add_argument("--edition", help="Explicit pinned Greek edition")
    parser.add_argument("--greek", nargs="+", type=native_ref, metavar="CH:VERSE[:pN]",
                        help="List the intended native Greek records when they differ from a whole chapter")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    chapter_options(parser)
    parser.add_argument("--reviewed-build", type=Path, help="Generate or reuse a lookup from this verified build")
    args = parser.parse_args()
    try:
        edition = args.edition or GREEK_PRIMARY.get(args.book, "swete")
        pins = source_manifest(args.source_cache, args.book, edition)
        mt_refs = chapter_refs(args.source_cache, pins, args.book, args.chapter, "mt")
        greek_refs = args.greek or chapter_refs(args.source_cache, pins, args.book, args.chapter, "lxx")
        path, result = package(args.source_cache, args.work, args.book, args.chapter, edition,
                               pins, mt_refs, greek_refs)
        print(f"{path} ({len(result['mt'])} MT, {len(result['lxx'])} Greek records)")
        if args.reviewed_build:
            path = cached_lookup(args.work, args.reviewed_build)
            print(f"Lookup {path} (columns: edition, lemma, morphology, transliteration)")
        for location, diagnostic in result['source_errors'].items():
            print(f"{location}: {diagnostic}")
        return bool(result["source_errors"])
    except (OSError, ValueError) as error:
        print(error)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
