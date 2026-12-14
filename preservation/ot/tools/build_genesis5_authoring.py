"""Generate Genesis 5's reviewed repeat clauses as regular pilot authoring rows."""

import json
import re
import sys
import unicodedata as ud
import xml.etree.ElementTree as ET
from pathlib import Path

from build_first_verse import ROOT, import_mt
from fetch_pilot_sources import fetch

PILOT = ROOT / "pilot"
MT_NAMES = dict(zip(
    "אדם שת אנוש קינן מהללאל ירד חנוך מתושלח למך נח שם חם יפת".split(),
    ("Adam", "Seth", "Enosh", "Kenan", "Mahalalel", "Jared", "Enoch",
     "Methuselah", "Lamech", "Noah", "Shem", "Ham", "Japheth"), strict=True))
GREEK_NAMES = dict(zip(
    "αδαμ σηθ ενως καιναν μαλελεηλ ιαρεδ ενωχ μαθουσαλα λαμεχ νωε σημ χαμ ιαφεθ".split(),
    ("Adam", "Seth", "Enos", "Kainan", "Maleleel", "Iared", "Enoch",
     "Mathusala", "Lamech", "Noe", "Shem", "Ham", "Iapheth"), strict=True))


def unmark(text):
    return "".join(c for c in ud.normalize("NFD", text) if not ud.combining(c)).lower()


def greek_key(text):
    return unmark(text).strip("’-ʼ.,··;")


def hebrew_key(text):
    return "".join(c for c in text if not (0x591 <= ord(c) <= 0x5af or c == "ֽ"))


def read_table(path):
    return dict(line.split("\t", 1) for line in path.read_text().splitlines() if line)


def greek_roman(word):
    letters = dict(zip("αβγδεζηθικλμνξοπρσςτυφχψω",
        "a b g d e z ē th i k l m n x o p r s s t y ph ch ps ō".split(), strict=True))
    clusters = re.findall(r"[^\u0300-\u036f][\u0300-\u036f]*", ud.normalize("NFD", word.lower()))
    result = []
    for i, cluster in enumerate(clusters):
        c = cluster[0]
        prev = clusters[i - 1][0] if i else ""
        nxt = clusters[i + 1][0] if i + 1 < len(clusters) else ""
        part = letters.get(c, "ʼ" if c in "’ʼ" else c)
        if c == "γ" and nxt in "γκξχ" and nxt:
            part = "n"
        if c == "υ" and prev in {"α", "ε", "ο", "η", "ω"} and "\u0308" not in cluster:
            part = "u"
        if "\u0314" in cluster:
            if c == "ρ":
                part += "h"
            elif i == 1 and prev in "αεοηω" and c in "υι":
                result.insert(0, "h")
            else:
                part = "h" + part
        if "\u0345" in cluster:
            part += "i"
        result.append(part)
    text = "".join(result)
    return text[:1].upper() + text[1:] if word[0].isupper() else text


def mt_forms(cache, verse):
    return [hebrew_key(part[0]) for _, language, parts, _ in import_mt(cache, verse, 5)
            if language for part in parts]


def greek_forms(chapter, verse, paragraph=0):
    p = chapter.find(f"./{{*}}div[@n='{verse}']").findall("./{*}p")[paragraph]
    text = (p.text or "") + "".join(child.tail or "" for child in p)
    return [re.sub(r"[.,··;¶]+$", "", word.lstrip("§")) for word in text.split()
            if any(c.isalpha() for c in word)]


def grouped(slots, text):
    return ",".join(map(str, slots)) + ":" + text


def age_clause(forms, glosses, start, end, corpus, amount):
    years_word = {"mt": {"שנה", "שנים"}, "lxx": {"ετη"}}[corpus]
    years, numbers = [], []
    for slot in range(start, end + 1):
        key = unmark(forms[slot - 1])
        if key in years_word:
            years.append(slot)
        else:
            numbers.append(slot)
    # Amounts are checked against the recognized numeral words from each edition.
    amount_from_source = sum(int(glosses[slot - 1].split("=", 1)[1])
                             for slot in numbers if "=" in glosses[slot - 1])
    if amount_from_source != amount:
        raise ValueError(f"{forms}: expected {amount}, got {amount_from_source}")
    return [grouped(numbers, str(amount)), grouped(years, "years")]


