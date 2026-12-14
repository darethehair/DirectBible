"""Build a versioned, occurrence-aligned Genesis 1:1 pilot from pinned XML."""

import argparse
import json
import re
import unicodedata
import xml.etree.ElementTree as ET
from functools import lru_cache
from hashlib import sha256
from pathlib import Path

from fetch_pilot_sources import LOCK, fetch

ROOT = Path(__file__).resolve().parents[1]
LAYERS = ("transliteration", "literal", "direct")
BOOKS = json.loads((ROOT / "sources/books.json").read_text(encoding="utf-8"))
BOOK_SLUGS = {b["code"]: b["slug"] for b in BOOKS}
EXODUS_ATTACHED_HEADINGS = {(5, 1): "V", (6, 1): "VI", (16, 1): "XVI", (36, 1): "XXXVI", (37, 1): "1"}
EXODUS_STANDALONE_HEADINGS = {(4, 31, "V"), (5, 23, "VI"), (6, 30, "VII"), (7, 1, "VII"), (8, 18, "F"), (8, 21, "2"), (12, 31, "F"), (15, 27, "XVI"), (19, 25, "XX"), (20, 1, "XX"), (20, 14, "(13)"), (21, 1, "XXI"), (25, 11, "B"), (25, 25, "(27)"), (35, 35, "XXXVI"), (37, 1, "(9)"), (37, 6, "(9)"), (38, 24, "(5,6)"), (38, 24, "(7)"), (38, 24, "(29)"), (39, 1, "1"), (36, 25, "(18)"), (39, 16, "(37)"), (39, 21, "(34)"), (39, 21, "(40)")}

JONAH_SWETE_NUMERALS = {4: ('⁴', 'ἀπέρριψάς'), 5: ('⁵', 'καὶ'), 6: ('⁶', 'περιεχύθη'), 7: ('⁷', 'κατέβην'), 8: ('8', 'ἐν'), 9: ('⁹', 'φυλασσόμενοι'), 10: ('¹⁰', 'ἐγὼ'), 11: ('¹¹', 'Καὶ')}

HAB_SWETE_FIGURES = {2: ('²', 'Κύριε,', 'Κύριε'), 3: ('3', 'ὁ', 'ὁ'), 4: ('⁴', 'καὶ', 'καὶ'), 5: ('5', 'πρὸ', 'πρὸ'), 6: ('6', 'κατὰ', 'κατὰ'), 7: ('⁷', 'ἀντὶ', 'ἀντὶ'), 8: ('8', 'μὴ', 'μὴ'), 9: ('⁹', 'ἐντείνων', 'ἐντείνων'), 10: ('¹⁰', 'ὄψονταί', 'ὄψονταί'), 12: ('¹²', 'ἐν', 'ἐν'), 13: ('¹³', 'ἐξῆλθες', 'ἐξῆλθες'), 14: ('¹⁴', 'διέκοψας', 'διέκοψας'), 15: ('¹⁵', 'καὶ', 'καὶ'), 16: ('¹⁶', 'ἐφυλαξάμην,', 'ἐφυλαξάμην'), 17: ('¹7', 'διότι', 'διότι'), 18: ('¹⁸', 'ἐγὼ', 'ἐγὼ'), 19: ('¹9', 'Κύριος', 'Κύριος')}
HAB_SWETE_MID_FIGURES = {6: ('⁶', 'ἔστη,', 'ἔστη', 'αὐτοῦ'), 11: ('¹¹', 'ὁ', 'ὁ', 'ἐπήρθη')}

GREEK_PRIMARY = {"Dan": "swete-old-greek"}
DANIEL_ATTACHED_HEADINGS = {
    (1, 1): "ΕΙΙΙ", (4, "30a"): "ᵃ", (4, "30b"): "b", (4, "30c"): "c",
    (6, 1): "(2)", (6, "12a"): "a",
    (4, "34a"): "a", (4, "34b"): "ᵇ", (4, "34c"): "c",
}

def artifact_name(book, corpus, edition=None):
    if corpus == "mt":
        return "wlc-" + BOOK_SLUGS[book] + ".xml"
    return (edition or GREEK_PRIMARY.get(book, "swete")) + "-" + BOOK_SLUGS[book] + ".xml"
EDITORIAL_TEXT = re.compile(
    r"\b(?:fragment|ending|first part|attached article|with article|object marker|"
    r"question marker|extra letter|the pinned (?:text|Greek|Hebrew)|see (?:the )?notes?|"
    r"editorial (?:note|description)|(?:incomplete|unclear|damaged|supplied|irregular|"
    r"omitted|repeated) (?:word|name|form|text|verb|noun|conjunction|article|pronoun))\b"
    r"|[,\[(]\s*(?:damaged|fused|apparent corruption)\b"
    r"|\(\s*(?:stem|prefix|suffix|article|copula|conjunction|literal|supplied)\s*\)",
    re.IGNORECASE,
)


@lru_cache(maxsize=3)
def parse_source(path, modified_at):
    """Reuse one parsed tree per pinned XML file during a chapter build."""
    return ET.parse(path)


@lru_cache(maxsize=3)
def wlc_verse_index(root):
    """Index this parsed tree, retaining ElementPath's first match."""
    index = {}
    for verse in root.iterfind(".//{*}verse"):
        index.setdefault(verse.get("osisID"), verse)
    return index


@lru_cache(maxsize=3)
def swete_chapter_index(root):
    """Index chapter divs without changing native verse or paragraph lookup."""
    index = {}
    for chapter in root.iterfind(".//{*}div[@subtype='chapter']"):
        index.setdefault(chapter.get("n"), chapter)
    return index


