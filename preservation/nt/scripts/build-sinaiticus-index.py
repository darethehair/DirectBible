#!/usr/bin/env python3
"""Build a compact, occurrence-specific physical-line index from Sinaiticus TEI.
No Greek transcription or manuscript photographs are distributed by this script.
The derived coordinates/index are CC BY-NC-SA; see manuscript-engine/README.md.
"""
import argparse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
import hashlib
import json
from pathlib import Path
import re
import sys
from urllib.parse import urljoin, urlparse
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "manuscript-engine" / "data"
REVISION = "af1633b5102cbe6200e79053cc618ac447e1bb16"
BLOB = "29cc37dcaa2216d16a5a6945c05e5813e147fb96"
XML_URL = "https://raw.githubusercontent.com/itsee-birmingham/codex-sinaiticus/" + REVISION + "/sinaiticus_full_v195.xml"
THEOSIS = "https://theosislibrary.com"
IMAGE_ROOT = THEOSIS + "/assets/scans/sinaiticus-folios/"
# Birmingham's Collate identifiers follow the source's book ordering, NOT modern NT order.
BOOKS = dict(zip(range(33, 60), """matthew mark luke john romans 1corinthians 2corinthians galatians ephesians philippians colossians 1thessalonians 2thessalonians hebrews 1timothy 2timothy titus philemon acts james 1peter 2peter 1john 2john 3john jude revelation""".split()))
PREFIX = dict(zip(BOOKS.values(), """matt mark luke john rom 1cor 2cor gal eph phil col 1thess 2thess heb 1tim 2tim titus phlm acts jas 1pet 2pet 1john 2john 3john jude rev""".split()))
SUFFIX_ALIASES = {
    "matthew": ("MATT","MAT","MATTHEW"), "mark":("MARK","MRK"), "luke":("LUKE","LUK"), "john":("JOHN","JN"),
    "romans":("ROM","ROMANS"), "1corinthians":("1COR","1CORINTHIANS"), "2corinthians":("2COR","2CORINTHIANS"),
    "galatians":("GAL","GALATIANS"), "ephesians":("EPH","EPHESIANS"), "philippians":("PHIL","PHILIPPIANS","PHP"),
    "colossians":("COL","COLOSSIANS"), "1thessalonians":("1THESS","1THES","1TH","1THESSALONIANS"),
    "2thessalonians":("2THESS","2THES","2TH","2THESSALONIANS"), "hebrews":("HEB","HEBREWS"),
    "1timothy":("1TIM","1TIMOTHY"), "2timothy":("2TIM","2TIMOTHY"), "titus":("TIT","TITUS"),
    "philemon":("PHLM","PHILM","PHM","PHILEMON","PHILEM"), "acts":("ACTS","ACT"),
    "james":("JAS","JAMES","JAM"), "1peter":("1PET","1PETER","1PT"), "2peter":("2PET","2PETER","2PT"),
    "1john":("1JOHN","1JN"), "2john":("2JOHN","2JN"), "3john":("3JOHN","3JN"), "jude":("JUDE","JUD"), "revelation":("REV","REVELATION")
}
XML_ID = "{http://www.w3.org/XML/1998/namespace}id"
LINE = re.compile(r"^(Q\d+-\d+[rv])-(\d+)-(\d+)$")
AB = re.compile(r'<ab\b[^>]*\bxml:id="V-B(3[3-9]|4[0-9]|5[0-9])K(\d+)V(\d+)([a-z]?)-(\d+)-([^"]+)"[^>]*>.*?</ab\s*>', re.S)
MILESTONE = re.compile(r'<(?:lb|pb|cb)\b[^>]*>')
ATTR = re.compile(r'\b([\w:.-]+)="([^"]*)"')
IMAGE = re.compile(r'/assets/scans/sinaiticus-folios/([A-Za-z0-9-]+-Q(\d+)_(\d+[rv])_B(\d+)\.(?:jpg|jpeg|png))', re.I)
KNOWN = {
    "Q74-1r":["matt-2-Q74_1r_B427.jpg"],
    "Q80-1r":["john-1-Q80_1r_B521.jpg"], "Q80-1v":["john-2-Q80_1v_B522.jpg"],
    "Q81-3v":["john-17-Q81_3v_B542.jpg"], "Q81-4r":["john-18-Q81_4r_B543.jpg"],
    "Q90-1v":["rev-2-Q90_1v_B678.jpg"],
}
SOURCE = {"title":"A Transcription of the Codex Sinaiticus, v1.95 (30 August 2024)",
          "creator":"Codex Sinaiticus Project / ITSEE, University of Birmingham",
          "source":XML_URL, "license":"CC BY-NC-SA 3.0",
          "licenseUrl":"https://creativecommons.org/licenses/by-nc-sa/3.0/",
          "photographs":"Codex Sinaiticus Project, via Theosis Library (academic/noncommercial use)"}

