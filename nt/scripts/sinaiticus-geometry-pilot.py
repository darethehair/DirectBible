"""Fixed regression or independent 50-folio benchmark; no production data changes."""
import html
import argparse
import hashlib
from concurrent.futures import ThreadPoolExecutor
import io
import json
import re
import subprocess
import tempfile
import time
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urljoin
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://theosislibrary.com"
IMAGE_ROOT = BASE + "/assets/scans/sinaiticus-folios/"
OUT = ROOT / "geometry-pilot"
OUT.mkdir(exist_ok=True)
PATTERN = re.compile(r'/assets/scans/sinaiticus-folios/([A-Za-z0-9_-]+-Q(\d+)_(\d+[rv])_B\d+\.(?:jpg|jpeg|png))', re.I)

def fetch(url):
    with urlopen(Request(url, headers={"User-Agent": "DGTBible noncommercial manuscript geometry pilot"}), timeout=20) as response:
        return response.read(30_000_001)

def sample():
    # Fixed original ten photographs, preserving the baseline exactly.
    return list({
      "Q74-1r": "matt-2-Q74_1r_B427.jpg",
      "Q80-1r": "john-1-Q80_1r_B521.jpg",
      "Q80-1v": "john-2-Q80_1v_B522.jpg",
      "Q80-2v": "john-4-Q80_2v_B524.jpg",
      "Q81-3v": "john-17-Q81_3v_B542.jpg",
      "Q81-4r": "john-18-Q81_4r_B543.jpg",
      "Q90-1v": "rev-2-Q90_1v_B678.jpg",
      "Q76-2v": "mark-1-Q76_2v_B462.jpg",
      "Q77-5r": "luke-1-Q77_5r_B483.jpg",
      "Q82-1r": "romans-1-Q82_1r_B549.jpg",
    }.items())

