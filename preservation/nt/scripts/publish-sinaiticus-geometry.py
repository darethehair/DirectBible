"""Promote the frozen full-NT experiment to a guarded, approximate geometry index.

Only columns with strong independent diagnostics receive fitted line bands.
Weak columns retain a safe estimated-row or original fallback. The three
sparse/abnormal folios have visually inspected, TEI-constrained calibrations.
No photograph or Bible translation data is modified.
"""
import argparse, hashlib, json, math, re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
BLOB="29cc37dcaa2216d16a5a6945c05e5813e147fb96"
URL=re.compile(r"https://theosislibrary\.com/assets/scans/sinaiticus-folios/[A-Za-z0-9_-]+\.jpg$")
OUT=ROOT/"manuscript-engine/geometry-index.json"

def validate_column(c):
    if c is None: return
    x,w,t,b=(c[k] for k in ("x","width","top","bottom"))
    assert all(math.isfinite(v) for v in (x,w,t,b))
    assert 0<=x<x+w<=1000.00001 and 0<=t<b<=1000.00001
    assert c["quality"] in ("precomputed","horizontal-only","visual-calibration")
    rows=c.get("rows")
    if c["quality"]=="horizontal-only":
        assert rows is None
    else:
        assert 2<=len(rows)<=49 and rows[0]==t and rows[-1]==b
        assert all(math.isfinite(v) for v in rows)
        assert all(0<=a<b<=1000 for a,b in zip(rows,rows[1:]))
        if c["quality"]=="precomputed": assert len(rows)==49

def main():
    p=argparse.ArgumentParser();p.add_argument("artifact",type=Path);args=p.parse_args()
    report=json.loads((args.artifact/"report.json").read_text())
    inventory=json.loads((args.artifact/"sample.json").read_text())
    assert inventory["source_blob"]==BLOB and inventory["nt_folios"]==267
    assert report["summary"]["algorithm"]=="main-ink-block-v3"
    assert report["summary"]["all_four_row_fits_pass"]==264
    ids={x["page"] for x in inventory["selected"]}
    assert len(ids)==267 and ids=={x["page"] for x in report["pages"]}
    manual=json.loads((ROOT/"scripts/sinaiticus-exception-calibrations.json").read_text())
    assert set(manual)=={"Q76-2r","Q86-6r","Q89-1r"}
    pages={};counts={"precomputed":0,"horizontal-only":0,"visual-calibration":0,"fallback":0}
    for row in report["pages"]:
        pid=row["page"];url=row["url"];size=row["image_size"]
        assert URL.fullmatch(url) and all(isinstance(v,int) and v>100 for v in size)
        assert ("-"+pid.replace("-","_")+"_") in url
        if pid in manual:
            p=manual[pid];assert p["url"]==url and p["image_size"]==size
            cols=p["columns"]
            assert [len(c["rows"])-1 for c in cols]=={
                "Q76-2r":[48,48,48,1],"Q86-6r":[47,24],"Q89-1r":[48,48,10]}[pid]
        else:
            g=row.get("geometry");assert g and row["full_rows"]==4
            ratios=g["gutterRatios"];assert len(ratios)==3
            cols=[]
            for i,c in enumerate(g["columns"]):
                good_horizontal=65<=c["width"]<=180 and all(r<=.2 for r in ratios[max(0,i-1):min(3,i+1)])
                if not good_horizontal:
                    cols.append(None);continue
                x=round(c["x"],3);w=round(c["width"],3)
                if c["rowSupport"]>=42:
                    edges=[round(v,3) for v in c["rows"]]
                    cols.append({"x":x,"width":w,"top":edges[0],"bottom":edges[-1],"rows":edges,"quality":"precomputed"})
                else:
                    # Retain detected horizontal bounds; do not represent a weak
                    # row fit as accurate. Runtime uses a conservative page grid.
                    cols.append({"x":x,"width":w,"top":0,"bottom":1000,"quality":"horizontal-only"})
        for c in cols:
            validate_column(c);counts[c["quality"] if c else "fallback"]+=1
        pages[pid]={"url":url,"image_size":size,"columns":cols,
                    "review_flags":row.get("review_flags",[])}
    assert len(pages)==267
    payload={"schema":1,"source_blob":BLOB,"algorithm":"main-ink-block-v3",
             "source_run":47693922228,"source_artifact":16006610911,
             "status":"approximate-column-and-line-geometry",
             "counts":counts,"pages":pages}
    OUT.write_text(json.dumps(payload,separators=(",",":"),sort_keys=True)+"\n")
    print("GEOMETRY INDEX",json.dumps({"pages":len(pages),"bytes":OUT.stat().st_size,"counts":counts,"sha256":hashlib.sha256(OUT.read_bytes()).hexdigest()}))
if __name__=="__main__":main()
