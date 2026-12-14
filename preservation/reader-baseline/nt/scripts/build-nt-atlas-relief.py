#!/usr/bin/env python3
"""Package shaded modern elevation for the full NT atlas (Mapzen Terrarium z6)."""
import concurrent.futures
import io
import json
import math
from pathlib import Path
import time
import urllib.request

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "geography/generated"
Z = 6
WORLD = 256 * 2**Z
BASE = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium"

def project(lon, lat):
    return (lon + 180) / 360 * WORLD, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * WORLD

def get_tile(pair):
    x,y=pair
    url=f"{BASE}/{Z}/{x}/{y}.png"
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url,timeout=30) as response:
                image=Image.open(io.BytesIO(response.read())).convert("RGB")
            if image.size!=(256,256):
                raise ValueError("Unexpected tile size")
            return x,y,np.asarray(image,dtype=np.float32)
        except Exception:
            if attempt==2:raise
            time.sleep(1+attempt)

def main():
    west,south,east,north=json.loads((OUT/"context.json").read_text())["bounds"]
    x0,y0=project(west,north); x1,y1=project(east,south)
    tx0,ty0=math.floor(x0/256),math.floor(y0/256)
    tx1,ty1=math.ceil(x1/256),math.ceil(y1/256)
    tiles=[(x,y) for x in range(tx0,tx1) for y in range(ty0,ty1)]
    assert len(tiles)<=180,len(tiles)
    z=np.empty(((ty1-ty0)*256,(tx1-tx0)*256),dtype=np.float32)
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for x,y,rgb in pool.map(get_tile,tiles):
            z[(y-ty0)*256:(y-ty0+1)*256,(x-tx0)*256:(x-tx0+1)*256]=rgb[:,:,0]*256+rgb[:,:,1]+rgb[:,:,2]/256-32768
    # Hypsometric color bands with exaggerated directional slope shading.
    # Use the latitude-dependent Mercator ground distance for the gradients.
    dy,dx=np.gradient(z)
    row_global_y=ty0*256+np.arange(z.shape[0],dtype=np.float32)
    meters=(40075016.7/WORLD)/np.cosh(np.pi*(1-2*row_global_y/WORLD))
    gx=dx/meters[:,None]*5
    gy=dy/meters[:,None]*5
    light=(0.45*gx+0.55*gy+0.70)/np.sqrt(1+gx*gx+gy*gy)
    shade=np.clip(1+(light-.70)*.85,.50,1.25)
    levels=[-500,0,150,500,1000,1800,3000,5000]
    colors=np.array([[224,215,178],[222,225,190],[206,216,173],[189,199,150],[190,175,137],[177,151,117],[211,198,180],[245,240,231]])
    rgb=np.empty((*z.shape,3),dtype=np.uint8)
    for c in range(3):
        rgb[:,:,c]=np.clip(np.interp(z,levels,colors[:,c])*shade,0,255).astype(np.uint8)
    image=Image.fromarray(rgb)
    w,h=round(x1-x0),round(y1-y0)
    image=image.transform((w,h),Image.Transform.EXTENT,(x0-tx0*256,y0-ty0*256,x1-tx0*256,y1-ty0*256),resample=Image.Resampling.BILINEAR)
    assert len(image.getcolors(maxcolors=w*h))>200
    path=OUT/"relief.png"
    image.save(path,optimize=True)
    print(f"Regional terrain: {len(tiles)} tiles; {w} x {h} pixels; {path.stat().st_size:,} bytes")
if __name__=="__main__":main()
