"""Build a compact, deterministic verse geometry index from pinned Leningrad TEI."""
import collections, io, json, pathlib, re, sys, urllib.request, zipfile
import xml.etree.ElementTree as ET
PIN = "f2c058067e78ddaeddcd00d6fececed12c9d347e"
NS = {"t": "http://www.tei-c.org/ns/1.0"}
ID = "{http://www.w3.org/XML/1998/namespace}id"
def norm(value):
    return re.sub(r"[^a-z0-9]", "", value.lower())
def build(raw, out):
    index = collections.defaultdict(list)
    pages = {}
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        for name in sorted(z.namelist()):
            if not re.search(r"/edition/[^/]+\.xml$", name):
                continue
            root = ET.fromstring(z.read(name))
            for s in root.findall(".//t:surface", NS):
                image = next((g for g in s.findall("t:graphic", NS) if g.get(ID, "").endswith("-img-archive")), None)
                if image is None:
                    continue
                w,h = float(s.get("lrx")),float(s.get("lry"))
                pid = s.get(ID)
                if not (w>0 and h>0 and pid and image.get("url","").startswith("https://iiif.archive.org/")):
                    continue
                pages[pid] = [image.get("url"), w, h]
                for v in s.findall("t:zone", NS):
                    if v.get("type") != "verse":
                        continue
                    match = re.fullmatch(r"[^/]+?-zone-(.+)-(\d+)-(\d+)", v.get(ID,""))
                    if not match:
                        continue
                    book, chapter, verse = match.groups()
                    regions = []
                    for q in v.findall("t:zone", NS):
                        try:
                            x,y,r,b = (float(q.get(k)) for k in ("ulx","uly","lrx","lry"))
                        except (TypeError, ValueError):
                            continue
                        if 0 <= x < r <= w and 0 <= y < b <= h:
                            regions.append([x/w,y/h,(r-x)/w,(b-y)/h])
                    if regions:
                        index[(norm(book),int(chapter))].append([int(verse),pid,regions,v.get("cert")])
    assert index and pages, "No manuscript coordinates found"
    out.mkdir(parents=True, exist_ok=True)
    for (book,ch), entries in sorted(index.items()):
        payload = {"pages":{p:pages[p] for p in sorted({e[1] for e in entries})},"verses":entries}
        (out/f"{book}-{ch}.json").write_text(json.dumps(payload,separators=(",",":")),encoding="utf-8")
    first = json.loads((out/"genesis-1.json").read_text())
    assert any(v[0]==1 and v[1]=="surf-001B" for v in first["verses"]), "Genesis 1:1 source mismatch"
    print(f"Leningrad: {len(pages)} folios, {len(index)} chapters, {sum(map(len,index.values()))} verse-page records")
if __name__ == "__main__":
    url = f"https://codeload.github.com/charlesLoder/leningrad-codex-tei/zip/{PIN}"
    with urllib.request.urlopen(url, timeout=120) as response:
        raw = response.read()
    build(raw,pathlib.Path(sys.argv[1]))