def import_mt(cache, number=1, chapter=1, book="Gen"):
    filename = artifact_name(book, "mt")
    path = cache / filename
    root = parse_source(path, path.stat().st_mtime_ns)
    verse = wlc_verse_index(root).get(f"{book}.{chapter}.{number}")
    words = []
    for element in verse:
        if element.tag.endswith("}w"):
            # Pinned enlarged letters remain part of their running words.
            if (book, chapter, number, element.get("id")) in {
                ("Lev", 11, 42, "03tYz"), ("Num", 27, 5, "04DbS"),
                ("Deut", 6, 4, "05WH5"), ("Deut", 6, 4, "05vGY"),
            }:
                children = list(element)
                if len(children) != 1 or not children[0].tag.endswith("}seg") or children[0].get("type") != "x-large":
                    raise ValueError("Unexpected enlarged-letter source markup")
                parts = "".join(element.itertext()).split("/")
            elif (book, chapter, number, element.get("id")) in {("Job", 38, 13, "18wyD"), ("Job", 38, 15, "189sn")}:
                children = list(element)
                if (len(children) != 1 or not children[0].tag.endswith("}seg")
                        or children[0].attrib != {"type": "x-suspended"}
                        or children[0].text != "עִ֣" or children[0].tail != "ים"):
                    raise ValueError("Unexpected Job suspended-letter source markup")
                parts = "".join(element.itertext()).split("/")
            elif (book, chapter, number, element.get("id")) == ("Judg", 18, 30, "07EnX"):
                children = list(element)
                if (len(children) != 1 or not children[0].tag.endswith("}seg")
                        or children[0].get("type") != "x-suspended" or children[0].text != "נַ"):
                    raise ValueError("Unexpected suspended-letter source markup")
                parts = "".join(element.itertext()).split("/")
            elif (book, chapter, number, element.get("id")) == ("Isa", 44, 14, "234cG"):
                children = list(element)
                if (len(children) != 1 or not children[0].tag.endswith("}seg")
                        or children[0].attrib != {"type": "x-small"}
                        or children[0].text != "ן" or (children[0].tail or "").strip()
                        or element.text != "אֹ֖רֶ"):
                    raise ValueError("Unexpected WLC Isaiah 44:14 small-letter markup")
                parts = "".join(element.itertext()).split("/")
            elif (book, chapter, number, element.get("id")) == ("Jer", 39, 13, "24T8V"):
                children = list(element)
                if (len(children) != 1 or not children[0].tag.endswith("}seg")
                        or children[0].attrib != {"type": "x-small"}
                        or children[0].text != "ן֙" or (children[0].tail or "").strip()
                        or element.text != "וּ/נְבֽוּשַׁזְבָּ"):
                    raise ValueError("Unexpected WLC Jeremiah 39:13 small-letter markup")
                parts = "".join(element.itertext()).split("/")
            elif (book, chapter, number, element.get("id")) == ("Ps", 80, 14, "193SD"):
                children = list(element)
                if (len(children) != 1 or not children[0].tag.endswith("}seg")
                        or children[0].attrib != {"type": "x-suspended"}
                        or children[0].text != "עַ" or children[0].tail != "ר"):
                    raise ValueError("Unexpected Psalms 80:14 suspended-letter markup")
                parts = "".join(element.itertext()).split("/")
            else:
                parts = element.text.split("/")
            morphology = element.attrib["morph"]
            language = {"H": "hbo", "A": "arc"}[morphology[0]]
            lemmas = element.attrib["lemma"].split("/")
            tags = morphology[1:].split("/")
            if (book, chapter, number, element.get("id"), element.get("lemma"),
                    morphology, element.text, len(element)) == (
                    "Amos", 6, 14, "30HAz", "m/l/935", "HR/Np", "מִ/לְּב֥וֹא", 0):
                # Keep the upstream prefix and the unsplit vocalized Lebo occurrence.
                # OSHB records both l and 935 within the latter's proper-name slot.
                lemmas = ["m", "l/935"]
            # OSHB leaves certain grammatical suffixes unnumbered.
            if len(lemmas) != len(parts):
                unnumbered = [
                    tag.startswith("Sp") or tag in {"Sd", "Sh", "Sn"} or (language == "arc" and tag == "Td")
                    or (book == "Dan" and element.attrib["id"] == "27CqB" and tag == "To")
                    or ((book, chapter, number, element.get("id"), element.get("lemma"), element.text, tag)
                        == ("Ezra", 4, 9, "15tFU", "1768", "ד/הוא", "Ta"))
                    or ((book, chapter, number, element.get("id"), element.get("lemma"), tag)
                        == ("Judg", 13, 14, "07Jv1", "6680", "Pp3fs"))
                    or ((book, chapter, number, element.get("id"), element.get("lemma"), element.text, tag)
                        == ("1Chr", 9, 4, "1339a", "1144", "בני/מן", "R"))
                    for tag in tags
                ]
                if len(lemmas) != unnumbered.count(False):
                    raise ValueError(f"Unexpected OSHB lemma segmentation for {element.attrib['id']}")
                lexical = iter(lemmas)
                lemmas = [None if missing else next(lexical) for missing in unnumbered]
            components = [
                (part, "oshb:" + lemma if lemma else None, morph)
                for part, lemma, morph in zip(parts, lemmas, tags, strict=True)
            ]
            words.append((element.attrib["id"], language, components, morphology))
        elif ((book, chapter, number) in {("Lev", 11, 42), ("Num", 27, 5), ("Deut", 6, 4)}
              and element.tag.endswith("}note") and element.get("n") == "5"
              and (element.text or "").startswith("Large letter(s).")):
            continue  # Typography annotation, not running Hebrew.
        elif ((book, chapter, number) in {("Num", 10, 34), ("Num", 10, 36)}
              and element.tag.endswith("}note") and element.get("n") == "8"
              and (element.text or "").strip() == "Inverted nun in the text."):
            continue  # Retain the following inverted-nun segment, not its annotation.
        elif (book == "Ps" and chapter == 107 and number in {20, 21, 22, 23, 24, 25, 39}
              and element.tag.endswith("}note") and element.attrib == {"n": "8"}
              and not list(element) and (element.text or "").strip() == "Inverted nun in the text."):
            continue  # Retain the following inverted-nun segment, not its annotation.
        elif (book == "Job" and element.tag.endswith("}note") and not list(element)
              and (chapter, number, element.get("n"), (element.text or "").strip()) in {
                  (38, 1, "M", "Marks a word with a final consonant that is a medial (not a final) form."),
                  (40, 6, "M", "Marks a word with a final consonant that is a medial (not a final) form."),
                  (38, 13, "7", "Suspended letter(s). Shown as suspended letters without a superscript note number."),
                  (38, 15, "7", "Suspended letter(s). Shown as suspended letters without a superscript note number."),
              }):
            continue  # The medial form and suspended letters remain in the exact running text.
        elif ((book, chapter, number) in {("Judg", 18, 30), ("Ps", 80, 14)} and element.tag.endswith("}note")
              and element.get("n") == "7" and not list(element)
              and (element.text or "").strip() ==
              "Suspended letter(s). Shown as suspended letters without a superscript note number."):
            continue  # Typography annotation; the suspended letter remains in the word above.
        elif (book in {"Deut", "Judg", "Ruth"} and element.tag.endswith("}note") and not list(element)
              and (element.get("n"), (element.text or "").strip()) in {
                  ("P", "We read the punctuation in L differently from BHQ."),
                  ("Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  ("C", "We read one or more accents in L differently from BHQ."),
                  ("U", "We agree with both BHS 1997 and BHQ on an unexpected reading."),
                  ("y", "Yathir readings in L which we have designated as Qeres when both Dothan and BHS list a Qere."),
              }):
            continue  # OSHB editorial metadata, separate from the pinned running text.
        elif ((book, chapter, number) in {("1Sam", 28, 8), ("1Chr", 25, 1), ("2Chr", 8, 10), ("2Chr", 29, 28), ("2Chr", 31, 12), ("2Chr", 34, 25), ("Ezra", 4, 12), ("Ezra", 7, 18), ("Ezra", 8, 25), ("Neh", 9, 17), ("Neh", 13, 23), ("Esth", 4, 7), ("Jer", 3, 5)} and element.tag.endswith("}note")
              and not list(element) and element.get("n") == "y"
              and (element.text or "").strip() ==
              "Yathir readings in L which we have designated as Qeres when both Dothan and BHS list a Qere."):
            continue  # OSHB editorial metadata; the written form and alternate reading remain.
        elif ((book, chapter, number) in {("Ezra", 3, 11), ("Ezra", 10, 32), ("Neh", 1, 6), ("Neh", 6, 8), ("Neh", 9, 14), ("Esth", 3, 6), ("Prov", 1, 17), ("Prov", 5, 22)} and element.tag.endswith("}note")
              and element.attrib == {"n": "U"} and not list(element)
              and (element.text or "").strip() == "We agree with both BHS 1997 and BHQ on an unexpected reading."):
            continue  # Exact upstream note, not running Hebrew.
        elif ((book, chapter, number) == ("Prov", 2, 21)
              and element.tag.endswith("}note") and not list(element)
              and (element.get("n"), (element.text or "").strip()) in {
                  ("Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  ("n", "Marks an anomalous form."),
                  ("p", "We read punctuation in L differently from BHS."),
              }):
            continue  # Exact OSHB editorial notes; retain all running words and punctuation.
        elif (book == "Ezra" and chapter == 4 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (11, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (21, "P", "We read the punctuation in L differently from BHQ."),
              }):
            continue  # Exact OSHB editorial notes, not running Aramaic.
        elif ((book, chapter, number) in {("Ezra", 5, 9), ("Ezra", 5, 10), ("Neh", 13, 15)}
              and element.tag.endswith("}note") and not list(element)
              and (element.get("n"), (element.text or "").strip()) in {
                  ("P", "We read the punctuation in L differently from BHQ."),
                  ("p", "We read punctuation in L differently from BHS."),
              }):
            continue  # Exact punctuation annotations are outside the running Aramaic.
        elif ((book, chapter, number) in {("Ezra", 1, 8), ("Ezra", 4, 7), ("Ezra", 6, 6), ("Ezra", 9, 9), ("Ezra", 10, 1), ("Ezra", 10, 18), ("Neh", 2, 9), ("Neh", 4, 9), ("Neh", 5, 7), ("Neh", 7, 25), ("Neh", 8, 7), ("Neh", 11, 5), ("Neh", 12, 45), ("Neh", 13, 11), ("Neh", 13, 31), ("Esth", 6, 13)} and element.tag.endswith("}note")
              and element.attrib == {"n": "C"} and not list(element)
              and (element.text or "").strip() == "We read one or more accents in L differently from BHQ."):
            continue  # Exact upstream accent annotation, not running Hebrew.
        elif ((book, chapter, number) in {("Ruth", 3, 4), ("Esth", 1, 14)} and element.tag.endswith("}note")
              and not list(element) and element.get("n") == "V"
              and (element.text or "").strip() == "We read one or more vowels in L differently from BHQ."):
            continue  # OSHB editorial vowel annotation, not part of the running verse.
        elif ((book, chapter, number) == ("Ezra", 10, 44) and element.tag.endswith("}note")
              and element.attrib == {"n": "K"} and not list(element)
              and (element.text or "").strip() == "We read one or more consonants in L differently from BHQ."):
            continue  # Exact upstream consonant annotation, separate from the written and oral text.
        elif ((book, chapter, number) in {("Neh", 5, 7), ("Neh", 5, 9), ("Neh", 12, 39), ("Esth", 4, 4), ("Esth", 4, 11), ("Esth", 5, 14)}
              and element.tag.endswith("}note") and element.attrib == {"n": "Q"} and not list(element)
              and (element.text or "").strip() == "Marks a place where we agree with BHQ against BHS in reading L."):
            continue  # Exact editorial note, not a separate written or oral Hebrew form.
        elif (book == "Prov" and chapter == 6 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (13, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (16, "y", "Yathir readings in L which we have designated as Qeres when both Dothan and BHS list a Qere."),
                  (22, "C", "We read one or more accents in L differently from BHQ."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 7 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (13, "P", "We read the punctuation in L differently from BHQ."),
                  (13, "C", "We read one or more accents in L differently from BHQ."),
                  (22, "U", "We agree with both BHS 1997 and BHQ on an unexpected reading."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 8 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (20, "U", "We agree with both BHS 1997 and BHQ on an unexpected reading."),
                  (26, "V", "We read one or more vowels in L differently from BHQ."),
                  (28, "U", "We agree with both BHS 1997 and BHQ on an unexpected reading."),
                  (35, "y", "Yathir readings in L which we have designated as Qeres when both Dothan and BHS list a Qere."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 10 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (10, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 11 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (30, "U", "We agree with both BHS 1997 and BHQ on an unexpected reading."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 12 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (1, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (18, "C", "We read one or more accents in L differently from BHQ."),
                  (24, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 13 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (20, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 14 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (13, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (31, "P", "We read the punctuation in L differently from BHQ."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 15 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (3, "U", "We agree with both BHS 1997 and BHQ on an unexpected reading."),
                  (18, "U", "We agree with both BHS 1997 and BHQ on an unexpected reading."),
                  (31, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (32, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 16 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (4, "C", "We read one or more accents in L differently from BHQ."),
                  (28, "6", "Small letter(s). Shown as small letters without a superscript note number."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 19 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (4, "U", "We agree with both BHS 1997 and BHQ on an unexpected reading."),
                  (11, "U", "We agree with both BHS 1997 and BHQ on an unexpected reading."),
                  (27, "U", "We agree with both BHS 1997 and BHQ on an unexpected reading."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 20 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (1, "U", "We agree with both BHS 1997 and BHQ on an unexpected reading."),
                  (24, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 21 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (11, "U", "We agree with both BHS 1997 and BHQ on an unexpected reading."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 22 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (21, "C", "We read one or more accents in L differently from BHQ."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 23 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (3, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 24 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (2, "C", "We read one or more accents in L differently from BHQ."),
                  (15, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (17, "y", "Yathir readings in L which we have designated as Qeres when both Dothan and BHS list a Qere."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 27 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (5, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (10, "C", "We read one or more accents in L differently from BHQ."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 28 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (17, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 30 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (14, "C", "We read one or more accents in L differently from BHQ."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Prov" and chapter == 31 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (12, "U", "We agree with both BHS 1997 and BHQ on an unexpected reading."),
                  (28, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
              }):
            continue  # Pin-specific OSHB metadata, not running words.
        elif (book == "Eccl" and chapter == 2 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (22, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
              }):
            continue  # Exact OSHB WLC editorial annotation, not running text.
        elif (book == "Eccl" and chapter == 5 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (1, "C", "We read one or more accents in L differently from BHQ."),
                  (4, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (7, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (17, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
              }):
            continue  # Exact OSHB WLC editorial annotation, not running text.
        elif (book == "Eccl" and chapter == 9 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (15, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
              }):
            continue  # Exact OSHB WLC editorial annotation, not running text.
        elif (book == "Eccl" and chapter == 10 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (3, "y", "Yathir readings in L which we have designated as Qeres when both Dothan and BHS list a Qere."),
                  (10, "y", "Yathir readings in L which we have designated as Qeres when both Dothan and BHS list a Qere."),
              }):
            continue  # Exact OSHB WLC editorial annotation, not running text.
        elif (book == "Eccl" and chapter == 11 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (6, "U", "We agree with both BHS 1997 and BHQ on an unexpected reading."),
              }):
            continue  # Exact OSHB WLC editorial annotation, not running text.
        elif (book == "Eccl" and chapter == 12 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (5, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
              }):
            continue  # Exact OSHB WLC editorial annotation, not running text.
        elif ((book, chapter, number) in {("Isa", 44, 14), ("Jer", 39, 13)} and element.tag.endswith("}note")
              and element.attrib == {"n": "6"} and not list(element)
              and (element.text or "").strip() == "Small letter(s). Shown as small letters without a superscript note number."):
            continue  # WLC typography note; retain the marked letter in its running word.
        elif (book, chapter) == ("Isa", 9) and element.tag.endswith("}note") and not list(element) and (
                (number == 5 and element.attrib == {"type": "exegesis"}
                 and (element.text or "").strip() == "A single word in the text has been divided for exegesis.")
                or (number == 6 and element.attrib == {"n": "F"}
                    and (element.text or "").strip() == "Marks a consonant with an anomalous final form that is word-medial.")):
            continue  # Non-running WLC annotation; both written and oral forms remain available.
        elif ((book, chapter, number) == ("Lam", 5, 5) and element.tag.endswith("}note")
              and not list(element) and element.attrib == {"n": "Q"}
              and (element.text or "").strip() == "Marks a place where we agree with BHQ against BHS in reading L."):
            continue  # Exact pinned editorial annotation, outside running text.
        elif ((book, chapter, number) == ("Lam", 4, 4) and element.tag.endswith("}note")
              and not list(element) and element.attrib == {"n": "Q"}
              and (element.text or "").strip() == "Marks a place where we agree with BHQ against BHS in reading L."):
            continue  # Exact pinned editorial annotation, outside running text.
        elif (book == "Lam" and chapter == 3 and element.tag.endswith("}note") and not list(element)
              and ((number in {12, 25, 33} and element.attrib == {"n": "Q"}
                    and (element.text or "").strip() == "Marks a place where we agree with BHQ against BHS in reading L.")
                   or (number == 14 and element.attrib == {"n": "P"}
                       and (element.text or "").strip() == "We read the punctuation in L differently from BHQ."))):
            continue  # Exact pinned editorial annotations, outside running text.
        elif ((book, chapter, number) == ("Lam", 2, 3) and element.tag.endswith("}note")
              and element.attrib == {"n": "Q"} and not list(element)
              and (element.text or "").strip() == "Marks a place where we agree with BHQ against BHS in reading L."):
            continue  # Exact pinned editorial annotation, outside the running text.
        elif (book == "Lam" and chapter == 1 and element.tag.endswith("}note") and not list(element)
              and (number, element.get("n"), (element.text or "").strip()) in {
                  (1, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (4, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (11, "y", "Yathir readings in L which we have designated as Qeres when both Dothan and BHS list a Qere."),
              }):
            continue  # Pinned OSHB editorial notes; the written and oral forms remain available.
        elif (book == "Song" and element.tag.endswith("}note") and not list(element)
              and (chapter, number, element.get("n"), (element.text or "").strip()) in {
                  (1, 16, "C", "We read one or more accents in L differently from BHQ."),
                  (2, 14, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (2, 17, "C", "We read one or more accents in L differently from BHQ."),
                  (3, 8, "P", "We read the punctuation in L differently from BHQ."),
                  (3, 8, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (5, 2, "U", "We agree with both BHS 1997 and BHQ on an unexpected reading."),
                  (5, 11, "U", "We agree with both BHS 1997 and BHQ on an unexpected reading."),
                  (5, 16, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (6, 3, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (6, 5, "C", "We read one or more accents in L differently from BHQ."),
                  (8, 1, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (8, 12, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
                  (8, 13, "Q", "Marks a place where we agree with BHQ against BHS in reading L."),
              }):
            continue  # Exact OSHB annotations, outside the running text.
        elif ((book, chapter, number) == ("Song", 8, 6) and element.tag.endswith("}note")
              and element.attrib == {"type": "exegesis"} and not list(element)
              and (element.text or "").strip() == "A single word in the text has been divided for exegesis."):
            continue  # The separately displayed flame and divine name remain distinct WLC words.
        elif (book == "Hos" and element.tag.endswith("}note")
              and (chapter, number, element.get("n")) in [(2, 4, 'U'), (2, 16, 'Q'), (2, 17, 'U'), (4, 19, 'Q'), (8, 3, 'U'), (8, 9, 'Q'), (9, 4, 'U'), (9, 7, 'U'), (10, 3, 'Q'), (11, 7, 'U'), (13, 14, 'U'), (13, 15, 'U')]
              and element.attrib == {"n": element.get("n")} and not list(element)
              and (element.text or "").strip() == {'U': 'We agree with both BHS 1997 and BHQ on an unexpected reading.', 'Q': 'Marks a place where we agree with BHQ against BHS in reading L.'}[element.get("n")]):
            continue  # Exact WLC editorial comparison notes, not running text or qere.
        elif (book == "Joel" and element.tag.endswith("}note")
              and (chapter, number) in [(1, 15), (2, 12)]
              and element.attrib == {"n": "U"} and not list(element)
              and (element.text or "").strip() == 'We agree with both BHS 1997 and BHQ on an unexpected reading.'):
            continue  # Pinned WLC comparison annotations, not running Hebrew or qere.
        elif (book == "Amos" and element.tag.endswith("}note")
              and (chapter, number, element.get("n")) in [(1, 1, 'Q'), (1, 2, 'Q'), (1, 14, 'Q'), (4, 11, 'Q'), (6, 2, 'U'), (6, 6, 'Q'), (9, 4, 'U'), (9, 5, 'Q')]
              and element.attrib == {"n": element.get("n")} and not list(element)
              and (element.text or "").strip() == {'U': 'We agree with both BHS 1997 and BHQ on an unexpected reading.', 'Q': 'Marks a place where we agree with BHQ against BHS in reading L.'}[element.get("n")]):
            continue  # Exact pinned edition comparison notes, not running text or qere.
        elif (book == "Obad" and element.tag.endswith("}note")
              and (chapter, number, element.get("n")) in [(1, 1, 'Q'), (1, 17, 'U'), (1, 18, 'C')]
              and element.attrib == {"n": element.get("n")} and not list(element)
              and (element.text or "").strip() == {'Q': 'Marks a place where we agree with BHQ against BHS in reading L.', 'U': 'We agree with both BHS 1997 and BHQ on an unexpected reading.', 'C': 'We read one or more accents in L differently from BHQ.'}[element.get("n")]):
            continue  # Exact pinned Obadiah edition comparison notes, not running text.
        elif (book == "Jonah" and element.tag.endswith("}note")
              and (chapter, number) in [(1, 3), (3, 2), (3, 3), (3, 6)]
              and element.attrib == {"n": "U"} and not list(element)
              and (element.text or "").strip() == 'We agree with both BHS 1997 and BHQ on an unexpected reading.'):
            continue  # Exact WLC comparison notes, not running words.
        elif (book == 'Mic' and element.tag.endswith("}note") and not list(element)
              and element.attrib == {"n": element.get("n")}
              and (chapter, number, element.get("n"), (element.text or "").strip()) in {
                  (1, 15, 'Q', 'Marks a place where we agree with BHQ against BHS in reading L.'),
                  (3, 7, 'C', 'We read one or more accents in L differently from BHQ.'),
                  (5, 7, 'Q', 'Marks a place where we agree with BHQ against BHS in reading L.'),
                  (6, 3, 'Q', 'Marks a place where we agree with BHQ against BHS in reading L.'),
                  (7, 3, 'Q', 'Marks a place where we agree with BHQ against BHS in reading L.'),
              }):
            continue  # Exact printed-edition comparison notes; no running source words.
        elif (book == 'Hab' and element.tag.endswith("}note") and not list(element)
              and element.attrib == {"n": element.get("n")}
              and (chapter, number, element.get("n"), (element.text or "").strip()) in {
                  (1, 1, 'C', 'We read one or more accents in L differently from BHQ.'),
                  (1, 1, 'Q', 'Marks a place where we agree with BHQ against BHS in reading L.'),
                  (2, 8, 'U', 'We agree with both BHS 1997 and BHQ on an unexpected reading.'),
                  (3, 3, 'U', 'We agree with both BHS 1997 and BHQ on an unexpected reading.'),
                  (3, 4, 'Q', 'Marks a place where we agree with BHQ against BHS in reading L.'),
                  (3, 19, 'Q', 'Marks a place where we agree with BHQ against BHS in reading L.'),
              }):
            continue  # Exact printed-edition comparison notes; no running source words.
        elif (book == 'Zeph' and element.tag.endswith("}note") and not list(element)
              and element.attrib == {"n": element.get("n")}
              and (chapter, number, element.get("n"), (element.text or "").strip()) in {
                  (2, 15, 'C', 'We read one or more accents in L differently from BHQ.'),
                  (3, 10, 'Q', 'Marks a place where we agree with BHQ against BHS in reading L.'),
                  (3, 17, 'Q', 'We agree with both BHS 1997 and BHQ on an unexpected reading.'),
              }):
            continue  # Exact printed-edition comparison notes; no running source words.
        elif (book == 'Hag' and element.tag.endswith("}note") and not list(element)
              and element.attrib == {"n": element.get("n")}
              and (chapter, number, element.get("n"), (element.text or "").strip()) in {
                  (1, 10, 'Q', 'Marks a place where we agree with BHQ against BHS in reading L.'),
              }):
            continue  # Exact printed-edition comparison notes; no running source words.
        elif (book == 'Zech' and element.tag.endswith("}note") and not list(element)
              and element.attrib == {"n": element.get("n")}
              and (chapter, number, element.get("n"), (element.text or "").strip()) in {
                  (1, 4, 'U', 'We agree with both BHS 1997 and BHQ on an unexpected reading.'),
                  (1, 10, 'U', 'We agree with both BHS 1997 and BHQ on an unexpected reading.'),
                  (2, 2, 'U', 'We agree with both BHS 1997 and BHQ on an unexpected reading.'),
                  (2, 8, 'Q', 'Marks a place where we agree with BHQ against BHS in reading L.'),
                  (3, 4, 'C', 'We read one or more accents in L differently from BHQ.'),
                  (4, 2, 'U', 'We agree with both BHS 1997 and BHQ on an unexpected reading.'),
                  (6, 7, 'U', 'We agree with both BHS 1997 and BHQ on an unexpected reading.'),
                  (6, 12, 'Q', 'Marks a place where we agree with BHQ against BHS in reading L.'),
                  (8, 14, 'U', 'We agree with both BHS 1997 and BHQ on an unexpected reading.'),
                  (8, 23, 'C', 'We read one or more accents in L differently from BHQ.'),
                  (9, 11, 'V', 'We read one or more vowels in L differently from BHQ.'),
                  (10, 2, 'U', 'We agree with both BHS 1997 and BHQ on an unexpected reading.'),
                  (14, 3, 'Q', 'Marks a place where we agree with BHQ against BHS in reading L.'),
                  (14, 4, 'U', 'We agree with both BHS 1997 and BHQ on an unexpected reading.'),
              }):
            continue  # Exact printed-edition comparison notes; no running source words.
        elif (book == 'Mal' and element.tag.endswith("}note") and not list(element)
              and element.attrib == {"n": element.get("n")}
              and (chapter, number, element.get("n"), (element.text or "").strip()) in {
                  (1, 8, 'Q', 'Marks a place where we agree with BHQ against BHS in reading L.'),
                  (1, 9, 'U', 'We agree with both BHS 1997 and BHQ on an unexpected reading.'),
              }):
            continue  # Exact printed-edition comparison notes; no running source words.
        elif element.tag.endswith("}note") and element.get("n") in {"1", "4", "a", "c", "k", "n", "p", "q", "v"}:
            continue
        elif ((book, chapter, number) == ("1Kgs", 22, 44) and element.tag.endswith("}note")
              and not list(element) and not element.attrib
              and (element.text or "").strip() == "KJV:1Kgs.22.43!b"):
            continue  # OSHB cross-reference to part of KJV 22:43, not running text.
        elif element.tag.endswith("}note") and re.fullmatch(r"KJV:" + re.escape(book) + r"\.\d+\.\d+", element.text or ""):
            continue  # A cross-reference, separate from the pinned running text.
        elif (element.tag.endswith("}note") and element.get("type") == "alternative"
              and element.find("./{*}rdg[@type='x-accent']") is not None):
            continue  # Alternate accents do not replace the pinned running text.
        elif ((book, chapter, number) in {("2Kgs", 6, 25), ("1Chr", 15, 13), ("1Chr", 20, 4), ("2Chr", 20, 1), ("2Chr", 20, 35), ("2Chr", 24, 4), ("2Chr", 30, 3), ("Ezra", 3, 5), ("Ps", 106, 1), ("Jer", 29, 23)}
              and element.tag.endswith("}note")
              and element.attrib == {"type": "exegesis"} and not list(element)
              and (element.text or "").strip() == "A single word in the text has been divided for exegesis."):
            continue  # Bare OSHB word-division metadata; the separate qere remains.
        elif (element.tag.endswith("}note") and element.get("type") == "exegesis"
              and element.find("./{*}rdg") is not None):
            continue  # Upstream note about the manuscript's word division.
        elif book == "Dan" and element.tag.endswith("}note") and element.get("n") == "y":
            continue  # OSHB describes its yathir readings outside the running text.
        elif element.tag.endswith("}note") and element.get("type") == "variant":
            continue  # The alternate reading is exported separately.
        elif element.tag.endswith("}seg"):
            words.append((None, None, [(element.text, None, None)], None))
        else:
            raise ValueError(f"Unexpected source element {element.tag}")
    return words


def import_lxx(cache, morphology, number=1, chapter=1, paragraph=None, book="Gen", edition=None):
    path = cache / artifact_name(book, "lxx", edition)
    root = parse_source(path, path.stat().st_mtime_ns)
    chapter_node = swete_chapter_index(root).get(str(chapter))
    verse_node = chapter_node.find(f"./{{*}}div[@subtype='verse'][@n='{number}']")
    if verse_node is None and book == "Ps" and chapter == 129 and number in {4, 5, 6, 7, 8}:
        verse_node = chapter_node.find(f"./{{*}}div[@subtype='verse'][@n='3']/{{*}}div[@subtype='verse'][@n='{number}']")
    paragraphs = verse_node.findall("./{*}p")
    if not paragraphs and verse_node.find("./{*}l") is not None:
        paragraphs = [verse_node]
    if not paragraphs and book == "Prov" and number == 1 and 6 <= chapter <= 29:
        paragraphs = [verse_node]  # Swete wraps the first verse in a line group here.
    if not paragraphs and (book, chapter, number) in {("Ps", 129, 3), ("Ps", 129, 4)}:
        paragraphs = [verse_node]
    if paragraph is None and len(paragraphs) != 1:
        raise ValueError(f"{book} {chapter}:{number} needs an explicit paragraph selection")
    lam_acrostic = book == "Lam" and paragraph is None and bool(verse_node.findall("./{*}p"))
    if lam_acrostic:
        if (len(paragraphs) != 1 or list(verse_node)[0] is not paragraphs[0]
                or list(paragraphs[0]) or not re.fullmatch(r"[^\s]+", (paragraphs[0].text or "").strip())
                or not verse_node.findall("./{*}l")):
            raise ValueError(f"Unexpected Swete Lamentations {chapter}:{number} acrostic structure")
    mixed_verse = (book, chapter, number, paragraph) == ("Exod", 15, 19, None) or lam_acrostic
    verse = verse_node if mixed_verse else paragraphs[0 if paragraph is None else paragraph - 1]
    text_elements = {"l", "p"} if mixed_verse else {"l"}
    if (book, chapter, number) == ("Dan", 4, "34c"):
        text_elements.add("lg")
    psalms_verse_group = book == "Ps" or (book == "Prov" and number == 1 and 6 <= chapter <= 29)
    if psalms_verse_group:
        groups = verse.findall("./{*}lg")
        if not groups:
            raise ValueError(f"Missing Swete Psalm {chapter}:{number} line group")
        for group in groups:
            if ((group.text or "").strip() or
                    any((child.tail or "").strip() for child in group)):
                raise ValueError(f"Unaccounted Swete Psalm {chapter}:{number} line-group text")
            for child in group:
                tag = child.tag.rsplit("}", 1)[-1]
                if tag == "l":
                    if any(nested.tag.rsplit("}", 1)[-1] != "lb" or list(nested)
                           or (nested.text or "").strip() for nested in child):
                        raise ValueError(f"Unexpected Swete Psalm {chapter}:{number} intra-line markup")
                elif (tag != "lb" and not (tag == "note" and child.get("type") == "marginal")) or list(child):
                    raise ValueError(f"Unexpected Swete Psalm {chapter}:{number} line-group child")
        text_elements.add("lg")
        if (chapter, number) == (129, 3):
            nested = verse.findall("./{*}div")
            if [(x.get("subtype"), x.get("n")) for x in nested] != [("verse", str(n)) for n in range(4, 9)]:
                raise ValueError("Unexpected nested Swete Psalm 129 inventory")
            # Those verses are imported separately, never flattened into native 129:3.
            allowed_markers = {"div"}
        else:
            allowed_markers = set()
    else:
        allowed_markers = set()
    if (book, chapter, number, paragraph) == ("1Chr", 12, 18, None):
        # The pinned Oath of Amasai has one line group with exactly five source lines.
        groups = verse.findall("./{*}lg")
        if len(groups) != 1 or [c.tag.rsplit("}", 1)[-1] for c in groups[0]] != ["l"] * 5:
            raise ValueError("Unexpected Swete 1 Chronicles 12:18 line group")
        text_elements.add("lg")
    chronicler_song = book == "1Chr" and chapter == 16 and paragraph is None and number in (
        set(range(7, 24)) | set(range(25, 37))
    )
    if chronicler_song:
        # Preserve the pinned psalm's lines as running text and exclude its one marginal siglum.
        groups = verse.findall("./{*}lg")
        if len(groups) != 1:
            raise ValueError(f"Unexpected Swete 1 Chronicles 16:{number} line groups")
        line_count = {7: 1, 35: 4, 36: 3}.get(number, 2)
        children = list(groups[0])
        expected = ["l", "note", "l"] if number == 28 else ["l"] * line_count
        if [c.tag.rsplit("}", 1)[-1] for c in children] != expected or any(list(c) for c in children):
            raise ValueError(f"Unexpected Swete 1 Chronicles 16:{number} line structure")
        if number == 28 and (children[1].attrib, children[1].text) != ({"type": "marginal"}, "B"):
            raise ValueError("Unexpected Swete 1 Chronicles 16:28 marginal note")
        text_elements.add("lg")
    chronicles_temple_hymn = (book, chapter, number, paragraph) == ("2Chr", 5, 13, None)
    if chronicles_temple_hymn:
        # Keep the two pinned hymn lines in the running text, without the printed marginal siglum.
        groups = verse.findall("./{*}lg")
        if len(groups) != 1:
            raise ValueError("Unexpected Swete 2 Chronicles 5:13 hymn grouping")
        children = list(groups[0])
        if [c.tag.rsplit("}", 1)[-1] for c in children] != ["note", "l", "l"] or any(list(c) for c in children):
            raise ValueError("Unexpected Swete 2 Chronicles 5:13 hymn markup")
        if (children[0].attrib, children[0].text) != ({"type": "marginal"}, "P"):
            raise ValueError("Unexpected Swete 2 Chronicles 5:13 hymn siglum")
        text_elements.add("lg")
    chronicles_dedication_hymn = (book, chapter, number, paragraph) == ("2Chr", 7, 3, None)
    if chronicles_dedication_hymn:
        # Before wrapping the liturgy within its native verse, verify the two exact hymn lines.
        groups = verse.findall("./{*}lg")
        expected = ["Ὅτι ἀγαθόν,", "ὅτι εἰς τὸν αἰῶνα τὸ ἔλεος αὐτοῦ."]
        if (len(groups) != 1 or len(groups[0]) != 2
                or any(not line.tag.endswith("}l") or list(line) for line in groups[0])
                or [line.text for line in groups[0]] != expected):
            raise ValueError("Unexpected Swete 2 Chronicles 7:3 hymn markup")
        text_elements.add("lg")
    chronicles_jehoshaphat_hymn = (book, chapter, number, paragraph) == ("2Chr", 20, 21, None)
    if chronicles_jehoshaphat_hymn:
        groups = verse.findall("./{*}lg")
        expected = ["Ἐξομολογεῖσθε τῷ κυρίῳ.", "ὅτι εἰς τὸν αἰῶνα τὸ ἔλεος αὐτοῦ."]
        if (len(groups) != 1 or len(groups[0]) != 2
                or any(not line.tag.endswith("}l") or list(line) for line in groups[0])
                or [line.text for line in groups[0]] != expected):
            raise ValueError("Unexpected Swete 2 Chronicles 20:21 hymn markup")
        text_elements.add("lg")
    ezra_foundation_hymn = (book, chapter, number, paragraph) == ("Ezra", 3, 11, None)
    if ezra_foundation_hymn:
        groups = verse.findall("./{*}lg")
        expected = ["Ὅτι ἀγαθόν,", "ὅτι εἰς τὸν αἰῶνα τὸ ἔλεος αὐτοῦ ἐπὶ Ἰσραήλ."]
        if (len(groups) != 1 or len(groups[0]) != 2
                or any(not line.tag.endswith("}l") or list(line) for line in groups[0])
                or [line.text for line in groups[0]] != expected):
            raise ValueError("Unexpected Swete Ezra 3:11 hymn markup")
        text_elements.add("lg")
    chronicles_gap_openings = {
            (36, 5): 'Ὼν εἴκοσι καὶ πέντε',
            (36, 22): 'Ἔτους πρώτου βασιλέως Περσῶν',
            (34, 1): 'Ὢυ ὀκτὼ ἐτῶν',
            (33, 1): 'Ων δέκα δύο ἐτῶν',
            (24, 1): 'Ων ἑπτὰ ἐτῶν',
    }
    chronicles_gap_prefix = chronicles_gap_openings.get((chapter, number)) if book == "2Chr" and paragraph is None else None
    if chronicles_gap_prefix is not None:
        # A nonlexical TEI gap precedes the first attested Greek word. Keep its tail unchanged.
        gaps = verse.findall("./{*}gap")
        if (len(gaps) != 1 or list(verse)[0] is not gaps[0] or (verse.text or "").strip()
                or gaps[0].attrib != {"reason": "omitted"} or list(gaps[0]) or gaps[0].text
                or not (gaps[0].tail or "").startswith(chronicles_gap_prefix)):
            raise ValueError(f"Unexpected Swete 2 Chronicles {chapter}:{number} opening gap")
        text_elements.add("gap")
    isaiah_title_line = (book, chapter, number, paragraph) == ("Isa", 2, 1, None)
    if isaiah_title_line:
        groups = verse.findall("./{*}lg")
        if (len(groups) != 1 or len(groups[0]) != 1 or list(groups[0][0])
                or not groups[0][0].tag.endswith("}l")
                or (groups[0][0].text or "").strip() != "καὶ περὶ Ἰερουσαλήμ."
                or (groups[0].text or "").strip() or (groups[0][0].tail or "").strip()):
            raise ValueError("Unexpected Swete Isaiah 2:1 title line")
        text_elements.add("lg")
    if (book, chapter, number, paragraph) == ("Isa", 38, 9, None):
        groups = verse.findall("./{*}lg")
        if (len(groups) != 1 or len(groups[0]) != 1 or list(groups[0][0])
                or not groups[0][0].tag.endswith("}l")
                or (groups[0][0].text or "").strip() != "τῆς μαλακίας αὐτοῦ."
                or (groups[0].text or "").strip() or (groups[0][0].tail or "").strip()):
            raise ValueError("Unexpected Swete Isaiah 38:9 title line")
        text_elements.add("lg")
    if (book, chapter, number, paragraph) == ("Jer", 23, 6, None):
        # The pinned section heading physically ends verse 6 before native verse 9.
        groups = verse.findall("./{*}lg")
        if (len(groups) != 1 or len(groups[0]) != 1 or list(groups[0][0])
                or not groups[0][0].tag.endswith("}l")
                or (groups[0][0].text or "").strip() != "Ἐν τοῖς προφήταις."
                or (groups[0].text or "").strip() or (groups[0][0].tail or "").strip()
                or not (verse.text or "").strip().endswith("Κύριος Ἰωσέδεκ.")):
            raise ValueError("Unexpected Swete Jeremiah 23:6 section heading")
        text_elements.add("lg")
    jonah_poetry = book == "Jonah" and chapter == 2 and paragraph is None and number in (3, 4, 5, 6, 7, 8, 9, 10, 11)
    if jonah_poetry:
        lines = verse.findall("./{*}lg")
        expected = {3: 3, 4: 4, 5: 3, 6: 3, 7: 2, 8: 3, 9: 2, 10: 2, 11: 1}[number]
        if (len(lines) != 1 or len(lines[0]) != expected or lines[0].attrib
                or any(not q.tag.endswith("}l") or list(q)
                       or (q.attrib and (number != 8 or q.attrib != {"rend":"indent"} or q.text != "ἐμνήσθην,"))
                       for q in lines[0])):
            raise ValueError("Unexpected exact Swete Jonah 2 line group")
        if [q.tag.rsplit("}",1)[-1] for q in verse] != (["note","pb","note","lg"] if number == 3 else ["lg"]):
            raise ValueError("Unexpected Swete Jonah 2 verse structure")
        text_elements.add("lg")
    if (book, chapter, number, paragraph) == ("Jonah", 2, 1, None):
        # The named object of swallowing appears in Swete's running text.
        # Account for its exact erroneous TEI delete wrapper without changing the word.
        d = list(verse)
        if (len(d) != 1 or not d[0].tag.endswith("}del") or d[0].attrib != {"status":"error"}
                or list(d[0]) or d[0].text != "Ἰωνᾶν·"):
            raise ValueError("Unexpected Swete Jonah 2:1 source wrapper")
        text_elements.add("del")
    hab_poem = (book, chapter, paragraph) == ("Hab", 3, None)
    if hab_poem:
        shapes = {1: (('lg',), (1,)), 2: (('lg',), (6,)), 3: (('lg',), (4,)), 4: (('lg',), (3,)), 5: (('lg',), (2,)), 6: (('lg',), (4,)), 7: (('lg',), (2,)), 8: (('lg', 'note', 'pb', 'note', 'lg'), (2, 3)), 9: (('lg',), (3,)), 10: (('lg',), (5,)), 11: (('lg',), (3,)), 12: (('lg',), (2,)), 13: (('lg',), (4,)), 14: (('lg',), (3,)), 15: (('lg',), (2,)), 16: (('lg', 'note', 'note', 'pb', 'lg'), (4, 3)), 17: (('lg',), (6,)), 18: (('lg',), (2,)), 19: (('lg',), (4,))}
        groups = verse.findall("./{*}lg")
        if (tuple(q.tag.rsplit("}", 1)[-1] for q in verse), tuple(map(len, groups))) != shapes.get(number):
            raise ValueError("Unexpected exact Swete Habakkuk 3 poem structure")
        for gi, g in enumerate(groups):
            if g.attrib or (g.text or "").strip():
                raise ValueError("Unexpected exact Swete Habakkuk 3 line-group markup")
            for li, l in enumerate(g):
                if (number, gi, li) == (16, 1, 1):
                    if (not l.tag.endswith("}note") or l.attrib != {"type": "marginal"}
                            or l.text != "B" or list(l) or (l.tail or "").strip()):
                        raise ValueError("Unexpected exact Swete Habakkuk 3 margin siglum")
                elif not l.tag.endswith("}l") or l.attrib or list(l) or not l.text or (l.tail or "").strip():
                    raise ValueError("Unexpected exact Swete Habakkuk 3 line markup")
        text_elements.add("lg")
    if any(child.tag.rsplit("}", 1)[-1] not in text_elements | allowed_markers | {"lb", "pb", "note", "milestone"} for child in verse):
        raise ValueError(f"Unexpected {book} {chapter}:{number} TEI markup")
    fragments = [verse.text or ""]
    clipped_sam_apparatus = (book, chapter, number, paragraph) == ("1Sam", 11, 11, None)
    if clipped_sam_apparatus:
        running, printed, stray = fragments[0].partition("XI")
        apparatus = stray + "".join(child.tail or "" for child in verse
                                    if child.tag.endswith("}milestone") and child.get("unit") == "altpage1")
        if not printed or sha256(apparatus.encode("utf-8")).hexdigest() != "abc9dc29a626d846e048f61e62a8cb40a7724abe0ed5b0860fda46035c390b73":
            raise ValueError("Unexpected 1 Samuel 11:11 apparatus boundary")
        fragments = [running, " XI "]
    for child in verse:
        if clipped_sam_apparatus and child.tag.endswith("}milestone") and child.get("unit") == "altpage1":
            continue
        if ((book, chapter, number, paragraph) == ("Judg", 18, 8, None)
                and child.tag.endswith("}note") and child.get("type") == "footnote"
                and (child.text or "").strip() == "Α"):
            # The pinned TEI moved this apparatus into the note's tail, before the page break.
            if sha256((child.tail or "").encode("utf-8")).hexdigest() != "21610098cc815eceb6d079300cebbe550700b18dd6d3c1accac5fcac4677a4ed":
                raise ValueError("Unexpected Judges 18:8 apparatus boundary")
            fragments.append(" ")
            continue
        if (chronicler_song or chronicles_temple_hymn or chronicles_dedication_hymn
                or chronicles_jehoshaphat_hymn or ezra_foundation_hymn) and child.tag.endswith("}lg"):
            fragments.extend((" ", " ".join(line.text for line in child if line.tag.endswith("}l")), " "))
        elif jonah_poetry and child.tag.endswith("}lg"):
            fragments.extend((" ", " ".join(line.text for line in child), " "))
        elif hab_poem and child.tag.endswith("}lg"):
            fragments.extend((" ", " ".join(line.text for line in child if line.tag.endswith("}l")), " "))
        elif psalms_verse_group and child.tag.endswith("}lg"):
            fragments.extend((" ", " ".join("".join(line.itertext()) for line in child if line.tag.endswith("}l")), " "))
        elif ((book, chapter, number, paragraph) == ("Song", 4, 7, None)
              and child.tag.endswith("}lb") and child.attrib == {"n": "8"} and not list(child)):
            fragments.append(" 8 ")
        elif child.tag.rsplit("}", 1)[-1] in text_elements:
            fragments.extend((" ", "".join(child.itertext()), " "))
        fragments.append(child.tail or "")
    if (book, chapter, number, paragraph) == ("Song", 6, 12, None):
        # The next chapter starts with one running line before its first numbered wrapper.
        next_chapter = root.find(".//{*}div[@subtype='chapter'][@n='7']")
        leading = []
        for node in next_chapter:
            if node.get("subtype") == "verse":
                if node.get("n") != "1":
                    raise ValueError("Unexpected first Swete Song 7 wrapper")
                break
            leading.append(node)
        if ([node.tag.rsplit("}", 1)[-1] for node in leading] != ["pb", "note", "l"]
                or leading[0].get("n") != "516" or leading[1].get("type") != "marginal"
                or (leading[1].text or "").strip() != "B" or list(leading[2])
                or (leading[2].text or "").strip() != "ἐπίστρεφε, ἐπίστρεφε, καὶ ὀψόμεθα ἐν σοί."):
            raise ValueError("Unexpected loose running line at the Swete Song 6/7 boundary")
        fragments.extend((" ", (leading[2].text or "").strip()))
    text = "".join(fragments)
    if (book, chapter, number, paragraph) == ("2Kgs", 23, 31, None):
        # The TEI begins this verse with displaced apparatus to an earlier verse.
        apparatus, opening, running = text.partition("καὶ τρίμηνον")
        if not opening or sha256(apparatus.encode("utf-8")).hexdigest() != "279bfe6da874e2499c172cd8b221134bc4504cbb5251ae914ee6539165c1f9d0":
            raise ValueError("Unexpected 2 Kings 23:31 apparatus boundary")
        text = opening + running
    proverbs_contamination = None
    if (book, chapter, number, paragraph) == ("Prov", 19, 6, None):
        # The pinned verse's last two lines have mixed-script damage and a
        # clipped incursion from Job 7:12; preserve them as unlinked evidence.
        expected_lines = ("μάρτυς ψευδὴς οὐκ ἀτιμώρητος ἔσται,",
                          "͎܎ҏďĎ̠εἰμι ἢ δράκων,",
                          "ὅτι κατέταξας ἐπʼ ἐμέ φυλ")
        children = list(verse)
        if (len(children) != 3 or any(c.tag.rsplit("}", 1)[-1] != "l" or list(c) for c in children)
                or tuple(c.text for c in children) != expected_lines):
            raise ValueError("Unexpected Swete Proverbs 19:6 transcription boundary")
        text = expected_lines[0]
        proverbs_contamination = " " + " ".join(expected_lines[1:])
    parses = None if morphology is None else iter(morphology)
    words = []
    index = 0
    heading = {(9, 1): "IX", (28, 1): "XXVIII", (32, 1): "XXXII"}.get((chapter, number)) if book == "Gen" else EXODUS_ATTACHED_HEADINGS.get((chapter, number)) if book == "Exod" else None
    if book == "Dan":
        heading = DANIEL_ATTACHED_HEADINGS.get((chapter, number))
    if book == "Num":
        heading = {(24, 1): "XXIV", (32, 1): "XXXII"}.get((chapter, number))
    if book == "Deut" and (chapter, number) == (19, 1):
        heading = "XIX"
    if book == "Josh" and (chapter, number) == (4, 1):
        heading = "IV"
    if book == "1Sam" and (chapter, number) == (2, 1):
        heading = "II"
    if book == "1Sam" and (chapter, number) in {(7, 1), (9, 1), (10, 1)}:
        heading = {(7, 1): "VII", (9, 1): "IX", (10, 1): "X"}[(chapter, number)]
    if book == "1Sam" and (chapter, number) == (20, 1):
        heading = "XX"
    if book == "1Sam" and (chapter, number) == (23, 1):
        heading = "XXIII"
    if book == "2Sam" and (chapter, number) in {(3, 1), (4, 1), (12, 1), (16, 1), (17, 1), (20, 1)}:
        heading = {(3, 1): "III", (4, 1): "IV", (12, 1): "XII", (16, 1): "XVI", (17, 1): "XVII", (20, 1): "XX"}[(chapter, number)]
    if (book, chapter, number) in {("1Kgs", 2, "46a"), ("1Kgs", 2, "46j")}:
        # Keep the leading pinned marks in the original, not in lexical English links.
        heading = {"46a": "K", "46j": "κ"}[number]
    if (book, chapter, number) == ("1Kgs", 5, 1):
        heading = "V"
    if (book, chapter, number) == ("1Kgs", 6, 1):
        heading = "VI"
    if (book, chapter, number) == ("1Kgs", 15, 1):
        heading = "XV"
    if (book, chapter, number) == ("2Kgs", 7, 1):
        heading = "VII"
    if (book, chapter, number, paragraph) == ("2Kgs", 19, 1, None) and text.lstrip().startswith("XIXβασιλεὺς"):
        heading = "XIX"
    if (book, chapter, number, paragraph) == ("2Kgs", 23, 1, None) and text.lstrip().startswith("XXIIIἐπέστρεψαν"):
        heading = "XXIII"
    if (book, chapter, number, paragraph) == ("2Kgs", 24, 1, None) and text.lstrip().startswith("XXIVκαὶ"):
        heading = "XXIV"
    if (book, chapter, number, paragraph) == ("2Kgs", 25, 1, None) and text.lstrip().startswith("XXVπᾶσα"):
        heading = "XXV"
    if (book, chapter, number, paragraph) in {("2Chr", 36, "4a", None), ("2Chr", 36, "5a", None)}:
        # Exact pinned Latin/Greek opening labels are printed, not lexical.
        heading = {"4a": "a", "5a": "α"}[number]
        prefix = {"4a": "a καὶτὸ", "5a": "α ἐν"}[number]
        if not text.lstrip().startswith(prefix):
            raise ValueError(f"Missing pinned Swete 2 Chronicles 36:{number} opening label")
    if (book, chapter, number, paragraph) in {("Ps", 69, 3, None), ("Ps", 69, 5, None)}:
        # Rejoin only these line-end hyphenations; each intact participle is one occurrence.
        breaks = {3: (("βουλό- μενοί", "βουλόμενοί"),),
                  5: (("ζη- τοῦντές", "ζητοῦντές"), ("ἀγα- πῶντες", "ἀγαπῶντες"))}
        for printed, lexical in breaks[number]:
            if text.count(printed) != 1:
                raise ValueError(f"Missing expected Swete Psalm 69:{number} word division")
            text = text.replace(printed, lexical)
    if (book, chapter, number, paragraph) == ("Ps", 71, 12, None):
        # Keep native ownership and original display; the pinned noun and verb are fused.
        if text.count("βοηθόςφείσεται") != 1:
            raise ValueError("Unexpected Swete Psalm 71:12 fused helper and verb")
        text = text.replace("βοηθόςφείσεται", "βοηθός φείσεται")
    if (book, chapter, number, paragraph) == ("Ps", 73, 16, None):
        # The last word of the night clause touches the following pronoun in the pin.
        if text.count("νύξσὺ") != 1:
            raise ValueError("Unexpected Swete Psalm 73:16 fused night and pronoun")
        text = text.replace("νύξσὺ", "νύξ σὺ")
    if (book, chapter, number, paragraph) == ("Ps", 73, 21, None):
        # Join the segmented participle lexically without changing its letters.
        if text.count("κατηησ χυμμένος") != 1:
            raise ValueError("Unexpected Swete Psalm 73:21 divided participle")
        text = text.replace("κατηησ χυμμένος", "κατηησχυμμένος")
    if (book, chapter, number, paragraph) == ("Ps", 91, 10, None):
        # Rejoin a line-end division so ἀνομίαν is one lexical occurrence.
        printed = "ἀνο- μίαν"
        if text.count(printed) != 1:
            raise ValueError("Unexpected Swete Psalm 91:10 word division")
        text = text.replace(printed, "ἀνομίαν")
    if (book, chapter, number, paragraph) == ("Ps", 76, 14, None):
        if text.count("σουοὐ") != 1:
            raise ValueError("Unexpected Swete Psalm 76:14 fused pronouns")
        text = text.replace("σουοὐ", "σου οὐ")
    if (book, chapter, number, paragraph) == ("Ps", 76, 18, None):
        if text.count("π λῆθος") != 1:
            raise ValueError("Unexpected Swete Psalm 76:18 split noun")
        text = text.replace("π λῆθος", "πλῆθος")
    if (book, chapter, number, paragraph) == ("Ps", 77, 36, None):
        if text.count("καὶσσῃ") != 1:
            raise ValueError("Unexpected Swete Psalm 77:36 fused damaged phrase")
        text = text.replace("καὶσσῃ", "καὶ σσῃ")
    if (book, chapter, number, paragraph) == ("Ps", 79, 1, None):
        if text.count("μαρτύ. ριον") != 1:
            raise ValueError("Unexpected Swete Psalm 79:1 divided testimony")
        text = text.replace("μαρτύ. ριον", "μαρτύριον")
    if (book, chapter, number, paragraph) == ("Ps", 61, 2, None):
        # Keep the joined display but link the two lexical occurrences separately.
        if text.count("ψυχἠμου") != 1:
            raise ValueError("Unexpected Swete Psalm 61:2 fused soul and possessive")
        text = text.replace("ψυχἠμου", "ψυχἠ μου")
    if (book, chapter, number, paragraph) == ("Ps", 56, 1, None):
        # Saul stands inside the interrupted engraving term in the pinned heading.
        # Split its lexical occurrence, keeping the original visible adjacency.
        if text.count("στηλοΣαούλ γραφίαν") != 1:
            raise ValueError("Unexpected Swete Psalms 56:1 interrupted engraving heading")
        text = text.replace("στηλοΣαούλ γραφίαν", "στηλο Σαούλ γραφίαν")
    if (book, chapter, number, paragraph) == ("Ps", 34, 3, None):
        # Split the two attested words; preserve their attached middle dot in display.
        text = text.replace("τῶν·καταδιωκοντων", "τῶν· καταδιωκοντων")
    if (book, chapter, number, paragraph) == ("1Chr", 1, 54, None):
        # Split lexical tokens at the source middle dot without normalizing their display spacing.
        text = text.replace("Ζαφωείν·οὗτοι", "Ζαφωείν· οὗτοι")
    if (book, chapter, number, paragraph) == ("1Chr", 8, 32, None):
        # Split at the source full stop without adding a display space.
        text = text.replace("Σεμαά.καὶ", "Σεμαά. καὶ")
    if chronicler_song and number != 7:
        # Preserve a pinned printed verse label in the source, without any lexical link.
        heading = {11: "¹¹", 21: "²¹", 23: "²³", 31: "³¹", 32: "³²", 33: "³³"}.get(number, str(number))
        if not text.lstrip().startswith(heading):
            raise ValueError(f"Missing printed Swete 1 Chronicles 16:{number} label")
    if (book, chapter, number, paragraph) == ("1Chr", 24, 23, None):
        # Preserve the attached printed number; the entire passage is native verse 23.
        text = text.replace("τέταρτος.²⁴Οζειὴλ", "τέταρτος. ²⁴Οζειὴλ")
    if (book, chapter, number, paragraph) == ("1Chr", 26, 4, None):
        # Split the two names at the pinned comma while retaining the displayed adjacency.
        text = text.replace("Ἰωάθ,Σωχάρ", "Ἰωάθ, Σωχάρ")
    if (book, chapter, number, paragraph) == ("1Chr", 27, 26, None):
        # Rejoin the preposition's exact anomalous word break at the opening of the pinned verse.
        text = re.sub(r"^\s*ἐπ ὶ(?=\s+δὲ)", "ἐπὶ", text)
    if (book, chapter, number, paragraph) == ("1Chr", 28, 2, None):
        # Rejoin the exact verbal form divided by the print page break and its apparatus.
        text = re.sub(r"ἡτοί\s+μασα(?=\s+τὰ)", "ἡτοίμασα", text)
    if (book, chapter, number, paragraph) == ("2Chr", 4, 22, None):
        # Preserve the attached printed marker for the next passage without renumbering the native record.
        text = text.replace("χρυσᾶς.¹καὶ", "χρυσᾶς. ¹καὶ")
    if (book, chapter, number, paragraph) == ("2Chr", 6, 4, None):
        # Rejoin the exact word divided at the pinned line break without correcting its final letter.
        text = re.sub(r"ἐλά-\s+λησευ", "ἐλάλησευ", text)
    if (book, chapter, number, paragraph) == ("2Chr", 6, 32, None):
        # Rejoin the pinned split after the line-end punctuation within this one verbal form.
        text = re.sub(r"ἔλ\.\s+θωσιν", "ἔλθωσιν", text)
    if (book, chapter, number, paragraph) == ("2Chr", 7, 3, None):
        # Rejoin only the pinned broken word for the pavement at this line boundary.
        text = re.sub(r"λιθό\.\s+στρατπον", "λιθόστρατπον", text)
    if (book, chapter, number, paragraph) == ("2Chr", 7, 19, None):
        # Rejoin the one verb divided at the pinned print line break.
        text = re.sub(r"προσ-\s+κυνήσητε", "προσκυνήσητε", text)
    if (book, chapter, number, paragraph) == ("2Chr", 12, 2, None):
        # Join the pinned Greek name of Egypt at this exact line ending.
        text = text.replace("βασιλεὺς Αἰ\nγύπτου", "βασιλεὺς Αἰγύπτου")
    if (book, chapter, number, paragraph) == ("2Chr", 14, 11, None):
        # Rejoin only the pinned line break within the verb of trusting.
        text = text.replace("σοὶ πεποί\nθαμεν", "σοὶ πεποίθαμεν")
    if (book, chapter, number, paragraph) == ("2Chr", 23, 11, None):
        # Rejoin the exact printed line break within "royal diadem."
        text = re.sub(r"βασί\s+λειον", "βασίλειον", text)
    if (book, chapter, number, paragraph) == ("2Chr", 23, 18, None):
        # Rejoin the exact line-break division in this one aorist verb.
        text = re.sub(r"διέ\.\s+στειλεν", "διέστειλεν", text)
    if (book, chapter, number, paragraph) == ("2Chr", 27, 3, None):
        # Rejoin the exact divided name in this verse without changing its letters.
        text = text.replace("αὐτοῦ Ὄπ λα", "αὐτοῦ Ὄπλα")
    if (book, chapter, number, paragraph) == ("2Chr", 28, 19, None):
        # Rejoin the exact printed line break within the verb of humbling.
        text = re.sub(r"ἐταπεί\s+νωσεν", "ἐταπείνωσεν", text)
    if (book, chapter, number, paragraph) == ("2Chr", 29, 19, None):
        # Join only the exact digital division within the noun for altar.
        text = re.sub(r"θυσία-\s+στηρίου", "θυσίαστηρίου", text)
    if (book, chapter, number, paragraph) == ("2Chr", 30, 14, None):
        # Rejoin the exact running Greek verb divided in this verse.
        text = re.sub(r"ἐθυ\.\s+μιῶσαν", "ἐθυμιῶσαν", text)
    if (book, chapter, number, paragraph) == ("2Chr", 30, 24, None):
        # Rejoin the exact divided accusative for bulls.
        text = text.replace("μόσ χους χιλίους", "μόσχους χιλίους", 1)
    if (book, chapter, number, paragraph) == ("2Chr", 33, 19, None):
        # Join only the word whose printed line break follows προσ in this exact location.
        text = re.sub(r"¹¹⁹προσ-\s*ευχῆς", "¹¹⁹προσευχῆς", text)
    if (book, chapter, number, paragraph) == ("2Chr", 33, 1, None):
        # Join the exact page-layout division within the numeral fifty.
        text = re.sub(r"πεντή-\s+κοντα", "πεντήκοντα", text)
    if (book, chapter, number, paragraph) == ("Neh", 23, 16, None):
        # Rejoin the exact digital word division within Jerusalem.
        text = re.sub(r"Ἰερου-?\s+σαλήμ", "Ἰερουσαλήμ", text)
    if (book, chapter, number, paragraph) == ("Neh", 14, 14, None):
        # Rejoin the exact digital line division within the word for daughters.
        text = re.sub(r"θυγατέ-\s+ρων", "θυγατέρων", text)
    if (book, chapter, number, paragraph) == ("Neh", 11, 7, None):
        # Rejoin the exact digital division within the first-person plural verb.
        text = re.sub(r"διελύ-\s+σαμεν", "διελύσαμεν", text)
    if (book, chapter, number, paragraph) == ("Ezra", 10, 8, None):
        # Rejoin the exact digital line division inside the noun for the exile.
        text = re.sub(r"ἀποι\s+κίας", "ἀποικίας", text)
    if (book, chapter, number, paragraph) == ("Ezra", 4, 19, None):
        text = text.replace("ἐπαίρεται,καὶ", "ἐπαίρεται, καὶ")
    if (book, chapter, number, paragraph) == ("Esth", 5, 12, None):
        # The pinned text joins two lexical forms; keep the same surface and separate word links.
        text = text.replace("ἐμέκαὶ", "ἐμέ καὶ")
    if (book, chapter, number, paragraph) == ("Esth", 8, 15, None):
        # Rejoin just the pinned line break inside the plural verb of rejoicing.
        text = re.sub(r"ἐχάρη·\s+σαν", "ἐχάρησαν", text)
    if (book, chapter, number, paragraph) == ("Job", 2, 5, None):
        # Two lexical words touch in the pin; the running display remains joined.
        text = text.replace("αὐτοῦεἰ", "αὐτοῦ εἰ")
    if (book, chapter, number, paragraph) == ("Job", 2, 10, None):
        # Join only the exact line break in this verbal form.
        text = re.sub(r"ὐποί\s+σομεν", "ὐποίσομεν", text)
    if (book, chapter, number, paragraph) == ("Job", 4, 5, None):
        text = text.replace("ἐσπούδασας.5", "ἐσπούδασας. 5")
    if (book, chapter, number, paragraph) == ("Job", 6, 4, None):
        text = text.replace("λαλεῖνἵκεντοῦσί", "λαλεῖν ἵ κεντοῦσί")
    if (book, chapter, number, paragraph) == ("Job", 7, 9, None):
        # This location has a line break inside the one Greek underworld name.
        text = re.sub(r"ᾅ\s+δην", "ᾅδην", text)
    if (book, chapter, number, paragraph) == ("Job", 21, 25, None):
        text = text.replace("οὐφαγὼν", "οὐ φαγὼν")
    if (book, chapter, number, paragraph) == ("Job", 40, 15, None):
        text = re.sub(r"τετρά-\s+ποσιν", "τετράποσιν", text)
    if (book, chapter, number, paragraph) == ("Job", 38, 34, None):
        text = re.sub(r"ὑπακούσε-\s+ταί", "ὑπακούσεταί", text)
    if (book, chapter, number, paragraph) == ("Job", 38, 36, None):
        text = re.sub(r"ἐπι-\s+στήμηνς", "ἐπιστήμηνς", text)
    if (book, chapter, number, paragraph) == ("Job", 36, 26, None):
        text = text.replace("γνωσόμεθαἀριθμὸς", "γνωσόμεθα ἀριθμὸς")
    if (book, chapter, number, paragraph) == ("Job", 35, 13, None):
        text = text.replace("ἰδεῖναὐτὸς", "ἰδεῖν αὐτὸς")
    if (book, chapter, number, paragraph) == ("Job", 34, 31, None):
        text = text.replace("ἐνεχυράσωἄνευ", "ἐνεχυράσω ἄνευ")
    if (book, chapter, number, paragraph) == ("Job", 32, 3, None):
        text = re.sub(r"ἠδυνή-?\s+θησαν", "ἠδυνήθησαν", text)
    if (book, chapter, number, paragraph) == ("Job", 42, "17d", None):
        text = re.sub(r"θαιμι\s+νείτιδος", "θαιμινείτιδος", text)
    if (book, chapter, number, paragraph) == ("Isa", 2, 3, None):
        # Join the printed digital separation within the Greek word for nations.
        if text.count("ἔ θνη") != 1:
            raise ValueError("Unexpected divided nation token in Swete Isaiah 2:3")
        text = text.replace("ἔ θνη", "ἔθνη")
    if (book, chapter, number, paragraph) == ("Isa", 3, 18, None):
        if text.count("μηνίσ κους") != 1:
            raise ValueError("Unexpected divided crescent ornament in Swete Isaiah 3:18")
        text = text.replace("μηνίσ κους", "μηνίσκους")
    if (book, chapter, number, paragraph) in {("Isa", 5, 5, None), ("Isa", 5, 11, None)}:
        pieces, joined = {5: ("ἔστ ιι", "ἔστιι"), 11: ("σί κερα", "σίκερα")}[number]
        pattern = r"\s+".join(re.escape(part) for part in pieces.split())
        text, divisions = re.subn(pattern, joined, text)
        if divisions != 1:
            raise ValueError("Unexpected lexical division in Swete Isaiah 5")
    if (book, chapter, number, paragraph) == ("Isa", 5, 25, None):
        text, divisions = re.subn(r"ἐπά\.\s+ταξεν", "ἐπάταξεν", text)
        if divisions != 1:
            raise ValueError("Unexpected divided striking verb in Swete Isaiah 5:25")
    if (book, chapter, number, paragraph) == ("Isa", 6, 10, None):
        if text.count("/ὠσὶν") != 1:
            raise ValueError("Unexpected slash in Swete Isaiah 6:10")
        text = text.replace("/ὠσὶν", "/ ὠσὶν")
    if (book, chapter, number, paragraph) == ("Isa", 8, 7, None):
        text, divisions = re.subn(r"τεῖ\.\s+χος", "τεῖχος", text)
        if divisions != 1:
            raise ValueError("Unexpected divided wall noun in Swete Isaiah 8:7")
    if (book, chapter, number, paragraph) == ("Isa", 10, 12, None):
        for joined, parts in (("ἐπὶτὸν ἄρχοντα", "ἐπὶ τὸν ἄρχοντα"), ("ἐπὶτὸ ὕψος", "ἐπὶ τὸ ὕψος")):
            if text.count(joined) != 1:
                raise ValueError("Unexpected preposition/article join in Swete Isaiah 10:12")
            text = text.replace(joined, parts)
    if (book, chapter, number, paragraph) == ("Isa", 10, 13, None):
        if text.count("εἶπ εν") != 1:
            raise ValueError("Unexpected divided Swete Isaiah 10:13 reporting verb")
        text = text.replace("εἶπ εν", "εἶπεν")
    if (book, chapter, number, paragraph) == ("Isa", 15, 2, None):
        text, divisions = re.subn(r"Μωαβ\.\s+είτιδος", "Μωαβείτιδος", text)
        if divisions != 1:
            raise ValueError("Unexpected split Moab noun in Swete Isaiah 15:2")
    if (book, chapter, number, paragraph) == ("Isa", 16, 9, None):
        text, divisions = re.subn('καταπα\\.\\s+τήσω', 'καταπατήσω', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 16:9")
    if (book, chapter, number, paragraph) == ("Isa", 16, 10, None):
        text, divisions = re.subn('ἀγαλ-,\\s+λίαμα', 'ἀγαλλίαμα', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 16:10")
    if (book, chapter, number, paragraph) == ("Isa", 16, 11, None):
        text, divisions = re.subn('καὶτὰ', 'καὶ τὰ', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 16:11")
    if (book, chapter, number, paragraph) == ("Isa", 16, 14, None):
        text, divisions = re.subn('ὀλ\\s+γοστὸς', 'ὀλγοστὸς', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 16:14")
    if (book, chapter, number, paragraph) == ("Isa", 17, 9, None):
        text, divisions = re.subn('κατέ\\.\\s+λιπον', 'κατέλιπον', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 17:9")
    if (book, chapter, number, paragraph) == ("Isa", 18, 7, None):
        text, divisions = re.subn('λαοῦτεθλιμμένου', 'λαοῦ τεθλιμμένου', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 18:7")
    if (book, chapter, number, paragraph) == ("Isa", 19, 6, None):
        text, divisions = re.subn('σ\\s+υναγωγὴ', 'συναγωγὴ', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 19:6")
    if (book, chapter, number, paragraph) == ("Isa", 19, 17, None):
        text, divisions = re.subn('χώρατῶν', 'χώρα τῶν', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 19:17")
    if (book, chapter, number, paragraph) == ("Isa", 19, 18, None):
        text, divisions = re.subn('Αἰ\\s+γύπτῳ', 'Αἰγύπτῳ', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 19:18")
    if (book, chapter, number, paragraph) == ("Isa", 19, 20, None):
        text, divisions = re.subn('εἰςτὸν', 'εἰς τὸν', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 19:20")
    if (book, chapter, number, paragraph) == ("Isa", 20, 3, None):
        text, divisions = re.subn('Αἰθίο\\s+ψιν', 'Αἰθίοψιν', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 20:3")
    if (book, chapter, number, paragraph) == ("Isa", 20, 4, None):
        text, divisions = re.subn('νεανίο\\s+ους', 'νεανίοους', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 20:4")
    if (book, chapter, number, paragraph) == ("Isa", 21, 3, None):
        text, divisions = re.subn('ἐσ\\s+πούδασα', 'ἐσπούδασα', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 21:3")
    if (book, chapter, number, paragraph) == ("Isa", 21, 7, None):
        text, divisions = re.subn('ἀναβάτηνὄνου', 'ἀναβάτην ὄνου', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 21:7")
    if (book, chapter, number, paragraph) == ("Isa", 22, 22, None):
        text, divisions = re.subn('ἀνοί\\s+γων', 'ἀνοίγων', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 22:22")
    if (book, chapter, number, paragraph) == ("Isa", 23, 2, None):
        text, divisions = re.subn('ἐνοι\\.\\s+κοῦντες', 'ἐνοικοῦντες', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 23:2")
    if (book, chapter, number, paragraph) == ("Isa", 23, 9, None):
        text, divisions = re.subn('ἔν\\.\\s+δοξον', 'ἔνδοξον', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 23:9")
    if (book, chapter, number, paragraph) == ("Isa", 24, 13, None):
        text, divisions = re.subn('πάνταἔσονται', 'πάντα ἔσονται', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 24:13")
    if (book, chapter, number, paragraph) == ("Isa", 24, 22, None):
        text, divisions = re.subn('ἀποκλεί\\s+σουσιν', 'ἀποκλείσουσιν', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 24:22")
    if (book, chapter, number, paragraph) == ("Isa", 25, 8, None):
        text, divisions = re.subn('θά\\.\\s+νατος', 'θάνατος', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 25:8")
    if (book, chapter, number, paragraph) == ("Isa", 28, 7, None):
        text, divisions = re.subn('κατεπι\\s+θησαν', 'κατεπιθησαν', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 28:7")
    if (book, chapter, number, paragraph) == ("Isa", 28, 19, None):
        text, divisions = re.subn(':νυκτὶ', ': νυκτὶ', text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 28:19")
    if (book, chapter, number, paragraph) == ("Isa", 30, 6, None):
        text, divisions = re.subn(r"ἀσ\s+πίδες", "ἀσπίδες", text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 30:6")
    if (book, chapter, number, paragraph) == ("Isa", 30, 22, None):
        text, divisions = re.subn(r"περικε\s+χρυσωμένα", "περικεχρυσωμένα", text)
        if divisions != 1:
            raise ValueError("Unexpected pinned lexical boundary in Swete Isaiah 30:22")
    if (book, chapter, number, paragraph) == ("Isa", 41, 7, None):
        # The pinned line division falls inside the first word for securing.
        text, divisions = re.subn(r"(?<!\S)ἰσ\s+χύρωσεν(?!\w)", "ἰσχύρωσεν", text)
        if divisions != 1:
            raise ValueError("Unexpected divided verb in Swete Isaiah 41:7")
    if (book, chapter, number, paragraph) == ("Isa", 44, 12, None):
        if text.count("αὐτοῦκαὶ") != 1:
            raise ValueError("Unexpected joined words in Swete Isaiah 44:12")
        text = text.replace("αὐτοῦκαὶ", "αὐτοῦ καὶ")
    if (book, chapter, number, paragraph) == ("Isa", 49, 14, None):
        # The pinned space divides the reporting verb, not an additional word.
        text, divisions = re.subn(r"(?<!\S)Εἶπ\s+εν(?!\w)", "Εἶπεν", text)
        if divisions != 1:
            raise ValueError("Unexpected divided verb in Swete Isaiah 49:14")
    if (book, chapter, number, paragraph) == ("Isa", 50, 2, None):
        # Join just the exact divided second negation.
        text, divisions = re.subn(r"(?<!\S)οὐ\s+κ(?=\s+ἦν\s+ὁ\s+ὑπακούων)", "οὐκ", text)
        if divisions != 1:
            raise ValueError("Unexpected divided negation in Swete Isaiah 50:2")
    if (book, chapter, number, paragraph) == ("Isa", 59, 17, None):
        text, divisions = re.subn(r"(?<!\S)ἐκδι\.\s+κήσεως(?!\w)", "ἐκδικήσεως", text)
        if divisions != 1:
            raise ValueError("Unexpected divided noun in Swete Isaiah 59:17")
    if (book, chapter, number, paragraph) == ("Isa", 64, 5, None):
        text, divisions = re.subn(r"(?<!\S)δί\s+καιον(?!\w)", "δίκαιον", text)
        if divisions != 1:
            raise ValueError("Unexpected precisely divided adjective in Swete Isaiah 64:5")
    if (book, chapter, number, paragraph) == ("Jer", 1, 2, None):
        text, divisions = re.subn(r"(?<!\S)Ἰ\s+ωσεία(?!\w)", "Ἰωσεία", text)
        if divisions != 1:
            raise ValueError("Unexpected exactly divided name in Swete Jeremiah 1:2")
    if (book, chapter, number, paragraph) == ("Jer", 3, 20, None):
        text, divisions = re.subn(r"(?<!\S)ἡθέ\.\s+τησεν(?!\w)", "ἡθέτησεν", text)
        if divisions != 1:
            raise ValueError("Unexpected exactly divided verb in Swete Jeremiah 3:20")
    if (book, chapter, number, paragraph) == ("Jer", 4, 31, None):
        fused = "Σειών·ἐκλυθήσεται"
        if text.count(fused) != 1:
            raise ValueError("Unexpected Swete Jeremiah 4:31 punctuation boundary")
        text = text.replace(fused, "Σειών· ἐκλυθήσεται")
    if book == "Jer" and chapter == 41 and paragraph is None and number in (16, 18):
        # Rejoin these exact Swete print line breaks inside individual words.
        split, word = {
            16: (r"ἐβεβη-\s+λώσατε", "ἐβεβηλώσατε"),
            18: (r"παρε-\s+ληλυθότας", "παρεληλυθότας"),
        }[number]
        text, count = re.subn(split, word, text)
        if count != 1:
            raise ValueError(f"Unexpected Swete Jeremiah 41:{number} lexical boundary")
    if (book, chapter, number, paragraph) == ("Jer", 43, 17, None):
        # The line break falls within the single reporting verb.
        text, count = re.subn(r"(?<!\S)ἠρώ\s+τησαν(?!\w)", "ἠρώτησαν", text)
        if count != 1:
            raise ValueError("Unexpected Swete Jeremiah 43:17 divided verb")
    if (book, chapter, number, paragraph) == ("Jer", 43, 29, None):
        # The pinned transcription separates the same prefix from both forms.
        for split, word in (("Εἰσ πορευόμενος", "Εἰσπορευόμενος"),
                            ("εἰσ πορεύσεται", "εἰσπορεύσεται")):
            if text.count(split) != 1:
                raise ValueError("Unexpected Swete Jeremiah 43:29 divided compound")
            text = text.replace(split, word)
    if (book, chapter, number, paragraph) == ("Jer", 4, 23, None):
        if text.split()[:2] != ["Ἐ", "ἔβλεψα"]:
            raise ValueError("Unexpected Swete Jeremiah 4:23 isolated editorial letter")
    if book == "Lam" and chapter == 2 and paragraph is None:
        # Rejoin only the six pinned printed end-of-line divisions in this chapter.
        for left, right in {8: [("κατα", "πατήματος"), ("ἡσθέ", "νησεν")],
                            18: [("ὀφθαλ", "μός")], 19: [("ἐκλυο", "μένων")],
                            20: [("θηλά", "ζοντα")], 21: [("αίχμα", "λωσία")]}.get(number, []):
            pattern = re.escape(left) + r"-?\s+" + re.escape(right)
            text, count = re.subn(pattern, left + right, text)
            if count != 1:
                raise ValueError(f"Unexpected Swete Lamentations 2:{number} printed word division")
    if (book, chapter, number, paragraph) == ("Lam", 4, 12, None):
        text, count = re.subn(r"Ἰε[.]\s+ρουσαλήμ", "Ἰερουσαλήμ", text)
        if count != 1:
            raise ValueError("Unexpected Swete Lamentations 4:12 divided place name")
    if (book, chapter, number, paragraph) == ("Lam", 4, 18, None):
        text, count = re.subn(r"πλα-?\s+τείαις", "πλατείαις", text)
        if count != 1:
            raise ValueError("Unexpected Swete Lamentations 4:18 printed word division")
    if (book, chapter, number, paragraph) == ("Ezek", 28, 26, None):
        if text.count("Ἰακώβ,(26)καὶ") != 1:
            raise ValueError("Unexpected Swete Ezekiel 28:26 joined printed reference")
        text = text.replace("Ἰακώβ,(26)καὶ", "Ἰακώβ, (26)καὶ")
    if (book, chapter, number, paragraph) == ("Ezek", 24, 25, None):
        if not text.startswith("Καὶσύ,") or text.count("Καὶσύ") != 1:
            raise ValueError("Unexpected Swete Ezekiel 24:25 joined opening")
        text = text.replace("Καὶσύ", "Καὶ σύ", 1)
    if (book, chapter, number, paragraph) == ("Ezek", 20, 47, None):
        if text.count("ΝάγεβἌκουε") != 1:
            raise ValueError("Unexpected Swete Ezekiel 20:47 joined words")
        text = text.replace("ΝάγεβἌκουε", "Νάγεβ Ἄκουε")
    if (book, chapter, number, paragraph) == ("Ezek", 20, 26, None):
        # The pinned infinitive and its subject touch in the running text.
        if text.count("διαπορεύεσθαίμε") != 1:
            raise ValueError("Unexpected Swete Ezekiel 20:26 joined words")
        text = text.replace("διαπορεύεσθαίμε", "διαπορεύεσθαί με")
    if (book, chapter, number, paragraph) == ("Ezek", 19, 14, None):
        # Split the last preposition and noun for alignment; retain their joined source display.
        if text.count("εἰςθρῆνον") != 1:
            raise ValueError("Unexpected Swete Ezekiel 19:14 joined words")
        text = text.replace("εἰςθρῆνον", "εἰς θρῆνον")
    if (book, chapter, number, paragraph) == ("Ezek", 9, 3, None):
        if text.count("τὸ—αἴθριον") != 1:
            raise ValueError("Unexpected Swete Ezekiel 9:3 joined article and noun")
        text = text.replace("τὸ—αἴθριον", "τὸ— αἴθριον")
    if (book, chapter, number, paragraph) == ("Ezek", 8, 16, None):
        if text.count("εἴκοσιἄνδρες") != 1:
            raise ValueError("Unexpected Swete Ezekiel 8:16 joined words")
        text = text.replace("εἴκοσιἄνδρες", "εἴκοσι ἄνδρες")
    if book == "Ezek" and chapter == 3 and paragraph is None and number in (3, 12):
        joined, parts = {3: ("στόματίμου", "στόματί μου"),
                         12: ("καὶἤκουσα", "καὶ ἤκουσα")}[number]
        if text.count(joined) != 1:
            raise ValueError(f"Unexpected Swete Ezekiel 3:{number} joined words")
        text = text.replace(joined, parts)
    if (book, chapter, number, paragraph) == ("Hos", 7, 6, None):
        # One exact TEI adjacency; separate the verb and adverb for occurrence alignment.
        if text.count("Ἐφράιμ ἐνεπλήσθηπρωὶ") != 1:
            raise ValueError("Unexpected Swete Hosea 7:6 joined verb and adverb")
        text = text.replace("Ἐφράιμ ἐνεπλήσθηπρωὶ", "Ἐφράιμ ἐνεπλήσθη πρωὶ")
    if (book, chapter, number, paragraph) == ("Joel", 1, 9, None):
        # Separate the joined verb and noun only for the attested Joel token.
        if not text.startswith("ἐξῆρταιθυσία") or text.count("ἐξῆρταιθυσία") != 1:
            raise ValueError("Unexpected Swete Joel 1:9 joined verb and noun")
        text = text.replace("ἐξῆρταιθυσία", "ἐξῆρται θυσία", 1)
    if book == "Amos" and chapter == 4 and paragraph is None and number in (7, 13):
        # Segment the exact joins for linking, never substituting the pinned spelling.
        joins = {7: {'μηνῶντοῦ': 'μηνῶν τοῦ', 'βρέξωμερlς': 'βρέξω μερlς'}, 13: {'ἐπιβαίνωνἐπὶἐπὶ': 'ἐπιβαίνων ἐπὶ ἐπὶ'}}[number]
        for joined, segmented in joins.items():
            if text.count(joined) != 1:
                raise ValueError("Unexpected joined Swete Amos 4 word")
            text = text.replace(joined, segmented, 1)
    if (book, chapter, number, paragraph) == ("Amos", 6, 10, None):
        # Keep the pinned Greek joined display; link the conjunction separately.
        if not text.startswith("καὶλήμψονται ") or text.count("καὶλήμψονται") != 1:
            raise ValueError("Unexpected joined Swete Amos 6:10 word")
        text = text.replace("καὶλήμψονται", "καὶ λήμψονται", 1)
    if (book, chapter, paragraph) == ("Jonah", 2, None) and number in JONAH_SWETE_NUMERALS:
        marker, first = JONAH_SWETE_NUMERALS[number]
        if text.split()[0] != marker + first:
            raise ValueError("Unexpected attached Swete Jonah 2 verse numeral")
    if (book, chapter, number, paragraph) == ("Amos", 8, 1, None):
        if not text.lstrip().startswith("(1)Οὕτως ") or text.count("¹καὶ") != 1:
            raise ValueError("Unexpected attached Swete Amos 8:1 verse markers")
    if (book, chapter, paragraph) == ("Hab", 3, None):
        if number in HAB_SWETE_FIGURES:
            sign, ident, _ = HAB_SWETE_FIGURES[number]
            if text.split()[0] != sign + ident:
                raise ValueError("Unexpected leading Swete Habakkuk 3 verse figure")
        if number in HAB_SWETE_MID_FIGURES:
            sign, ident, _, before = HAB_SWETE_MID_FIGURES[number]
            if text.count(sign + ident) != 1 or before + " " + sign + ident not in text:
                raise ValueError("Unexpected mid-line Swete Habakkuk 3 verse figure")
    if (book, chapter, number, paragraph) == ("Hab", 1, 5, None):
        # Segment only this pinned TEI join; the source display retains both conjunctions and their adjacency.
        joined = "ἀφανίσθητε·διότιδιότι"
        if text.split().count(joined) != 1:
            raise ValueError("Unexpected joined Swete Habakkuk 1:5 form")
        text = text.replace(joined, "ἀφανίσθητε· διότι διότι", 1)
    if (book, chapter, paragraph) == ("Zeph", 3, None) and number in (1, 2, 12):
        expected = {1: ("(1) δι᾿",), 2: ("(2) καὶ", "(2)οὐκ"), 12: ("¹³οἱ",)}
        if any(text.count(q) != 1 for q in expected[number]):
            raise ValueError("Unexpected exact Swete Zephaniah 3 source figures")
    if (book, chapter, number, paragraph) == ("Hag", 2, 1, None):
        if text.count("βασιλέως (1)τῷ μηνὶ") != 1:
            raise ValueError("Unexpected exact Swete Haggai 2:1 figure")
    if (book, chapter, number, paragraph) == ('Zech', 12, 11, None):
        if text.count('ἐκκοπτομένου, ¹¹καὶ') != 1:
            raise ValueError("Unexpected exact Swete Zech 12:11 figure")
    if (book, chapter, number, paragraph) == ('Mal', 3, 7, None):
        if text.count('ἀπέχεσθε ¹ἀπὸ') != 1:
            raise ValueError("Unexpected exact Swete Mal 3:7 figure")
        if text.count("τῶνπατέρων") != 1:
            raise ValueError("Unexpected exact Swete Malachi 3:7 joined expression")
        text = text.replace("τῶνπατέρων", "τῶν πατέρων", 1)
    chunks = text.split()
    if (book, chapter, number, paragraph) == ("Prov", 22, 17, None):
        # The pinned section siglum sits immediately before the article.
        if text.count("§ C §τὴν") != 1:
            raise ValueError("Unexpected Swete Proverbs 22:17 section siglum")
        before, _, after = text.partition("§ C §τὴν")
        chunks = before.split() + ["§ C §τὴν"] + after.split()
    if lam_acrostic:
        label = (paragraphs[0].text or "").strip()
        if not chunks or chunks[0] != label:
            raise ValueError(f"Unaccounted Swete Lamentations {chapter}:{number} acrostic heading")
        words.append((None, None, [(chunks.pop(0), None, None)], None))
    for chunk in chunks:
        if (book, chapter, number, paragraph, chunk) == ('Mal', 3, 7, None, '¹ἀπὸ'):
            words.append((None, None, [(' ¹', None, None)], None))
            chunk = 'ἀπὸ'
        if (book, chapter, number, paragraph, chunk) == ('Zech', 12, 11, None, '¹¹καὶ'):
            words.append((None, None, [(' ¹¹', None, None)], None))
            chunk = 'καὶ'
        if (book, chapter, number, paragraph, chunk) == ("Hag", 2, 4, None, "§4καὶ"):
            if words:
                raise ValueError("Unexpected exact Swete Haggai 2:4 attached figure position")
            words.append((None, None, [("§4", None, None)], None))
            chunk = "καὶ"
        if (book, chapter, number, paragraph, chunk) == ("Hag", 2, 1, None, "(1)τῷ"):
            words.append((None, None, [(" (1)", None, None)], None))
            chunk = "τῷ"
        if (book, chapter, paragraph) == ("Zeph", 3, None):
            if (number, chunk) in {(1, "(1)"), (2, "(2)")}:
                words.append((None, None, [(" " + chunk, None, None)], None))
                continue
            if (number, chunk) in {(2, "(2)οὐκ"), (12, "¹³οἱ")}:
                marker, chunk = ("(2)", "οὐκ") if number == 2 else ("¹³", "οἱ")
                words.append((None, None, [(" " + marker, None, None)], None))
        if (book, chapter, paragraph) == ("Jonah", 2, None) and number in JONAH_SWETE_NUMERALS and not words:
            marker, first = JONAH_SWETE_NUMERALS[number]
            if chunk != marker + first:
                raise ValueError("Unexpected first token after Swete Jonah 2 verse numeral")
            words.append((None, None, [(marker, None, None)], None))
            chunk = first
        if (book, chapter, paragraph) == ("Hab", 3, None):
            first_figure = HAB_SWETE_FIGURES.get(number)
            mid_figure = HAB_SWETE_MID_FIGURES.get(number)
            if first_figure and not words:
                sign, chunk, _ = first_figure
                words.append((None, None, [(sign, None, None)], None))
            elif mid_figure and chunk == mid_figure[0] + mid_figure[1]:
                sign, chunk, _, _ = mid_figure
                words.append((None, None, [(" " + sign, None, None)], None))
        if (book, chapter, number, paragraph, chunk) == ("Amos", 8, 1, None, "(1)Οὕτως"):
            words.append((None, None, [("(1)", None, None)], None))
            chunk = "Οὕτως"
        if (book, chapter, number, paragraph, chunk) == ("Amos", 8, 1, None, "¹καὶ"):
            words.append((None, None, [(" ¹", None, None)], None))
            chunk = "καὶ"
        if (book, chapter, number, paragraph, chunk) == ("Jer", 4, 23, None, "Ἐ"):
            # Retain the pinned isolated letter without treating it as an English-bearing word.
            words.append((None, None, [("Ἐ", None, None)], None))
            continue
        if (book, chapter, number, paragraph) == ("Isa", 22, 23, None):
            marker = {"24καὶ": "24", "²⁵τῇ": "²⁵"}.get(chunk)
            if marker:
                words.append((None, None, [(" " + marker, None, None)], None))
                chunk = chunk[len(marker):]
        if (book, chapter, number, paragraph, chunk) == ("Song", 5, 1, None, "(¹)Εἰοῆλθον"):
            # Keep the alternate printed chapter label, not part of the verb.
            words.append((None, None, [(" (¹)", None, None)], None))
            chunk = "Εἰοῆλθον"
        if (book, chapter, number, paragraph, chunk) == ("Isa", 11, 16, None, "¹6"):
            words.append((None, None, [("¹6", None, None)], None))
            continue
        if (book, chapter, paragraph) == ("Isa", 13, None):
            marker = {(1, "¹Αμὼς"): "¹", (19, "20oὐ"): "20"}.get((number, chunk))
            if marker:
                words.append((None, None, [(" " + marker, None, None)], None))
                chunk = chunk[len(marker):]
        if (book, chapter, number, paragraph, chunk) == ("Isa", 9, 9, None, "10"):
            # Printed verse marker, kept at its pinned location without creating a separate record.
            words.append((None, None, [(" 10", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Song", 4, 7, None, "8"):
            # Inline printed verse label within the pinned 4:7 wrapper.
            words.append((None, None, [(" 8", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Song", 1, 3, None, "§³καὶ"):
            words.append((None, None, [("§³", None, None)], None))
            chunk = "καὶ"
        if (book, chapter, number, paragraph, chunk) in {
                ("Song", 1, 3, None, "3"), ("Song", 7, 1, None, "(2)")}:
            words.append((None, None, [(" " + chunk, None, None)], None))
            continue
        marker = {(46, "⁴⁶ἀνέστησεν"): "⁴⁶", (48, "§⁴⁸ψευδεῖς"): "§⁴⁸"}.get((number, chunk)) if (book, chapter, paragraph) == ("Prov", 29, None) else None
        if marker:
            words.append((None, None, [(" " + marker if number == 46 else marker, None, None)], None))
            chunk = chunk[len(marker):]
        if (book, chapter, number, paragraph, chunk) == ("Prov", 28, "17a", None, "aπαίδευε"):
            words.append((None, None, [("a", None, None)], None))
            chunk = chunk[1:]
        marker = {("20a", "aβδέλυγμα"): "a", ("21a", "aκαρδία"): "a",
                  (26, "26ἵνα"): "26"}.get((number, chunk)) if (book, chapter, paragraph) == ("Prov", 27, None) else None
        if marker:
            words.append((None, None, [(" " + marker if marker == "26" else marker, None, None)], None))
            chunk = chunk[len(marker):]
        if (book, chapter, number, paragraph, chunk) == ("Prov", 25, "29a", None, "aὥσπερ"):
            words.append((None, None, [("a", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) in {
                ("Prov", 24, "22a", None, "aλόγον"), ("Prov", 24, "22b", None, "bμηδὲν"),
                ("Prov", 24, "22c", None, "cμάχαιρα"), ("Prov", 24, "22d", None, "dἐὰν"),
                ("Prov", 24, "22e", None, "eκαὶ")}:
            words.append((None, None, [(chunk[0], None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("Prov", 23, 3, None, "³μὴ"):
            words.append((None, None, [(" ³", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) in {
                ("Prov", 22, "9a", None, "aνίκην"), ("Prov", 22, "14a", None, "aεἰσὶν")}:
            words.append((None, None, [("a", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("Prov", 22, 17, None, "§ C §τὴν"):
            words.append((None, None, [(" § C §", None, None)], None))
            chunk = "τὴν"
        marker = {("(19)ὃς"): "(19)", ("(20)ὁ"): "(20)"}.get(chunk) if (book, chapter, number, paragraph) == ("Prov", 17, 16, None) else None
        if marker:
            words.append((None, None, [(" " + marker, None, None)], None))
            chunk = chunk[len(marker):]
        marker = {(27, "(6)ἐλεημοσύναις"): "(6)", (28, "(7)δεκταὶ"): "(7)",
                  (29, "§(8)κρείσσων"): "§(8)"}.get((number, chunk)) if (book, chapter, paragraph) == ("Prov", 15, None) else None
        if marker:
            words.append((None, None, [(" " + marker, None, None)], None))
            chunk = chunk[len(marker):]
        if (book, chapter, number, paragraph, chunk) in {
            ("Prov", 6, "8a", None, "aἢ"), ("Prov", 6, "8b", None, "ᵇἧς"),
            ("Prov", 17, "6a", None, "aτοῦ"),
            ("Prov", 10, "4a", None, "aυἱὸς"),
            ("Prov", 9, "12a", None, "aὃς"),
            ("Prov", 9, "12b", None, "ᵇἀπέλιπεν"),
            ("Prov", 9, "18a", None, "aἀλλὰ"),
            ("Prov", 9, "18b", None, "ᵇἀπὸ"),
            ("Prov", 9, "18c", None, "cἵνᾷ"),
            ("Prov", 8, "21a", None, "aἐὰν"),
            ("Prov", 7, "1a", None, "aυἱέ,"),
        }:
            words.append((None, None, [(chunk[0], None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) in {
            ("Prov", 4, "27a", None, "aὁδοὺς"), ("Prov", 4, "27b", None, "ᵇαὐτὸς"),
        }:
            words.append((None, None, [(chunk[0], None, None)], None))
            chunk = chunk[1:]
        if book == "Prov" and chapter == 12 and paragraph is None and (number, chunk) in {("11a", "a"), ("13a", "a")}:
            words.append((None, None, [(chunk, None, None)], None))
            continue
        if book == "Prov" and chapter == 13 and paragraph is None and (number, chunk) in {("9a", "a"), ("13a", "a")}:
            words.append((None, None, [(chunk, None, None)], None))
            continue
        if (book, chapter, number, paragraph) == ("Prov", 3, "16a", None) and chunk == "a":
            words.append((None, None, [("a", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Prov", 3, "16a", None, "¹⁶aἐκ"):
            words.append((None, None, [(" ¹⁶a", None, None)], None))
            chunk = chunk[len("¹⁶a"):]
        if (book, chapter, number, paragraph, chunk) == ("Prov", 3, "22a", None, "aἔσται"):
            words.append((None, None, [("a", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("Ps", 9, 6, None, ">τοῦ"):
            # Preserve the pinned nonlexical angle mark at the start of the line.
            words.append((None, None, [(" >", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("Ps", 2, 7, None, "⁷ἰός"):
            # Preserve the embedded printed verse label and the pinned word form separately.
            words.append((None, None, [(" ⁷", None, None)], None))
            chunk = chunk[1:]
        if book == "Job" and chapter == 42 and paragraph is None and not words:
            verse_letter = {"17a":"a", "17b":"ᵇ", "17c":"c", "17d":"d", "17e":"e"}.get(number)
            if verse_letter and chunk.startswith(verse_letter):
                words.append((None, None, [(verse_letter, None, None)], None))
                chunk = chunk[len(verse_letter):]
                if not chunk:
                    continue
        if (book, chapter, number, paragraph, chunk) == ("Job", 41, 1, None, "(²)"):
            # The label is printed inside native Greek verse 1, not a second native record.
            words.append((None, None, [(" (²)", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Job", 39, 27, None, "(28)καθεσθεὶς"):
            words.append((None, None, [(" (28)", None, None)], None))
            chunk = chunk[len("(28)"):]
        if (book, chapter, number, paragraph, chunk) in {
            ("Job", 36, "28a", None, "ᵃ"), ("Job", 36, "28b", None, "ὶ"),
        }:
            # A verse letter and a stranded repetition of the preceding final vowel.
            words.append((None, None, [((" " if chunk == "ὶ" else "") + chunk, None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Job", 36, "28b", None, "ᵇἐπὶ"):
            words.append((None, None, [("ᵇ", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("Job", 34, 1, None, "῾"):
            words.append((None, None, [(" ῾", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Job", 32, 1, None, "(¹)ἡσύχασαν"):
            words.append((None, None, [(" (¹)", None, None)], None))
            chunk = chunk[len("(¹)"):]
        if (book, chapter, number, paragraph, chunk) == ("Job", 31, 6, None, "§6ἕσταμαι"):
            words.append((None, None, [(" §6", None, None)], None))
            chunk = chunk[2:]
        if book == "Job" and chapter == 24 and paragraph is None:
            marker = {(7, "§⁷γυμνοὺς"): "§⁷", (13, "(1³)ἐπὶ"): "(1³)", (19, "19ἐπὶ"): "19"}.get((number, chunk))
            if marker:
                words.append((None, None, [(" " + marker, None, None)], None))
                chunk = chunk[len(marker):]
        if (book, chapter, number, paragraph, chunk) == ("Job", 23, 1, None, "᾿"):
            words.append((None, None, [(" ᾿", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Job", 22, 29, None, "῾"):
            words.append((None, None, [(" ῾", None, None)], None))
            continue
        if book == "Job" and chapter == 19 and paragraph is None:
            if (number == 1 and chunk in {"῾", "᾿"}) or (number == "4a" and chunk == "a") or (number == 17 and chunk == "17"):
                words.append((None, None, [(" " + chunk, None, None)], None))
                continue
            if number == 26 and chunk == "⁶ἀναστήσαι":
                words.append((None, None, [(" ⁶", None, None)], None))
                chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("Job", 16, 9, None, "⁹εἰς"):
            words.append((None, None, [(" ⁹", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("Job", 13, 8, None, "8ἢ"):
            # Keep the attached printed numeral in the original layer, independent of the conjunction.
            words.append((None, None, [(" 8", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("Job", 12, 5, None, "(6)"):
            # A printed marker within native verse 5 is not an additional lexical token.
            words.append((None, None, [(" (6)", None, None)], None))
            continue
        if (book, chapter, number, paragraph) == ("Job", 10, 9, None) and chunk in {"§9μνήσθητι", "9μνήσθητι"}:
            sign = chunk.removesuffix("μνήσθητι")
            words.append((None, None, [(sign, None, None)], None))
            chunk = "μνήσθητι"
        if (book, chapter, number, paragraph, chunk) == ("Job", 10, 21, None, "(22)εἰς"):
            words.append((None, None, [(" (22)", None, None)], None))
            chunk = "εἰς"
        if (book, chapter, number, paragraph, chunk) == ("Job", 6, 4, None, "ἵ"):
            # Preserve the ambiguous intervening mark without assigning a lexical function.
            words.append((None, None, [("ἵ", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Job", 6, 23, None, "²³ὥστε"):
            # The embedded native printed numeral does not change verse numbering.
            words.append((None, None, [(" ²³", None, None)], None))
            chunk = "ὥστε"
        if (book, chapter, number, paragraph, chunk) == ("Job", 4, 5, None, "5"):
            # Keep the trailing printed numeral in the original without a lexical link.
            words.append((None, None, [("5", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Job", 3, 6, None, "⁶καὶ"):
            # Preserve the attached printed verse sign without conflating it with the conjunction.
            words.append((None, None, [(" ⁶", None, None)], None))
            chunk = "καὶ"
        job_extension = {"9a": "ᵃ", "9b": "b", "9c": "c", "9d": "d"}.get(number)
        if book == "Job" and chapter == 2 and paragraph is None and job_extension and not words and chunk.startswith(job_extension):
            # Printed suffix sign belongs to the verse label, not to its first lexical word.
            words.append((None, None, [(job_extension, None, None)], None))
            chunk = chunk[len(job_extension):]
        if (book, chapter, number, paragraph, chunk) == ("Esth", 6, 13, None, "¹⁴"):
            # The printed boundary is within native 6:13; retain it without a word link.
            words.append((None, None, [(" ¹⁴", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Esth", 2, 3, None, "\u0081ἐπιλεξάτωσαν"):
            words.append((None, None, [(" \u0081", None, None)], None))
            chunk = "ἐπιλεξάτωσαν"
        if (book, chapter, number, paragraph, chunk) == ("Isa", 37, 10, None, "¹¹σὺ"):
            # The exact printed numeral is nonlexical inside the native record.
            words.append((None, None, [(" ¹¹", None, None)], None))
            chunk = "σὺ"
        if (book, chapter, number, paragraph, chunk) == ("Isa", 37, 14, None, "15καὶ"):
            # The exact printed numeral is nonlexical inside the native record.
            words.append((None, None, [(" 15", None, None)], None))
            chunk = "καὶ"
        if (book, chapter, number, paragraph, chunk) == ("Isa", 43, 18, None, "¹9ἰδοὺ"):
            # The exact printed numeral is nonlexical inside the native record.
            words.append((None, None, [(" ¹9", None, None)], None))
            chunk = "ἰδοὺ"
        if (book, chapter, number, paragraph, chunk) == ("Isa", 47, 7, None, "8Νῦν"):
            # The exact printed numeral is nonlexical inside the native record.
            words.append((None, None, [(" 8", None, None)], None))
            chunk = "Νῦν"
        if (book, chapter, number, paragraph, chunk) == ("Isa", 48, 20, None, "20Ἔξελθε"):
            # The exact printed numeral is nonlexical inside the native record.
            words.append((None, None, [(" 20", None, None)], None))
            chunk = "Ἔξελθε"
        if (book, chapter, number, paragraph, chunk) == ("Isa", 48, 13, None, "nἅμα,"):
            # Keep the pinned stray Latin glyph without marking it as Greek.
            words.append((None, None, [(" n", None, None)], None))
            chunk = "ἅμα,"
        if (book, chapter, number, paragraph, chunk) == ("Isa", 49, 12, None, "¹³εὐφραίνεσθε,"):
            # The exact printed numeral is nonlexical inside the native record.
            words.append((None, None, [(" ¹³", None, None)], None))
            chunk = "εὐφραίνεσθε,"
        if (book, chapter, number, paragraph, chunk) == ("Isa", 53, 3, None, "Γ"):
            # The exact apparatus sign is not part of the Greek sentence.
            words.append((None, None, [(" Γ", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Isa", 65, 20, None, "²¹καὶ"):
            # The exact printed numeral is nonlexical inside the native record.
            words.append((None, None, [(" ²¹", None, None)], None))
            chunk = "καὶ"
        if (book, chapter, number, paragraph, chunk) == ("Isa", 65, 20, None, "²²οὐ"):
            # The exact printed numeral is nonlexical inside the native record.
            words.append((None, None, [(" ²²", None, None)], None))
            chunk = "οὐ"
        if (book, chapter, number, paragraph, chunk) == ("Ezek", 16, 45, None, "(⁴⁵)θυγάτηρ"):
            # Keep the printed reference in native 16:45 without adding a Greek word.
            words.append((None, None, [(" (⁴⁵)", None, None)], None))
            chunk = "θυγάτηρ"
        if (book, chapter, number, paragraph, chunk) == ("Ezek", 21, 20, None, "²⁵δοῦ"):
            words.append((None, None, [(" ²⁵", None, None)], None))
            chunk = "δοῦ"
        if (book, chapter, number, paragraph, chunk) == ("Ezek", 23, 2, None, "3καὶ"):
            # Preserve Swete’s embedded verse numeral as nonlexical text.
            words.append((None, None, [(" 3", None, None)], None))
            chunk = "καὶ"
        if (book, chapter, number, paragraph, chunk) == ("Ezek", 27, 18, None, "(19)"):
            # Swete prints this reference inside native verse 18, independent of native verse 19.
            words.append((None, None, [(" (19)", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Ezek", 28, 26, None, "(26)καὶ"):
            words.append((None, None, [("(26)", None, None)], None))
            chunk = "καὶ"
        if (book, chapter, number, paragraph, chunk) == ("Ezek", 39, 3, None, "³καὶ"):
            # Keep the printed verse label, not as part of the conjunction.
            words.append((None, None, [(" ³", None, None)], None))
            chunk = "καὶ"
        if (book, chapter, number, paragraph, chunk) in {
            ("Ezek", 39, 3, None, "(⁴)"),
            ("Ezek", 39, 13, None, "(¹³)"),
        }:
            # These verse labels are printed inside the native TEI records.
            words.append((None, None, [(" " + chunk, None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Ezek", 41, 2, None, "(2)"):
            # Keep the printed verse label within the native record, not as a word.
            words.append((None, None, [(" (2)", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Ezek", 41, 16, None, "/ὤστε"):
            # Retain the source's leading slash, without placing it in the conjunction.
            words.append((None, None, [(" /", None, None)], None))
            chunk = "ὤστε"
        if (book, chapter, number, paragraph, chunk) == ("Ezek", 44, 20, None, "20"):
            # The leading printed verse number is visible but not a lexical word.
            words.append((None, None, [(" 20", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Ezek", 46, 22, None, "(22)"):
            # Preserve the exact Swete number as nonlexical punctuation.
            words.append((None, None, [(" (22)", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Ezek", 47, 20, None, "(20)τοῦτο"):
            # Preserve the attached printed verse label independently of the Greek word.
            words.append((None, None, [(" (20)", None, None)], None))
            chunk = "τοῦτο"
        ezra_embedded = {(2, 13): ("14", "υἱοὶ"), (2, 21): ("²²", "υἱοὶ"), (5, 4): ("⁵", "καὶ"), (6, 19): ("20", "ὅτι"), (10, 43): ("⁴⁴", "πάντες")}.get((chapter, number))
        if (book, chapter, number, paragraph, chunk) == ("Neh", 18, 2, None, "³καὶ"):
            # The printed verse 3 is part of this native verse, but not a lexical slot.
            words.append((None, None, [(" ³", None, None)], None))
            chunk = "καὶ"
        if (book, chapter, number, paragraph, chunk) == ("Neh", 18, 1, None, "(¹)καὶ"):
            # Preserve the printed chapter boundary as nonlexical punctuation.
            words.append((None, None, [(" (¹)", None, None)], None))
            chunk = "καὶ"
        if (book, chapter, number, paragraph, chunk) == ("Neh", 14, 10, None, "¹¹καὶ"):
            words.append((None, None, [(" ¹¹", None, None)], None))
            chunk = "καὶ"
        if (book == "Ezra" and paragraph is None and ezra_embedded is not None
                and chunk == "".join(ezra_embedded)):
            # A printed index identifies a second passage inside the same native record.
            label, chunk = ezra_embedded
            words.append((None, None, [(" " + label, None, None)], None))
        if (book, chapter, number, paragraph, chunk) == ("2Chr", 33, 19, None, "¹¹⁹προσευχῆς"):
            words.append((None, None, [(" ¹¹⁹", None, None)], None))
            chunk = chunk[3:]
        if (book, chapter, number, paragraph, chunk) == ("2Chr", 31, 14, None, ",ὁ"):
            # Keep the pinned space before the comma and the article adjacent to it.
            words.append((None, None, [(" ,", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("2Chr", 28, 6, None, "'ἰσχύι,"):
            words.append((None, None, [(" '", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("2Chr", 24, 25, None, "²⁶καὶ"):
            words.append((None, None, [(" ²⁶", None, None)], None))
            chunk = chunk[2:]
        if (book, chapter, number, paragraph, chunk) == ("2Chr", 23, 20, None, "ὺς") and not words:
            # Keep the surviving word ending visible, without inventing a complete lexical reading.
            words.append((None, None, [("ὺς", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("2Chr", 22, 10, None, "³Οχοζεία"):
            words.append((None, None, [(" ³", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("2Chr", 11, 2, None, "3Εἰπὸν"):
            # Printed section marker is not a separate native Greek record or a lexical word.
            words.append((None, None, [(" 3", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("2Chr", 11, 15, None, "¹⁶καὶ"):
            words.append((None, None, [(" ¹⁶", None, None)], None))
            chunk = chunk[2:]
        if (book, chapter, number, paragraph, chunk) == ("2Chr", 4, 22, None, "¹καὶ"):
            words.append((None, None, [("¹", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("1Chr", 28, 2, None, "³καὶ"):
            # The printed 3 is nonlexical; the speech is within native Swete verse 2.
            words.append((None, None, [(" ³", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("1Chr", 27, 6, None, "⁷ὁ"):
            # The pinned printed 7 is nonlexical; Swete's TEI retains both parts in native verse 6.
            words.append((None, None, [(" ⁷", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("1Chr", 24, 23, None, "²⁴Οζειὴλ"):
            words.append((None, None, [("²⁴", None, None)], None))
            chunk = chunk[2:]
        if ((book, chapter, number, paragraph) == ("1Chr", 20, 2, None)
                and chunk.startswith("³καὶ")):
            # Preserve the printed verse marker in the native record, not a lexical component.
            words.append((None, None, [(" ³", None, None)], None))
            chunk = chunk[1:]
        if ((book, chapter, number, paragraph) == ("1Chr", 12, 7, None)
                and chunk.startswith("⁸καὶ")):
            # The printed 8 is retained without a new Greek reference or lexical component.
            words.append((None, None, [(" ⁸", None, None)], None))
            chunk = chunk[1:]
        if ((book, chapter, number, paragraph) == ("1Chr", 8, 35, None)
                and chunk.startswith("ᵇερέε")):
            # Retain the attached Latin superscript as a nonlexical source mark.
            words.append((None, None, [(" ᵇ", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("1Chr", 4, 9, None, "|"):
            # Preserve the Swete divider without counting it as a Greek word.
            words.append((None, None, [(" |", None, None)], None))
            continue
        if ((book, chapter, number, paragraph) == ("1Chr", 3, 24, None)
                and chunk.startswith("¹Οδολιὰ")):
            # Keep the attached Swete reference mark as nonlexical source punctuation.
            words.append((None, None, [(" ¹", None, None)], None))
            chunk = chunk[1:]
        if (book, chapter, number, paragraph, chunk) == ("Lam", 3, 46, None, "⁴⁶"):
            words.append((None, None, [(" ⁴⁶", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Lam", 2, 2, None, "¹κατεπόντισεν"):
            # Keep the printed superscript outside the word without altering its adjacency.
            words.append((None, None, [("¹", None, None)], None))
            chunk = "κατεπόντισεν"
        if (book, chapter, number, paragraph, chunk) == ("Jer", 52, 8, None, "⁹καὶ"):
            # A printed 9 begins the embedded continuation inside native verse 8.
            words.append((None, None, [(" ⁹", None, None)], None))
            chunk = "καὶ"
        if (book, chapter, number, paragraph, chunk) == ("Jer", 45, 7, None, "⁷καὶ"):
            # Keep the printed marker in the native wrapper after the opening continuation.
            words.append((None, None, [(" ⁷", None, None)], None))
            chunk = "καὶ"
        if (book, chapter, number, paragraph, chunk) == ("Ezek", 8, 1, None, "²καὶ"):
            # Preserve the embedded printed 2 separately from the adjacent word.
            words.append((None, None, [(" ²", None, None)], None))
            chunk = "καὶ"
        if (book, chapter, number, paragraph, chunk) == ("Ezek", 7, 9, None, "¹0᾿δοὺ"):
            # Preserve the attached printed 10 inside the pinned native verse 9.
            words.append((None, None, [(" ¹0", None, None)], None))
            chunk = "᾿δοὺ"
        if (book, chapter, number, paragraph, chunk) == ("Ezek", 2, 1, None, "(1)"):
            # Retain the unaligned printed (1) with its original intervening spaces.
            words.append((None, None, [(" (1)", None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Ezek", 1, 2, None, "(3)καὶ"):
            # Preserve the printed native verse number and original adjacency outside the lexical word.
            words.append((None, None, [(" (3)", None, None)], None))
            chunk = "καὶ"
        if (book, chapter, number, paragraph, chunk) == ("Jer", 29, 1, 2, "(2)Τάδε"):
            # Keep the printed marker in paragraph 2, outside the lexical word.
            words.append((None, None, [("(2)", None, None)], None))
            chunk = "Τάδε"
        if (book, chapter, number, paragraph, chunk) == ("Jer", 29, 6, None, "(⁶)ἡ"):
            # Keep the attached marker in its native verse without giving it a link.
            words.append((None, None, [(" (⁶)", None, None)], None))
            chunk = "ἡ"
        if (book, chapter, number, paragraph, chunk) == ("Jer", 38, 1, None, "(24)Ἐν"):
            # Preserve the attached print marker without changing the native verse or lexical link.
            words.append((None, None, [("(24)", None, None)], None))
            chunk = "Ἐν"
        if (book, chapter, number, paragraph, chunk) == ("Ps", 16, 4, None, "(4)τὰ"):
            # Retain the printed reference marker without giving it a lexical link.
            words.append((None, None, [(" (4)", None, None)], None))
            chunk = chunk[3:]
        if heading and chunk.startswith(heading):
            words.append((None, None, [(heading, None, None)], None))
            chunk = chunk[len(heading):]
            heading = None
        if book == "Exod" and (chapter, number, chunk) in EXODUS_STANDALONE_HEADINGS or book == "Gen" and (chapter, number, chunk) in {(8, 22, "IX"), (11, 4, "L"), (16, 6, "Α"), (16, 9, "Α"), (16, 12, "Α"), (19, 26, "D"), (21, 3, "D"), (21, 6, "Α"), (22, 3, "D"), (24, 7, "D"), (26, 12, "Α"), (27, 46, "XXVIII"), (31, 55, "XXXII"), (38, 6, "D"), (41, 42, "D"), (42, 30, "E"), (47, 17, "F"), (49, 33, "L"), (50, 1, "L")}:
            words.append((None, None, [(" " + chunk, None, None)], None))
            continue
        if book == "Num" and (chapter, number, chunk) in {(16, 50, "XVII"), (17, 1, "XVII"), (18, 32, "XIX"), (19, 1, "XIX"), (23, 30, "XXIV"), (26, 1, "(1)"), (31, 54, "XXXII")}:
            # Retain pinned chapter headings as source markers, not lexical words.
            words.append((None, None, [(" " + chunk if words else chunk, None, None)], None))
            continue
        if book == "Deut" and (chapter, number, chunk) == (18, 19, "XIX"):
            # Swete's standalone chapter number is a source marker, not Greek running text.
            words.append((None, None, [(" " + chunk if words else chunk, None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) in {("Josh", 3, 17, 2, "IV"), ("1Sam", 1, 28, 2, "II")}:
            # Pinned standalone heading for the next chapter, not a Greek word.
            words.append((None, None, [(chunk, None, None)], None))
            continue
        if (book, chapter, number, chunk) in {("Josh", 5, 15, "VI"), ("Josh", 6, 1, "VI"),
                                             ("1Sam", 5, 8, "B"), ("1Sam", 5, 12, "VI"), ("1Sam", 6, 1, "VI"), ("1Sam", 6, 21, "VII"),
                                             ("1Sam", 8, 2, "ΑΣ1ΛΕmΝ"), ("1Sam", 8, 2, "Α"), ("1Sam", 8, 2, "VIII"),
                                             ("1Sam", 8, 3, "Β"), ("1Sam", 8, 21, "IX"), ("1Sam", 9, 27, "X"), ("1Sam", 11, 11, "XI"), ("1Sam", 16, 5, "B"), ("1Sam", 19, 24, "XX"), ("1Sam", 22, 23, "XXIII"), ("1Sam", 24, 2, "B"), ("1Sam", 25, 28, "V"), ("2Sam", 1, 1, "Β."), ("2Sam", 2, 32, "III"), ("2Sam", 3, 39, "IV"), ("2Sam", 11, 27, "XII"), ("2Sam", 15, 37, "XVI"), ("2Sam", 16, 23, "XVII"), ("2Sam", 17, 25, "β"), ("2Sam", 19, 42, "XX")}:
            # Pinned print marker or chapter heading, separate from the running words.
            words.append((None, None, [(" " + chunk if words else chunk, None, None)], None))
            continue
        if (book, chapter, number, chunk) in {("1Kgs", 4, 33, "V"), ("1Kgs", 5, 17, "VI"), ("1Kgs", 7, 20, "Β"), ("1Kgs", 10, 23, "(17b-19)"), ("1Kgs", 10, 24, "(21)"), ("1Kgs", 13, 34, "XIV"), ("1Kgs", 14, 31, "XV"), ("1Kgs", 15, 34, "XVI"), ("2Kgs", 11, 2, "Β"), ("2Kgs", 19, 37, "B")}:
            # Pinned chapter markers remain visible in the source but unlinked.
            words.append((None, None, [(" " + chunk if words else chunk, None, None)], None))
            continue
        if (book, chapter, number, chunk) in {("2Kgs", 6, 33, "VII"), ("2Kgs", 18, 37, "XIX"), ("2Kgs", 22, 20, "XXIII"), ("2Kgs", 23, 37, "XXIV"), ("2Kgs", 24, 20, "XXV")}:
            # The pinned next-chapter label is not Greek running text.
            words.append((None, None, [(" " + chunk, None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("2Kgs", 17, 34, None, '"/>'):
            # Retain the escaped dangling XML in the source display, not as a Greek word.
            words.append((None, None, [(" " + chunk, None, None)], None))
            continue
        if (book, chapter, number, paragraph, chunk) == ("Ps", 98, 6, None, "(6)Μωυσῆς"):
            # Preserve the embedded printed verse number without treating it as a word.
            words.append((None, None, [(" (6)", None, None)], None))
            chunk = "Μωυσῆς"
        if chunk.startswith("§") and chunk[1:].isdigit():
            words.append((None, None, [(" " + chunk, None, None)], None))
            continue
        if chunk.startswith("§"):
            words.append((None, None, [("§", None, None)], None))
            chunk = chunk[1:]
        end = len(chunk)
        if (book, chapter, number, paragraph, chunk) == ("Jer", 48, 15, None, "καὶ᾿"):
            end -= 1  # Preserve the trailing editorial mark outside the lexical conjunction.
        if (book, chapter, number, paragraph, chunk) == ("Neh", 21, 12, None, "οἴκου·᾿"):
            end -= 1  # The trailing breathing-shaped editorial mark is nonlexical.
        if (book, chapter, number, paragraph, chunk) == ("2Chr", 32, 21, None, "ῥομφαία.\u008d"):
            end -= 1  # Preserve the pinned trailing control character with the nonlexical punctuation.
        if (book, chapter, number, paragraph, chunk) == ("Ps", 21, 1, None, "ἑωθινῆς·\u008d"):
            end -= 1  # Preserve the pinned control character as nonlexical source punctuation.
        if (book, chapter, number, paragraph, chunk) == ("2Chr", 21, 2, None, "καὶ>"):
            end -= 1  # Keep the exact dangling source delimiter nonlexical.
        if (book, chapter, number, chunk) == ("2Sam", 19, 42, "ἡμῖν;43"):
            end -= len(";43")  # Preserve the printed verse label as a nonlexical suffix.
        if (book, chapter, number, chunk) == ("1Kgs", 3, 6, "Σαλωμώνβ"):
            end -= 1  # The attached β is a pinned source mark, not part of the name.
        if (book, chapter, number, chunk) == ("1Chr", 1, 10, "Νεβρώδ0·"):
            end = len("Νεβρώδ")  # Retain the trailing digit as a nonlexical source mark.
        while end and unicodedata.category(chunk[end - 1]).startswith("P"):
            end -= 1
        if end:
            index += 1
            surface = chunk[:end]
            parse = next(parses) if parses is not None else (None, None)
            if isinstance(parse[0], list):
                parts = [(part, "pilot-grc:" + lemma, morph) for part, lemma, morph in parse]
                if ("".join(part for part, _, _ in parts) != surface or
                        any(not part or unicodedata.category(part[0]).startswith("M")
                            for part, _, _ in parts)):
                    raise ValueError(f"Invalid Greek component spans in {book} {chapter}:{number}: {surface}")
                words.append((str(index), "grc", parts, None))
            else:
                lemma, morph = parse
                words.append((str(index), "grc", [(surface, "pilot-grc:" + lemma if lemma else None, morph)], morph))
        if end < len(chunk):
            words.append((None, None, [(chunk[end:], None, None)], None))
    if proverbs_contamination:
        words.append((None, None, [(proverbs_contamination, None, None)], None))
    if parses is not None and next(parses, None) is not None:
        raise ValueError(f"Unused morphology for {book} {chapter}:{number}")
    return words


def add_surface(text, surface, space):
    if space and text:
        text += " "
    start = len(text)
    return text + surface, start


def build_verse(corpus, draft, words, number=1, chapter=1, paragraph=None, book="Gen"):
    verse_id = f"{corpus}/{draft['edition']}/{book}/{chapter}/{number}"
    native_reference = f"{book} {chapter}:{number}"
    if paragraph is not None:
        verse_id += f"/p{paragraph}"
        native_reference += f" (paragraph {paragraph})"
    source_text, source_tokens, component_ids = "", [], {}
    punctuation = 0
    for upstream, language, parts, morphology in words:
        kind = "word" if language else "punctuation"
        surface = "".join(part[0] for part in parts)
        source_text, start = add_surface(
            source_text, surface, bool(language) and not source_text.endswith(("־", "IX", "XXVIII", "XXXII"))
            and not (corpus == "lxx" and (book, chapter, number, surface) == ("Song", 5, 1, "Εἰοῆλθον")
                     and source_text.endswith(" (¹)"))
            and not (corpus == "lxx" and (book, chapter, number, source_text, surface) == ("Song", 1, 3, "§³", "καὶ"))
            and not (corpus == "lxx" and (book, chapter, number, paragraph, source_text, surface)
                     == ("Ezek", 39, 3, None, "§ ³", "καὶ"))
            and not (corpus == "lxx" and (book, chapter, number, paragraph, surface) == ("Ezek", 41, 16, None, "ὤστε")
                     and source_text.endswith(" /"))
            and not (corpus == "lxx" and (book, chapter, number, paragraph, surface) == ("Ezek", 47, 20, None, "τοῦτο")
                     and source_text.endswith(" (20)"))
            and not (book == "Num" and (chapter, number) == (24, 1) and source_text == "XXIV")
            and not ((book, chapter, number) == ("2Kgs", 7, 1) and source_text == "VII")
            and not ((book, chapter, number, source_text) == ("2Kgs", 23, 1, "XXIII"))
            and not ((book, chapter, number, source_text) in {("2Kgs", 24, 1, "XXIV"), ("2Kgs", 25, 1, "XXV")})
            and not (corpus == "lxx" and book == "Prov" and chapter == 3
                     and (number, surface, source_text) in {("16a", "ἐκ", "a ¹⁶a"), ("22a", "ἔσται", "a")})
            and not (corpus == "lxx" and book == "Prov" and chapter == 4
                     and (number, surface, source_text) in {("27a", "ὁδοὺς", "a"), ("27b", "αὐτὸς", "ᵇ")})
            and not (corpus == "lxx" and book == "Prov" and chapter == 6
                     and (number, surface, source_text) in {("8a", "ἢ", "a"), ("8b", "ἧς", "ᵇ")})
            and not (corpus == "lxx" and book == "Prov" and chapter == 17
                     and (number, surface, source_text) in {("6a", "τοῦ", "a")})
            and not (corpus == "lxx" and book == "Prov" and chapter == 10
                     and (number, surface, source_text) in {("4a", "υἱὸς", "a")})
            and not (corpus == "lxx" and book == "Prov" and chapter == 9
                     and (number, surface, source_text) in {("12a", "ὃς", "a"), ("12b", "ἀπέλιπεν", "ᵇ"), ("18a", "ἀλλὰ", "a"), ("18b", "ἀπὸ", "ᵇ"), ("18c", "ἵνᾷ", "c")})
            and not (corpus == "lxx" and book == "Prov" and chapter == 8
                     and (number, surface, source_text) in {("21a", "ἐὰν", "a")})
            and not (corpus == "lxx" and book == "Prov" and chapter == 7
                     and (number, surface, source_text) in {("1a", "υἱέ", "a")})
            and not (corpus == "lxx" and (book, chapter, number, paragraph, surface) == ("Lam", 2, 2, None, "κατεπόντισεν")
                     and source_text.endswith("¹"))
            and not (corpus == "lxx" and (book, chapter, number, paragraph, surface) == ("Jer", 52, 8, None, "καὶ")
                     and source_text.endswith(" ⁹"))
            and not (corpus == "lxx" and book == "Ezek" and chapter == 3 and paragraph is None
                     and ((number == 3 and surface == "μου" and source_text.endswith("στόματί"))
                          or (number == 12 and surface == "ἤκουσα" and source_text.endswith("κατόπισθέν μου, καὶ"))))
            and not (corpus == "lxx" and (book, chapter, number, paragraph, surface) == ("Ezek", 9, 3, None, "αἴθριον")
                     and source_text.endswith("τὸ—"))
            and not (corpus == "lxx" and (book, chapter, number, paragraph, surface) == ("Ezek", 8, 1, None, "καὶ")
                     and source_text.endswith(" ²"))
            and not (corpus == "lxx" and (book, chapter, number, paragraph, surface) == ("Ezek", 8, 16, None, "ἄνδρες")
                     and source_text.endswith("εἴκοσι"))
            and not (corpus == "lxx" and (book, chapter, number, paragraph, surface) == ("Ezek", 7, 9, None, "᾿δοὺ")
                     and source_text.endswith(" ¹0"))
            and not (corpus == "lxx" and (book, chapter, number, paragraph, surface) == ("Ezek", 1, 2, None, "καὶ")
                     and source_text.endswith(" (3)"))
            and not (corpus == "lxx" and (book, chapter, number, paragraph, surface) == ("Jer", 29, 1, 2, "Τάδε")
                     and source_text == "(2)")
            and not (corpus == "lxx" and (book, chapter, number, paragraph, surface) == ("Jer", 29, 6, None, "ἡ")
                     and source_text.endswith(" (⁶)"))
            and not ((book, chapter, number, surface) == ("Ps", 98, 6, "Μωυσῆς")
                     and source_text.endswith(" (6)"))
            and not ((book, chapter, number, surface) == ("Ps", 71, 12, "φείσεται")
                     and source_text.endswith("βοηθός"))
            and not ((book, chapter, number, surface) == ("Ps", 73, 16, "σὺ")
                     and source_text.endswith("νύξ"))
            and not ((book, chapter, number, surface) == ("Ps", 76, 14, "οὐ")
                     and source_text.endswith("σου"))
            and not ((book, chapter, number, surface) == ("Ps", 77, 36, "σσῃ")
                     and source_text.endswith("καὶ"))
            and not ((book, chapter, number, surface) == ("Ps", 61, 2, "μου")
                     and source_text.endswith("ψυχἠ"))
            and not ((book, chapter, number, surface) == ("Ps", 56, 1, "Σαούλ")
                     and source_text.endswith("στηλο"))
            and not ((book, chapter, number, surface) == ("Ps", 34, 3, "καταδιωκοντων")
                     and source_text.endswith("τῶν·"))
            and not ((book, chapter, number, surface) == ("1Chr", 1, 54, "οὗτοι")
                     and source_text.endswith("Ζαφωείν·"))
            and not ((book, chapter, number, surface) == ("1Chr", 3, 24, "Οδολιὰ")
                     and source_text.endswith(" ¹"))
            and not ((book, chapter, number, surface) == ("1Chr", 8, 32, "καὶ")
                     and source_text.endswith("Σεμαά."))
            and not ((book, chapter, number, surface) == ("1Chr", 8, 35, "ερέε")
                     and source_text.endswith(" ᵇ"))
            and not ((book, chapter, number, surface) == ("2Chr", 28, 6, "ἰσχύι")
                     and source_text.endswith(" '"))
            and not ((book, chapter, number, surface) == ("2Chr", 31, 14, "ὁ")
                     and source_text.endswith(" ,"))
            and not ((book, chapter, number, surface) == ("2Chr", 22, 10, "Οχοζεία")
                     and source_text.endswith(" ³"))
            and not ((book, chapter, number, surface) == ("2Chr", 24, 25, "καὶ")
                     and source_text.endswith(" ²⁶"))
            and not (corpus == "lxx" and book == "Prov" and chapter == 15 and
                     any(number == n and surface == w and source_text.endswith(prefix)
                         for n, w, prefix in ((27, "ἐλεημοσύναις", " (6)"),
                                              (28, "δεκταὶ", " (7)"),
                                              (29, "κρείσσων", " §(8)"))))
            and not (corpus == "lxx" and (book, chapter, number) == ("Prov", 17, 16) and
                     any(surface == w and source_text.endswith(prefix)
                         for w, prefix in (("ὃς", " (19)"), ("ὁ", " (20)"))))
            and not (corpus == "lxx" and book == "Prov" and chapter == 22
                     and ((number, surface, source_text) in {("9a", "νίκην", "a"), ("14a", "εἰσὶν", "a")}
                          or (number == 17 and surface == "τὴν" and source_text.endswith(" § C §"))))
            and not (corpus == "lxx" and (book, chapter, number, surface) == ("Prov", 23, 3, "μὴ")
                     and source_text.endswith(" ³"))
            and not (corpus == "lxx" and book == "Prov" and chapter == 24
                     and (number, surface, source_text) in {("22a", "λόγον", "a"), ("22b", "μηδὲν", "b"),
                          ("22c", "μάχαιρα", "c"), ("22d", "ἐὰν", "d"), ("22e", "καὶ", "e")})
            and not (corpus == "lxx" and (book, chapter, number, surface, source_text)
                     == ("Prov", 25, "29a", "ὥσπερ", "a"))
            and not (corpus == "lxx" and book == "Prov" and chapter == 27
                     and ((number, surface, source_text) in {("20a", "βδέλυγμα", "a"), ("21a", "καρδία", "a")}
                          or (number == 26 and surface == "ἵνα" and source_text.endswith(" 26"))))
            and not (corpus == "lxx" and (book, chapter, number, surface, source_text)
                     == ("Prov", 28, "17a", "παίδευε", "a"))
            and not (corpus == "lxx" and book == "Prov" and chapter == 29
                     and ((number == 46 and surface == "ἀνέστησεν" and source_text.endswith(" ⁴⁶"))
                          or (number, surface, source_text) == (48, "ψευδεῖς", "§⁴⁸")))
            and not ((book, chapter, number, surface) == ("Job", 39, 27, "καθεσθεὶς")
                     and source_text.endswith(" (28)"))
            and not (book == "Job" and chapter == 42 and
                     (number, surface, source_text) in {("17a", "γέγραπται", "a"),
                                                        ("17c", "λαβὼν", "c"),
                                                        ("17e", "οἱ", "e")})
            and not ((book, chapter, number, surface) == ("Ps", 9, 6, "τοῦ")
                     and source_text.endswith(" >"))
            and not ((book, chapter, number, surface) == ("Ps", 2, 7, "ἰός")
                     and source_text.endswith(" ⁷"))
            and not ((book, chapter, number, surface) == ("Job", 36, 26, "ἀριθμὸς")
                     and source_text.endswith("γνωσόμεθα"))
            and not ((book, chapter, number, surface) == ("Job", 36, "28b", "ἐπὶ")
                     and source_text.endswith("ᵇ"))
            and not ((book, chapter, number, surface) == ("Job", 35, 13, "αὐτὸς")
                     and source_text.endswith("ἰδεῖν"))
            and not ((book, chapter, number, surface) == ("Job", 34, 31, "ἄνευ")
                     and source_text.endswith("ἐνεχυράσω"))
            and not ((book, chapter, number, surface) == ("Job", 31, 6, "ἕσταμαι")
                     and source_text.strip() == "§6")
            and not (book == "Job" and chapter == 24
                     and ((number == 7 and surface == "γυμνοὺς" and source_text.strip() == "§⁷")
                          or (number == 13 and surface == "ἐπὶ" and source_text.endswith(" (1³)"))
                          or (number == 19 and surface == "ἐπὶ" and source_text.endswith(" 19"))))
            and not ((book, chapter, number, surface) == ("Job", 21, 25, "φαγὼν")
                     and source_text.endswith("οὐ"))
            and not ((book, chapter, number, surface) == ("Job", 10, 9, "μνήσθητι")
                     and source_text in {"§9", "9"})
            and not ((book, chapter, number, surface) == ("Job", 10, 21, "εἰς")
                     and source_text.endswith(" (22)"))
            and not ((book, chapter, number, surface) == ("Job", 6, 4, "κεντοῦσί")
                     and source_text.endswith("λαλεῖνἵ"))
            and not ((book, chapter, number, surface) == ("Job", 6, 23, "ὥστε")
                     and source_text.endswith(" ²³"))
            and not ((book, chapter, number, surface) == ("Job", 3, 6, "καὶ")
                     and source_text.endswith(" ⁶"))
            and not ((book, chapter, number, surface) == ("Job", 2, 5, "εἰ")
                     and source_text.endswith("αὐτοῦ"))
            and not (book == "Job" and chapter == 2 and number in {"9a", "9b", "9c", "9d"}
                     and source_text in {"ᵃ", "b", "c", "d"})
            and not ((book, chapter, number, surface) == ("Esth", 5, 12, "καὶ")
                     and source_text.endswith("ἐμέ"))
            and not ((book, chapter, number, surface) == ("Esth", 2, 3, "ἐπιλεξάτωσαν")
                     and source_text.endswith(" \u0081"))
            and not ((book, chapter, number, surface) == ("Neh", 18, 2, "καὶ")
                     and source_text.endswith(" ³"))
            and not ((book, chapter, number, surface) == ("Neh", 18, 1, "καὶ")
                     and source_text.endswith(" (¹)"))
            and not ((book, chapter, number, surface) == ("Neh", 14, 10, "καὶ")
                     and source_text.endswith(" ¹¹"))
            and not ((book, chapter, number, surface) == ("Ezra", 10, 43, "πάντες")
                     and source_text.endswith(" ⁴⁴"))
            and not ((book, chapter, number, surface) == ("Ezra", 6, 19, "ὅτι")
                     and source_text.endswith(" 20"))
            and not ((book, chapter, number, surface) == ("Ezra", 5, 4, "καὶ")
                     and source_text.endswith(" ⁵"))
            and not (corpus == "lxx" and (book, chapter, number, surface) == ("Ezek", 20, 47, "Ἄκουε")
                     and source_text.endswith("Νάγεβ"))
            and not (corpus == "lxx" and (book, chapter, number, surface) == ("Ezek", 21, 20, "δοῦ")
                     and source_text.endswith(" ²⁵"))
            and not (corpus == "lxx" and (book, chapter, number, surface) == ("Ezek", 28, 26, "καὶ")
                     and source_text.endswith("Ἰακώβ,(26)"))
            and not (corpus == "lxx" and (book, chapter, number, surface) == ("Ezek", 24, 25, "σύ")
                     and source_text == "Καὶ")
            and not (corpus == "lxx" and (book, chapter, number, surface) == ("Ezek", 23, 2, "καὶ")
                     and source_text.endswith(" 3"))
            and not (corpus == "lxx" and (book, chapter, number, surface) == ("Ezek", 20, 26, "με")
                     and source_text.endswith("διαπορεύεσθαί"))
            and not (corpus == "lxx" and (book, chapter, number, paragraph, surface) == ("Hab", 1, 5, None, "διότι")
                     and source_text.endswith(("ἀφανίσθητε·", "ἀφανίσθητε·διότι")))
            and not (corpus == "lxx" and (book, chapter, paragraph) == ("Zeph", 3, None)
                     and ((number == 2 and surface == "οὐκ" and source_text.endswith("περιστερά· (2)"))
                          or (number == 12 and surface == "οἱ" and source_text.endswith("Κυρίου ¹³"))))
            and not (corpus == "lxx" and (book, chapter, number, paragraph, surface) == ("Hag", 2, 1, None, "τῷ")
                     and source_text.endswith("βασιλέως (1)"))
            and not (corpus == "lxx" and (book, chapter, number, paragraph, source_text, surface)
                     == ("Hag", 2, 4, None, "§4", "καὶ"))
            and not (corpus == "lxx" and (book, chapter, number, paragraph, surface) == ('Zech', 12, 11, None, 'καὶ')
                     and source_text.endswith('ἐκκοπτομένου, ¹¹'))
            and not (corpus == "lxx" and (book, chapter, number, paragraph, surface) == ('Mal', 3, 7, None, 'ἀπὸ')
                     and source_text.endswith('ἀπέχεσθε ¹'))
            and not (corpus == "lxx" and (book, chapter, number, paragraph, surface) == ("Mal", 3, 7, None, "πατέρων")
                     and source_text.endswith("τῶν ἀδικιῶν τῶν"))
            and not (corpus == "lxx" and (book, chapter, number, surface) == ("Hos", 7, 6, "πρωὶ")
                     and source_text.endswith("Ἐφράιμ ἐνεπλήσθη"))
            and not (corpus == "lxx" and (book, chapter, paragraph) == ("Jonah", 2, None)
                     and (source_text, surface) == JONAH_SWETE_NUMERALS.get(number))
            and not (corpus == "lxx" and (book, chapter, paragraph) == ("Hab", 3, None)
                     and number in HAB_SWETE_FIGURES and
                     (source_text, surface) == (HAB_SWETE_FIGURES[number][0], HAB_SWETE_FIGURES[number][2]))
            and not (corpus == "lxx" and (book, chapter, paragraph) == ("Hab", 3, None)
                     and number in HAB_SWETE_MID_FIGURES and surface == HAB_SWETE_MID_FIGURES[number][2]
                     and source_text.endswith(HAB_SWETE_MID_FIGURES[number][3] + " " + HAB_SWETE_MID_FIGURES[number][0]))
            and not (corpus == "lxx" and (book, chapter, number) == ("Amos", 6, 10)
                     and surface == "λήμψονται" and source_text == "καὶ")
            and not (corpus == "lxx" and (book, chapter, number) == ("Amos", 8, 1)
                     and (surface, source_text) == ("Οὕτως", "(1)"))
            and not (corpus == "lxx" and (book, chapter, number) == ("Amos", 8, 1)
                     and surface == "καὶ" and source_text.endswith(" ¹"))
            and not (corpus == "lxx" and (book, chapter) == ("Amos", 4)
                     and ((number == 7 and surface == "τοῦ" and source_text.endswith("μηνῶν"))
                          or (number == 7 and surface == "μερlς" and source_text.endswith("βρέξω·"))
                          or (number == 7 and surface == "μερlς" and source_text.endswith("βρέξω"))
                          or (number == 13 and surface == "ἐπὶ" and source_text.endswith(
                              ("ἐπιβαίνων", "ἐπιβαίνωνἐπὶ")))))
            and not (corpus == "lxx" and (book, chapter, number, surface) == ("Joel", 1, 9, "θυσία")
                     and source_text == "ἐξῆρται")
            and not (corpus == "lxx" and (book, chapter, number, surface) == ("Ezek", 19, 14, "θρῆνον")
                     and source_text.endswith("ἔσται εἰς"))
            and not (corpus == "lxx" and (book, chapter, number, surface) == ("Ezek", 16, 45, "θυγάτηρ")
                     and source_text.endswith(" (⁴⁵)"))
            and not ((book, chapter, number, surface) == ("Ezra", 4, 19, "καὶ")
                     and source_text.endswith("ἐπαίρεται,"))
            and not ((book, chapter, number, surface) in {("Ezra", 2, 13, "υἱοὶ"), ("Ezra", 2, 21, "υἱοὶ")}
                     and source_text.endswith({13: " 14", 21: " ²²"}[number]))
            and not ((book, chapter, number, surface) == ("2Chr", 33, 19, "προσευχῆς")
                     and source_text.endswith(" ¹¹⁹"))
            and not ((book, chapter, number, surface) == ("2Chr", 11, 2, "Εἰπὸν")
                     and source_text.endswith(" 3"))
            and not ((book, chapter, number, surface) == ("2Chr", 11, 15, "καὶ")
                     and source_text.endswith(" ¹⁶"))
            and not ((book, chapter, number, surface) == ("2Chr", 4, 22, "καὶ")
                     and source_text.endswith(".¹"))
            and not ((book, chapter, number, surface) == ("1Chr", 24, 23, "Οζειὴλ")
                     and source_text.endswith(".²⁴"))
            and not ((book, chapter, number, surface) == ("1Chr", 20, 2, "καὶ")
                     and source_text.endswith(" ³"))
            and not ((book, chapter, number, surface) == ("1Chr", 12, 7, "καὶ")
                     and source_text.endswith(" ⁸"))
            and not ((book, chapter, number, surface) == ("1Chr", 26, 4, "Σωχάρ")
                     and source_text.endswith("Ἰωάθ,"))
            and not ((book, chapter, number, surface) == ("1Chr", 27, 6, "ὁ")
                     and source_text.endswith(" ⁷"))
            and not ((book, chapter, number, surface) == ("1Chr", 28, 2, "καὶ")
                     and source_text.endswith(" ³"))
            and not (corpus == "lxx" and (book, chapter) == ("1Chr", 16) and number != 10
                     and number in (set(range(8, 24)) | set(range(25, 37)))
                     and source_text and source_text.isdigit())
            and not (corpus == "lxx" and book == "Exod"
                     and source_text == EXODUS_ATTACHED_HEADINGS.get((chapter, number))))
        if upstream is None:
            punctuation += 1
        word_id = f"{verse_id}/src/{upstream or f'p{punctuation}'}"
        components = []
        offset = start
        for index, (part, lemma, morph) in enumerate(parts, 1):
            if language:
                component_id = f"{word_id}/{index}"
                component_ids[f"{upstream}:{index}"] = component_id
                components.append(dict(id=component_id, parent_id=word_id, surface=part,
                                       start=offset, end=offset + len(part), language=language,
                                       lemma_id=lemma, morphology=morph))
            offset += len(part)
        source_tokens.append(dict(id=word_id, upstream_id=upstream if corpus == "mt" else None,
                                  kind=kind, language=language, morphology=morphology, surface=surface,
                                  start=start, end=len(source_text), components=components))
    layers, edges, accounting = {}, [], []
    for layer in LAYERS:
        text, tokens, linked = "", [], set()
        for fragment, reference, *reason in draft[layer]:
            kind = "punctuation" if all(unicodedata.category(c).startswith("P")
                                        for c in fragment) else "word"
            targets = []
            for surface in fragment.split():
                space = (kind == "word" and not text.endswith(("“", "‘", "—"))) or surface in {"“", "‘"}
                text, start = add_surface(text, surface, space)
                target = f"{verse_id}/{layer}/{len(tokens) + 1}"
                targets.append(target)
                tokens.append(dict(id=target, kind=kind, surface=surface, start=start, end=len(text)))
            if reference:
                references = reference if isinstance(reference, list) else [reference]
                linked.update(references)
                relation = "transliteration" if layer == "transliteration" else (
                    "grammatical" if fragment.lower() in {"the", "in", "and", "now"} else "lexical")
                sources = [component_ids[ref] for ref in references]
            elif reason:
                relation, sources = "supplied", []
            elif kind == "punctuation":
                continue
            else:
                raise ValueError(f"Unaccounted target {target}")
            edges.append(dict(source_ids=sources, target_layer=layer, target_ids=targets,
                              relation=relation, reason=reason[0] if reason else None))
        omissions = draft["omissions"].get(layer, {})
        if linked & omissions.keys() or linked | omissions.keys() != component_ids.keys():
            raise ValueError(f"Incomplete or conflicting source accounting in {verse_id}/{layer}")
        for reference, component_id in component_ids.items():
            accounting.append(dict(id=component_id, layer=layer,
                                   status="omitted" if reference in omissions else "linked",
                                   reason=omissions.get(reference)))
        if match := EDITORIAL_TEXT.search(text):
            raise ValueError(f"{verse_id} {layer}: editorial wording in running text: {match[0]!r}")
        layers[layer] = dict(text=text, tokens=tokens)
    return dict(id=verse_id, native_reference=native_reference, source_text=source_text,
                source_tokens=source_tokens, layers=layers, edges=edges, accounting=accounting,
                revision=1, review="draft", notes=draft["notes"])


def expand_authoring(rows, words, edition):
    """Resolve source-order authoring slots to the imported occurrence IDs."""
    references = [f"{upstream}:{index}" for upstream, language, parts, _ in words
                  if language for index in range(1, len(parts) + 1)]
    draft = dict(edition=edition, omissions={}, notes=rows.get("notes", []))
    if not references and not rows.get("omit") and all(rows[layer] == "" for layer in LAYERS):
        # Pinned empty or heading-only native record: no lexical material to translate.
        return {**draft, **{layer: [] for layer in LAYERS}}
    for layer in ("transliteration", "literal"):
        fragments = rows[layer].split("|")
        draft[layer] = []
        omissions = draft["omissions"][layer] = {}
        previous = None
        for reference, fragment in zip(references, fragments, strict=True):
            if layer == "literal" and fragment == "+":
                if previous is None:
                    raise ValueError("A shared literal gloss must follow a rendered component")
                previous.append(reference)
            elif fragment.startswith("~"):
                omissions[reference] = fragment[1:]
                previous = None
            else:
                previous = [reference]
                draft[layer].append([fragment, previous])
        if layer == "literal":
            draft[layer].append([".", None])
    draft["direct"] = []
    omissions = draft["omissions"]["direct"] = {
        references[int(slot) - 1]: reason for slot, reason in rows.get("omit", {}).items()
    }
    for fragment in rows["direct"].split("|"):
        source, separator, surface = fragment.partition(":")
        if not separator or fragment == ":":
            draft["direct"].append([fragment, None])
        elif source == "+":
            text, reason = surface.split("~", 1)
            draft["direct"].append([text, None, reason])
        else:
            slots = [int(slot) for slot in source.split(",")]
            if any(slot < 1 or slot > len(references) for slot in slots) or len(set(slots)) != len(slots):
                raise ValueError(f"Invalid source slots {source}")
            draft["direct"].append([surface, [references[slot - 1] for slot in slots]])
    return draft


def build_daniel_fixture(cache, artifact):
    rows = json.loads((ROOT / "pilot/daniel-2-4.json").read_text(encoding="utf-8"))
    words = import_mt(cache, 4, 2, "Dan")
    verse = build_verse("mt", expand_authoring(rows, words, "wlc"), words, 4, 2, book="Dan")
    verse["source_artifact"] = artifact
    verse["readings"] = import_mt_readings(cache, "Dan", 2, 4)
    return verse


def import_mt_readings(cache, book, chapter, number):
    filename = artifact_name(book, "mt")
    path = cache / filename
    root = parse_source(path, path.stat().st_mtime_ns)
    entry = wlc_verse_index(root).get(f"{book}.{chapter}.{number}")
    readings = []
    for original in entry.findall("./{*}w[@type='x-ketiv']"):
        notes = entry.findall("./{*}note[@type='variant']")
        note = next((note for note in notes if note.findtext("./{*}catchWord") == original.text), None)
        if (book, chapter, number, original.get("id")) == ("Ezek", 16, 53, "26yhT"):
            # Sodom and Samaria have identical written catchwords but distinct oral occurrences.
            matches = [n for n in notes if n.findtext("./{*}catchWord") == "שבית"]
            oral = [n.find("./{*}rdg[@type='x-qere']/{*}w") for n in matches]
            if ([w.get("id") if w is not None else None for w in oral] != ["26UXx", "26PxD"]
                    or [w.text for w in oral] != ["שְׁב֤וּת", "שְׁב֥וּת"] or original.text != "שבית"):
                raise ValueError("Unexpected WLC Ezekiel 16:53 duplicate catchword")
            note = matches[1]
        if (book, chapter, number, original.get("id")) == ("Ezek", 37, 16, "267E1"):
            # Repeated written companions have two separately accented oral occurrences.
            matches = [n for n in notes if n.findtext("./{*}catchWord") == "חבר/ו"]
            oral = [n.find("./{*}rdg[@type='x-qere']/{*}w") for n in matches]
            if ([w.get("id") if w is not None else None for w in oral] != ["26HZ4", "26uQs"]
                    or [w.text for w in oral] != ["חֲבֵרָ֑י/ו", "חֲבֵרָֽי/ו"] or original.text != "חבר/ו"):
                raise ValueError("Unexpected WLC Ezekiel 37:16 duplicate catchword")
            note = matches[1]
        if note is None and (book, chapter, number, original.get("id")) == ("Jer", 48, 44, "24PtS"):
            # The pinned catchword omits the component separator present in OSHB's written word.
            matches = [n for n in notes if n.findtext("./{*}catchWord") == "הניס"]
            oral = matches[0].find("./{*}rdg[@type='x-qere']/{*}w") if len(matches) == 1 else None
            if original.text != "ה/ניס" or oral is None or oral.get("id") != "24Rwm" or oral.text != "הַ/נָּ֞ס":
                raise ValueError("Unexpected WLC Jeremiah 48:44 divided written reading")
            note = matches[0]
        if note is None and (book, chapter, number) == ("2Sam", 21, 12):
            # This one source note spans two adjacent written words and two oral words.
            shared = next(n for n in notes if n.findtext("./{*}catchWord") == "שם ה/פלשתים")
            oral = shared.findall("./{*}rdg[@type='x-qere']/{*}w")
            if [w.get("id") for w in oral] != ["10gnL", "10u2Q"]:
                raise ValueError("Unexpected WLC 2 Samuel 21:12 paired reading")
            alternate = oral[{"10nn6": 0, "10srQ": 1}[original.get("id")]]
        elif note is None and (book, chapter, number) == ("Ezek", 42, 9):
            # One WLC note covers two words: the article moves to the second oral word.
            ketiv_ids = ["26Mwv", "26DfV"]
            written = [(w.get("id"), w.text) for w in entry.findall("./{*}w[@type='x-ketiv']")
                       if w.get("id") in ketiv_ids]
            shared = next((n for n in notes if n.findtext("./{*}catchWord") == "ו/מ/תחת/ה לשכות"), None)
            oral = shared.findall("./{*}rdg[@type='x-qere']/{*}w") if shared is not None else []
            if (written != [("26Mwv", "ו/מ/תחת/ה"), ("26DfV", "לשכות")]
                    or [(w.get("id"), w.text) for w in oral]
                    != [("262Lg", "וּ/מִ/תַּ֖חַת"), ("26CYE", "הַ/לְּשָׁכ֣וֹת")]
                    or original.get("id") not in ketiv_ids):
                raise ValueError("Unexpected WLC Ezekiel 42:9 paired reading")
            alternate = oral[ketiv_ids.index(original.get("id"))]
        elif note is None and (book, chapter, number) == ("1Kgs", 17, 15):
            # The two adjacent written words and two oral words share one source note.
            shared = next(n for n in notes if n.findtext("./{*}catchWord") == "הוא־ו/היא")
            oral = shared.findall("./{*}rdg[@type='x-qere']/{*}w")
            if [w.get("id") for w in oral] != ["11k9N", "111M5"]:
                raise ValueError("Unexpected WLC 1 Kings 17:15 paired reading")
            alternate = oral[{"11fjn": 0, "11CTb": 1}[original.get("id")]]
        elif note is None and book == "Job" and (chapter, number) in {(38, 1), (40, 6)}:
            # Each paired storm phrase has an oral-only separator. Job 40 lacks the article.
            ketiv_text, ketiv_ids, qere_ids = {
                (38, 1): ("מנ ה/סערה", ["18rDJ", "18ZbD"], ["18pe5", "18Gfh"]),
                (40, 6): ("מנ סערה", ["187qo", "18htN"], ["189N7", "18vNp"]),
            }[(chapter, number)]
            shared = next(n for n in notes if n.findtext("./{*}catchWord") == ketiv_text)
            written = entry.findall("./{*}w[@type='x-ketiv']")
            oral_group = shared.find("./{*}rdg[@type='x-qere']")
            oral = oral_group.findall("./{*}w")
            if ([w.get("id") for w in written] != ketiv_ids
                    or [w.get("id") for w in oral] != qere_ids
                    or " ".join(w.text for w in written) != ketiv_text
                    or oral_group.findtext("./{*}seg[@type='x-paseq']") != "׀"):
                raise ValueError(f"Unexpected WLC Job {chapter}:{number} grouped reading")
            if original.get("id") == ketiv_ids[0]:
                ketiv, qere = ([reading_form(w) for w in words] for words in (written, oral))
                def wrap(components, separator):
                    return dict(surface=separator.join(w["surface"] for w in components),
                                upstream_id=components[0]["upstream_id"], morphology=None,
                                language="hbo", components=components)
                readings.append(dict(display="ketiv", ketiv=wrap(ketiv, " "), qere=wrap(qere, " ׀ ")))
            elif original.get("id") != ketiv_ids[1]:
                raise ValueError(f"Unexpected additional WLC Job {chapter}:{number} ketiv")
            continue
        elif note is None and (book, chapter, number) == ("Job", 38, 12):
            shared = next(n for n in notes if n.findtext("./{*}catchWord") == "ידעתה שחר")
            oral = shared.findall("./{*}rdg[@type='x-qere']/{*}w")
            if [w.get("id") for w in oral] != ["18xRA", "18CvE"]:
                raise ValueError("Unexpected WLC Job 38:12 paired reading")
            alternate = oral[{"18ZpB": 0, "181bx": 1}[original.get("id")]]
        elif note is None and (book, chapter, number) == ("Isa", 52, 5):
            # This ordered written/oral pair has a maqqef in both forms.
            ketiv_ids = ["235WL", "23JfN"]
            qere_ids = ["23VCc", "23aeF"]
            written = [w for w in entry.findall("./{*}w[@type='x-ketiv']") if w.get("id") in ketiv_ids]
            shared = next((n for n in notes if n.findtext("./{*}catchWord") == "מי־ל/י"), None)
            rdg = shared.find("./{*}rdg[@type='x-qere']") if shared is not None else None
            oral = rdg.findall("./{*}w") if rdg is not None else []
            if ([w.get("id") for w in written] != ketiv_ids
                    or [w.text for w in written] != ["מי", "ל/י"]
                    or [w.get("id") for w in oral] != qere_ids
                    or [w.text for w in oral] != ["מַה", "לִּ/י"]
                    or entry.findtext("./{*}seg[@type='x-maqqef'][@subType='x-ketiv']") != "־"
                    or rdg.findtext("./{*}seg[@type='x-maqqef']") != "־"):
                raise ValueError("Unexpected WLC Isaiah 52:5 paired reading")
            if original.get("id") == ketiv_ids[0]:
                forms = []
                for group in (written, oral):
                    items = [reading_form(w) for w in group]
                    forms.append(dict(surface="־".join(w["surface"] for w in items),
                                      upstream_id=items[0]["upstream_id"], morphology=None,
                                      language="hbo", components=items))
                readings.append(dict(display="ketiv", ketiv=forms[0], qere=forms[1]))
            elif original.get("id") != ketiv_ids[1]:
                raise ValueError("Unexpected additional WLC Isaiah 52:5 ketiv")
            continue
        elif note is None and (book, chapter, number) == ("Isa", 44, 24):
            # Two written words are replaced by one expressly attested oral word.
            written_ids = ["23Pzf", "23yH3"]
            shared = next((n for n in notes if n.findtext("./{*}catchWord") == "מי את/י"), None)
            oral = shared.findall("./{*}rdg[@type='x-qere']/{*}w") if shared is not None else []
            written = entry.findall("./{*}w[@type='x-ketiv']")
            if ([w.get("id") for w in written] != written_ids
                    or [w.text for w in written] != ["מי", "את/י"]
                    or [w.get("id") for w in oral] != ["23BvR"]
                    or [w.text for w in oral] != ["מֵ/אִתִּֽ/י"]):
                raise ValueError("Unexpected WLC Isaiah 44:24 grouped reading")
            if original.get("id") == written_ids[0]:
                components = [reading_form(w) for w in written]
                group = dict(surface=" ".join(w["surface"] for w in components),
                             upstream_id=written_ids[0], morphology=None, language="hbo",
                             components=components)
                readings.append(dict(display="ketiv", ketiv=group, qere=reading_form(oral[0])))
            elif original.get("id") != written_ids[1]:
                raise ValueError("Unexpected additional WLC Isaiah 44:24 ketiv")
            continue
        elif note is None and (book, chapter, number) == ("2Kgs", 6, 25):
            # OSHB divides one ketiv into two lexical records for exegesis.
            # Its single qere replaces the whole joined written expression.
            ketiv_ids = ["12TtK", "12vw5"]
            shared = next(n for n in notes if n.findtext("./{*}catchWord") == "חרייונים")
            pieces = [w for w in entry.findall("./{*}w[@type='x-ketiv']") if w.get("id") in ketiv_ids]
            oral = shared.findall("./{*}rdg[@type='x-qere']/{*}w")
            if ([w.get("id") for w in pieces] != ketiv_ids
                    or [w.get("id") for w in oral] != ["12Bqs"]
                    or "".join(w.text for w in pieces) != shared.findtext("./{*}catchWord")):
                raise ValueError("Unexpected WLC 2 Kings 6:25 grouped reading")
            if original.get("id") == ketiv_ids[0]:
                components = [reading_form(w) for w in pieces]
                group = dict(surface="".join(w["surface"] for w in components),
                             upstream_id=ketiv_ids[0], morphology=None, language="hbo",
                             components=components)
                readings.append(dict(display="ketiv", ketiv=group, qere=reading_form(oral[0])))
            elif original.get("id") != ketiv_ids[1]:
                raise ValueError("Unexpected additional WLC 2 Kings 6:25 ketiv")
            continue
        elif (book, chapter, number) == ("Lam", 4, 3) and original.get("id") in ("257vQ", "25JoL"):
            # The two written words in this pair are one written catchphrase, distinct from the jackal pair.
            written_ids = ["257vQ", "25JoL"]
            written = [x for x in entry.findall("./{*}w[@type='x-ketiv']") if x.get("id") in written_ids]
            shared = next((n for n in notes if n.findtext("./{*}catchWord") == "כי ענים"), None)
            oral = shared.findall("./{*}rdg[@type='x-qere']/{*}w") if shared is not None else []
            if ([w.get("id") for w in written] != written_ids or [w.text for w in written] != ["כי", "ענים"]
                    or [w.get("id") for w in oral] != ["25Zzg"] or [w.text for w in oral] != ["כַּ/יְעֵנִ֖ים"]):
                raise ValueError("Unexpected WLC Lamentations 4:3 grouped reading")
            if original.get("id") == written_ids[0]:
                components = [reading_form(w) for w in written]
                group = dict(surface=" ".join(w["surface"] for w in components),
                             upstream_id=written_ids[0], morphology=None, language="hbo",
                             components=components)
                readings.append(dict(display="ketiv", ketiv=group, qere=reading_form(oral[0])))
            continue
        elif (book, chapter, number) == ("Lam", 1, 6):
            # Two written words joined by maqqef correspond to a single oral word.
            written_ids = ["25fQr", "25L7t"]
            written = entry.findall("./{*}w[@type='x-ketiv']")
            shared = next((n for n in notes if n.findtext("./{*}catchWord") == "מן־בת"), None)
            oral = shared.findall("./{*}rdg[@type='x-qere']/{*}w") if shared is not None else []
            marks = entry.findall("./{*}seg[@subType='x-ketiv']")
            if ([w.get("id") for w in written] != written_ids or [w.text for w in written] != ["מן", "בת"]
                    or [w.get("id") for w in oral] != ["25A74"] or [w.text for w in oral] != ["מִ/בַּת"]
                    or [m.text for m in marks] != ["־"]):
                raise ValueError("Unexpected WLC Lamentations 1:6 grouped reading")
            if original.get("id") == written_ids[0]:
                components = [reading_form(w) for w in written]
                group = dict(surface="־".join(w["surface"] for w in components),
                             upstream_id=written_ids[0], morphology=None, language="hbo",
                             components=components)
                readings.append(dict(display="ketiv", ketiv=group, qere=reading_form(oral[0])))
            elif original.get("id") != written_ids[1]:
                raise ValueError("Unexpected additional WLC Lamentations 1:6 ketiv")
            continue
        elif note is None and (book, chapter, number) == ("Jer", 29, 23):
            # OSHB divides the joined ketiv for exegesis; the qere is one word.
            written_ids = ["24pmm", "24ATv"]
            shared = next((n for n in notes if n.findtext("./{*}catchWord") == "הוידע"), None)
            oral = shared.findall("./{*}rdg[@type='x-qere']/{*}w") if shared is not None else []
            written = entry.findall("./{*}w[@type='x-ketiv']")
            if ([w.get("id") for w in written] != written_ids
                    or [w.text for w in written] != ["הו", "ידע"]
                    or [w.get("id") for w in oral] != ["24xzj"]
                    or [w.text for w in oral] != ["הַ/יּוֹדֵ֥עַ"]):
                raise ValueError("Unexpected WLC Jeremiah 29:23 grouped reading")
            if original.get("id") == written_ids[0]:
                components = [reading_form(w) for w in written]
                group = dict(surface="".join(w["surface"] for w in components),
                             upstream_id=written_ids[0], morphology=None, language="hbo",
                             components=components)
                readings.append(dict(display="ketiv", ketiv=group, qere=reading_form(oral[0])))
            elif original.get("id") != written_ids[1]:
                raise ValueError("Unexpected additional WLC Jeremiah 29:23 ketiv")
            continue
        elif (book, chapter, number, original.get("id")) == ("Jer", 18, 3, "24j9y"):
            # One written word corresponds to two oral words joined by maqqef.
            reading = note.find("./{*}rdg[@type='x-qere']") if note is not None else None
            oral = reading.findall("./{*}w") if reading is not None else []
            if (original.text != "ו/הנ/הו"
                    or [w.get("id") for w in oral] != ["24FZn", "24HhN"]
                    or [w.text for w in oral] != ["וְ/הִנֵּה", "ה֛וּא"]
                    or reading.findtext("./{*}seg[@type='x-maqqef']") != "־"):
                raise ValueError("Unexpected WLC Jeremiah 18:3 grouped reading")
            components = [reading_form(w) for w in oral]
            group = dict(surface="־".join(w["surface"] for w in components),
                         upstream_id="24FZn", morphology=None, language="hbo", components=components)
            readings.append(dict(display="ketiv", ketiv=reading_form(original), qere=group))
            continue
        elif (book, chapter, number, original.get("id")) == ("Ps", 55, 16, "19V7Q"):
            # The pinned oral reading replaces the single written word with two words and a trailing paseq.
            reading = note.find("./{*}rdg[@type='x-qere']") if note is not None else None
            oral = reading.findall("./{*}w") if reading is not None else []
            if (original.text != "ישימות" or [x.get("id") for x in oral] != ["19LQP", "19aiP"]
                    or [x.text for x in oral] != ["יַשִּׁ֤י", "מָ֨וֶת"]
                    or reading.findtext("./{*}seg[@type='x-paseq']") != "׀"):
                raise ValueError("Unexpected WLC Psalm 55:16 grouped reading")
            components = [reading_form(w) for w in oral]
            group = dict(surface=" ".join(x["surface"] for x in components) + "׀",
                         upstream_id="19LQP", morphology=None, language="hbo", components=components)
            readings.append(dict(display="ketiv", ketiv=reading_form(original), qere=group))
            continue
        elif (book, chapter, number, original.get("id")) == ("Ps", 10, 10, "19ejK"):
            # The oral phrase has two attested words where the written reading has one.
            reading = note.find("./{*}rdg[@type='x-qere']") if note is not None else None
            oral = list(reading) if reading is not None else []
            if (original.text != "חלכאים" or [x.get("id") for x in oral] != ["19Jb3", "19XXt"]
                    or [x.text for x in oral] != ["חֵ֣יל", "כָּאִֽים"]):
                raise ValueError("Unexpected WLC Psalm 10:10 grouped reading")
            components = [reading_form(w) for w in oral]
            group = dict(surface=" ".join(x["surface"] for x in components), upstream_id="19Jb3",
                         morphology=None, language="hbo", components=components)
            readings.append(dict(display="ketiv", ketiv=reading_form(original), qere=group))
            continue
        elif (book, chapter, number, original.get("id")) == ("Isa", 36, 12, "23AnP"):
            # The written term has one two-word oral euphemism; preserve both oral components.
            oral = note.findall("./{*}rdg[@type='x-qere']/{*}w") if note is not None else []
            if (original.text != "שיני/הם" or [w.get("id") for w in oral] != ["23Qsw", "23CF2"]
                    or [w.text for w in oral] != ["מֵימֵ֥י", "רַגְלֵי/הֶ֖ם"]):
                raise ValueError("Unexpected WLC Isaiah 36:12 grouped qere")
            components = [reading_form(w) for w in oral]
            group = dict(surface=" ".join(w["surface"] for w in components),
                         upstream_id="23Qsw", morphology=None, language="hbo",
                         components=components)
            readings.append(dict(display="ketiv", ketiv=reading_form(original), qere=group))
            continue
        elif (book, chapter, number, original.get("id")) == ("2Kgs", 18, 27, "12AsV"):
            # The oral euphemism is two words; both replace the whole written word.
            oral = note.findall("./{*}rdg[@type='x-qere']/{*}w") if note is not None else []
            if [w.get("id") for w in oral] != ["12cPo", "12HCo"]:
                raise ValueError("Unexpected WLC 2 Kings 18:27 grouped qere")
            components = [reading_form(w) for w in oral]
            group = dict(surface=" ".join(w["surface"] for w in components),
                         upstream_id="12cPo", morphology=None, language="hbo",
                         components=components)
            readings.append(dict(display="ketiv", ketiv=reading_form(original), qere=group))
            continue
        elif (book, chapter, number, original.get("id")) == ("Ezek", 9, 11, "26zuk"):
            # The oral form adds "all" in a two-word reading; keep both exact components.
            oral = note.findall("./{*}rdg[@type='x-qere']/{*}w") if note is not None else []
            if (original.text != "כ/אשר" or note is None
                    or note.findtext("./{*}catchWord") != original.text
                    or [(w.get("id"), w.text) for w in oral] != [("265hm", "כְּ/כֹ֖ל"), ("26a8a", "אֲשֶׁ֥ר")]):
                raise ValueError("Unexpected WLC Ezekiel 9:11 grouped qere")
            components = [reading_form(w) for w in oral]
            group = dict(surface=" ".join(w["surface"] for w in components),
                         upstream_id="265hm", morphology=None, language="hbo",
                         components=components)
            readings.append(dict(display="ketiv", ketiv=reading_form(original), qere=group))
            continue
        elif (book, chapter, number, original.get("id")) == ("Ezek", 8, 6, "26ML5"):
            # Keep each attested word of the oral reading for the single written form.
            oral = note.findall("./{*}rdg[@type='x-qere']/{*}w") if note is not None else []
            if (original.text != "מ/הם" or note is None
                    or note.findtext("./{*}catchWord") != original.text
                    or [(w.get("id"), w.text) for w in oral] != [("26vua", "מָ֣ה"), ("26v3n", "הֵ֣ם")]):
                raise ValueError("Unexpected WLC Ezekiel 8:6 grouped qere")
            components = [reading_form(w) for w in oral]
            group = dict(surface=" ".join(w["surface"] for w in components),
                         upstream_id="26vua", morphology=None, language="hbo",
                         components=components)
            readings.append(dict(display="ketiv", ketiv=reading_form(original), qere=group))
            continue
        elif (book, chapter, number, original.get("id")) == ("Jer", 6, 29, "24qeA"):
            # The exact single written form has two words in its oral reading.
            oral = note.findall("./{*}rdg[@type='x-qere']/{*}w") if note is not None else []
            if (original.text != "מ/אשת/ם" or note is None
                    or note.findtext("./{*}catchWord") != original.text
                    or [(w.get("id"), w.text) for w in oral] != [("243Hf", "מֵ/אֵ֖שׁ"), ("247G6", "תַּ֣ם")]):
                raise ValueError("Unexpected WLC Jeremiah 6:29 grouped qere")
            components = [reading_form(w) for w in oral]
            group = dict(surface=" ".join(w["surface"] for w in components),
                         upstream_id="243Hf", morphology=None, language="hbo",
                         components=components)
            readings.append(dict(display="ketiv", ketiv=reading_form(original), qere=group))
            continue
        elif (book, chapter, number, original.get("id")) == ("1Chr", 9, 4, "1339a"):
            # The single joined written word has two explicitly attested oral words.
            oral = note.findall("./{*}rdg[@type='x-qere']/{*}w") if note is not None else []
            if [w.get("id") for w in oral] != ["132VQ", "13gJa"]:
                raise ValueError("Unexpected WLC 1 Chronicles 9:4 grouped qere")
            components = [reading_form(w) for w in oral]
            group = dict(surface=" ".join(w["surface"] for w in components),
                         upstream_id="132VQ", morphology=None, language="hbo",
                         components=components)
            readings.append(dict(display="ketiv", ketiv=reading_form(original), qere=group))
            continue
        elif (book, chapter, number, original.get("id")) in {
                ("1Chr", 27, 12, "13kL7"), ("Neh", 2, 13, "16pXi")}:
            # The single written form has two oral forms, bounded by an explicit paseq.
            reading = note.find("./{*}rdg[@type='x-qere']") if note is not None else None
            oral = reading.findall("./{*}w") if reading is not None else []
            expected_ids = ["13mHz", "13Eb6"] if book == "1Chr" else ["16Nq4", "16rZH"]
            if ([w.get("id") for w in oral] != expected_ids
                    or reading.findtext("./{*}seg[@type='x-paseq']") != "׀"):
                raise ValueError(f"Unexpected WLC grouped qere: {book} {chapter}:{number}")
            components = [reading_form(w) for w in oral]
            group = dict(surface=" ׀ ".join(w["surface"] for w in components),
                         upstream_id=expected_ids[0], morphology=None, language="hbo",
                         components=components)
            readings.append(dict(display="ketiv", ketiv=reading_form(original), qere=group))
            continue
        elif note is None and (book, chapter, number) == ("2Chr", 34, 6):
            # This pinned variant note replaces two adjacent written words with one oral form.
            ketiv_ids = ["14iDc", "14rFV"]
            shared = next((n for n in notes if n.findtext("./{*}catchWord") == "ב/הר בתי/הם"), None)
            pieces = [w for w in entry.findall("./{*}w[@type='x-ketiv']") if w.get("id") in ketiv_ids]
            oral = shared.findall("./{*}rdg[@type='x-qere']/{*}w") if shared is not None else []
            if ([w.get("id") for w in pieces] != ketiv_ids
                    or [w.get("id") for w in oral] != ["14CXE"]
                    or " ".join(w.text for w in pieces) != shared.findtext("./{*}catchWord")):
                raise ValueError("Unexpected WLC 2 Chronicles 34:6 grouped reading")
            if original.get("id") == ketiv_ids[0]:
                components = [reading_form(w) for w in pieces]
                group = dict(surface=" ".join(w["surface"] for w in components),
                             upstream_id=ketiv_ids[0], morphology=None, language="hbo",
                             components=components)
                readings.append(dict(display="ketiv", ketiv=group, qere=reading_form(oral[0])))
            elif original.get("id") != ketiv_ids[1]:
                raise ValueError("Unexpected additional WLC 2 Chronicles 34:6 ketiv")
            continue
        elif (book, chapter, number, original.get("id")) in {
                ("Jer", 38, 16, "24Xr8"), ("Jer", 39, 12, "249iA"), ("Jer", 51, 3, "24ooM"), ("Ezek", 48, 16, "26kGq")}:
            # These pinned forms are written but have an explicitly empty oral reading.
            oral = note.find("./{*}rdg[@type='x-qere']") if note is not None else None
            expected = {"24Xr8": "את", "249iA": "אם", "24ooM": "ידרך", "26kGq": "חמש"}[original.get("id")]
            if original.text != expected or oral is None or len(oral) or (oral.text or "").strip():
                raise ValueError(f"Unexpected WLC {book} {chapter}:{number} written-only form")
            readings.append(dict(display="ketiv", ketiv=reading_form(original), qere=None))
            continue
        elif note is None:
            raise ValueError(f"Missing WLC reading for {book} {chapter}:{number} {original.get('id')}")
        else:
            alternate = note.find("./{*}rdg[@type='x-qere']/{*}w")
        readings.append(dict(display="ketiv", ketiv=reading_form(original), qere=reading_form(alternate)))
    return readings


def reading_form(element):
    morph = element.attrib["morph"]
    return dict(surface=element.text.replace("/", ""), upstream_id=element.attrib["id"],
                morphology=morph, language={"H": "hbo", "A": "arc"}[morph[0]])


def build_mt_draft(cache, draft, number, chapter, artifact, book="Gen"):
    words = import_mt(cache, number, chapter, book)
    export_readings = draft.get("export_readings")
    if "edition" not in draft:
        draft = expand_authoring(draft, words, "wlc")
    result = build_verse("mt", draft, words, number, chapter, book=book)
    result["source_artifact"] = artifact
    if export_readings:
        result["readings"] = import_mt_readings(cache, book, chapter, number)
    return result


def load_book_drafts(slug):
    drafts = {}
    for path in sorted((ROOT / "pilot").glob(f"{slug}-*-authoring-*.json")):
        chapter = int(path.name[len(slug)+1:].split("-")[0])
        batch = {(chapter, int(number)): entry for number, entry in
                 json.loads(path.read_text(encoding="utf-8")).items()}
        if drafts.keys() & batch.keys():
            raise ValueError(f"Duplicate verse in {path.name}")
        drafts.update(batch)
    return drafts


def append_book(cache, manifest, book, drafts, verses, correspondence):
    pending = dict(drafts)
    for chapter, number in sorted(drafts):
        entry = pending.pop((chapter, number), None)
        if entry is None:
            continue
        mt_drafts = [entry["mt"]]
        for following in range(number + 1, entry.get("mt_through", number) + 1):
            continuation = pending.pop((chapter, following))
            if set(continuation) != {"mt"}:
                raise ValueError(f"MT continuation {chapter}:{following} has another passage mapping")
            mt_drafts.append(continuation["mt"])
        mt_passage = [
            build_mt_draft(cache, row, verse_number, chapter, manifest[artifact_name(book, "mt")], book)
            for verse_number, row in enumerate(mt_drafts, number)
        ]
        lxx_passage = []
        mt_only = "lxx" not in entry and entry.get("mapping_relation") == "unmatched"
        if mt_only and ("lxx_continuations" in entry or not entry.get("mapping_provenance")):
            raise ValueError(f"Invalid MT-only mapping at {chapter}:{number}")
        lxx_drafts = [] if mt_only else [entry["lxx"], *entry.get("lxx_continuations", [])]
        for lxx_draft in lxx_drafts:
            greek_chapter, greek_number, paragraph = lxx_draft.get("source_ref", [chapter, number, None])
            edition = lxx_draft.get("edition", GREEK_PRIMARY.get(book, "swete"))
            lxx_words = import_lxx(cache, lxx_draft["morphology"], greek_number, greek_chapter, paragraph, book, edition)
            if "edition" not in lxx_draft:
                lxx_draft = expand_authoring(lxx_draft, lxx_words, edition)
            lxx = build_verse("lxx", lxx_draft, lxx_words, greek_number, greek_chapter, paragraph, book=book)
            lxx["source_artifact"] = manifest[artifact_name(book, "lxx", edition)]
            lxx["data_license"] = lxx["source_artifact"].get("license_url", "https://creativecommons.org/licenses/by-sa/4.0/")
            lxx_passage.append(lxx)
        verses.extend([*mt_passage, *lxx_passage])
        correspondence.append(dict(mapping_id=f"{book.lower()}-{chapter}-{number}",
                                   mt=[verse["id"] for verse in mt_passage], lxx=[verse["id"] for verse in lxx_passage],
                                   relation=entry.get("mapping_relation", "equivalent"), scope="canonical",
                                   provenance=entry.get("mapping_provenance", "pilot editorial mapping"),
                                   review="draft"))


def build(cache, chapter_batch=False):
    fetch(cache, verify_only=True)
    parse_source.cache_clear()
    wlc_verse_index.cache_clear()
    swete_chapter_index.cache_clear()
    draft = json.loads((ROOT / "pilot/genesis-1-1.json").read_text(encoding="utf-8"))
    mt = build_verse("mt", draft["mt"], import_mt(cache))
    lxx = build_verse("lxx", draft["lxx"], import_lxx(cache, draft["lxx"]["morphology"]))
    manifest = json.loads(LOCK.read_text(encoding="utf-8"))["artifacts"]
    mt["source_artifact"] = manifest["wlc-genesis.xml"]
    lxx["source_artifact"] = manifest["swete-genesis.xml"]
    lxx["data_license"] = "https://creativecommons.org/licenses/by-sa/4.0/"
    verses = [mt, lxx]
    correspondence = [dict(mapping_id="gen-1-1", mt=[mt["id"]], lxx=[lxx["id"]],
                           relation="equivalent", scope="canonical",
                           provenance="pilot editorial mapping", review="draft")]
    if chapter_batch:
        first_batch = json.loads((ROOT / "pilot/genesis-1-2-3.json").read_text(encoding="utf-8"))
        drafts = {(1, int(number)): entry for number, entry in first_batch.items()}
        for path in sorted((ROOT / "pilot").glob("genesis-*-authoring-*.json")):
            chapter = int(path.name.split("-")[1])
            batch = {(chapter, int(number)): entry for number, entry in
                     json.loads(path.read_text(encoding="utf-8")).items()}
            if drafts.keys() & batch.keys():
                raise ValueError(f"Duplicate verse in {path.name}")
            drafts.update(batch)
        append_book(cache, manifest, "Gen", drafts, verses, correspondence)
        for item in BOOKS:
            book, slug = item["code"], item["slug"]
            if book == "Gen":
                continue
            drafts = load_book_drafts(slug)
            if drafts:
                append_book(cache, manifest, book, drafts, verses, correspondence)
    result = dict(schema_version=1, text_version=1, canonicalization_version=1,
                  verses=verses, correspondence=correspondence)
    if chapter_batch:
        result["language_fixture"] = build_daniel_fixture(cache, manifest["wlc-daniel.xml"])
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--chapter-batch", action="store_true")
    arguments = parser.parse_args()
    # Keep the full preview JSON within the JavaScript parser's string limit.
    # This removes formatting only; keys, values, and deterministic order are unchanged.
    formatting = {"separators": (",", ":")} if arguments.chapter_batch else {"indent": 2}
    data = json.dumps(build(arguments.cache, arguments.chapter_batch), ensure_ascii=False, sort_keys=True, **formatting)
    arguments.output.write_text(data + "\n", encoding="utf-8")