def get(url, timeout=25):
    req = Request(url, headers={"User-Agent":"DGTBible/1.0 (noncommercial manuscript research; github.com/darethehair/DGTBible)"})
    with urlopen(req, timeout=timeout) as response:
        return response.read()

def attrs(tag):
    return dict(ATTR.findall(tag))

def before(xml, pos):
    # The original prototype inherited the preceding physical line. Do not carry
    # one across a page/column break which has no new line marker.
    while pos > 0:
        i = max(xml.rfind("<lb", 0, pos), xml.rfind("<pb", 0, pos), xml.rfind("<cb", 0, pos))
        if i < 0:
            return None
        end = xml.find(">", i, pos)
        if end < 0:
            pos = i
            continue
        tag = xml[i:end+1]
        if tag.startswith(("<pb", "<cb")):
            return None
        ident = attrs(tag).get("xml:id")
        if ident and LINE.fullmatch(ident):
            return ident
        pos = i
    return None

def locate(ab, initial, corrections=False):
    # Port the v9 locateJohn physical-line walk, not a text/word alignment guess.
    # ET element.text and child.tail correspond to DOM text nodes.
    current = initial
    found = {}
    def add_text(text, in_word):
        if in_word and current and text and any(c.isalpha() for c in text):
            m = LINE.fullmatch(current)
            if m:
                folio, col, line = m.group(1), int(m.group(2)), int(m.group(3))
                if 1 <= col <= 4 and 1 <= line <= 48:
                    found.setdefault((folio, col), set()).add(line)
    def walk(node, in_word=False):
        nonlocal current
        tag = node.tag.rsplit("}", 1)[-1]
        if tag in ("note", "seg", "supplied") or (tag == "rdg" and node.get("type") == "corr" and not corrections):
            return
        if tag == "lb":
            ident = node.get(XML_ID)
            if ident:
                # Unnumbered/special margin lines are not ordinary 48-line text.
                current = ident if LINE.fullmatch(ident) else None
            return
        if tag in ("pb", "cb"):
            current = None
            return
        word = in_word or tag in ("w", "pc")
        add_text(node.text, word)
        for child in node:
            walk(child, word)
            add_text(child.tail, word)
    walk(ab)
    return [{"page":p,"column":c,"lines":sorted(ls)} for (p,c),ls in found.items()]

def merge_groups(a, b):
    out = {}
    for g in a+b:
        out.setdefault((g["page"],g["column"]),set()).update(g["lines"])
    return [{"page":p,"column":c,"lines":sorted(ls)} for (p,c),ls in out.items()]

def index_source(xml):
    by_book = {slug:{} for slug in BOOKS.values()}
    page_hints = defaultdict(set)
    physical = {}
    seen_codes = defaultdict(set)
    for match in re.finditer(r'<pb\b[^>]*>', xml):
        a = attrs(match.group())
        pid = a.get("xml:id","")
        if re.fullmatch(r"Q\d+-\d+[rv]", pid):
            physical[pid] = {"folio":a.get("folionum",""), "holding":a.get("source","")}
    count, parse_errors, correction_count = 0, [], 0
    for m in AB.finditer(xml):
        book, chapter, verse, part, repeat, suffix = m.group(1,2,3,4,5,6)
        slug = BOOKS[int(book)]
        if book != repeat:
            raise ValueError("Inconsistent source book identifier: " + m.group(0)[:120])
        seen_codes[slug].add(suffix)
        if int(chapter) < 1 or int(verse) < 1:
            continue
        # Only source verse/subverse identifiers are used. No renumbering/harmonization.
        try:
            ab = ET.fromstring(m.group())
        except ET.ParseError as e:
            parse_errors.append((slug, chapter, verse, str(e)))
            continue
        initial = before(xml, m.start())
        groups = locate(ab, initial)
        corrected = False
        if not groups and any(n.get("type") == "corr" for n in ab.iter("rdg")):
            groups = locate(ab, initial, corrections=True)
            corrected = bool(groups)
        key = str(int(chapter)) + ":" + str(int(verse))
        existing = by_book[slug].get(key)
        if existing:
            # Multiple source subdivisions are combined in physical reading order.
            existing["groups"] = merge_groups(existing["groups"],groups)
            existing["correctionOnly"] = existing["correctionOnly"] and corrected
        else:
            by_book[slug][key] = {"groups":groups,"correctionOnly":corrected}
        count += bool(groups)
        correction_count += corrected
        for group in groups:
            page_hints[group["page"]].add((slug,int(chapter)))
    if parse_errors:
        raise ValueError("Unparsed TEI verses: " + repr(parse_errors[:12]))
    for slug, codes in seen_codes.items():
        unknown = codes.difference(SUFFIX_ALIASES[slug])
        if unknown:
            # Numbered IDs are authoritative; expose all suffixes in the build report
            # so a new source revision cannot silently change book identity.
            print("Source code spelling:", slug, sorted(codes))
    missing = [s for s,v in by_book.items() if not any(x["groups"] for x in v.values())]
    if missing:
        raise ValueError("No manuscript locations for " + ", ".join(missing))
    for slug,key,page in (("matthew","1:1","Q74-1r"),("john","17:3","Q81-3v"),("revelation","1:1","Q90-1v")):
        if not any(g["page"] == page for g in by_book[slug].get(key,{}).get("groups",[])):
            raise ValueError("Known verse/folio regression: " + slug + " " + key)
    print("Indexed",count,"physical verse/subverse records across",len(by_book),"books; correction-only:",correction_count)
    print("Source book identifiers:",json.dumps({k:sorted(v) for k,v in seen_codes.items()},sort_keys=True))
    return by_book, physical, page_hints