def independent_sample():
    # Use the production index builder and pinned TEI blob to determine
    # membership, not a folio-number range or a filename prefix.
    import importlib.util
    spec = importlib.util.spec_from_file_location("nt_index", ROOT/"scripts/build-sinaiticus-index.py")
    index = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(index)
    raw = index.get(index.XML_URL,90)
    actual = hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()
    if actual != index.BLOB:
        raise ValueError("Pinned source blob mismatch: "+actual)
    by_book, physical_pages, hints = index.index_source(raw.decode("utf-8-sig"))
    # Every candidate must have at least one NT verse-to-line mapping.
    nt_pages = {g["page"] for verses in by_book.values() for v in verses.values() for g in v["groups"]}
    excluded = {pid[:-1] for pid, _ in sample()}
    excluded.update(["Q37-7","Q38-5","Q39-4","Q40-3","Q41-1","Q42-3","Q43-2","Q43-8","Q44-6","Q45-5","Q46-3","Q57-1","Q57-8","Q58-6","Q60-1","Q61-7","Q63-5","Q64-4","Q65-2","Q66-1","Q66-7","Q67-5","Q68-4","Q69-2","Q69-8","Q70-7","Q71-5","Q72-3","Q74-3","Q75-1","Q75-7","Q76-7","Q77-6","Q78-4","Q79-3","Q80-4","Q81-2","Q82-6","Q83-5","Q84-3","Q85-1","Q85-8","Q86-6","Q87-5","Q88-3","Q89-1","Q89-8","Q90-7","Q91-5","Q93-4"])
    photos = index.inventory(by_book)
    pages = {pid: urls[0][len(IMAGE_ROOT):] for pid,urls in photos.items()
             if pid in nt_pages and pid[:-1] not in excluded and urls and urls[0].startswith(IMAGE_ROOT)}
    def physical(pid):
        m = re.fullmatch(r'Q(\d+)-(\d+)([rv])',pid)
        return int(m[1]),int(m[2]),m[3]
    ordered = sorted(pages,key=physical)
    if len(ordered)<50:
        raise RuntimeError(f"Only {len(ordered)} eligible NT folios; cannot test 50")
    chosen = [ordered[(i*len(ordered)+len(ordered)//2)//50] for i in range(50)]
    assert len(set(chosen))==50
    assert all(p in nt_pages and p[:-1] not in excluded for p in chosen)
    inventory = {"source_blob":actual,"nt_folios":len(nt_pages),
                 "eligible_folios":len(ordered),"excluded_leaves":sorted(excluded),
                 "selection_rule":"midpoint of 50 equal physical-order strata within pinned NT verse index",
                 "selected":[{"page":p,"name":pages[p],"nt_books":sorted({s for s,c in hints[p]})} for p in chosen]}
    (OUT/"sample.json").write_text(json.dumps(inventory,indent=2))
    print("INDEPENDENT SAMPLE",json.dumps(inventory),flush=True)
    return [(p,pages[p]) for p in chosen]

def regression_sample():
    # Frozen prior NT test photos, including the original ten.
    previous = [["Q74-3r","matt-6-Q74_3r_B431.jpg"],["Q75-1v","matt-16-Q75_1v_B444.jpg"],["Q75-7v","matt-26-Q75_7v_B456.jpg"],["Q76-7r","mark-8-Q76_7r_B471.jpg"],["Q77-6v","luke-2-Q77_6v_B486.jpg"],["Q78-4v","luke-9-Q78_4v_B498.jpg"],["Q79-3r","luke-19-Q79_3r_B511.jpg"],["Q80-4v","john-6-Q80_4v_B528.jpg"],["Q81-2v","john-15-Q81_2v_B540.jpg"],["Q82-6v","romans-15-Q82_6v_B560.jpg"],["Q83-5r","1cor-15-Q83_5r_B573.jpg"],["Q84-3r","gal-3-Q84_3r_B585.jpg"],["Q85-1v","col-3-Q85_1v_B598.jpg"],["Q85-8r","hebrews-11-Q85_8r_B611.jpg"],["Q86-6r","philemon-1-Q86_6r_B623.jpg"],["Q87-5r","acts-10-Q87_5r_B637.jpg"],["Q88-3v","acts-20-Q88_3v_B650.jpg"],["Q89-1v","james-1-Q89_1v_B662.jpg"],["Q89-8r","1john-5-Q89_8r_B675.jpg"],["Q90-7v","rev-18-Q90_7v_B690.jpg"],["Q74-4r","matt-7-Q74_4r_B433.jpg"],["Q74-6r","matt-11-Q74_6r_B437.jpg"],["Q74-8r","matt-13-Q74_8r_B441.jpg"],["Q75-3r","matt-19-Q75_3r_B447.jpg"],["Q75-5r","matt-22-Q75_5r_B451.jpg"],["Q75-8v","matt-26-Q75_8v_B458.jpg"],["Q76-3v","mark-3-Q76_3v_B464.jpg"],["Q76-5v","mark-6-Q76_5v_B468.jpg"],["Q76-8v","mark-10-Q76_8v_B474.jpg"],["Q77-2v","mark-13-Q77_2v_B478.jpg"],["Q77-7r","luke-3-Q77_7r_B487.jpg"],["Q78-1r","luke-6-Q78_1r_B491.jpg"],["Q78-3r","luke-8-Q78_3r_B495.jpg"],["Q78-6r","luke-11-Q78_6r_B501.jpg"],["Q78-8r","luke-14-Q78_8r_B505.jpg"],["Q79-2v","luke-18-Q79_2v_B510.jpg"],["Q79-5v","luke-22-Q79_5v_B516.jpg"],["Q79-7v","luke-24-Q79_7v_B520.jpg"],["Q80-5v","john-7-Q80_5v_B530.jpg"],["Q80-7v","john-10-Q80_7v_B534.jpg"],["Q81-5r","john-20-Q81_5r_B545.jpg"],["Q82-2v","romans-5-Q82_2v_B552.jpg"],["Q82-4v","romans-10-Q82_4v_B556.jpg"],["Q82-7v","1cor-1-Q82_7v_B562.jpg"],["Q83-1v","1cor-7-Q83_1v_B566.jpg"],["Q83-4r","1cor-13-Q83_4r_B571.jpg"],["Q83-7r","2cor-4-Q83_7r_B577.jpg"],["Q84-1r","2cor-10-Q84_1r_B581.jpg"],["Q84-4r","gal-5-Q84_4r_B587.jpg"],["Q84-6r","eph-5-Q84_6r_B591.jpg"],["Q84-8v","col-1-Q84_8v_B596.jpg"],["Q85-3v","1thess-5-Q85_3v_B602.jpg"],["Q85-5v","hebrews-4-Q85_5v_B606.jpg"],["Q85-7v","hebrews-10-Q85_7v_B610.jpg"],["Q86-2v","1tim-4-Q86_2v_B616.jpg"],["Q86-5r","titus-1-Q86_5r_B621.jpg"],["Q86-8r","acts-3-Q86_8r_B627.jpg"],["Q87-2r","acts-6-Q87_2r_B631.jpg"],["Q87-4r","acts-9-Q87_4r_B635.jpg"],["Q87-7r","acts-13-Q87_7r_B641.jpg"],["Q88-1v","acts-17-Q88_1v_B646.jpg"],["Q88-4v","acts-21-Q88_4v_B652.jpg"],["Q88-6v","acts-25-Q88_6v_B656.jpg"],["Q88-8v","acts-28-Q88_8v_B660.jpg"],["Q89-3v","1peter-2-Q89_3v_B666.jpg"],["Q89-6r","1john-1-Q89_6r_B671.jpg"],["Q90-2r","rev-3-Q90_2r_B679.jpg"],["Q90-4r","rev-8-Q90_4r_B683.jpg"],["Q90-6r","rev-14-Q90_6r_B687.jpg"],["Q91-1r","rev-21-Q91_1r_B693.jpg"]]
    combined = dict(sample()+[tuple(x) for x in previous])
    assert len(combined)==80
    return list(combined.items())

def full_sample():
    import importlib.util
    spec = importlib.util.spec_from_file_location("nt_index", ROOT/"scripts/build-sinaiticus-index.py")
    index = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(index)
    raw = index.get(index.XML_URL,90)
    actual = hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()
    if actual != index.BLOB:
        raise ValueError("Pinned source blob mismatch: "+actual)
    by_book, physical, hints = index.index_source(raw.decode("utf-8-sig"))
    nt_pages = {g["page"] for verses in by_book.values() for v in verses.values() for g in v["groups"]}
    photos = index.inventory(by_book)
    prior = dict(regression_sample())
    def order(pid):
        m = re.fullmatch(r'Q(\d+)-(\d+)([rv])',pid)
        return int(m[1]),int(m[2]),m[3]
    selected=[]
    for pid in sorted(nt_pages,key=order):
        # Preserve the exact image previously benchmarked when possible.
        # Published image URLs only; never substitute an unrelated page.
        urls = [u for u in photos.get(pid,[]) if u.startswith(IMAGE_ROOT)]
        names = [u[len(IMAGE_ROOT):] for u in urls]
        if pid in prior and prior[pid] not in names:
            names.insert(0,prior[pid])
        name = prior[pid] if pid in prior else names[0] if names else None
        selected.append({"page":pid,"name":name,"nt_books":sorted({s for s,c in hints[pid]}),
                         "previously_tested":pid in prior})
    assert len(selected)==len(nt_pages)==len({x["page"] for x in selected})
    inventory={"source_blob":actual,"nt_folios":len(nt_pages),
               "published_or_previously_tested":sum(x["name"] is not None for x in selected),
               "missing_photograph_links":[x["page"] for x in selected if not x["name"]],
               "selected":selected}
    (OUT/"sample.json").write_text(json.dumps(inventory,indent=2))
    print("FULL NT INVENTORY",json.dumps({k:v for k,v in inventory.items() if k!="selected"}),flush=True)
    return [(x["page"],x["name"]) for x in selected]


def run(independent=False, compare=False, full=False):
    start = time.perf_counter()
    rows = []
    selection = full_sample() if full else regression_sample() if compare else independent_sample() if independent else sample()
    discovery = time.perf_counter() - start
    with tempfile.TemporaryDirectory() as temp:
        pixel_file = Path(temp) / "pixels.rgba"
        for pid, name in selection:
            url = IMAGE_ROOT + name if name else None
            item = {"page": pid, "url": url}
            t = time.perf_counter()
            try:
                if not url:
                    raise ValueError("No published photograph link for indexed page")
                data = fetch(url)
                item.update(download_s=round(time.perf_counter()-t, 3), bytes=len(data))
                if len(data)>30_000_000:
                    raise ValueError("Photo exceeds pilot size limit")
                t = time.perf_counter()
                with Image.open(io.BytesIO(data)) as im:
                    item["image_size"] = list(im.size)
                    h = round(im.height * 800 / im.width)
                    pixel_file.write_bytes(im.convert("RGBA").resize((800,h), Image.Resampling.BILINEAR).tobytes())
                p = subprocess.run(["node", str(ROOT/"scripts/sinaiticus-geometry-pilot.mjs"), pid, "800", str(h), str(pixel_file)], capture_output=True, text=True, check=True, timeout=30)
                item.update(json.loads(p.stdout))
                if compare:
                    baseline = subprocess.run(["node", str(ROOT/"scripts/sinaiticus-geometry-pilot.mjs"), pid, "800", str(h), str(pixel_file), "--baseline"], capture_output=True,text=True,check=True,timeout=30)
                    old = json.loads(baseline.stdout)
                    item["baseline"] = {k:v for k,v in old.items() if k!="geometry"}
                    item["baseline"]["profile"] = old.get("geometry",{}).get("profile")
                    item["baseline"]["geometry_present"] = "geometry" in old
                item["processing_s"] = round(time.perf_counter()-t,3)
            except Exception as exc:
                item["error"] = str(exc)
                item.setdefault("download_s",round(time.perf_counter()-t,3))
            # Independent reporting gate: don't equate 49 generated edges
            # with evidence of 48 actual ink lines. Flag weak row support,
            # uncertain gutters, or a very wide crop for visual review.
            support = item.get("row_support",[])
            gutters = item.get("gutter_ratios",[])
            bounds = item.get("column_bounds",[])
            flags = []
            if item.get("full_rows")!=4: flags.append("incomplete fit")
            if len(support)!=4 or min(support,default=0)<42: flags.append("weak row support")
            if gutters and max(gutters)>.2: flags.append("weak gutter")
            if any(b-a>180 for a,b in bounds): flags.append("wide column")
            if item.get("geometry",{}).get("profile") not in (None,"standard"): flags.append("adaptive contrast")
            item["review_flags"]=flags
            rows.append(item)
            print(json.dumps({k:v for k,v in item.items() if k!="geometry"}),flush=True)
    summary = {
      "algorithm":"main-ink-block-v3","sample":"full-nt" if full else "paired-nt-regression" if compare else "independent-nt-only" if independent else "regression","requested":len(selection) if full else 80 if compare else 50 if independent else 10,"attempted":len(rows),
      "downloaded":sum("image_size" in x for x in rows),
      "column_detection_pass":sum("geometry" in x for x in rows),
      "all_four_row_fits_pass":sum(x.get("full_rows")==4 for x in rows),
      "unflagged_full_fits":sum(x.get("full_rows")==4 and not x["review_flags"] for x in rows),
      "flagged_pages":sum(bool(x["review_flags"]) for x in rows),
      "discovery_s":round(discovery,3),
      "download_s":round(sum(x.get("download_s",0) for x in rows),3),
      "processing_s":round(sum(x.get("processing_s",0) for x in rows),3),
      "elapsed_s":round(time.perf_counter()-start,3),
      "warning":"Algorithm confidence is not independent visual verification."
    }
    if compare:
        def unflagged(x):
            return (x.get("full_rows")==4 and len(x.get("row_support",[]))==4
                    and min(x["row_support"])>=42 and max(x.get("gutter_ratios",[1]))<=.2
                    and all(b-a<=180 for a,b in x.get("column_bounds",[]))
                    and x.get("profile")=="standard")
        old_pass = {x["page"] for x in rows if x.get("baseline",{}).get("full_rows")==4}
        new_pass = {x["page"] for x in rows if x.get("full_rows")==4}
        summary.update(baseline_full_fits=len(old_pass),
                       baseline_unflagged=sum(unflagged(x.get("baseline",{})) for x in rows),
                       recovered=sorted(new_pass-old_pass),regressed=sorted(old_pass-new_pass))
    if full:
        prior_ids = set(dict(regression_sample()))
        summary.update(previously_tested=sum(x["page"] in prior_ids for x in rows),
                       new_pages=sum(x["page"] not in prior_ids for x in rows),
                       new_full_fits=sum(x["page"] not in prior_ids and x.get("full_rows")==4 for x in rows),
                       new_unflagged=sum(x["page"] not in prior_ids and not x["review_flags"] for x in rows))
        inventory=json.loads((OUT/"sample.json").read_text())
        # Candidate coordinate data only. Preserve flags and exact photo identity.
        # Do not treat unflagged geometry as manually verified or deploy it.
        candidates = {}
        for x in rows:
            if x.get("full_rows")!=4 or "geometry" not in x:
                continue
            g=x["geometry"]
            assert len(g["columns"])==4
            for c in g["columns"]:
                assert 0<=c["x"]<c["x"]+c["width"]<=1000.00001
                assert len(c["rows"])==49 and all(0<=v<=1000 for v in c["rows"])
                assert all(a<b for a,b in zip(c["rows"],c["rows"][1:]))
            candidates[x["page"]]={"url":x["url"],"image_size":x["image_size"],
                                   "geometry":g,"review_flags":x["review_flags"],
                                   "visual_verified":False}
        (OUT/"geometry-candidates.json").write_text(json.dumps({
            "schema":1,"source_blob":inventory["source_blob"],"algorithm":summary["algorithm"],
            "status":"experimental-unverified","units":"per-thousand of original photo",
            "pages":candidates},separators=(",",":")))
        (OUT/"exceptions.json").write_text(json.dumps([
            {k:v for k,v in x.items() if k!="geometry"} for x in rows if x["review_flags"]],indent=2))
    (OUT/"report.json").write_text(json.dumps({"summary":summary,"pages":rows},indent=2))
    # Review the actual remote photographs with SVG overlays. No photos
    # are uploaded or redistributed in this artifact.
    parts = ['<!doctype html><meta charset="utf-8"><title>Sinaiticus geometry pilot</title><style>body{font:16px system-ui;background:#eee;color:#222}article{display:inline-block;vertical-align:top;width:min(45vw,650px);margin:1em}.photo{position:relative}.photo img{width:100%;display:block}.photo svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}</style><h1>Sinaiticus geometry pilot</h1><p>Codex Sinaiticus Project / Theosis Library · CC BY-NC-SA 3.0. Remote originals, approximate detected column and line edges. Green = fitted rows; orange = estimated rows.</p><pre>'+html.escape(json.dumps(summary,indent=2))+'</pre>']
    for item in sorted(rows,key=lambda x:(not bool(x["review_flags"]),x["page"])):
        parts.append('<article><h2>'+html.escape(item["page"])+'</h2><p>'+html.escape(item.get("error",str(item.get("full_rows",0))+" / 4 fitted columns")+" | "+(", ".join(item["review_flags"]) or "no automated review flags"))+'</p><div class="photo"><img loading="lazy" src="'+html.escape(item["url"] or "",quote=True)+'"><svg viewBox="0 0 1000 1000" preserveAspectRatio="none">')
        for c in item.get("geometry",{}).get("columns",[]):
            color = "#13a03b" if c.get("rows") else "#f18d00"
            parts.append(f'<rect x="{c["x"]}" y="{c["top"]}" width="{c["width"]}" height="{c["bottom"]-c["top"]}" fill="none" stroke="{color}" stroke-width="2"/>')
            for y in c.get("rows",[]):
                parts.append(f'<line x1="{c["x"]}" x2="{c["x"]+c["width"]}" y1="{y}" y2="{y}" stroke="{color}" stroke-opacity=".75" stroke-width=".9"/>')
        parts.append('</svg></div></article>')
    (OUT/"review.html").write_text("\n".join(parts))
    print("PILOT SUMMARY",json.dumps(summary),flush=True)
    import os
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"],"a") as dest:
            dest.write("## Sinaiticus geometry pilot\n\n"+ "\n".join(f"- **{k}:** {v}" for k,v in summary.items())+"\n")

if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--independent",action="store_true")
    parser.add_argument("--compare",action="store_true")
    parser.add_argument("--full",action="store_true")
    args=parser.parse_args()
    run(args.independent,args.compare,args.full)
