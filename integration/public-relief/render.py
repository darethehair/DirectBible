"""Reproduce the DirectBible atlas regional relief from NOAA ETOPO 2022 v1 60s bed."""
import json,math,sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates,gaussian_filter

src,bounds,out=map(Path,sys.argv[1:])
Image.MAX_IMAGE_PIXELS=250_000_000
im=Image.open(src)
assert im.size==(21600,10800) and im.mode=='F', (im.size,im.mode)
assert abs(im.tag_v2[33550][0]-1/60)<1e-10
assert tuple(im.tag_v2[33922][3:5])==(-180.0,90.0)
g=json.loads(bounds.read_text())
w=1600;h=round(w/g['aspect'])
def merc(lat):return np.arcsinh(np.tan(np.radians(lat)))
s,n=merc(g['south']),merc(g['north'])
x=(g['west']+(np.arange(w)+.5)/w*(g['east']-g['west'])+180)*60-.5
lat=np.degrees(np.arctan(np.sinh(n+(np.arange(h)+.5)/h*(s-n))))
y=(90-lat)*60-.5
x0,x1=math.floor(x.min())-2,math.ceil(x.max())+3
y0,y1=math.floor(y.min())-2,math.ceil(y.max())+3
z=np.asarray(im.crop((x0,y0,x1,y1)))
grid=np.meshgrid(y-y0,x-x0,indexing='ij')
height=map_coordinates(z,grid,order=1,mode='nearest')
assert np.isfinite(height).all() and height.min()>-12000 and height.max()<9000
# Highlight landforms from a northwestern light, in projected coordinates.
dx_m=40075016.686*(g['east']-g['west'])/360/w
local_m=dx_m*np.cos(np.radians(lat))[:,None]
t=gaussian_filter(height,.65)
dz_s,dz_e=np.gradient(t)
nx=-dz_e/local_m*2.6; ny=dz_s/local_m*2.6
light=(-nx+ny+.95)/np.sqrt(2+.95**2)/np.sqrt(nx*nx+ny*ny+1)
color=np.stack([np.interp(height,[-250,0,400,1200,2400,4500],
          palette) for palette in ([199,218,219,197,181,231],[193,216,207,181,161,225],[154,178,162,138,128,215])],axis=-1)
rgb=np.rint(np.clip(color*(.83+.27*light[:,:,None]),0,255)).astype('uint8')
image=Image.fromarray(rgb)
image.quantize(colors=128,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE).save(out,optimize=True)
print(f'Extent and Web Mercator projection match live atlas: {w}×{h}; output {out.stat().st_size} bytes; sampled elevations {height.min():.0f}..{height.max():.0f} m.')
# Spot checks: summit zone vs Nile delta, both in this context.
def sample(lon,la):
 col=int((lon+180)*60)-x0;row=int((90-la)*60)-y0
 return float(z[row,col])
print('Regional elevation checks (m): Nile delta',sample(31.1,30.8),'Lebanon high ridge',sample(36.11,34.30))
assert sample(31.1,30.8)<45 and sample(36.11,34.30)>2000
