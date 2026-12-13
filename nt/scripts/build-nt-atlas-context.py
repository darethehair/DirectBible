#!/usr/bin/env python3
"""Build a pinned Natural Earth basemap covering every imported NT candidate."""
import json
import math
import urllib.request
from pathlib import Path
import sys

ROOT=Path(__file__).resolve().parents[1]
PIN="f1890d9f152c896d250a77557a5751a93d494776"
BASE=f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/{PIN}/geojson/"
def main():
    output=ROOT/"geography/generated"
    index=json.loads((output/"nt-index.json").read_text())
    original=json.loads((ROOT/"geography/context.json").read_text())
    points=[c["coordinates"] for p in index["places"].values() for c in p["candidates"] if abs(c["coordinates"][1])<85]
    # Fit to the local atlas aspect ratio, including all actual candidate coordinates.
    west=min([-2]+[p[0]-3 for p in points]); east=max([55]+[p[0]+3 for p in points])
    south=max(-80,min([18]+[p[1]-3 for p in points])); north=min(80,max([52]+[p[1]+3 for p in points]))
    # The display is Web Mercator. Expand the envelope rather than crop a
    # wide or tall region to the Galilee view's fixed aspect ratio.
    def y(lat):return math.asinh(math.tan(math.radians(lat)))
    def lat(y):return math.degrees(math.atan(math.sinh(y)))
    ratio=math.radians(.45)/(y(32.99)-y(32.67))
    w=math.radians(east-west); h=y(north)-y(south)
    if w/h>ratio:
        mid=(y(north)+y(south))/2
        south,north=lat(mid-w/ratio/2),lat(mid+w/ratio/2)
    else:
        mid=(west+east)/2
        west,east=mid-math.degrees(h*ratio)/2,mid+math.degrees(h*ratio)/2
    bounds=[west,south,east,north]
    assert all(west<=p[0]<=east and south<=p[1]<=north for p in points)
    def polygons(filename):
        with urllib.request.urlopen(BASE+filename,timeout=90) as r:data=json.load(r)
        out=[]
        for f in data["features"]:
            g=f["geometry"]
            if not g:continue
            polys=[g["coordinates"]] if g["type"]=="Polygon" else g["coordinates"] if g["type"]=="MultiPolygon" else []
            for rings in polys:
                if not rings:continue
                xs=[p[0] for p in rings[0]];ys=[p[1] for p in rings[0]]
                if max(xs)<west or min(xs)>east or max(ys)<south or min(ys)>north:continue
                out.append([[[round(p[0],5),round(max(-85,min(85,p[1])),5)] for p in ring] for ring in rings])
        if not out:raise ValueError(filename+" has no features")
        return out
    result=dict(schema=1,source="Natural Earth 1:50m, public domain, "+PIN,bounds=bounds,
      land=polygons("ne_50m_land.geojson"),lakes=polygons("ne_50m_lakes.geojson"),cities=original["cities"])
    (output/"context.json").write_text(json.dumps(result,separators=(",",":"))+"\n")
    print("Atlas bounds:",bounds,"land polygons:",len(result["land"]),"lakes:",len(result["lakes"]))
if __name__=="__main__":main()