def normalize(s):
    return re.sub(r"[^a-z0-9]","",s.lower())

class CollectionLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.anchors = []
        self.href = None
        self.words = []
    def handle_starttag(self, tag, attr):
        if tag == "a":
            self.href = dict(attr).get("href")
            self.words = []
    def handle_data(self, data):
        if self.href:
            self.words.append(data)
    def handle_endtag(self, tag):
        if tag == "a" and self.href:
            self.anchors.append((self.href, " ".join(self.words)))
            self.href = None

def inventory(by_book):
    photos = defaultdict(list)
    for pid,names in KNOWN.items():
        photos[pid].extend(IMAGE_ROOT+n for n in names)
    catalog = json.loads((ROOT/"data/books.json").read_text())["books"]
    aliases = {normalize(name):b["slug"] for b in catalog for name in [b["name"],*b.get("aliases",[])]}
    aliases.update({"actsoftheapostles":"acts","theactsoftheapostles":"acts","thebookofrevelation":"revelation","revelationofjohn":"revelation"})
    found = {}
    try:
        parser = CollectionLinks()
        parser.feed(get(THEOSIS+"/collections/sinaiticus",25).decode("utf-8","replace"))
        for href,label in parser.anchors:
            url = urljoin(THEOSIS,href)
            if urlparse(url).netloc != "theosislibrary.com":
                continue
            m = re.search(r"/library/verified-sinaiticus-([a-z0-9-]+)-(\d+)(?:\.html)?/?$",urlparse(url).path,re.I)
            if not m:
                continue
            name = re.sub(r"^\s*\d+\.\s*","",label).strip()
            name = re.split(r",?\s+Chapter\s+\d+",name,flags=re.I)[0]
            slug = aliases.get(normalize(name))
            if not slug:
                slug = next((s for s,p in PREFIX.items() if p == m.group(1).lower()),None)
            if slug:
                found[(slug,int(m.group(2)))] = url
                PREFIX[slug] = m.group(1).lower()
    except Exception as e:
        print("Photo collection unavailable; using source-folio candidate discovery:",type(e).__name__,str(e)[:120])
        return photos
    if not found:
        print("No chapter links in photo collection; using source-folio candidate discovery.")
        return photos
    # Use the public chapter links actually published by Theosis. Bounded concurrency;
    # only link metadata is stored, never the images or the site's text.
    def scan(item):
        (slug,ch), url = item
        try:
            html = get(url,15).decode("utf-8","replace")
            return [(f"Q{m.group(2)}-{m.group(3).lower()}",IMAGE_ROOT+m.group(1)) for m in IMAGE.finditer(html)],None
        except Exception as e:
            return [],f"{slug} {ch}: {type(e).__name__}"
    errors = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        for entries, error in pool.map(scan, sorted(found.items())):
            if error:
                errors.append(error)
            for pid,url in entries:
                if url not in photos[pid]:
                    photos[pid].append(url)
    print("Photo inventory:",len(found),"chapter links,",len(photos),"folios,",len(errors),"unavailable chapter pages.")
    if errors:
        print("Examples:",", ".join(errors[:8]))
    return photos