def template(forms, glosses, number, corpus, amount):
    n = len(forms)
    omit = {}
    if corpus == "mt":
        if number in {6, 9, 12, 15, 18, 21, 25, 28}:
            tail = [f"{n-3}:and", f"{n-2}:fathered", f"{n}:{glosses[-1]}"]
            if number == 28:
                tail = [f"{n-2}:and", f"{n-1}:fathered", f"{n}:a son"]
            else:
                omit[str(n - 1)] = "Direct-object marker"
            parts = ["1:And", f"3:{glosses[2]}", "2:lived",
                     *age_clause(forms, glosses, 4, n-len(tail)-1 if number != 28 else n-3, corpus, amount), *tail]
        elif number in {4, 7, 10, 13, 16, 19, 22, 26, 30}:
            start = 10 if number == 4 else 12 if number == 22 else 9
            child = start - 1
            omit[str(child - 1)] = "Direct-object marker"
            age = age_clause(forms, glosses, start, n-5, corpus, amount)
            if number == 4:
                parts = ["1:And", "3:the days of", f"4:{glosses[3]}", "5:after",
                         "7:he", "6:fathered", f"{child}:{glosses[child-1]}", "2:were", *age]
            elif number == 22:
                parts = ["1:And", f"3:{glosses[2]}", "2:walked", "4:with", "6:God",
                         "+:for~English preposition with duration", *age,
                         "7:after", "9:he", "8:fathered", f"{child}:{glosses[child-1]}"]
                omit["5"] = "Article before God is implicit in English"
            else:
                parts = ["1:And", f"3:{glosses[2]}", "2:lived", *age, "4:after",
                         "6:he", "5:fathered", f"{child}:{glosses[child-1]}"]
            parts += [",", f"{n-4}:and", f"{n-3}:he fathered", f"{n-2}:sons",
                      f"{n-1}:and", f"{n}:daughters"]
        else:
            start = 8 if number == 5 else 6
            tail = [] if number == 23 else [",", f"{n-1}:and", f"{n}:he died"]
            parts = ["1:And", "3:all", "4:the days of", f"5:{glosses[4]}"]
            if number == 5:
                parts += ["6:that", "7:he lived"]
            parts += ["2:were", *age_clause(forms, glosses, start, n if number == 23 else n-2, corpus, amount), *tail]
    elif number in {6, 9, 12, 15, 18, 21, 25, 28}:
        first = ["2:And", f"3:{glosses[2]}", "1:lived"] if number == 6 else ["1:And", f"3:{glosses[2]}", "2:lived"]
        age_end = next(i for i, form in enumerate(forms, 1) if greek_key(form) == "ετη")
        verb = n - 1 if number == 28 else n - 2
        if number != 28:
            omit[str(n - 1)] = "Article before a personal name"
        parts = [*first, *age_clause(forms, glosses, 4, age_end, corpus, amount), ","]
        if age_end + 1 < verb:
            parts.append(f"{verb-1}:and")
        else:
            parts.append("+:and~English coordination between clauses")
        parts += [f"{verb}:fathered", f"{n}:{glosses[-1]}"]
    elif number in {4, 7, 10, 13, 16, 19, 22, 26, 30}:
        if number in {4, 22}:
            omit.update({"7":"Article nominalizes the infinitive","10":"Article before a personal name"})
            age = age_clause(forms, glosses, 12, n-5, corpus, amount)
            after = ["6:after", "9:he", "8:fathered", f"11:{glosses[10]}"]
            if number == 4:
                parts = ["2:And", "3:the", "4:days", "5:of Adam", *after, "1:were", *age]
            else:
                omit["4"] = "Article before God"
                parts = ["2:And", "3:Enoch", "1:pleased", "5:God",
                         "+:for~English preposition with duration", *age, *after]
        else:
            omit.update({"5":"Article nominalizes the infinitive","8":"Article before a personal name"})
            age = age_clause(forms, glosses, 10, n-5, corpus, amount)
            parts = ["1:And", f"3:{glosses[2]}", "2:lived", *age, "4:after", "7:he",
                     "6:fathered", f"9:{glosses[8]}"]
        parts += [",", f"{n-4}:and", f"{n-3}:he fathered", f"{n-2}:sons",
                  f"{n-1}:and", f"{n}:daughters"]
    else:
        parts = ["1:And", "3:all", "4:the", "5:days", f"6:of {glosses[5]}"]
        start = 7
        if number in {5, 27}:
            parts += ["7:that", "8:he lived"]
            start = 9
        tail = [] if number == 23 else [",", f"{n-1}:and", f"{n}:he died"]
        parts += ["2:were", *age_clause(forms, glosses, start, n if number == 23 else n-2, corpus, amount), *tail]
    return "|".join([*parts, "."]), omit


