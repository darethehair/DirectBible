"""Add the independently sourced, checksum-pinned regional elevation preview."""
import re
from hashlib import sha256
from pathlib import Path

ASSET = 'geography/generated/relief-etopo-v1.png'
DIGEST = '61c966797c39798255c14d37faeed72de388f85e5d74df7bac8dfe4a8d4248d2'
def one(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f'Offline terrain anchor ambiguous: {old[:100]}')
    return text.replace(old,new,1)
def stage(root):
    root=Path(root)
    replacement=Path(__file__).with_name('public-relief').joinpath('relief-etopo-v1.png').read_bytes()
    if sha256(replacement).hexdigest()!=DIGEST:
        raise ValueError('Unreviewed NOAA relief bytes')
    atlas=root/'nt/geography/atlas.mjs'
    worker=root/'nt/sw.js'
    geometry=root/'nt/geography/geometry.mjs'
    engine=Path(__file__).with_name('atlas-terrain-engine.mjs').read_bytes()
    target=root/'nt'/ASSET
    if target.exists() or target.with_name('relief.png').exists():
        raise ValueError('Expected the old regional raster to be absent and replacement not yet present')
    a=one(atlas.read_text(encoding='utf8'),'  // No packaged regional raster; basemap below and live tiles remain available.',
        "  wideRelief.setAttribute('href','./generated/relief-etopo-v1.png');")
    a=one(a,'Regional shaded elevation · Mapzen / USGS / NOAA','Regional shaded elevation · NOAA NCEI ETOPO 2022 (CC0)')
    # Adapt the staged NT reader only; immutable preserved sources are untouched.
    a=one(a,'tileRange,elevation,kmPerPixel} from', 'tileRange,elevation,kmPerPixel,createAtlasTileController} from')
    a=one(a,"let wideRelief=null,wideReliefLoaded=false,localReliefLoaded=false;","let wideRelief=null,wideReliefLoaded=false,localReliefLoaded=false,terrainTiles=null;")
    a=one(a," if(tileReady){"," if(terrainTiles?.state.ready){")
    a=one(a,"renderedZoom<targetZoom","terrainTiles.state.renderedZoom<terrainTiles.state.targetZoom")
    start=a.index("let mapStyle='terrain',tileTimer,")
    end=a.index("window.addEventListener('resize',scheduleTiles);",start)
    a=a[:start]+"""let mapStyle='terrain';
terrainTiles=createAtlasTileController({svg,origin:b,layer:tileLayer,waterOverlay,clipId:wideContext?'terrainLand':null,getView:()=>view,getStyle:()=>mapStyle,onStatus:terrainStatus});
const scheduleTiles=()=>terrainTiles.schedule();
styleSelect.onchange=()=>{mapStyle=styleSelect.value;terrainTiles.clear();apply()};
"""+a[end:]
    g=geometry.read_bytes()+b'\n'+engine
    w=one(worker.read_text(encoding='utf8'),"'geography/context.json',","'geography/context.json','" + ASSET + "',")
    def revision(m):
        return m[1]+sha256(m[2].encode()+a.encode()+g+replacement).hexdigest()[:16]
    w,n=re.subn(r"(?m)^(const CACHE='dgtbible-v\d+-aidbt-)([0-9a-f]{16})",revision,w)
    if n!=1:
        raise ValueError('Unexpected offline cache revision')
    for path,blob in [(target,replacement),(atlas,a.encode()),(geometry,g),(worker,w.encode())]:
        tmp=path.with_suffix(path.suffix+'.terrain-tmp')
        tmp.write_bytes(blob)
        tmp.replace(path)