def photo_candidates(pid, info, hints, photos):
    verified = list(dict.fromkeys(photos.get(pid,[])))
    candidates = []
    # The verified Matthew, John and Revelation filenames establish B=2*BL folio+27
    # for recto and +28 for verso. Use the source's folionum, never quire arithmetic.
    m = re.match(r"^(\d+)",info.get("folio",""))
    if info.get("holding") == "#BL" and m:
        n = 2*int(m.group(1))+27+(pid.endswith("v"))
        q = pid.replace("-","_")
        for slug,ch in sorted(hints):
            for c in (ch,ch+1,ch-1):
                if c >= 1:
                    url = IMAGE_ROOT+f"{PREFIX[slug]}-{c}-{q}_B{n}.jpg"
                    if url not in verified and url not in candidates:
                        candidates.append(url)
    return {"urls":verified,"candidates":candidates[:16],"folio":info.get("folio","")}

def verify_output():
    total = 0
    for slug in BOOKS.values():
        data = json.loads((OUT/(slug+".json")).read_text())
        assert data["schema"] == 1 and data["book"] == slug
        assert data["source"]["source"] == XML_URL
        assert any(v["groups"] for v in data["verses"].values()), slug
        for ref,v in data["verses"].items():
            assert re.fullmatch(r"[1-9]\d*:[1-9]\d*",ref)
            for g in v["groups"]:
                assert g["page"] in data["pages"] and 1<=g["column"]<=4
                assert g["lines"] == sorted(set(g["lines"])) and all(1<=x<=48 for x in g["lines"])
                for url in data["pages"][g["page"]]["urls"]+data["pages"][g["page"]]["candidates"]:
                    assert url.startswith(IMAGE_ROOT)
        total += len(data["verses"])
    print("Verified index:",len(BOOKS),"books,",total,"source verse identifiers")

def self_test():
    xml = '<ab xml:id="V-B36K1V1-36-JOHN"><w>α</w><app><rdg type="corr"><w>β</w></rdg></app><lb xml:id="Q80-1r-1-48"/><w>γ<lb xml:id="Q80-1r-2-1"/>δ</w><pb xml:id="Q80-1v"/><cb xml:id="Q80-1v-1"/><lb xml:id="Q80-1v-1-1"/><w>ε</w><supplied><w>ζ</w></supplied></ab>'
    groups = locate(ET.fromstring(xml),"Q80-1r-1-47")
    assert groups == [{"page":"Q80-1r","column":1,"lines":[47,48]},{"page":"Q80-1r","column":2,"lines":[1]},{"page":"Q80-1v","column":1,"lines":[1]}],groups
    corr = ET.fromstring('<ab><app><rdg type="orig"/><rdg type="corr"><w>α</w></rdg></app></ab>')
    assert not locate(corr,"Q80-1r-1-1") and locate(corr,"Q80-1r-1-1",True)
    assert before('<lb xml:id="Q80-1r-1-5"/><cb xml:id="Q80-1r-2"/>',100) is None
    print("PASS: inherited line, split word/column, page boundary, correction-only, excluded supplied text")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--self-test",action="store_true")
    ap.add_argument("--verify",action="store_true")
    ap.add_argument("--xml",type=Path)
    ap.add_argument("--skip-photo-inventory",action="store_true")
    args = ap.parse_args()
    if args.self_test:
        self_test()
        return
    if args.verify:
        verify_output()
        return
    self_test()
    raw = args.xml.read_bytes() if args.xml else get(XML_URL,90)
    actual = hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()
    if actual != BLOB:
        raise ValueError("Pinned source blob mismatch: "+actual)
    by_book, physical, hints = index_source(raw.decode("utf-8-sig"))
    photos = defaultdict(list,{pid:[IMAGE_ROOT+n for n in names] for pid,names in KNOWN.items()}) if args.skip_photo_inventory else inventory(by_book)
    OUT.mkdir(parents=True,exist_ok=True)
    for slug, verses in by_book.items():
        pages = {g["page"] for v in verses.values() for g in v["groups"]}
        data = {"schema":1,"book":slug,"source":SOURCE,"verses":verses,
                "pages":{p:photo_candidates(p,physical.get(p,{}),hints[p],photos) for p in sorted(pages)}}
        (OUT/(slug+".json")).write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n")
    verify_output()

if __name__ == "__main__":
    main()