GREEK_SOURCE_NOTES = {
    7: "The pinned Swete transcription has θυγατέῥᾶς, rendered as ‘daughters’.",
    25: "The pinned Swete transcription has κοὶ before ‘fathered’, rendered as ‘and’.",
}

AGES = {
    4:(800,700), 5:(930,930), 6:(105,205), 7:(807,707), 8:(912,912),
    9:(90,190), 10:(815,715), 11:(905,905), 12:(70,170), 13:(840,740),
    14:(910,910), 15:(65,165), 16:(830,730), 17:(895,895), 18:(162,162),
    19:(800,800), 20:(962,962), 21:(65,165), 22:(300,200), 23:(365,365),
    25:(187,187), 26:(782,782), 27:(969,969), 28:(182,188), 30:(595,565),
    31:(777,753),
}


def author(cache):
    fetch(cache, verify_only=True)
    ht = read_table(PILOT / "genesis-5-mt.tsv")
    gt = read_table(PILOT / "genesis-5-lxx.tsv")
    tree = ET.parse(cache / "swete-genesis.xml")
    chapter = tree.find(".//{*}div[@subtype='chapter'][@n='5']")
    output = {}
    for verse, amounts in AGES.items():
        mt = mt_forms(cache, verse)
        gr = greek_forms(chapter, verse)
        mt_rows = [ht[form].split("\t") for form in mt]
        gr_rows = [gt[greek_key(form)].split("\t") for form in gr]
        pair = {}
        for i, (corpus, forms, rows) in enumerate((("mt", mt, mt_rows), ("lxx", gr, gr_rows))):
            glosses = [row[1] for row in rows]
            if corpus == "mt":
                glosses = [MT_NAMES.get(unmark(form), gloss) for form, gloss in zip(forms, glosses)]
            else:
                glosses = [GREEK_NAMES.get(greek_key(form), gloss) for form, gloss in zip(forms, glosses)]
            # Hebrew 'three hundred' is composed rather than additive.
            for j in range(len(forms)):
                if corpus == "mt" and glosses[j] == "hundred":
                    prev = glosses[j-1].split("=")[1]
                    glosses[j-1] = glosses[j-1].split("=")[0] + "=" + str(int(prev)*100)
                    glosses[j] = "hundred"
            direct, omit = template(forms, glosses, verse, corpus, amounts[i])
            row = {"transliteration":"|".join(x[0] for x in rows) if i == 0 else
                   "|".join(greek_roman(form) for form in forms),
                   "literal":"|".join(gloss.split("=")[0] for gloss in glosses),
                   "direct":direct, "omit":omit}
            if i:
                row["morphology"] = [[item[0], item[2]] for item in rows]
                if verse in GREEK_SOURCE_NOTES:
                    row["notes"] = [GREEK_SOURCE_NOTES[verse]]
            pair[corpus] = row
        output[str(verse)] = pair
    return output


if __name__ == "__main__":
    rows = author(Path(sys.argv[1]))
    (PILOT / "genesis-5-authoring-repeated.json").write_text(
        json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
